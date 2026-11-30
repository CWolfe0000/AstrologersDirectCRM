import type { BodyId, Chart, PointId } from "@/lib/astro/types";
import { dignityOf, type DignityKind } from "@/lib/astro/dignity";
import { ascendantStatus, profectionAt, type AscendantStatus, type Profection } from "@/lib/astro/profection";
import { LUMINARY_ORBS, NATAL_ORBS, POINT_NAMES, SIGNS, aspectBetween, ordinal, signIndex, signName, type AspectName } from "@/lib/astro/zodiac";
import { formatDate } from "@/lib/format";
import { conditionOf, pressing, type Condition } from "./context";
import { TARGET_AREA } from "./text";

/**
 * A transit read through the chart it lands on. DateByFate's own method.
 *
 * A transiting planet brings its general meaning (lib/reading/forecast.ts) and also the condition
 * it has in the birth chart. So each transit of a slow planet to a natal point is given up to five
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
 *  - `theme`: when the planet is not in aspect with the point it touches, but already has a
 *    conjunction, square or opposition to another personal point in the birth chart, the transit
 *    brings that natal theme forward through a different point.
 *
 * How prominently a period appears (its rank, and whether it is Major) is decided by `rankTransit`
 * from `TRANSIT_RANKING`, below. The `weight` here is older and smaller: it starts at 1, is
 * multiplied by `YEAR_LORD_WEIGHT` in the planet's own year and by `FAMILIAR_WEIGHT` when the
 * transit repeats a natal aspect, and only the timeline uses it, to break ties. It plays no part in
 * Major or in which months count as romance windows.
 *
 * Pure: the caller supplies the dates and the transiting planet's longitude on them.
 */

export interface TransitCondition {
  /** The planet's natal condition, as `conditionOf` gives it. */
  condition: Condition;
  natal: string;
  /**
   * One short line of natal context (12 to 20 words) for places that list many transits (the
   * Timeline): the planet by sign, what it can help with or what to watch for, and the pattern or
   * point this transit reaches. The fuller sentence is `natal`.
   */
  brief: string;
  /** "" when the planet is not Jupiter or Saturn, or is peregrine in the sign it is passing through. */
  sky: string;
  /** "" when the planet and the point are not in aspect in the birth chart. */
  familiar: string;
  /** "" unless the planet has a conjunction, square or opposition to another personal point in the birth chart (and `familiar` is ""). */
  theme: string;
  /** "" when the planet is not the lord of the year. */
  yearLord: string;
  /**
   * How the transit activates something the person was born with. "repeat": the same two points
   * in the same kind of aspect. "pattern": the same two points through a different aspect (natal
   * Saturn opposite the Moon, transiting Saturn square it). "theme": the planet has a natal
   * conjunction, square or opposition to another personal point, and reaches this one. Null: none.
   */
  natalLink: NatalLink | null;
  /** The label for that link: "Repeats Your Natal Aspect", "Activates Your Natal Moon–Saturn Pattern", "Activates Your Natal Moon–Neptune Theme"; "" without one. */
  natalLabel: string;
  /** The orb of the natal aspect behind the link, in degrees; null without one. Kept apart from the transit's own orb. */
  natalOrb: number | null;
  /** The natal aspect that establishes the theme, when `natalLink` is "theme". */
  themeAspect: NatalTheme | null;
  /** The profection year in force on each date read (each exact pass), and whether this planet rules it. A period that crosses a birthday has two. */
  profections: (Profection & { date: string; rules: boolean })[];
  /**
   * The profection evidence as label lines, one for each year the dates fall in: "Annual Profection · Whole Sign · Capricorn · 10th House · Year Ruler Saturn".
   * When the Ascendant is uncertain the one line says the profection was not used (`PROFECTION_UNCERTAIN`); without a birth time there is none.
   */
  profectionEvidence: string[];
  /** Whether the Ascendant can be relied on for the profection year: a birth time, and a rising degree not within a degree of a sign boundary. */
  ascendant: AscendantStatus;
  /** The natal point behind `natalLink` (the point the transiting planet is already in aspect with); null without a link. Support from a period by that planet would count the same evidence twice. */
  natalPoint: PointId | null;
  /** The timeline's tie-break only. Major and the calendar's order come from `rankTransit`. */
  weight: number;
}

