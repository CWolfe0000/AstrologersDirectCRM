import "server-only";
import { and, count, desc, eq } from "drizzle-orm";
import type { Chart } from "@/lib/astro/types";
import { MAX_ENTRIES, inForce, mergeEntries, type JournalData, type JournalEntry } from "@/lib/journal";
import type { Person } from "@/lib/people";
import { newId, seal, unseal } from "./crypto";
import { db, schema } from "./db";
import { getPerson } from "./people";
import { timelineFor, type TimelineEvent } from "./timeline";

/** The entries a member has written. Every query is scoped to their own rows. */
export async function listJournal(userId: string): Promise<(JournalData & { id: string })[]> {
  const rows = await db().select().from(schema.journal).where(eq(schema.journal.userId, userId)).orderBy(desc(schema.journal.createdAt));
  return rows.map((r) => ({ id: r.id, ...unseal<JournalData>(r.sealed) }));
}

/** What the member wrote, with the dates from their People records (lib/journal.ts), newest first. */
export async function journalFor(userId: string, people: Person[]): Promise<JournalEntry[]> {
  return mergeEntries(await listJournal(userId), people);
}

/** An entry may only name one of the member's own people, and never the member themself. */
async function checked(userId: string, data: JournalData): Promise<JournalData> {
  const clean: JournalData = { date: data.date, kind: data.kind, title: data.title, note: data.note || null, personId: data.personId || null };
  if (clean.personId) {
    const person = await getPerson(userId, clean.personId);
    if (!person || person.kind === "self") throw new Error("Choose someone from your People list.");
  }
  return clean;
}

export async function addEntry(userId: string, data: JournalData) {
  const clean = await checked(userId, data);
  const [n] = await db().select({ n: count() }).from(schema.journal).where(eq(schema.journal.userId, userId));
  if ((n?.n ?? 0) >= MAX_ENTRIES) throw new Error(`You can keep up to ${MAX_ENTRIES} journal entries.`);
  const id = newId("j");
  await db().insert(schema.journal).values({ id, userId, sealed: seal(clean) });
  return id;
}

export async function updateEntry(userId: string, id: string, data: JournalData) {
  const clean = await checked(userId, data);
  const done = await db().update(schema.journal).set({ sealed: seal(clean) }).where(and(eq(schema.journal.userId, userId), eq(schema.journal.id, id))).returning({ id: schema.journal.id });
  if (!done.length) throw new Error("That entry is no longer in your journal.");
  return id;
}

export async function deleteEntry(userId: string, id: string) {
  await db().delete(schema.journal).where(and(eq(schema.journal.userId, userId), eq(schema.journal.id, id)));
}

/**
 * The transits, progressions and solar arcs in force for one chart on each of the given dates.
 * The timeline is computed once for each calendar year that has a date in it, not once per date.
 * Dates before the birth have no reading and are left out.
 */
export function chartOnDates(chart: Chart, dates: string[]): Map<string, TimelineEvent[]> {
  const birthMs = Date.parse(chart.utc);
  const byYear = new Map<number, Set<string>>();
  for (const d of dates) {
    if (Date.parse(d + "T00:00:00Z") < birthMs) continue;
    const y = Number(d.slice(0, 4));
    byYear.set(y, (byYear.get(y) ?? new Set()).add(d));
  }
  const out = new Map<string, TimelineEvent[]>();
  for (const [year, days] of byYear) {
    const { events } = timelineFor(chart, birthMs, { from: new Date(Date.UTC(year, 0, 1)), months: 12 });
    for (const d of days) out.set(d, inForce(events, d));
  }
  return out;
}
