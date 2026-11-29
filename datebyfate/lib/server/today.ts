import { statusOf, type PersonKind, type Status } from "@/lib/people";
import type { AreaId, Scores } from "@/lib/reading/scores";
import type { Window } from "./timing";

/**
 * The reasoning behind the Today page and the Everyone Compared page. Everything here is a pure
 * function of data the engines have already produced, so it can be tested without a database.
 */

/* ---------- Who the partner card is about ---------- */

type Dated = { kind: PersonKind; status?: Status | null; startDate?: string | null; metDate?: string | null; startYear?: number | null };
const began = (p: Dated) => p.startDate ?? p.metDate ?? (p.startYear ? `${p.startYear}-01-01` : "");

/**
 * The current partner; with several, the one whose relationship started most recently (the one
 * added last when the dates tie or are missing). With none, the newest person saved as someone new.
 * `people` must be in the order they were added.
 */
export function choosePartner<T extends Dated>(people: T[]): { person: T; status: "current" | "new" } | null {
  const current = people.filter((p) => statusOf(p) === "current");
  if (current.length) return { person: current.reduce((best, p) => (began(p) >= began(best) ? p : best)), status: "current" };
  const fresh = people.filter((p) => statusOf(p) === "new");
  return fresh.length ? { person: fresh[fresh.length - 1]!, status: "new" } : null;
}

/* ---------- This week in your chart ---------- */

const DAY = 86_400_000;
export const addDays = (iso: string, days: number) => new Date(Date.parse(iso + "T00:00:00Z") + days * DAY).toISOString().slice(0, 10);

export interface WeekItem {
  window: Window;
  /** "exact": exact on `date`. "peak": within orb today and closest on `date`, without an exact pass in these days. */
  kind: "exact" | "peak";
  date: string;
  retrograde: boolean;
}

/**
 * The transits worth knowing about now: those exact between three days ago and `days` ahead, and
 * those within orb today whose closest approach falls in the same days without being exact.
 * Soonest first. The windows should start some days before today, so that a period already
 * fading is not mistaken for one at its peak.
 */
export function thisWeek(windows: Window[], today: string, days = 10, max = 4): WeekItem[] {
  const since = addDays(today, -3), until = addDays(today, days);
  const out: WeekItem[] = [];
  for (const w of windows) {
    const pass = w.passes.find((p) => p.date >= since && p.date <= until);
    if (pass) out.push({ window: w, kind: "exact", date: pass.date, retrograde: pass.retrograde });
    else if (w.start <= today && today <= w.end && w.peak >= since && w.peak <= until) out.push({ window: w, kind: "peak", date: w.peak, retrograde: false });
  }
  return out
    .sort((a, b) => a.date.localeCompare(b.date) || Number(b.kind === "exact") - Number(a.kind === "exact") || Number(b.window.major) - Number(a.window.major))
    .slice(0, max);
}

/* ---------- Romance windows ---------- */

type Month = { start: Date; strength: 0 | 2 | 3 };

export interface NextWindow {
  /** The first month of the range is inside it. */
  open: boolean;
  /** The first and last months of the run (each the first day of its month). */
  from: Date;
  to: Date;
  /** 3 when all three techniques agree in at least one month of the run. */
  strength: 2 | 3;
  /** Still running in the last month looked at. */
  beyond: boolean;
}

/** The first run of window months in a timeline that starts with the current month. */
export function nextRomance(months: Month[]): NextWindow | null {
  const i = months.findIndex((m) => m.strength > 0);
  if (i < 0) return null;
  let j = i;
  let strength: 2 | 3 = months[i]!.strength === 3 ? 3 : 2;
  while (j + 1 < months.length && months[j + 1]!.strength > 0) {
    j++;
    if (months[j]!.strength === 3) strength = 3;
  }
  return { open: i === 0, from: months[i]!.start, to: months[j]!.start, strength, beyond: j === months.length - 1 };
}