export type NatalLink = "repeat" | "pattern" | "theme";

/** The evidence line when the rising sign is too close to a sign boundary for the annual profection to be used. */
export const PROFECTION_UNCERTAIN = "Annual Profection Not Used: The Rising Sign Is Too Close To A Sign Boundary To Be Sure";

export const YEAR_LORD_WEIGHT = 1.5;
export const FAMILIAR_WEIGHT = 1.25;
/**
 * How a transit period is ranked, and when it is marked Major. DateByFate's own numbers, kept in
 * one place so they can be tuned; change `version` whenever a number changes.
 *
 * A period is ranked on its own evidence first. Its contact score is
 *
 *     scale × point × aspect × closeness × planet
 *
 *  - `point`: what the transit touches. The Sun, the Moon and the Ascendant–Descendant axis count in
 *    full; Venus, Mars and the rulers of the 7th and 5th houses close behind. (The 5th-house ruler is
 *    the traditional ruler of the natal Placidus 5th-house cusp; see `relationshipTargets` in
 *    lib/server/readings.ts.) The `c-` ids are the points of a composite chart.
 *  - `aspect`: a conjunction counts most, then the square and the opposition, then the trine, then
 *    the sextile. An opposition to the Ascendant is a conjunction with the Descendant and is counted
 *    as one. Nothing here separates hard from easy: a supportive period can be Major.
 *  - closeness: 1 when the transit is exact at least once in the period. Otherwise
 *    1 − (closest approach ÷ the planet's orb), so a contact that only comes within 3° of a 3.5° orb
 *    keeps a seventh of its score and stays in the background.
 *  - `planet`: Saturn, Uranus, Neptune and Pluto in full; Jupiter a little less.
 *
 * Then the boosts, each a fixed number of points added to the contact score:
 *
 *  - natal theme activation, one of three, never more than one: `natalRepeat`, the transit repeats
 *    a natal aspect (the same two points in the same kind of aspect); `natalPattern`, the same two
 *    points are in aspect in the birth chart and the transit reaches the pattern through a
 *    different aspect; `natalTheme`, the planet already has a conjunction, square or opposition
 *    (within `themeOrb`) to another personal point in the birth chart, and now brings that theme
 *    forward through this one.
 *  - `support`: an independent contact that reinforces this one (`supportFor`). Another period, made
 *    by a different planet, whose peak falls within `supportWindowDays` of this period's peak
 *    (peak to peak), whose own contact score is `supportMinContact` or more (so one background
 *    contact cannot prop up another), and that touches the same natal target or a target in the
 *    same theme group (`themes`). Counted once, however many periods qualify. Jupiter or Saturn
 *    passing through the 5th or 7th house is no longer a boost: it is a background line on the card
 *    (`houseBackground` in lib/server/timing.ts) and does not change the rank.
 *  - `yearRuler`: the planet rules the profection year in force on the exact date. Added last. The
 *    Year Ruler label is shown whenever this is so, whether or not the period is Major.
 *
 * Major = the final score at or above `major`. The boosts are added, not multiplied, so they lift a
 * contact that is already close and cannot make a wide one Major: all three together are 35 points.
 *
 * No piece of evidence is counted twice. Each boost is given once however much there is behind it.
 * The natal boosts exclude one another. A planet never supports its own period, and when the natal
 * boost rests on the transiting planet's aspect to a natal planet X, X's own periods cannot support
 * it either. The year ruler is counted in the Year Ruler boost only, and only with a reliable
 * Ascendant (a birth time, and a rising degree not within a degree of a sign boundary): otherwise
 * there is no Year Ruler label and no boost, for any date.
 *
 * Theme groups (`themes`): targets that are one relationship theme for the support rule. Two periods
 * on the same target always count as the same theme.
 *   partnership  Venus, the Ascendant–Descendant axis (and its two ends), the ruler of the 7th house;
 *                in a composite chart the composite Venus and Ascendant
 *   safety       the Moon (composite Moon)
 *   pursuit      Mars
 *   identity     the Sun (composite Sun)
 *   romance      the ruler of the 5th house
 *   direction    the composite Midheaven
 * A target that is in no group is a theme of its own.
 *
 * What the starting numbers give (see tests/unit/transit-major.test.ts):
 *   Saturn square the Moon, exact                                90     Major
 *   the same, closest 3° of a 3.5° orb                           12.9   listed, not Major
 *   Neptune square Venus, exact                                  76.5   not Major
 *   the same, natal Moon opposite Neptune                        86.5   Major
 *   Jupiter conjunct the Descendant, exact                       75     not Major
 *   the same with supporting evidence                            83     Major
 *   the same in Jupiter's year                                   90     Major, Year Ruler
 *   Jupiter sextile Mars, exact                                  35.1   not Major
 *   Saturn trine Venus, exact, year ruler, repeats a natal one   90.8   Major
 */
