import type { BodyId } from "./types";
import { SIGNS, signIndex } from "./zodiac";

/**
 * Essential dignity: how well a planet functions in the sign it is in.
 *
 * The traditional scheme, for the seven visible planets (Sun to Saturn): a planet is strong in the
 * sign it rules (domicile) and in the sign of its exaltation, and works against the grain in the
 * signs opposite those (detriment and fall). Anywhere else it is peregrine, neither helped nor
 * hindered by its sign. Uranus, Neptune and Pluto get no dignity here: the traditional scheme does
 * not assign them any, and the modern attributions are not agreed on. The lunar node and the chart
 * angles have none either.
 *
 * Pure: no chart, no dates, only a planet and a longitude.
 */

export type DignityKind = "domicile" | "exaltation" | "detriment" | "fall" | "peregrine";

export interface Dignity {
  /** `null` for a point the traditional scheme gives no dignity (Uranus, Neptune, Pluto, the node). */
  kind: DignityKind | null;
  /** True for the one case where a planet is in both its detriment and its fall (Mercury in Pisces); `kind` is then "detriment". */
  both: boolean;
  /** A label in Title Case, e.g. "In Detriment". Empty when `kind` is null. */
  label: string;
  /** Running text that follows "is", e.g. "in Capricorn, the sign of its detriment". Empty when `kind` is null. */
  phrase: string;
}

export type DignifiedPlanet = "sun" | "moon" | "mercury" | "venus" | "mars" | "jupiter" | "saturn";

/** Sign numbers, 0 Aries … 11 Pisces. */
const TABLE: Record<DignifiedPlanet, { domicile: number[]; exaltation: number; detriment: number[]; fall: number }> = {
  sun: { domicile: [4], exaltation: 0, detriment: [10], fall: 6 },
  moon: { domicile: [3], exaltation: 1, detriment: [9], fall: 7 },
  mercury: { domicile: [2, 5], exaltation: 5, detriment: [8, 11], fall: 11 },
  venus: { domicile: [1, 6], exaltation: 11, detriment: [0, 7], fall: 5 },
  mars: { domicile: [0, 7], exaltation: 9, detriment: [1, 6], fall: 3 },
  jupiter: { domicile: [8, 11], exaltation: 3, detriment: [2, 5], fall: 9 },
  saturn: { domicile: [9, 10], exaltation: 6, detriment: [3, 4], fall: 0 },
};

export const hasDignity = (planet: string): planet is DignifiedPlanet => planet in TABLE;

const NONE: Dignity = { kind: null, both: false, label: "", phrase: "" };

/**
 * The essential dignity of a planet at a longitude. Where a planet is both in its domicile and
 * exalted (Mercury in Virgo) it is called domicile; where it is both in detriment and in fall
 * (Mercury in Pisces) it is called detriment, with `both` set and the label and phrase saying both.
 */
export function dignityOf(planet: string, lon: number): Dignity {
  if (!hasDignity(planet)) return NONE;
  const t = TABLE[planet];
  const sign = signIndex(lon);
  const name = SIGNS[sign]!.name;
  if (t.domicile.includes(sign)) return { kind: "domicile", both: false, label: "In Domicile", phrase: `in ${name}, the sign it rules` };
  if (t.detriment.includes(sign)) {
    if (t.fall === sign) return { kind: "detriment", both: true, label: "In Detriment And Fall", phrase: `in ${name}, the sign of both its detriment and its fall` };
    return { kind: "detriment", both: false, label: "In Detriment", phrase: `in ${name}, the sign of its detriment` };
  }
  if (t.exaltation === sign) return { kind: "exaltation", both: false, label: "In Exaltation", phrase: `in ${name}, the sign of its exaltation` };
  if (t.fall === sign) return { kind: "fall", both: false, label: "In Fall", phrase: `in ${name}, the sign of its fall` };
  return { kind: "peregrine", both: false, label: "Peregrine", phrase: `in ${name}, where its sign neither helps nor hinders it` };
}

