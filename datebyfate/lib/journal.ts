import { z } from "zod";
import { POINT_NAMES, ordinal } from "./astro/zodiac";
import type { PointId } from "./astro/types";

/**
 * The journal: what actually happened, by date. Each entry is set against the transits,
 * progressions and solar arcs in force for the member that day, so that over time they can see
 * which factors keep coinciding with which kind of event. Everything here is pure (no database,
 * no ephemeris): lib/server/journal.ts stores the entries and reads the chart of each day.
 */

export const JOURNAL_KINDS = ["met", "began", "moved-in", "engaged", "married", "child", "good", "hard", "fight", "break", "reunion", "separated", "divorced", "ended", "other"] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

export const KIND_LABEL: Record<JournalKind, string> = {
  met: "Met", began: "Began", "moved-in": "Moved In", engaged: "Engaged", married: "Married", child: "Child", good: "Good Period",
  hard: "Hard Period", fight: "Fight", break: "Break", reunion: "Reunion", separated: "Separated", divorced: "Divorce Finalized", ended: "Ended", other: "Other",
};

export const MAX_ENTRIES = 500;
export const MAX_TITLE = 80;
export const MAX_NOTE = 1000;
export const EARLIEST = "1900-01-01";

/** What is stored (encrypted) for one entry. */
export interface JournalData {
  /** YYYY-MM-DD */
  date: string;
  kind: JournalKind;
  title: string;
  note?: string | null;
  /** One of the member's People, when the entry is about them. */
  personId?: string | null;
}

export interface JournalEntry extends JournalData {
  id: string;
  /** True for an entry read from a People record (the day you met, it began, it ended): shown, not stored. */
  derived: boolean;
}

/** The latest date anywhere on Earth is 14 hours ahead of UTC, so "today" is allowed wherever the member is. */
const AHEAD = 14 * 3_600_000;

/** A real calendar date from 1900 on that is not in the future. */
export const isPastDate = (d: string, now = Date.now()) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = Date.parse(d + "T00:00:00Z");
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d && d >= EARLIEST && t <= now + AHEAD;
};

const blankToNull = (v: unknown) => (typeof v === "string" && !v.trim() ? null : v);

export const journalSchema = z.object({
  date: z.string().refine((d) => isPastDate(d), "Enter a real date, not in the future."),
  kind: z.enum(JOURNAL_KINDS, { errorMap: () => ({ message: "Choose what kind of event it was." }) }),
  title: z.string().trim().min(1, "Give the entry a short title.").max(MAX_TITLE, `Keep the title to ${MAX_TITLE} characters.`),
  note: z.preprocess(blankToNull, z.string().trim().max(MAX_NOTE, `Keep the note to ${MAX_NOTE} characters.`).nullish()),
  personId: z.preprocess(blankToNull, z.string().max(40).nullish()),
});

/** Reads the fields of the journal form (components/journal-form.tsx). */
export function journalFromForm(form: FormData) {
  const text = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : "");
  return journalSchema.safeParse({ date: text("date"), kind: text("kind"), title: text("title"), note: text("note"), personId: text("personId") });
}

/* ---------- Stored entries and the dates already on People records ---------- */

type DatedPerson = { id: string; kind: string; name: string; married?: boolean | null; metDate?: string | null; startDate?: string | null; endDate?: string | null; movedInDate?: string | null; marriedDate?: string | null; separationDate?: string | null; divorceDate?: string | null };

const DERIVED: [keyof Pick<DatedPerson, "metDate" | "startDate" | "endDate" | "movedInDate" | "marriedDate" | "separationDate" | "divorceDate">, JournalKind, (name: string) => string][] = [
  ["metDate", "met", (n) => `Met ${n}`],
  ["startDate", "began", (n) => `Began With ${n}`],
  ["movedInDate", "moved-in", (n) => `Moved In With ${n}`],
  ["marriedDate", "married", (n) => `Married ${n}`],
  ["separationDate", "separated", (n) => `Separated From ${n}`],
  ["divorceDate", "divorced", (n) => `Divorce From ${n} Finalized`],
  ["endDate", "ended", (n) => `Ended With ${n}`],
];
/** The separation and divorce dates only count for a past partner the member was married to. */
const MARRIED_PAST_ONLY = new Set<string>(["separationDate", "divorceDate"]);

/** The id of a derived entry: stable, and never the id of a stored one (those start "j_"). */
export const derivedId = (personId: string, kind: JournalKind) => `p-${personId}-${kind}`;

/**
 * The member's journal as shown: what they wrote, plus the day they met each person, the day it
 * began and the day it ended from their People records. A People date is left out when the member
 * has written an entry of the same kind on the same date. Newest first.
 */