export const TRANSIT_RANKING = {
  version: "2026-11-30.2",
  scale: 100,
  point: { sun: 1, moon: 1, axis: 1, asc: 1, dsc: 1, venus: 0.85, mars: 0.85, ruler: 0.85, ruler5: 0.85, "c-sun": 1, "c-moon": 1, "c-asc": 1, "c-mc": 1, "c-venus": 0.85, other: 0.6 } as Record<string, number>,
  aspect: { conjunction: 1, opposition: 0.9, square: 0.9, trine: 0.75, sextile: 0.55 } as Record<AspectName, number>,
  planet: { saturn: 1, uranus: 1, neptune: 1, pluto: 1, jupiter: 0.75, other: 0.75 } as Record<string, number>,
  boosts: { natalRepeat: 12, natalPattern: 12, natalTheme: 10, support: 8, yearRuler: 15 },
  /** The widest natal conjunction, square or opposition that establishes a theme, in degrees. */
  themeOrb: 5,
  /** The least contact score another period needs to count as supporting evidence. */
  supportMinContact: 50,
  /** How near another period's peak must be to this one's, in days, peak to peak, to count as supporting evidence. */
  supportWindowDays: 7,
  /** Target ids grouped into relationship themes: see the note above. */
  themes: {
    partnership: ["venus", "axis", "asc", "dsc", "ruler", "c-venus", "c-asc"],
    safety: ["moon", "c-moon"],
    pursuit: ["mars"],
    identity: ["sun", "c-sun"],
    romance: ["ruler5"],
    direction: ["c-mc"],
  } as Record<string, string[]>,
  /** The threshold: a period is Major at this score or more. */
  major: 80,
} as const;

/** The evidence one transit period is ranked on. Pure data: no chart and no ephemeris. */
export interface TransitEvidence {
  /** The transiting planet. */
  planet: string;
  /** The id of the point it touches: a key of `TRANSIT_RANKING.point`. */
  target: string;
  aspect: AspectName;
  /** The transit is exact at least once in the period. */
  exact: boolean;
  /** The closest it gets in the period, in degrees from exact. */
  closest: number;
  /** The orb the planet is given by transit. */
  orb: number;
  /** How it activates something natal, if it does: see `TransitCondition.natalLink`. */
  natal?: NatalLink | null;
  /** The label for that link, e.g. "Activates Your Natal Moon–Saturn Pattern". Defaults by `natal`. */
  natalLabel?: string;
  /** The orb of the natal aspect behind the link, in degrees. */
  natalOrb?: number | null;
  /** Other relationship evidence at the peak, one short note for each piece. Any at all earns the boost, once. */
  support?: string[];
  /** The planet rules the profection year on the exact date. */
  yearRuler?: boolean;
  /** The profection evidence behind that, e.g. "Annual Profection · Whole Sign · Capricorn · 10th House · Year Ruler Saturn". */
  yearNote?: string;
  /** The point as it is said in a sentence, e.g. "your Moon". Defaults by `target`. */
  touches?: string;
}

