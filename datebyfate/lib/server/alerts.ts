import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { formatDate } from "@/lib/format";
import type { IcsEvent } from "@/lib/ics";
import { isPremium } from "./auth";
import { chartFor } from "./charts";
import { db, schema } from "./db";
import { env } from "./env";
import { sendMail } from "./mail";
import { listPeople } from "./people";
import { timelineFor, type RomanceWindow, type Timeline, type TimelineEvent } from "./timeline";

/**
 * Email alerts and the calendar export, both read from the timeline (timeline.ts).
 *
 * An alert is due when a romance window opens, or when a transit that counts toward romance, or one
 * to the Sun, the Moon or the Ascendant–Descendant axis, is exact. A member hears up to a week
 * ahead, in one digest, and at most once in seven days: `users.alertedThrough` is the moment the
 * last digest covered up to, and nothing before it is ever sent again.
 */

export interface Alert {
  kind: "window" | "transit";
  /** A heading, in Title Case: "Romance Window Opens (Ideal)", "Jupiter Trine Your Venus Is Exact". */
  title: string;
  when: Date;
  body: string;
}

const DAY = 86_400_000;
/** How far ahead a digest looks, and the shortest time between two digests to one member. */
export const AHEAD_DAYS = 7;
const STRENGTH_NAME: Record<RomanceWindow["strength"], string> = { 2: "Good", 3: "Ideal" };
/** Transits to these are announced whether or not they count toward romance. */
const MAJOR_TARGETS = new Set(["sun", "moon", "asc", "dsc"]);

const day = (d: Date) => formatDate(d.toISOString().slice(0, 10));
const within = (d: Date, from: Date, to: Date) => d.getTime() >= from.getTime() && d.getTime() < to.getTime();
const announced = (e: TimelineEvent) => e.technique === "transit" && (e.romance >= 1 || MAJOR_TARGETS.has(e.target));

/**
 * The alerts that fall due from `from` up to, but not including, `to`: each romance window whose
 * first month starts in that span, and each exact date in it of a transit that is a romance factor
 * or touches the Sun, the Moon or the Ascendant–Descendant axis. In date order. A transit read
 * through the birth chart (`TimelineEvent.condition`) adds the sentence on the planet's natal condition.
 *
 * A window that starts in the first month of the timeline may have begun before it, so it is not
 * counted as opening: give a timeline that starts at least a month before `from` (as `runAlerts` does).
 */
export function alertsFor(timeline: Pick<Timeline, "windows" | "events"> & { from?: Date }, span: { from: Date; to: Date }): Alert[] {
  const out: Alert[] = [];
  for (const w of timeline.windows) {
    if (!within(w.from, span.from, span.to)) continue;
    if (timeline.from && w.from.getTime() <= timeline.from.getTime()) continue;
    out.push({ kind: "window", title: `Romance Window Opens (${STRENGTH_NAME[w.strength]})`, when: w.from, body: `${day(w.from)} to ${day(w.to)}. ${w.summary}` });
  }
  for (const e of timeline.events) {
    if (!announced(e)) continue;
    for (const exact of e.exact) if (within(exact, span.from, span.to)) out.push({ kind: "transit", title: `${e.title} Is Exact`, when: exact, body: e.condition ? `${e.body} ${e.condition.natal}` : e.body });
  }
  return out.sort((a, b) => a.when.getTime() - b.when.getTime() || (a.kind === b.kind ? a.title.localeCompare(b.title) : a.kind === "window" ? -1 : 1));
}

/** The digest: one plain-text email for everything due. The subject and the heading of each item are in Title Case. */
export function alertEmail(name: string, alerts: Alert[]): { subject: string; body: string } {
  const transits = alerts.filter((a) => a.kind === "transit");
  const what = alerts.some((a) => a.kind === "window") ? "A Romance Window Opens" : transits.length === 1 ? transits[0]!.title : `${transits.length} Transits Go Exact`;
  const body = [
    `Hello ${name},`,
    "Here is what is coming up in your chart in the week ahead.",
    ...alerts.map((a) => `${day(a.when)}: ${a.title}\n${a.body}`),
    "These are periods and dates from your chart, read the way your timeline reads them. Nothing here predicts an event.",
    `Your timeline shows each of these in context: ${env.appUrl}/app/timeline`,
    `We send at most one of these emails a week, and only when something is coming. To stop them, turn off Email Alerts on your account page: ${env.appUrl}/app/account`,
  ].join("\n\n");
  return { subject: `Your Week Ahead: ${what}`, body };
}

export interface AlertMember {
  id: string;
  email: string;
  name: string;
  subscriptionStatus: string | null;
  compPremium: boolean;
  alertedThrough: Date | null;
}

export type AlertOutcome = "sent" | "quiet" | "skipped" | "failed";

/**
 * One member's alerts at `now`.
 *  - "skipped": not a subscriber, no birth details yet, or a digest went out less than a week ago.
 *  - "quiet": nothing is due in the coming week. `alertedThrough` is left alone, so the same days are
 *    looked at again tomorrow together with the new one.
 *  - "sent": one digest covering everything from where the last one stopped (or yesterday, for a
 *    first run or after a long gap) up to seven days ahead; `alertedThrough` moves to that horizon.
 *  - "failed": the email provider refused it; `alertedThrough` is put back and the next run tries again.
 */
