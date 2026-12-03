import "server-only";
import { and, eq, gt, isNull, like, lt, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { env } from "./env";
import { link, sendMail } from "./mail";
import { unsubscribeLink } from "./email-prefs";
import { BUSINESS_ADDRESS_LINE, LEGAL_NAME, SHORT_URL, SITE_URL } from "@/lib/site";
import { ianaZone, zonedToUtc } from "@/lib/timezones";

/**
 * Getting-started emails for new astrologers: the welcome straight after
 * sign-up, then days 2, 5 and 10 at 9am in their own time zone (the last asks
 * for feedback and feature ideas). Each carries today's Moon as a P.S.
 * A step is skipped when they've already done what it suggests. Anyone who
 * unsubscribed gets none. Sent by the hourly job.
 */
const DAY = 86_400_000;
const STEPS = [0, 2, 5, 10] as const;

/** Real (not sample) records in a practice's collection. */
async function count(table: (typeof schema.RECORD_TABLES)[keyof typeof schema.RECORD_TABLES], practiceId: string) {
  const [r] = await db().select({ n: sql<number>`count(*)::int` }).from(table).where(and(eq(table.practiceId, practiceId), like(table.id, "%\\_%")));
  return r?.n ?? 0;
}

export function footer(userId: string) {
  return `\n\n—\nYou’re getting a few getting-started emails in your first 10 days.\nStop them: ${unsubscribeLink(userId)}\n${LEGAL_NAME} · ${BUSINESS_ADDRESS_LINE}\n`;
}

async function emailFor(step: number, u: { id: string; name: string; practiceId: string }) {
  const first = u.name.split(/\s+/)[0] || "there";
  if (step === 1 && (await count(schema.clients, u.practiceId)) > 0) return null;
  if (step === 2) {
    const [b] = await db().select({ slug: schema.bookingProfiles.slug, enabled: schema.bookingProfiles.enabled }).from(schema.bookingProfiles).where(eq(schema.bookingProfiles.practiceId, u.practiceId));
    const [booked] = await db().select({ n: sql<number>`count(*)::int` }).from(schema.bookingTokens).where(eq(schema.bookingTokens.practiceId, u.practiceId));
    if ((booked?.n ?? 0) > 0) return null;
    return welcomeText(2, first, b ? { slug: b.slug, enabled: !!b.enabled } : undefined, await todaysMoon());
  }
  return welcomeText(step, first, undefined, await todaysMoon());
}

/** The welcome emails' words (step 0–3). Step 2 names their page when it's on. `moon`: today's Moon, for a P.S. */
export function welcomeText(step: number, first: string, page?: { slug: string; enabled: boolean }, moon?: string | null) {
  const b = page;
  const sign = "With warmth,\nThe AstrologersDirect team";
  const ps = moon ? `\n\nP.S. ${moon}` : "";
  if (step === 0)
    return {
      subject: "Welcome to AstrologersDirect ✨",
      body: `Hi ${first},\n\nWelcome! The stars aligned, and here you are. We’re so glad you’re building your practice with us.\n\nHere’s the quickest way to get going:\n1. Finish your setup: your profile, services and booking page take about ten minutes.\n2. Bring in your clients from Solar Fire or a spreadsheet.\n3. Put your booking link in your bio, so followers can book with you.\n\n${link("/app")}\n\nWe’re in beta, so if anything is confusing or broken, just reply. Your note comes straight to us.\n\n${sign}${ps}`,
    };
  if (step === 1)
    return {
      subject: "Bring Your Clients Into AstrologersDirect",
      body: `Hi ${first},\n\nYour practice is set up. Now let’s bring your people in.\n\nImport your clients from Solar Fire (an AAF file) or a spreadsheet, with their birth data and charts, then invite them all to their own private portal in one go:\n${link("/app/clients?import=1")}\n\nOr add one client by hand:\n${link("/app/clients/new")}\n\nEvery chart you’ve already cast comes with them, ready for their next session.\n\n${sign}${ps}`,
    };
  if (step === 2) {
    const url = SHORT_URL || SITE_URL ? `${SHORT_URL || SITE_URL}/${b?.slug ?? ""}` : link(`/book/${b?.slug ?? ""}`);
    return {
      subject: "Put Your Booking Link in Your Bio",
      body: `Hi ${first},\n\nYour booking page is ready for its close-up. Clients can choose a reading, pick a time and book with you straight from it${b?.enabled ? "" : " once you turn it on"}.\n\n${b?.enabled ? `Your link: ${url}\n\nPut it in your Instagram, TikTok or Linktree bio: that’s where most new clients will find you. Add it to your website and email signature too.` : `Turn it on in Settings › Booking Page:\n${link("/app/settings?section=booking")}`}\n\nWant a post to go with it? Share Cards turn today’s sky (or a client’s Big Three, with their permission) into an eye-catching image:\n${link("/app/share")}\n\n${sign}${ps}`,
    };
  }
  return {
    subject: "What Would You Love to See Next?",
    body: `Hi ${first},\n\nYou’ve had about ten days to look around AstrologersDirect, and we’d love to know what you think.\n\nTwo quick questions (just hit reply):\n• What’s working well for you, and what isn’t?\n• What would make AstrologersDirect truly yours? A chart technique, a tool for your clients, anything at all.\n\nOr share an idea right in the app:\n${link("/app?suggest=1")}\n\nEvery reply is read by a person, and the ideas we build show up on our What’s New page.\n\nThank you for helping us build it.\n${sign.split("\n")[1]}${ps}`,
  };
}

const PHASES = ["New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous", "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"];
const SIGNS = [["Aries", "♈"], ["Taurus", "♉"], ["Gemini", "♊"], ["Cancer", "♋"], ["Leo", "♌"], ["Virgo", "♍"], ["Libra", "♎"], ["Scorpio", "♏"], ["Sagittarius", "♐"], ["Capricorn", "♑"], ["Aquarius", "♒"], ["Pisces", "♓"]] as const;
/** "Today’s Moon is a Waxing Crescent in Pisces ♓." (tropical), or null if it can't be worked out. */
export async function todaysMoon(now = Date.now()) {
  try {
    const { bodiesAt } = await import("./swiss");
    const p = bodiesAt(new Date(now).toISOString(), { bodies: ["sun", "moon"] });
    const elong = (((p.moon!.lon - p.sun!.lon) % 360) + 360) % 360;
    const phase = PHASES[Math.floor(((elong + 22.5) % 360) / 45)]!;
    const [sign, glyph] = SIGNS[Math.floor(p.moon!.lon / 30)]!;
    const noun = phase.endsWith("Moon") ? `the ${phase}` : `a ${phase} Moon`;
    // U+FE0E: show the zodiac symbol as text, not a colored emoji.
    return `Today’s Moon is ${noun} in ${sign} ${glyph}\uFE0E.`;
  } catch {
    return null;
  }
}

/** The send time for a step: 9am in the astrologer's time zone, that many days after sign-up (the welcome itself goes straight away). */
function dueAt(step: number, createdAt: Date, zone: string) {
  if (step === 0) return createdAt.getTime();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(createdAt.getTime() + STEPS[step]! * DAY));
  return zonedToUtc(`${day}T09:00:00`, zone).getTime();
}