/** The theme group a target belongs to, or the target itself when it is in none. */
export function themeOf(target: string): string {
  for (const [theme, ids] of Object.entries(TRANSIT_RANKING.themes)) if (ids.includes(target)) return theme;
  return target;
}

/** What `supportFor` needs to know of a period: who makes it, what it touches, the day it peaks and its own contact score. */
export interface SupportPeriod {
  planet: string;
  target: string;
  /** YYYY-MM-DD */
  peak: string;
  /** `contactScore` of the period. */
  contact: number;
  /** How the period is said in a note, e.g. "Saturn square your Venus". */
  label?: string;
}

/**
 * The independent contacts that support a period, one short note for each. Another period supports
 * this one when all of these hold:
 *  - a different planet (a planet never supports itself), and not the natal planet this period's own
 *    natal boost rests on (`natalPoint`): that is the same evidence again;
 *  - its peak is within `supportWindowDays` of this one's, peak to peak;
 *  - it touches the same natal target, or a target in the same theme group (`themeOf`);
 *  - its own contact score is `supportMinContact` or more.
 * An empty list means no boost; any number of notes earns it once.
 */
export function supportFor(period: Pick<SupportPeriod, "planet" | "target" | "peak"> & { natalPoint?: string | null }, others: SupportPeriod[]): string[] {
  const R = TRANSIT_RANKING, DAY = 86_400_000;
  const theme = themeOf(period.target);
  const notes: string[] = [];
  for (const o of others) {
    if (o.planet === period.planet || o.planet === period.natalPoint) continue;
    if (o.target !== period.target && themeOf(o.target) !== theme) continue;
    if (o.contact < R.supportMinContact) continue;
    const gap = Math.round((Date.parse(o.peak) - Date.parse(period.peak)) / DAY);
    if (Math.abs(gap) > R.supportWindowDays) continue;
    const when = gap === 0 ? "peaks the same day" : `peaks ${Math.abs(gap)} ${Math.abs(gap) === 1 ? "day" : "days"} ${gap < 0 ? "earlier" : "later"}`;
    notes.push(`${o.label ?? `${POINT_NAMES[o.planet as BodyId] ?? o.planet} to ${o.target}`} ${when}`);
  }
  return notes;
}

export interface RankPart {
  /** "Contact", the natal label ("Repeats Your Natal Aspect", "Activates Your Natal Moon–Saturn Pattern", …), "Supporting Evidence" or "Year Ruler". */
  label: string;
  /** The points this part adds to the score. */
  value: number;
  /** The part as a clause of the one-sentence reason, e.g. "an exact square to your Moon". */
  why: string;
  /** What the part rests on, for the log. */
  note?: string;
}

export interface TransitRank {
  /** The final score: the parts added up. */
  score: number;
  major: boolean;
  /** The contact score alone, before any boost. */
  contact: number;
  /** The transit's own orb at its closest (0 with an exact pass) and the orb of the natal aspect behind a natal boost, kept apart. */
  orbs: { transit: number; natal: number | null };
  /** The four factors the contact score is the product of (times `scale`). */
  factors: { point: number; aspect: number; closeness: number; planet: number };
  /** Every part that adds to the score, largest first. They sum to `score`. */
  parts: RankPart[];
  /** One sentence saying why the period is Major, from its two or three largest parts; "" when it is not. */
  why: string;
  /** The `TRANSIT_RANKING.version` the rank was worked out with. */
  version: string;
}