export function mergeEntries(stored: (JournalData & { id: string })[], people: DatedPerson[]): JournalEntry[] {
  const taken = new Set(stored.map((e) => `${e.date}|${e.kind}`));
  const out: JournalEntry[] = stored.map((e) => ({ ...e, derived: false }));
  for (const p of people) {
    if (p.kind === "self") continue;
    for (const [field, kind, title] of DERIVED) {
      if (MARRIED_PAST_ONLY.has(field) && !(p.kind === "ex" && p.married === true)) continue;
      const date = p[field];
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || taken.has(`${date}|${kind}`)) continue;
      taken.add(`${date}|${kind}`);
      out.push({ id: derivedId(p.id, kind), date, kind, title: title(p.name), personId: p.id, derived: true });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || Number(a.derived) - Number(b.derived) || a.id.localeCompare(b.id));
}

/* ---------- The chart of a day ---------- */

/** The parts of a timeline event (lib/server/timeline.ts) the journal reads. */
export interface DayEvent {
  id: string;
  technique: "transit" | "progression" | "solar-arc";
  title: string;
  from: Date;
  to: Date;
  mover: string;
  target: string;
  aspect: string;
  romance: 0 | 1 | 2;
}

const DAY_MS = 86_400_000;

/** The events in force at any time on a date (UTC day), strongest for romance first. */
export function inForce<E extends DayEvent>(events: E[], date: string): E[] {
  const a = Date.parse(date + "T00:00:00Z"), b = a + DAY_MS;
  const order = { transit: 0, progression: 1, "solar-arc": 2 };
  return events
    .filter((e) => e.from.getTime() < b && e.to.getTime() >= a)
    .sort((x, y) => y.romance - x.romance || order[x.technique] - order[y.technique] || x.title.localeCompare(y.title));
}

const FACTOR_PREFIX = { transit: "Transit", progression: "Progressed", "solar-arc": "Solar Arc" };

/**
 * The factor an event counts as when dates are compared: the moving planet and the technique
 * ("Transit Jupiter", "Solar Arc Venus"), and for a planet passing through a house, the house too
 * ("Progressed Moon In The 7th House"). Which natal point it touches is left out on purpose: with a
 * handful of dates, anything narrower would never repeat.
 */
export function factorOf(e: Pick<DayEvent, "technique" | "mover" | "target" | "aspect">): string {
  const name = POINT_NAMES[e.mover as PointId] ?? e.mover;
  const house = e.aspect === "house" ? Number(e.target.replace("house-", "")) : null;
  return `${FACTOR_PREFIX[e.technique]} ${name}${house ? ` In The ${ordinal(house)} House` : ""}`;
}

/* ---------- What coincided ---------- */

export interface KindGroup {
  id: string;
  /** Heading, Title Case. */
  title: string;
  /** In a sentence: "3 of 4 beginnings". */
  noun: string;
  kinds: JournalKind[];
}

/** Kinds of event that are counted together. "Other" is not counted. */
export const KIND_GROUPS: KindGroup[] = [
  { id: "beginnings", title: "Beginnings", noun: "beginnings", kinds: ["met", "began", "reunion"] },
  { id: "commitments", title: "Commitments", noun: "commitments", kinds: ["moved-in", "engaged", "married", "child"] },
  { id: "good", title: "Good Periods", noun: "good periods", kinds: ["good"] },
  { id: "hard", title: "Hard Periods", noun: "hard periods", kinds: ["hard"] },
  { id: "endings", title: "Fights, Breaks And Endings", noun: "fights, breaks and endings", kinds: ["fight", "break", "separated", "ended"] },
  // A finalized divorce is a legal date, often long after the relationship ended, so it is counted by itself.
  { id: "divorces", title: "Divorces Finalized", noun: "finalized divorces", kinds: ["divorced"] },
];

export interface Coincidence {
  group: KindGroup;
  /** Entries of these kinds that have a chart reading. */
  total: number;
  /** Factors in force on at least two of those dates, most frequent first. */
  factors: { factor: string; count: number }[];
}

/** An entry needs at least this many companions of its kind before anything is counted. */
export const MIN_GROUP = 2;

/**
 * For each group of kinds, how many of its entries each factor was in force on. An entry counts a
 * factor once, however many of its events were running that day. Groups with fewer than two
 * entries are left out, and so are factors seen on only one date.
 */
export function coincidences(entries: { kind: JournalKind; factors: string[] }[], groups: KindGroup[] = KIND_GROUPS): Coincidence[] {
  const out: Coincidence[] = [];
  for (const group of groups) {
    const members = entries.filter((e) => group.kinds.includes(e.kind));
    if (members.length < MIN_GROUP) continue;
    const counts = new Map<string, number>();
    for (const m of members) for (const f of new Set(m.factors)) counts.set(f, (counts.get(f) ?? 0) + 1);
    const factors = [...counts].filter(([, n]) => n >= 2).map(([factor, count]) => ({ factor, count })).sort((a, b) => b.count - a.count || a.factor.localeCompare(b.factor));
    out.push({ group, total: members.length, factors });
  }
  return out;
}
