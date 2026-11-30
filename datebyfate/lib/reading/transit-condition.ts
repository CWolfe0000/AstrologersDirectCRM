import type { BodyId, Chart, PointId } from "@/lib/astro/types";
import { dignityOf, type DignityKind } from "@/lib/astro/dignity";
import { profectionAt } from "@/lib/astro/profection";
import { LUMINARY_ORBS, NATAL_ORBS, POINT_NAMES, SIGNS, aspectBetween, ordinal, signIndex, type AspectName } from "@/lib/astro/zodiac";
import { formatDate } from "@/lib/format";
import { conditionOf, pressing, type Condition } from "./context";

/**
 * A transit read through the chart it lands on. DateByFate's own method.
 *
 * A transiting planet brings its general meaning (lib/reading/forecast.ts) and also the condition
 * it has in the birth chart. So each transit of a slow planet to a natal point is given up to four
 * one-sentence lines, and a weight:
 *
 *  - `natal`: the planet's overall natal condition (`conditionOf`: dignity, sect and the aspects it
 *    carries, weighed together) and what that makes of the transit. A well-conditioned planet is a
 *    resource the person can draw on; a strained one brings its familiar difficulty. Overall
 *    condition leads, not detriment or fall alone. Uranus, Neptune and Pluto have no dignity and no
 *    sect, so theirs rests on their natal aspects.
 *  - `sky`: the planet's dignity in the sign it is passing through on the exact dates (Jupiter and
 *    Saturn only): the conditions of the time, as distinct from the person's own planet.
 *  - `familiar`: when the planet and the point it touches are already in aspect in the birth chart,
 *    the transit repeats a pattern the person was born with.
 *  - `yearLord`: when the planet is the lord of the annual profection year in force on the exact
 *    dates, its transits carry extra weight that year.
 *
 * The weight starts at 1, is multiplied by `YEAR_LORD_WEIGHT` in the planet's own year and by
 * `FAMILIAR_WEIGHT` when the transit repeats a natal aspect. The calendar orders by it and marks a
 * period Major from `MAJOR_WEIGHT` up; the timeline uses it only to break ties. It plays no part in
 * which months count as romance windows.
 *
 * Pure: the caller supplies the dates and the transiting planet's longitude on them.
 */

export interface TransitCondition {
  /** The planet's natal condition, as `conditionOf` gives it. */
  condition: Condition;
  natal: string;
  /** The natal condition in one short sentence, for places that list many transits (the Timeline). */
  brief: string;
  /** "" when the planet is not Jupiter or Saturn, or is peregrine in the sign it is passing through. */
  sky: string;
  /** "" when the planet and the point are not in aspect in the birth chart. */
  familiar: string;
  /** "" when the planet is not the lord of the year. */
  yearLord: string;
  weight: number;
}

export const YEAR_LORD_WEIGHT = 1.5;
export const FAMILIAR_WEIGHT = 1.25;
/** From this weight up a period is marked Major on the calendar: the planet's own year does it, a repeated natal aspect alone does not. */
export const MAJOR_WEIGHT = 1.5;
/**
 * Major is a threshold on significance after the boosts, not a label for the year ruler. A contact's
 * base significance is what it touches: the Sun, Moon or partnership axis count in full, other
 * relationship points count for less, and Jupiter's contacts count for less than the heavier planets'.
 * That base is multiplied by the transit's weight (year ruler, repeats a natal aspect) and the
 * period is Major at `MAJOR_SIGNIFICANCE` or more. So Saturn to the Moon is Major by itself; Saturn
 * to Venus becomes Major only when Saturn rules the year AND the transit repeats a natal aspect;
 * Jupiter to the Moon becomes Major in Jupiter's year. The year ruler has its own label.
 */
export const BASE_SIGNIFICANCE = { majorTarget: 1, otherTarget: 0.6, jupiterMajorTarget: 0.7, jupiterOtherTarget: 0.45 } as const;
export const MAJOR_SIGNIFICANCE = 1;
export function significance(planet: string, majorTarget: boolean, weight = 1): number {
  const base = planet === "jupiter" ? (majorTarget ? BASE_SIGNIFICANCE.jupiterMajorTarget : BASE_SIGNIFICANCE.jupiterOtherTarget) : majorTarget ? BASE_SIGNIFICANCE.majorTarget : BASE_SIGNIFICANCE.otherTarget;
  return base * weight;
}