/** The first run of months in which two timelines over the same range both have a window. */
export function nextShared(a: Month[], b: Month[]): { open: boolean; from: Date; to: Date } | null {
  const both = (k: number) => k < a.length && k < b.length && a[k]!.strength > 0 && b[k]!.strength > 0;
  let i = 0;
  while (i < a.length && !both(i)) i++;
  if (!both(i)) return null;
  let j = i;
  while (both(j + 1)) j++;
  return { open: i === 0, from: a[i]!.start, to: a[j]!.start };
}

/* ---------- Everyone compared ---------- */

/** The six areas in the order of the person page, with the short names used as column headings. */
export const AREA_COLUMNS: { id: AreaId; label: string }[] = [
  { id: "identity", label: "Core Harmony" },
  { id: "emotional", label: "Emotional" },
  { id: "love", label: "Love Language" },
  { id: "intellectual", label: "Intellectual" },
  { id: "physical", label: "Physical" },
  { id: "lasting", label: "Staying Power" },
];

export type Column = "overall" | AreaId;
export const COLUMNS: Column[] = ["overall", ...AREA_COLUMNS.map((a) => a.id)];

export interface ScoreRow {
  id: string;
  name: string;
  status: Status;
  overall: number;
  /** Null where the area could not be worked out (nothing to compare without a birth time). */
  areas: Record<AreaId, number | null>;
}

export function scoreRow(person: { id: string; name: string; kind: PersonKind; status?: Status | null }, scores: Scores): ScoreRow {
  // Staying Power is low by design when there are no contacts; any other area with nothing to weigh was not computed.
  const areas = Object.fromEntries(scores.areas.map((a) => [a.id, a.factors.length === 0 && a.id !== "lasting" ? null : a.score])) as Record<AreaId, number | null>;
  return { id: person.id, name: person.name, status: statusOf(person), overall: scores.overall, areas };
}

export const valueOf = (row: Pick<ScoreRow, "overall" | "areas">, col: Column) => (col === "overall" ? row.overall : row.areas[col]);

const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((t, x) => t + x, 0) / xs.length) : null);

/** The mean of each column over some rows, rounded. Null with no rows. */
export function averages(rows: ScoreRow[]): { count: number; overall: number; areas: Record<AreaId, number | null> } | null {
  if (!rows.length) return null;
  const areas = Object.fromEntries(AREA_COLUMNS.map((a) => [a.id, mean(rows.map((r) => r.areas[a.id]).filter((x): x is number => x !== null))])) as Record<AreaId, number | null>;
  return { count: rows.length, overall: mean(rows.map((r) => r.overall))!, areas };
}

/** The highest and lowest value in each column. Null where there are fewer than two values or they are all the same. */
export function extremes(rows: ScoreRow[]): Record<Column, { max: number; min: number } | null> {
  return Object.fromEntries(
    COLUMNS.map((col) => {
      const xs = rows.map((r) => valueOf(r, col)).filter((x): x is number => x !== null);
      const max = Math.max(...xs), min = Math.min(...xs);
      return [col, xs.length < 2 || max === min ? null : { max, min }];
    }),
  ) as Record<Column, { max: number; min: number } | null>;
}

export type SortKey = "name" | "status" | Column;
export const SORT_KEYS: SortKey[] = ["name", "status", ...COLUMNS];
const STATUS_ORDER: Record<Status, number> = { current: 0, new: 1, past: 2 };

/** Numbers sort highest first unless `ascending`; names and statuses the other way round. Missing values go last. */
export function sortRows(rows: ScoreRow[], key: SortKey, ascending = key === "name" || key === "status"): ScoreRow[] {
  const sign = ascending ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === "name") return sign * a.name.localeCompare(b.name);
    if (key === "status") return sign * (STATUS_ORDER[a.status] - STATUS_ORDER[b.status]) || b.overall - a.overall;
    const x = valueOf(a, key), y = valueOf(b, key);
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return sign * (x - y) || a.name.localeCompare(b.name);
  });
}

/**
 * Two to four plain sentences about the table: what repeats across past partners, and how one
 * person (the current partner) sits against them. With `areas` false only the overall score is
 * spoken about, for members who cannot see the six areas.
 */