const round = (n: number) => Math.round(n * 100) / 100;
const TOUCHES: Record<string, string> = { sun: "your Sun", moon: "your Moon", venus: "your Venus", mars: "your Mars", axis: "your Ascendant–Descendant axis", asc: "your Ascendant", dsc: "your Descendant", ruler: "the ruler of your 7th house", ruler5: "the ruler of your 5th house" };
const ASPECT_TO: Record<AspectName, string> = { conjunction: "conjunction with", opposition: "opposition to", square: "square to", trine: "trine to", sextile: "sextile to" };

/** How close a period gets, from 0 to 1: 1 with an exact pass, otherwise scaled by its closest approach against the planet's orb. */
export const closenessOf = (e: Pick<TransitEvidence, "exact" | "closest" | "orb">): number => (e.exact ? 1 : Math.max(0, Math.min(1, 1 - e.closest / e.orb)));

/** A period's score on the contact alone: the point, the aspect, how close it gets and the planet. */
export function contactScore(e: Pick<TransitEvidence, "planet" | "target" | "aspect" | "exact" | "closest" | "orb">): number {
  const R = TRANSIT_RANKING;
  return round(R.scale * (R.point[e.target] ?? R.point.other!) * R.aspect[e.aspect] * closenessOf(e) * (R.planet[e.planet] ?? R.planet.other!));
}

/**
 * Rank one transit period on its evidence. The contact comes first, then the boosts for a natal
 * theme and for supporting evidence, then the Year Ruler boost. See `TRANSIT_RANKING`.
 */
export function rankTransit(e: TransitEvidence): TransitRank {
  const R = TRANSIT_RANKING, B = R.boosts;
  const factors = { point: R.point[e.target] ?? R.point.other!, aspect: R.aspect[e.aspect], closeness: closenessOf(e), planet: R.planet[e.planet] ?? R.planet.other! };
  const contact = contactScore(e);
  const orbs = { transit: e.exact ? 0 : e.closest, natal: e.natal ? e.natalOrb ?? null : null };
  const touches = e.touches ?? TOUCHES[e.target] ?? "this point";
  const P = POINT_NAMES[e.planet as BodyId] ?? e.planet;
  const parts: RankPart[] = [{
    label: "Contact",
    value: contact,
    why: e.exact ? `an exact ${ASPECT_TO[e.aspect]} ${touches}` : `${e.aspect === "opposition" ? "an" : "a"} ${ASPECT_TO[e.aspect]} ${touches} that comes within ${e.closest.toFixed(1)}° of exact`,
    note: `point ${factors.point} × aspect ${factors.aspect} × closeness ${round(factors.closeness)} × planet ${factors.planet}; transit orb ${orbs.transit.toFixed(1)}° at its closest`,
  }];
  const natalNote = orbs.natal === null ? undefined : `natal orb ${orbs.natal.toFixed(1)}°; transit orb ${orbs.transit.toFixed(1)}° at its closest`;
  if (e.natal === "repeat") parts.push({ label: e.natalLabel || "Repeats Your Natal Aspect", value: B.natalRepeat, why: "it repeats an aspect you were born with", note: natalNote });
  else if (e.natal === "pattern") parts.push({ label: e.natalLabel || "Activates Your Natal Pattern", value: B.natalPattern, why: "it activates a pattern you were born with", note: natalNote });
  else if (e.natal === "theme") parts.push({ label: e.natalLabel || "Activates Your Natal Theme", value: B.natalTheme, why: "it brings a theme from your birth chart forward", note: natalNote });
  if (e.support?.length) parts.push({ label: "Supporting Evidence", value: B.support, why: "other relationship timing supports it", note: e.support.join("; ") });
  if (e.yearRuler) parts.push({ label: "Year Ruler", value: B.yearRuler, why: `${P} rules your year`, note: e.yearNote });
  // A stable sort: parts of equal value stay in the order above.
  parts.sort((a, b) => b.value - a.value);
  const score = round(parts.reduce((t, p) => t + p.value, 0));
  const major = score >= R.major;
  const top = parts.slice(0, 3).map((p) => p.why);
  const why = !major ? "" : `Major: ${top.length === 1 ? top[0] : `${top.slice(0, -1).join(", ")}, and ${top[top.length - 1]}`}.`;
  return { score, major, contact, orbs, factors, parts, why, version: R.version };
}

