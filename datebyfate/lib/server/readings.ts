import "server-only";
import { cache } from "react";
import type { Chart } from "@/lib/astro/types";
import { SIGNS, signIndex } from "@/lib/astro/zodiac";
import type { Person } from "@/lib/people";
import { patternAcross, plainFacts, type ExPattern } from "@/lib/reading/exes";
import { eclipticToRA, midpoint } from "@/lib/astro/spherical";
import { chartFor } from "./charts";
import { ensureOverrides } from "./overrides";
import { housesFromRamc } from "./swiss";
import { listPeople } from "./people";
import { referenceSignatures, seeded } from "./reference";
import { houseRuler } from "@/lib/reading/transit-condition";
import { transitWindows, type Target } from "./timing";

export interface Context {
  self: (Person & { chart: Chart }) | null;
  exes: (Person & { chart: Chart })[];
  matches: (Person & { chart: Chart })[];
}

/** Everyone a member has saved, with charts. Cached per request. */
export const loadContext = cache(async (userId: string): Promise<Context> => {
  // The owner's edits to the reading library, applied before any reading is built. Never throws.
  await ensureOverrides();
  const people = (await listPeople(userId)).map((p) => ({ ...p, chart: chartFor(p.birth, p.moonChoice) }));
  return { self: people.find((p) => p.kind === "self") ?? null, exes: people.filter((p) => p.kind === "ex"), matches: people.filter((p) => p.kind === "match") };
});

/** The pattern across a member's past partners (needs at least two). */
export function exPattern(userId: string, ctx: Context): (ExPattern & { facts: string[] }) | null {
  if (!ctx.self || ctx.exes.length < 2) return null;
  const years = ctx.exes.map((e) => Number(e.birth.date.slice(0, 4)));
  const random = seeded(userId);
  const reference = referenceSignatures(ctx.self.chart, Math.min(...years) - 2, Math.max(...years) + 2, random);
  const pattern = patternAcross(ctx.self.chart, ctx.exes.map((e) => ({ name: e.name, chart: e.chart, hasTime: !!e.birth.time })), reference, random);
  const facts = plainFacts(ctx.self.birth.date, ctx.exes.map((e) => ({ ...e, birthDate: e.birth.date })));
  return { ...pattern, facts };
}

/** The points in your chart that relationship timing is read from. */
export function relationshipTargets(chart: Chart): Target[] {
  const out: Target[] = [{ id: "sun", lon: chart.bodies.sun.lon }, { id: "venus", lon: chart.bodies.venus.lon }];
  if (chart.houses) {
    out.push({ id: "axis", lon: chart.houses.asc });
    out.push({ id: "moon", lon: chart.bodies.moon.lon });
    // The ruler of the 7th house is our own addition: Forrest does not use house rulers as targets.
    const ruler = SIGNS[signIndex(chart.houses.asc + 180)]!.ruler;
    if (!["venus", "sun", "moon", "mars"].includes(ruler)) out.push({ id: "ruler", lon: chart.bodies[ruler].lon });
    // The traditional ruler of the natal Placidus 5th-house cusp (romance and play). It is left out when that planet is already a target, so no period is listed twice.
    const ruler5 = houseRuler(chart, 5);
    if (ruler5 && !["venus", "sun", "moon", "mars"].includes(ruler5) && ruler5 !== ruler) out.push({ id: "ruler5", lon: chart.bodies[ruler5].lon });
  }
  out.push({ id: "mars", lon: chart.bodies.mars.lon });
  return out;
}

/**
 * The member's own periods for the coming year. With the calendar date of birth each period is
 * also read through the birth chart (the planet's natal condition, sect and profection year).
 */
export const ownTiming = (chart: Chart, birthDate?: string) => transitWindows(relationshipTargets(chart), undefined, undefined, birthDate ? { chart, birthDate } : undefined);

/**
 * Houses of the composite chart: cast from the midpoint of the two Midheavens, for the place the
 * couple first met (the Forrests, "Skymates, Volume Two"). When that place is not given, the mean
 * of the two birth latitudes stands in. Null unless both birth times are known.
 */
export function compositeHouses(a: Person & { chart: Chart }, b: Person & { chart: Chart }) {
  if (!a.chart.houses || !b.chart.houses) return null;
  const EPS = 23.44;
  const lat = b.met?.lat ?? a.met?.lat ?? (a.birth.lat + b.birth.lat) / 2;
  return { ...housesFromRamc(eclipticToRA(midpoint(a.chart.houses.mc, b.chart.houses.mc), EPS), lat, EPS), located: !!(b.met ?? a.met) };
}