/** What a well-conditioned natal planet lets a person do with its transit. Each follows "you can" or "{Name} can". */
export const AS_RESOURCE: Record<string, string> = {
  jupiter: "trust the opening this transit brings, take it at the right size and follow it through",
  saturn: "turn the pressure of this transit into a workable limit or a commitment that lasts",
  uranus: "make the change this transit asks for deliberately, and keep what is worth keeping",
  neptune: "stay open to what this transit softens and still tell what is real from what is wished for",
  pluto: "look straight at what this transit brings up, and be changed by it without needing to control it",
};
/** The familiar difficulty a strained natal planet brings to its transit. Each follows "its familiar difficulty:" or "it shows as". */
export const UNDER_STRAIN: Record<string, string> = {
  jupiter: "promising too much, counting on luck, or doubting an opening until it has passed",
  saturn: "carrying too much, expecting criticism, or waiting until overwhelmed before setting a limit",
  uranus: "restlessness, breaking off abruptly, or holding still until the change is forced",
  neptune: "drifting, seeing what is hoped for in place of what is there, or giving way to keep the peace",
  pluto: "holding on tightly, expecting the worst, or shutting down when a feeling gets strong",
};

/** The conditions of the time when Jupiter or Saturn is in each dignity by transit. Each follows "{Planet} makes this transit in {Sign}, the sign …:". */
export const SKY: Record<"jupiter" | "saturn", Record<Exclude<DignityKind, "peregrine">, string>> = {
  jupiter: {
    domicile: "the time is generous, the openings are real and confidence in them comes easily",
    exaltation: "the time favours growth through care, home and whatever gives a sense of safety",
    detriment: "the time scatters its openings among details and options, and one of them has to be chosen for it to count",
    fall: "the time is sparing, and its openings come with conditions and have to be earned",
  },
  saturn: {
    domicile: "clear limits are available, what is asked is plain and steady work counts",
    exaltation: "the time favours fair terms and commitments weighed with care",
    detriment: "the time makes limits feel personal, and it is harder to be firm without turning cold",
    fall: "the pressure is real, and circumstances push for quick action where patience and restraint are called for",
  },
};

const ASPECT_WORD: Record<AspectName, string> = { conjunction: "conjunct", opposition: "opposite", square: "square", trine: "trine", sextile: "sextile" };

/** The natal point behind a target id: "axis" is the Ascendant, "ruler" the ruler of the 7th house. Null for a point that is not in the birth chart. */
function natalPoint(chart: Chart, target: { id: string; lon: number }): { id: PointId; lon: number } | null {
  if (target.id === "axis" || target.id === "asc") return chart.houses ? { id: "asc", lon: chart.houses.asc } : null;
  if (target.id === "dsc") return chart.houses ? { id: "dsc", lon: chart.houses.asc + 180 } : null;
  if (target.id === "ruler") {
    if (!chart.houses) return null;
    const ruler = SIGNS[signIndex(chart.houses.asc + 180)]!.ruler as BodyId;
    return { id: ruler, lon: chart.bodies[ruler].lon };
  }
  if (target.id === "mc") return chart.houses ? { id: "mc", lon: chart.houses.mc } : null;
  if (target.id in chart.bodies && target.id !== "node") return { id: target.id as BodyId, lon: chart.bodies[target.id as BodyId].lon };
  return null;
}

export interface NatalAspect {
  point: PointId;
  aspect: AspectName;
  orb: number;
  /** "hard", "easy", or "joined" for a conjunction with an angle, which is neither. */
  kind: "hard" | "easy" | "joined";
}

/**
 * The aspect a planet makes in the birth chart to the point it is now transiting, by the natal
 * orbs (8°, 4° for a sextile; 10° and 6° with the Sun or Moon). The Ascendant stands for its whole
 * axis, so an opposition to it is given as a conjunction with the Descendant.
 */
export function natalAspect(chart: Chart, planet: BodyId, target: { id: string; lon: number }): NatalAspect | null {
  const point = natalPoint(chart, target);
  if (!point || point.id === planet) return null;
  // Without a birth time the Moon can be 6° either way: too loose for aspects.
  if (point.id === "moon" && !chart.houses) return null;
  const asp = aspectBetween(chart.bodies[planet].lon, point.lon, point.id === "sun" || point.id === "moon" ? LUMINARY_ORBS : NATAL_ORBS);
  if (!asp) return null;
  const angle = point.id === "asc" || point.id === "dsc" || point.id === "mc";
  if (target.id === "axis" && asp.name === "opposition") return { point: "dsc", aspect: "conjunction", orb: asp.orb, kind: "joined" };
  const kind = angle ? (asp.cls === "hard" ? "hard" : asp.cls === "flowing" ? "easy" : "joined") : pressing(point.id as BodyId, planet, asp.cls) ? "hard" : "easy";
  return { point: point.id, aspect: asp.name, orb: asp.orb, kind };
}