export async function sendWelcomeEmails(now = Date.now()) {
  const due = await db()
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, practiceId: schema.users.practiceId, createdAt: schema.users.createdAt, welcomeSent: schema.users.welcomeSent })
    .from(schema.users)
    .where(and(eq(schema.users.role, "owner"), lt(schema.users.welcomeSent, STEPS.length), isNull(schema.users.emailUnsubscribedAt), gt(schema.users.createdAt, new Date(now - 30 * DAY))));
  let sent = 0;
  for (const u of due) {
    const [settings] = await db().select({ p: schema.practiceSettings.practitioner }).from(schema.practiceSettings).where(eq(schema.practiceSettings.practiceId, u.practiceId));
    const zone = ianaZone((settings?.p as { timezone?: string } | undefined)?.timezone);
    // The latest step that's due (9am their time on its day); any skipped over are not sent late.
    let step = u.welcomeSent;
    while (step + 1 < STEPS.length && now >= dueAt(step + 1, u.createdAt, zone)) step++;
    if (now < dueAt(step, u.createdAt, zone)) continue;
    // Claim the step first, so two runs never send it twice.
    const [claimed] = await db().update(schema.users).set({ welcomeSent: step + 1 }).where(and(eq(schema.users.id, u.id), eq(schema.users.welcomeSent, u.welcomeSent))).returning({ id: schema.users.id });
    if (!claimed) continue;
    const mail = await emailFor(step, u);
    if (!mail) continue;
    await sendMail(u.email, mail.subject, mail.body + footer(u.id), env.contactEmail ? { replyTo: env.contactEmail } : {});
    sent++;
  }
  return sent;
}