export async function alertMember(member: AlertMember, now: Date): Promise<AlertOutcome> {
  if (!isPremium(member)) return "skipped";
  const through = member.alertedThrough;
  // The last digest covered up to `through`, and went out seven days before it.
  if (through && through.getTime() > now.getTime()) return "skipped";
  const self = (await listPeople(member.id)).find((p) => p.kind === "self");
  if (!self) return "skipped";

  const from = new Date(Math.max(through?.getTime() ?? 0, now.getTime() - DAY));
  const to = new Date(now.getTime() + AHEAD_DAYS * DAY);
  // A month before, so that a window in the first month looked at is known to be opening, and a month
  // after, because a window is judged by the transits that are exact up to a month either side.
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() - 1, 1));
  const months = (to.getUTCFullYear() - start.getUTCFullYear()) * 12 + to.getUTCMonth() - start.getUTCMonth() + 2;
  const chart = chartFor(self.birth);
  const alerts = alertsFor(timelineFor(chart, Date.parse(chart.utc), { from: start, months, birthDate: self.birth.date }), { from, to });
  if (!alerts.length) return "quiet";

  // Claim the span before sending: if two runs overlap, only one of them gets the row.
  const unchanged = through ? eq(schema.users.alertedThrough, through) : isNull(schema.users.alertedThrough);
  const claimed = await db().update(schema.users).set({ alertedThrough: to }).where(and(eq(schema.users.id, member.id), eq(schema.users.alertsEmail, true), unchanged)).returning({ id: schema.users.id });
  if (!claimed.length) return "skipped";
  const mail = alertEmail(member.name, alerts);
  let status: string;
  try {
    status = await sendMail(member.email, mail.subject, mail.body);
  } catch (e) {
    status = "failed:" + (e as Error).message;
  }
  if (status.startsWith("failed")) {
    await db().update(schema.users).set({ alertedThrough: through }).where(and(eq(schema.users.id, member.id), eq(schema.users.alertedThrough, to)));
    console.error("Alert email failed", member.id, status);
    return "failed";
  }
  return "sent";
}

/** The daily run (GET /api/cron/alerts): every member who has alerts turned on. One member's failure does not stop the rest. */
export async function runAlerts(now = new Date()) {
  const u = schema.users;
  const members = await db()
    .select({ id: u.id, email: u.email, name: u.name, subscriptionStatus: u.subscriptionStatus, compPremium: u.compPremium, alertedThrough: u.alertedThrough })
    .from(u)
    .where(eq(u.alertsEmail, true));
  const counts = { members: members.length, sent: 0, quiet: 0, skipped: 0, failed: 0 };
  for (const member of members) {
    let outcome: AlertOutcome;
    try {
      outcome = await alertMember(member, now);
    } catch (e) {
      console.error("Alerts failed for member", member.id, e);
      outcome = "failed";
    }
    counts[outcome]++;
  }
  return counts;
}

/** Whether a member has email alerts turned on. */
export async function alertsEnabled(userId: string) {
  const [row] = await db().select({ on: schema.users.alertsEmail }).from(schema.users).where(eq(schema.users.id, userId));
  return !!row?.on;
}

export async function setAlertsEnabled(userId: string, on: boolean) {
  await db().update(schema.users).set({ alertsEmail: on }).where(eq(schema.users.id, userId));
}

/**
 * The calendar export: an all-day event across each romance window, and one on each exact date of a
 * transit that counts toward romance. Nothing that ended before `from`. `key` (the person's id) keeps
 * the UIDs of two people's calendars apart; `name` is put in front of each summary for someone other
 * than the member.
 */
export function calendarEvents(timeline: Pick<Timeline, "windows" | "events">, opts: { key: string; from: Date; name?: string }): IcsEvent[] {
  const today = Date.UTC(opts.from.getUTCFullYear(), opts.from.getUTCMonth(), opts.from.getUTCDate());
  const label = (summary: string) => (opts.name ? `${opts.name}: ${summary}` : summary);
  const out: IcsEvent[] = [];
  for (const w of timeline.windows) {
    if (w.to.getTime() < today) continue;
    out.push({
      uid: `window:${w.from.toISOString().slice(0, 7)}:${opts.key}@datebyfate`,
      start: w.from,
      end: w.to,
      summary: label(`Romance Window (${STRENGTH_NAME[w.strength]})`),
      description: [w.summary, ...w.factors.map((f) => `${f.title}. ${f.body}`)].join("\n\n"),
    });
  }
  for (const e of timeline.events) {
    if (e.technique !== "transit" || e.romance < 1) continue;
    for (const exact of e.exact) {
      if (exact.getTime() < today) continue;
      out.push({ uid: `transit:${e.mover}:${e.aspect}:${e.target}:${exact.toISOString().slice(0, 10)}:${opts.key}@datebyfate`, start: exact, summary: label(`${e.title} (Exact)`), description: e.body });
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime() || a.uid.localeCompare(b.uid));
}