export function compareNotes(rows: ScoreRow[], opts: { partnerId?: string | null; areas: boolean }): string[] {
  const past = rows.filter((r) => r.status === "past");
  const partner = rows.find((r) => r.id === opts.partnerId) ?? null;
  const avg = averages(past);
  const notes: string[] = [];
  const n = past.length;

  if (n < 2) notes.push(n === 0 ? "No past partners are saved yet, so there is nothing to read the others against." : "With one past partner there is one comparison and no pattern yet. Add at least two to see which areas repeat.");

  if (opts.areas && avg && n >= 2) {
    const ranked = AREA_COLUMNS.map((a) => ({ ...a, avg: avg.areas[a.id] })).filter((a): a is { id: AreaId; label: string; avg: number } => a.avg !== null).sort((a, b) => b.avg - a.avg);
    const hi = ranked[0], lo = ranked[ranked.length - 1];
    if (hi && lo && hi.avg !== lo.avg) notes.push(`Across your ${n} past partners, ${hi.label} is highest on average (${hi.avg}) and ${lo.label} is lowest (${lo.avg}).`);

    // How often one area was a partner's own highest or lowest: an average can hide one extreme person.
    const tally = (pick: (xs: number[]) => number) => {
      const counts = AREA_COLUMNS.map((a) => ({ ...a, count: 0 }));
      for (const r of past) {
        const xs = AREA_COLUMNS.map((a) => r.areas[a.id]).filter((x): x is number => x !== null);
        if (xs.length < 2 || Math.max(...xs) === Math.min(...xs)) continue;
        const target = pick(xs);
        for (const c of counts) if (r.areas[c.id] === target) c.count++;
      }
      const best = counts.sort((a, b) => b.count - a.count)[0]!;
      return best.count >= 2 && best.count * 2 >= n ? best : null;
    };
    const top = tally((xs) => Math.max(...xs)), bottom = tally((xs) => Math.min(...xs));
    const said = (c: { label: string; count: number }, word: string) => `${c.label} was the ${word} of the six areas with ${c.count} of the ${n}`;
    if (top && bottom) notes.push(`${said(top, "highest")}, and ${said(bottom, "lowest")}.`);
    else if (top) notes.push(`${said(top, "highest")}. No one area was lowest with most of them.`);
    else if (bottom) notes.push(`${said(bottom, "lowest")}. No one area was highest with most of them.`);
    else notes.push("No one area was the highest or the lowest with most of them, so the pattern is in the averages more than in any single area.");
  }

  if (partner && partner.status !== "past" && avg) {
    const against = n === 1 ? past[0]!.name : `the average of your ${n} past partners`;
    const gap = partner.overall - avg.overall;
    notes.push(gap === 0 ? `${partner.name}’s overall score is ${partner.overall}, the same as ${against}.` : `${partner.name}’s overall score is ${partner.overall}, ${Math.abs(gap)} ${Math.abs(gap) === 1 ? "point" : "points"} ${gap > 0 ? "above" : "below"} ${against} (${avg.overall}).`);
    if (opts.areas) {
      const gaps = AREA_COLUMNS.map((a) => ({ ...a, mine: partner.areas[a.id], theirs: avg.areas[a.id] }))
        .filter((a): a is { id: AreaId; label: string; mine: number; theirs: number } => a.mine !== null && a.theirs !== null)
        .sort((a, b) => Math.abs(b.mine - b.theirs) - Math.abs(a.mine - a.theirs));
      const widest = gaps[0];
      if (widest && widest.mine !== widest.theirs) notes.push(`The widest gap is in ${widest.label}: ${widest.mine} with ${partner.name} against ${widest.theirs}, ${Math.abs(widest.mine - widest.theirs)} ${widest.mine > widest.theirs ? "higher" : "lower"}.`);
    }
  }
  if ((!partner || partner.status === "past") && n >= 1) notes.push(`Nobody current or new is saved, so the table shows your past only. Add someone to read them against ${n === 1 ? past[0]!.name : `these ${n}`}.`);
  return notes;
}