/**
 * One transit, read through the birth chart.
 *
 * @param planet       the transiting planet.
 * @param target       the natal point it touches: a planet, "asc", "dsc", "axis" (the Ascendant) or "ruler" (the ruler of the 7th).
 * @param opts.at      the dates the transit is exact (or its closest date when it is never exact), with the planet's longitude on each.
 * @param opts.birthDate the calendar date of birth, YYYY-MM-DD, for the profection year.
 * @param opts.name    the chart's owner by name; leave out for the member ("you").
 * @param opts.natal   the planet's `conditionOf`, when the caller already has it.
 */
export function transitCondition(chart: Chart, planet: BodyId, target: { id: string; lon: number }, opts: { at: { date: string; lon: number }[]; birthDate: string; name?: string | null; natal?: Condition }): TransitCondition {
  const name = opts.name || null;
  const who = name ?? "you", Who = name ?? "You", whose = name ? `${name}’s` : "your";
  const P = POINT_NAMES[planet];
  const condition = opts.natal ?? conditionOf(chart, planet, { name });

  const stem = condition.sentence.replace(/\.$/, "");
  const resource = AS_RESOURCE[planet], strain = UNDER_STRAIN[planet];
  const natal = !resource || !strain ? condition.sentence
    : condition.strong ? `${stem}: it is a resource here, and ${who} can ${resource}.`
      : condition.strained ? `${stem}: this transit can bring its familiar difficulty, ${strain}.`
        : `${stem}: at its best ${who} can ${resource}; under strain it shows as ${strain}.`;

  let sky = "";
  if (planet === "jupiter" || planet === "saturn")
    for (const at of opts.at) {
      const d = dignityOf(planet, at.lon);
      if (!d.kind || d.kind === "peregrine") continue;
      // Mercury alone can be in detriment and fall at once, so `kind` is the whole story here.
      sky = `${P} makes this transit ${d.phrase}: ${SKY[planet][d.kind]}.`;
      break;
    }

  let familiar = "", weight = 1;
  const born = natalAspect(chart, planet, target);
  if (born) {
    const what = `${P} ${ASPECT_WORD[born.aspect]} ${whose} ${POINT_NAMES[born.point]} (${born.orb.toFixed(1)}° from exact)`;
    familiar = born.kind === "hard" ? `${Who} ${name ? "was" : "were"} born with ${what}, a hard aspect: this transit brings that familiar pattern back into focus.`
      : born.kind === "easy" ? `${Who} ${name ? "was" : "were"} born with ${what}, an easy aspect: this transit brings that familiar pattern back into focus, and it is one that already works for ${who}.`
        : `${Who} ${name ? "was" : "were"} born with ${what}: this transit brings that familiar pattern back into focus.`;
    weight *= FAMILIAR_WEIGHT;
  }

  let yearLord = "";
  for (const at of opts.at) {
    const year = profectionAt(chart, opts.birthDate, at.date);
    if (year?.lord !== planet) continue;
    yearLord = `From ${formatDate(year.from)} to ${formatDate(year.to)} is ${P}’s year for ${who} by annual profection, the year of ${whose} ${ordinal(year.house)} house counted by sign from the Ascendant, so ${P}’s transits carry extra weight.`;
    weight *= YEAR_LORD_WEIGHT;
    break;
  }

  const subjectP = `${name ? `${name}’s` : "Your"} ${P}`;
  const brief = condition.strong ? `${subjectP} works well in ${whose} own chart, so it is a resource here.`
    : condition.strained ? `${subjectP} works under strain in ${whose} own chart, so this transit can bring its familiar difficulty.`
      : `${subjectP} works unevenly in ${whose} own chart: a resource at its best, a familiar difficulty under strain.`;
  return { condition, natal, brief, sky, familiar, yearLord, weight };
}

/** The lines that belong to one period, most significant first. The natal line is the same for every period of a planet, so it is shown once, apart. */
export const periodLines = (c: TransitCondition): string[] => [c.yearLord, c.familiar, c.sky].filter(Boolean);
/** The one line to show where there is room for one: the year lord, else the familiar pattern, else the natal condition. */
export const leadLine = (c: TransitCondition): string => c.yearLord || c.familiar || c.natal;

/** A reader of transits for one chart, which works out each planet's natal condition once. */
export function transitReader(chart: Chart, opts: { birthDate: string; name?: string | null }) {
  const natal = new Map<BodyId, Condition>();
  return (planet: BodyId, target: { id: string; lon: number }, at: { date: string; lon: number }[]): TransitCondition => {
    if (!natal.has(planet)) natal.set(planet, conditionOf(chart, planet, { name: opts.name || null }));
    return transitCondition(chart, planet, target, { at, birthDate: opts.birthDate, name: opts.name, natal: natal.get(planet) });
  };
}