/**
 * What each planet does in love in each condition. Each line is about how the planet functions,
 * never a label on the person, and each follows "there it …" or "{Planet} in {Sign} …". The wording
 * is our own. A line covers every sign of that condition (Venus is in detriment in both Aries and
 * Scorpio), so it stays with what the two have in common. Peregrine planets get no comment.
 * Mercury has no line for exaltation or fall: its exaltation is Virgo, which is read as domicile,
 * and its fall is Pisces, which is read as detriment.
 */
export const DIGNITY_MEANING: Record<DignifiedPlanet, Partial<Record<Exclude<DignityKind, "peregrine">, string>>> = {
  sun: {
    domicile: "gives warmth and loyalty openly and expects to be seen for it",
    exaltation: "acts on what it wants at once and says so plainly",
    detriment: "holds itself apart, and gives friendship more readily than personal warmth",
    fall: "defines itself through the other person and gives way to keep the peace",
  },
  moon: {
    domicile: "feels openly, and gives and asks for care without effort",
    exaltation: "stays steady, and is comforted by touch, routine and physical presence",
    detriment: "holds feeling in and is slow to ask for comfort",
    fall: "feels at full intensity, keeps it private and is slow to let a hurt go",
  },
  mercury: {
    domicile: "says what it means clearly and listens accurately",
    detriment: "speaks in broad strokes or by impression, and blurs the detail a partner needs to hear",
  },
  venus: {
    domicile: "gives and receives affection easily and knows what it likes",
    exaltation: "loves without conditions and forgives readily",
    detriment: "loves with urgency or all-or-nothing intensity, and ease and compromise come hard to it",
    fall: "shows love by being useful and by noticing what is wrong, and finds it hard simply to enjoy and be enjoyed",
  },
  mars: {
    domicile: "goes after what it wants directly and does not back off",
    exaltation: "desires with patience and control, and finishes what it starts",
    detriment: "is slow to act or waits for the other person to move, and its anger comes out late or sideways",
    fall: "takes things personally, and shows desire and anger through mood more than directly",
  },
  jupiter: {
    domicile: "gives generously and keeps faith in the relationship",
    exaltation: "is generous through care and protection, and makes a partner feel looked after",
    detriment: "spreads its goodwill thin or measures it out, and promises more than it follows through on",
    fall: "is cautious with trust and generosity, and gives only what it judges has been earned",
  },
  saturn: {
    domicile: "commits with clear limits and keeps its word",
    exaltation: "is fair and dependable in partnership and takes its promises seriously",
    detriment: "guards against being hurt or overlooked, and holds back the warmth it most wants to give",
    fall: "is unsure when to act and when to hold back, so it either checks itself too hard or pushes ahead and regrets it",
  },
};

/** The line for a planet in its present condition, or "" when there is none (peregrine, or no dignity). */
export const dignityMeaning = (planet: string, d: Dignity): string => (hasDignity(planet) && d.kind && d.kind !== "peregrine" ? (DIGNITY_MEANING[planet][d.kind] ?? "") : "");

/**
 * Mutual reception by domicile: the planet is in a sign the other rules while the other is in a
 * sign this one rules (Venus in Capricorn with Saturn in Libra). Returns the other planet, or null.
 * Only the seven traditional planets take part. `lons` holds the longitudes of one chart; leave a
 * planet out (the Moon without a birth time) to keep it out of the test.
 */
export function mutualReception(lons: Partial<Record<BodyId, number>>, planet: string): DignifiedPlanet | null {
  if (!hasDignity(planet)) return null;
  const at = lons[planet];
  if (at === undefined) return null;
  const host = SIGNS[signIndex(at)]!.ruler;
  if (host === planet) return null;
  const hostAt = lons[host];
  if (hostAt === undefined) return null;
  return SIGNS[signIndex(hostAt)]!.ruler === planet ? host : null;
}