export interface NatalTheme {
  /** The personal point the planet aspects in the birth chart. */
  point: BodyId;
  aspect: "conjunction" | "square" | "opposition";
  orb: number;
}

/**
 * The natal aspect that gives a transiting planet a standing theme in this chart: its tightest
 * conjunction, square or opposition (within `TRANSIT_RANKING.themeOrb`) to a personal point other
 * than the one it is now touching. The personal points are the Sun, the Moon, Venus, Mars and,
 * with a birth time, the ruler of the chart and the ruler of the 7th house. A natal aspect to the
 * point being touched is not a theme here: that is `natalAspect`, a repeat.
 */
export function natalTheme(chart: Chart, planet: BodyId, target: { id: string; lon: number }): NatalTheme | null {
  const touched = natalPoint(chart, target)?.id;
  const points = new Set<BodyId>(["sun", "venus", "mars"]);
  if (chart.houses) {
    // Without a birth time the Moon can be 6° either way: too loose for aspects.
    points.add("moon");
    points.add(SIGNS[signIndex(chart.houses.asc)]!.ruler as BodyId);
    points.add(SIGNS[signIndex(chart.houses.asc + 180)]!.ruler as BodyId);
  }
  const T = TRANSIT_RANKING.themeOrb;
  const orbs = { conjunction: T, opposition: T, square: T, trine: -1, sextile: -1 };
  let best: NatalTheme | null = null;
  for (const point of points) {
    if (point === planet || point === touched) continue;
    const asp = aspectBetween(chart.bodies[planet].lon, chart.bodies[point].lon, orbs);
    if (asp && (!best || asp.orb < best.orb)) best = { point, aspect: asp.name as NatalTheme["aspect"], orb: asp.orb };
  }
  return best;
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

/** What a well-conditioned natal planet helps with, in three or four words, for the one-line `brief`. Each follows "can help you". */
export const BRIEF_HELP: Record<string, string> = { jupiter: "trust a real opening", saturn: "set clearer limits", uranus: "choose change deliberately", neptune: "stay open yet clear-eyed", pluto: "face what surfaces honestly" };
/** What to watch for when it is strained, in two or three words. Each follows "watch for" or "tip into". */
export const BRIEF_WATCH: Record<string, string> = { jupiter: "promising too much", saturn: "carrying too much", uranus: "breaking off abruptly", neptune: "wishful seeing", pluto: "holding on tightly" };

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

/** The traditional ruler of the sign on the cusp of a house (the Placidus cusps of the birth chart). Null without a birth time. */
export function houseRuler(chart: Chart, house: number): BodyId | null {
  const cusp = chart.houses?.cusps[house - 1];
  return cusp === undefined ? null : (SIGNS[signIndex(cusp)]!.ruler as BodyId);
}

/** The natal point behind a target id: "axis" is the Ascendant, "ruler" the ruler of the 7th house, "ruler5" the ruler of the 5th. Null for a point that is not in the birth chart. */
function natalPoint(chart: Chart, target: { id: string; lon: number }): { id: PointId; lon: number } | null {
  if (target.id === "axis" || target.id === "asc") return chart.houses ? { id: "asc", lon: chart.houses.asc } : null;
  if (target.id === "dsc") return chart.houses ? { id: "dsc", lon: chart.houses.asc + 180 } : null;
  if (target.id === "ruler") {
    if (!chart.houses) return null;
    const ruler = SIGNS[signIndex(chart.houses.asc + 180)]!.ruler as BodyId;
    return { id: ruler, lon: chart.bodies[ruler].lon };
  }
  if (target.id === "ruler5") {
    const ruler = houseRuler(chart, 5);
    return ruler ? { id: ruler, lon: chart.bodies[ruler].lon } : null;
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
 * @param target       the natal point it touches: a planet, "asc", "dsc", "axis" (the Ascendant), "ruler" (the ruler of the 7th) or "ruler5" (the ruler of the 5th).
 * @param opts.at      the dates the transit is exact (or its closest date when it is never exact), with the planet's longitude on each.
 * @param opts.aspect   the aspect the transit makes to the target; with it a natal aspect of the same kind is a repeat, without it (or of another kind) a pattern.
 * @param opts.birthDate the calendar date of birth, YYYY-MM-DD, for the profection year.
 * @param opts.name    the chart's owner by name; leave out for the member ("you").
 * @param opts.natal   the planet's `conditionOf`, when the caller already has it.
 */
export function transitCondition(chart: Chart, planet: BodyId, target: { id: string; lon: number }, opts: { at: { date: string; lon: number }[]; birthDate: string; name?: string | null; natal?: Condition; aspect?: AspectName }): TransitCondition {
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
  // The natal aspect as it stands to the target itself: an opposition to the Ascendant is given above as a conjunction with the Descendant.
  const bornAspect = born && (target.id === "axis" && born.point === "dsc" ? "opposition" : born.aspect);

  // A natal theme brought forward through another point. A repeat of the same pair says more, so it comes first.
  let theme = "";
  const themeAspect = born ? null : natalTheme(chart, planet, target);
  if (themeAspect) {
    const verb = themeAspect.aspect === "opposition" ? "already opposes" : themeAspect.aspect === "square" ? "already squares" : "is already conjunct";
    const point = natalPoint(chart, target);
    // Which point it reaches and why that point matters in this chart: its role here when it has one, else what it stands for.
    const role = !point || !chart.houses || target.id === "axis" || target.id === "ruler" || target.id === "ruler5" ? ""
      : point.id === SIGNS[signIndex(chart.houses.asc + 180)]!.ruler ? `the ruler of ${whose} 7th house`
        : point.id === SIGNS[signIndex(chart.houses.asc)]!.ruler ? `the ruler of ${whose} chart` : "";
    const meaning = role || (TARGET_AREA[target.id]?.split(", ")[1] ?? "").replace(/\byour\b/g, whose).replace(/\byou\b/g, who);
    const reached = target.id === "axis" ? `${whose} Ascendant–Descendant axis`
      : !point ? "this point"
        : point.id === "sun" || point.id === "moon" ? `${whose} ${POINT_NAMES[point.id]}` : POINT_NAMES[point.id];
    theme = `${P} ${verb} ${whose} ${POINT_NAMES[themeAspect.point]} in ${name ? "the" : "your"} birth chart (${themeAspect.orb.toFixed(1)}° from exact), so this period brings that theme forward through ${reached}${meaning ? `, ${meaning}` : ""}.`;
  }

  // The profection year on each date read. A period that crosses a birthday is exact in two years: each pass has its own ruler.
  const profections: TransitCondition["profections"] = [];
  for (const at of opts.at) {
    const year = profectionAt(chart, opts.birthDate, at.date);
    if (year) profections.push({ ...year, date: at.date, rules: year.lord === planet });
  }
  const years = profections.filter((y, i) => profections.findIndex((x) => x.from === y.from) === i);
  const ascendant = ascendantStatus(chart);
  const profectionEvidence = ascendant === "uncertain" ? [PROFECTION_UNCERTAIN] : years.map((y) => `${years.length > 1 ? `${formatDate(y.from)} To ${formatDate(y.to)} · ` : ""}Annual Profection · Whole Sign · ${y.sign} · ${ordinal(y.house)} House · Year Ruler ${POINT_NAMES[y.lord]}`);

  let yearLord = "";
  for (const at of opts.at) {
    const year = profectionAt(chart, opts.birthDate, at.date);
    if (year?.lord !== planet) continue;
    yearLord = `From ${formatDate(year.from)} to ${formatDate(year.to)} is ${P}’s year for ${who} by annual profection, the year of ${whose} ${ordinal(year.house)} house counted by sign from the Ascendant, so ${P}’s transits carry extra weight.`;
    weight *= YEAR_LORD_WEIGHT;
    break;
  }

  // One line for a list: the planet by sign, what it helps with or what to watch for, and what this transit reaches.
  const mine = `${name ? `${name}’s` : "Your"} ${signName(chart.bodies[planet].lon)} ${P}`;
  const help = BRIEF_HELP[planet], watch = BRIEF_WATCH[planet];
  const pair = born ? `${POINT_NAMES[born.point]}–${P}` : themeAspect ? `${POINT_NAMES[themeAspect.point]}–${P}` : "";
  const point = natalPoint(chart, target);
  const short = target.id === "axis" ? `${whose} Ascendant–Descendant axis` : point ? `${whose} ${POINT_NAMES[point.id]}` : "this point";
  const reaches = born ? `brings a familiar ${born.kind === "hard" ? "pressure" : "pattern"} into focus` : themeAspect ? `brings ${whose} ${pair} theme forward` : `reaches ${short}`;
  const brief = !help || !watch ? condition.sentence
    : condition.strong ? `${mine} can help ${who} ${help} as this transit ${reaches}.`
      : condition.strained ? `${mine} works under strain: watch for ${watch} as this transit ${reaches}.`
        : `${mine} can help ${who} ${help}, or tip into ${watch}, ${born ? "in this familiar pattern" : themeAspect ? `in ${whose} ${pair} theme` : `at ${short}`}.`;
  const natalLink: NatalLink | null = born ? (opts.aspect && opts.aspect === bornAspect ? "repeat" : "pattern") : themeAspect ? "theme" : null;
  const Owner = name ? `${name}’s` : "Your";
  const natalLabel = natalLink === "repeat" ? `Repeats ${Owner} Natal Aspect` : natalLink === "pattern" ? `Activates ${Owner} Natal ${pair} Pattern` : natalLink === "theme" ? `Activates ${Owner} Natal ${pair} Theme` : "";
  return { condition, natal, brief, sky, familiar, theme, yearLord, natalLink, natalLabel, natalOrb: born?.orb ?? themeAspect?.orb ?? null, themeAspect, profections, profectionEvidence, ascendant, natalPoint: born?.point ?? themeAspect?.point ?? null, weight };
}

/** The lines that belong to one period, most significant first. The natal line is the same for every period of a planet, so it is shown once, apart. */
export const periodLines = (c: TransitCondition): string[] => [c.yearLord, c.familiar, c.theme, c.sky].filter(Boolean);
/** The one line to show where there is room for one: the year lord, else the familiar pattern, else the natal theme, else the natal condition. */
export const leadLine = (c: TransitCondition): string => c.yearLord || c.familiar || c.theme || c.natal;

/** A reader of transits for one chart, which works out each planet's natal condition once. */
export function transitReader(chart: Chart, opts: { birthDate: string; name?: string | null }) {
  const natal = new Map<BodyId, Condition>();
  return (planet: BodyId, target: { id: string; lon: number }, at: { date: string; lon: number }[], aspect?: AspectName): TransitCondition => {
    if (!natal.has(planet)) natal.set(planet, conditionOf(chart, planet, { name: opts.name || null }));
    return transitCondition(chart, planet, target, { at, birthDate: opts.birthDate, name: opts.name, natal: natal.get(planet), aspect });
  };
}
