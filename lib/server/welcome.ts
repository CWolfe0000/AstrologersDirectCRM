import "server-only";
import { and, eq, gt, isNull, like, lt, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { env } from "./env";
import { link, sendMail } from "./mail";
import { unsubscribeLink } from "./email-prefs";
import { BUSINESS_ADDRESS_LINE, LEGAL_NAME, SHORT_URL, SITE_URL } from "@/lib/site";

/**
 * Getting-started emails for new astrologers: day 0, 2, 5 and 10 after sign-up.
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
    return welcomeText(2, first, b ? { slug: b.slug, enabled: !!b.enabled } : undefined);
  }
  return welcomeText(step, first);
}

/** The welcome emails' words (step 0–3). Step 2 names their page when it's on. */
export function welcomeText(step: number, first: string, page?: { slug: string; enabled: boolean }) {
  const b = page;
  if (step === 0)
    return {
      subject: "Welcome to Astrologers Direct ✨",
      body: `Hi ${first},\n\nWelcome! Here’s the quickest way to get going:\n\n1. Finish your setup: your profile, services and booking page take about ten minutes.\n2. Bring in your clients: import from Solar Fire or a spreadsheet.\n3. Share your booking page link in your social bios and email signature.\n\nPick up where you left off:\n${link("/app")}\n\nAstrologers Direct is in beta. If anything is confusing or broken, reply to this email: it comes straight to us.\n\n— The Astrologers Direct team`,
    };
  if (step === 1) {
    return {
      subject: "Bring Your Clients Into Astrologers Direct",
      body: `Hi ${first},\n\nYour practice is set up; the next step is your clients.\n\nImport them from Solar Fire (an AAF file) or a spreadsheet, with their birth data and charts, and invite them all to their private portal in one go:\n${link("/app/clients?import=1")}\n\nOr add one client by hand:\n${link("/app/clients/new")}\n\n— The Astrologers Direct team`,
    };
  }
  if (step === 2) {
    return {
      subject: "Put Your Booking Link in Your Bio",
      body: `Hi ${first},\n\nClients can book and pay for sessions straight from your page${b?.enabled ? "" : " once you turn it on"}.\n\n${b?.enabled ? `Your link: ${SHORT_URL || SITE_URL ? `${SHORT_URL || SITE_URL}/${b.slug}` : link(`/book/${b.slug}`)}\n\nPut it in your Instagram, TikTok or Linktree bio: that’s where most new clients will find you. Add it to your website and email signature too.` : `Turn it on in Settings › Booking Page:\n${link("/app/settings?section=booking")}`}\n\nShare Cards make an eye-catching post to go with it (today’s sky, or a client’s Big Three with their permission):\n${link("/app/share")}\n\n— The Astrologers Direct team`,
    };
  }
  return {
    subject: "How’s Astrologers Direct Working for You?",
    body: `Hi ${first},\n\nYou’ve had Astrologers Direct for about ten days. How is it going?\n\nWe’d love to hear one thing that works and one thing that doesn’t. Just reply to this email; every reply is read by a person.\n\nThank you for helping us build it.\n\n— The Astrologers Direct team`,
  };
}

export async function sendWelcomeEmails(now = Date.now()) {
  const due = await db()
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, practiceId: schema.users.practiceId, createdAt: schema.users.createdAt, welcomeSent: schema.users.welcomeSent })
    .from(schema.users)
    .where(and(eq(schema.users.role, "owner"), lt(schema.users.welcomeSent, STEPS.length), isNull(schema.users.emailUnsubscribedAt), gt(schema.users.createdAt, new Date(now - 30 * DAY))));
  let sent = 0;
  for (const u of due) {
    // The latest step that's due; any skipped over are not sent late.
    let step = u.welcomeSent;
    while (step + 1 < STEPS.length && now - u.createdAt.getTime() >= STEPS[step + 1]! * DAY) step++;
    if (now - u.createdAt.getTime() < STEPS[step]! * DAY) continue;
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
