import type { BodyId, Chart, ExtraId } from "@/lib/astro/types";
import { dignityMeaning, dignityOf, mutualReception, type Dignity } from "@/lib/astro/dignity";
import { inSect, sectOf } from "@/lib/astro/sect";
import { separation } from "@/lib/astro/spherical";
import { extraAspect } from "@/lib/astro/wheel";
import { EXTRA_ORBS, LUMINARY_ORBS, NATAL_ORBS, POINT_NAMES, SIGNS, VERTEX_ORB, aspectBetween, signIndex, signName, type AspectName } from "@/lib/astro/zodiac";

/**
 * A placement is never read alone, and it is never watered down. Every reading of a planet by sign
 * or house has a core (what the placement is and needs, at the strength the source gives it) and
 * several expressions: distinct forms the same placement takes in real lives, ordered from the most
 * constructive to the hardest. All of them are shown. The aspects the planet actually makes in the
 * chart say which way it leans, together with the planet's essential dignity: how well it functions
 * in the sign it is in (lib/astro/dignity.ts).
 */

export interface Reading {
  core: string;
  /** Three or four forms this placement takes, most constructive first, hardest last. */
  expressions: string[];
}

/** One aspect a planet receives, with how much it counts. */
export interface AspectDetail {
  /** e.g. "square Saturn" */
  label: string;
  other: BodyId;
  aspect: AspectName;
  /** Degrees from exact. */
  orb: number;
  /** How much this aspect counts: closeness × the nature of the other planet × its standing in the chart. */
  weight: number;
  hard: boolean;
  /** Why the other planet counts for more in this chart: "ruler of the chart", "ruler of the Sun sign", "on an angle". */
  roles: string[];
}

export interface AspectContext {
  /** e.g. "square Saturn" */
  hard: string[];
  flowing: string[];
  /**
   * Every aspect received, heaviest first, and the summed weight on each side. `aspectsTo` always
   * sets these three (as non-enumerable properties, so the plain `{ hard, flowing }` shape is what
   * is compared and serialised); a context built by hand may leave them out.
   */
  detail?: AspectDetail[];
  pressure?: number;
  support?: number;
  /**
   * The planet's essential dignity, set by `aspectsTo` (non-enumerable, like the three above).
   * `pressure` and `support` are the aspects alone; `weightsOf` adds the dignity to them, and
   * `tiltOf` reads the two together.
   */
  dignity?: PlanetDignity;
  /** For Jupiter, Saturn, Venus and Mars in a chart with a birth time: whether the planet is of the chart's sect. */
  sect?: { inSect: boolean; kind: "day" | "night" };
}

/** A planet's essential dignity in one chart, with the planet it is in mutual reception with, if any. */
export interface PlanetDignity extends Dignity {
  planet: BodyId;
  /** The sign the planet is in, by name. */
  sign: string;
  /** In a sign that planet rules, while that planet is in a sign this one rules. */
  reception: BodyId | null;
}

const PLANETS: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const SLOW = new Set<BodyId>(["jupiter", "saturn", "uranus", "neptune", "pluto"]);
/** For conjunctions (Forrest, The Changing Sky, ch. 10): planets of the same kind fuse easily; a hard planet with a soft one is felt as tension. */
const SOFT = new Set<BodyId>(["moon", "venus", "jupiter", "neptune"]);

/**
 * How much each planet counts when it is the one aspecting. DateByFate's own numbers, on the usual
 * ordering: Saturn and Pluto press hardest, then Mars and Uranus, then Neptune; Jupiter and Venus
 * support most; a luminary counts more than Mercury either way.
 */
const PRESS_WEIGHT: Partial<Record<BodyId, number>> = { saturn: 1.5, pluto: 1.5, mars: 1.3, uranus: 1.3, neptune: 1.2, sun: 1.1, moon: 1.1, jupiter: 0.8, venus: 0.7, mercury: 0.6 };
const SUPPORT_WEIGHT: Partial<Record<BodyId, number>> = { jupiter: 1.5, venus: 1.4, sun: 1.2, moon: 1.2, saturn: 1, mars: 0.9, neptune: 0.9, pluto: 0.9, uranus: 0.8, mercury: 0.6 };
/** A sextile is the weakest of the five aspects. */
const KIND_WEIGHT: Record<AspectName, number> = { conjunction: 1, opposition: 1, square: 1, trine: 1, sextile: 0.7 };
/**
 * How much essential dignity counts, on the same scale as the aspects. DateByFate's own numbers. A
 * planet in the sign it rules gets 0.6 of support and in its exaltation 0.5; in its detriment 0.6
 * of pressure, in its fall 0.5, and in both at once (Mercury in Pisces) 0.8. For comparison an
 * exact square from Mars is 1.3, a 6° square from Saturn 0.66 and a wide sextile about 0.2. So
 * dignity by itself tips a planet lightly (it never reaches `HEAVY` alone), it outweighs a single
 * wide aspect, and one close aspect from a heavy planet outweighs it. Mutual reception by domicile
 * adds 0.3 of support: it helps a planet without cancelling a detriment.
 */
export const DIGNITY_WEIGHT = { domicile: 0.6, exaltation: 0.5, detriment: 0.6, fall: 0.5, detrimentAndFall: 0.8, reception: 0.3 } as const;

/**
 * How much sect counts in a planet's overall condition (`conditionOf`), on the same scale.
 * DateByFate's own number. Jupiter and Saturn in a day chart, and Venus and Mars in a night chart,
 * get 0.3 of support; out of sect they get 0.3 of pressure. That is half a domicile or a detriment
 * and the same as a mutual reception: sect is one more factor, it never decides a planet's
 * condition alone (it stays below `NOTABLE`), and a dignity or one close aspect outweighs it.
 */
export const SECT_WEIGHT = 0.3;
/** The planets whose condition sect is weighed into: the two that give most and the two that press most. */
// The owner's decision: start with Saturn and Mars, the two planets sect changes most.
const SECT_PLANETS = new Set<BodyId>(["saturn", "mars"]);

/**
 * Whether an aspect between two planets is read as pressure. A square or opposition always is. A
 * conjunction is when a hard planet meets a soft one, except with Mercury, and except the Sun with
 * Venus or Jupiter, the easiest conjunction there is.
 */
export function pressing(point: BodyId, other: BodyId, cls: "conjunction" | "hard" | "flowing"): boolean {
  const sunEasy = (point === "sun" && (other === "venus" || other === "jupiter")) || (other === "sun" && (point === "venus" || point === "jupiter"));
  return cls === "hard" || (cls === "conjunction" && !sunEasy && point !== "mercury" && other !== "mercury" && SOFT.has(point) !== SOFT.has(other));
}

/** The dignity of a planet in a chart. Without a birth time the Moon's sign can be uncertain: it is then left out. */
export function planetDignity(chart: Chart, planet: BodyId): PlanetDignity | null {
  if (planet === "node" || (planet === "moon" && !chart.moonSignCertain)) return null;
  const lon = chart.bodies[planet].lon;
  const d = dignityOf(planet, lon);
  if (!d.kind) return null;
  const lons: Partial<Record<BodyId, number>> = {};
  for (const id of PLANETS) if (id !== "moon" || chart.moonSignCertain) lons[id] = chart.bodies[id].lon;
  return { ...d, planet, sign: signName(lon), reception: mutualReception(lons, planet) };
}

/** What a planet's dignity adds to each side of the weighing. */
function dignityWeights(d: PlanetDignity | undefined | null): { pressure: number; support: number } {
  if (!d) return { pressure: 0, support: 0 };
  const W = DIGNITY_WEIGHT;
  const pressure = d.kind === "detriment" ? (d.both ? W.detrimentAndFall : W.detriment) : d.kind === "fall" ? W.fall : 0;
  const support = (d.kind === "domicile" ? W.domicile : d.kind === "exaltation" ? W.exaltation : 0) + (d.reception ? W.reception : 0);
  return { pressure, support };
}

/** The other planet's standing in this chart. */
const RULES_CHART = 1.3, RULES_SUN = 1.15, ANGULAR = 1.25;
/** A planet this close to an angle is angular. */
export const ANGLE_ORB = 8;

export type AngleId = "asc" | "dsc" | "mc" | "ic";
/** The angle a planet is on (within 8°), if any, and how far from it. Needs a birth time. */
export function angleOf(chart: Chart, id: BodyId): { angle: AngleId; distance: number } | null {
  const h = chart.houses;
  if (!h || id === "node") return null;
  const angles: [AngleId, number][] = [["asc", h.asc], ["dsc", h.asc + 180], ["mc", h.mc], ["ic", h.mc + 180]];
  let best: { angle: AngleId; distance: number } | null = null;
  for (const [angle, lon] of angles) {
    const distance = separation(lon, chart.bodies[id].lon);
    if (distance <= ANGLE_ORB && (!best || distance < best.distance)) best = { angle, distance };
  }
  return best;
}

/** The planet ruling the rising sign (needs a birth time), and the planet ruling the Sun sign. Traditional rulers. */
export const rulersOf = (chart: Chart): { chart: BodyId | null; sun: BodyId } => ({
  chart: chart.houses ? (SIGNS[signIndex(chart.houses.asc)]!.ruler as BodyId) : null,
  sun: SIGNS[signIndex(chart.bodies.sun.lon)]!.ruler as BodyId,
});

/**
 * The aspects a planet receives from the rest of the chart. Slow planet to slow planet is left out: a whole generation shares those.
 *
 * Each aspect is weighed: closeness (1 at exact, falling to 0.25 at the edge of its orb) × the kind
 * of aspect × the nature of the other planet × its standing here (ruler of the chart, ruler of the
 * Sun sign, within 8° of an angle).
 */
export function aspectsTo(chart: Chart, point: BodyId): AspectContext {
  const out: AspectContext = { hard: [], flowing: [] };
  const detail: AspectDetail[] = [];
  const rulers = rulersOf(chart);
  if (point !== "node")
    for (const other of PLANETS) {
      if (other === point) continue;
      if (SLOW.has(point) && SLOW.has(other)) continue;
      // Without a birth time the Moon can be 6° either way: too loose for aspects.
      if (!chart.houses && !chart.moonExact && (other === "moon" || point === "moon")) continue;
      const luminary = [point, other].some((p) => p === "sun" || p === "moon");
      const orbs = luminary ? LUMINARY_ORBS : NATAL_ORBS;
      const asp = aspectBetween(chart.bodies[point].lon, chart.bodies[other].lon, orbs);
      if (!asp) continue;
      const label = `${asp.name} ${POINT_NAMES[other]}`;
      const hard = pressing(point, other, asp.cls);
      (hard ? out.hard : out.flowing).push(label);
      const roles = [other === rulers.chart ? "ruler of the chart" : "", other === rulers.sun && other !== "sun" ? "ruler of the Sun sign" : "", angleOf(chart, other) ? "on an angle" : ""].filter(Boolean);
      const closeness = 1 - 0.75 * (asp.orb / orbs[asp.name]);
      const standing = (other === rulers.chart ? RULES_CHART : 1) * (other === rulers.sun && other !== "sun" ? RULES_SUN : 1) * (angleOf(chart, other) ? ANGULAR : 1);
      const weight = closeness * KIND_WEIGHT[asp.name] * (hard ? PRESS_WEIGHT : SUPPORT_WEIGHT)[other]! * standing;
      detail.push({ label, other, aspect: asp.name, orb: asp.orb, weight, hard, roles });
    }
  detail.sort((a, b) => b.weight - a.weight);
  const sum = (hard: boolean) => detail.filter((d) => d.hard === hard).reduce((t, d) => t + d.weight, 0);
  const ofSect = SECT_PLANETS.has(point) ? inSect(chart, point) : null;
  const kind = sectOf(chart)?.sect;
  Object.defineProperties(out, { detail: { value: detail }, pressure: { value: sum(true) }, support: { value: sum(false) }, dignity: { value: planetDignity(chart, point) ?? undefined }, sect: { value: ofSect === null || !kind ? undefined : { inSect: ofSect, kind } } });
  return out;
}

/**
 * The aspects Chiron, Juno or the Vertex receives from the planets of the same chart, weighed as
 * `aspectsTo` weighs a planet's, with the tight orbs these points are read by (3° for Chiron and
 * Juno; 2°, conjunction or opposition only, for the Vertex). Only the five major aspects count:
 * the minor aspects are listed in the tables and never weighed.
 *
 * A conjunction is read as pressure when the planet is one that presses (Mars, Saturn, Uranus,
 * Pluto) and as support otherwise: DateByFate's own rule, in line with the one for planets above.
 * Chiron moves slowly, so its aspects to Jupiter and beyond are shared by everyone of a similar
 * age and are left out. An empty context means the point is unaspected; `weigh` then says so.
 */
export function aspectsToPoint(chart: Chart, point: ExtraId): AspectContext {
  const out: AspectContext = { hard: [], flowing: [] };
  const detail: AspectDetail[] = [];
  const at = chart.extra?.[point];
  if (at) {
    const rulers = rulersOf(chart);
    for (const other of PLANETS) {
      if (point === "chiron" && SLOW.has(other)) continue;
      if (!chart.houses && !chart.moonExact && other === "moon") continue;
      const asp = extraAspect(point, at.lon, chart.bodies[other].lon);
      if (!asp) continue;
      const label = `${asp.name} ${POINT_NAMES[other]}`;
      const hard = asp.cls === "hard" || (asp.cls === "conjunction" && !SOFT.has(other) && other !== "sun" && other !== "mercury");
      (hard ? out.hard : out.flowing).push(label);
      const roles = [other === rulers.chart ? "ruler of the chart" : "", other === rulers.sun && other !== "sun" ? "ruler of the Sun sign" : "", angleOf(chart, other) ? "on an angle" : ""].filter(Boolean);
      const closeness = 1 - 0.75 * (asp.orb / (point === "vertex" ? VERTEX_ORB : EXTRA_ORBS[asp.name]));
      const standing = (other === rulers.chart ? RULES_CHART : 1) * (other === rulers.sun && other !== "sun" ? RULES_SUN : 1) * (angleOf(chart, other) ? ANGULAR : 1);
      detail.push({ label, other, aspect: asp.name, orb: asp.orb, weight: closeness * KIND_WEIGHT[asp.name] * (hard ? PRESS_WEIGHT : SUPPORT_WEIGHT)[other]! * standing, hard, roles });
    }
  }
  detail.sort((a, b) => b.weight - a.weight);
  const sum = (hard: boolean) => detail.filter((d) => d.hard === hard).reduce((t, d) => t + d.weight, 0);
  Object.defineProperties(out, { detail: { value: detail }, pressure: { value: sum(true) }, support: { value: sum(false) } });
  return out;
}

/** What a planet does to another when it presses on it. Each follows "which". */
export const PRESSES: Partial<Record<BodyId, string>> = {
  sun: "pulls it against the main direction of the chart",
  moon: "ties it to mood and to the need for safety",
  mercury: "keeps it argued over and second-guessed",
  venus: "sets it against the wish for ease and affection",
  mars: "heats it and makes it impatient",
  jupiter: "inflates it and pushes it past its limits",
  saturn: "slows it and makes it earn its place",
  uranus: "unsettles it and makes it break with routine",
  neptune: "blurs it and mixes it with wishful thinking",
  pluto: "intensifies it and brings questions of control into it",
};
/** What a planet does to another when it supports it. Each follows "which". */
export const SUPPORTS: Partial<Record<BodyId, string>> = {
  sun: "puts the whole character behind it",
  moon: "makes it feel natural and safe",
  mercury: "gives it words",
  venus: "warms it and makes it easy to like",
  mars: "gives it drive and nerve",
  jupiter: "gives it room and confidence",
  saturn: "steadies it and makes it last",
  uranus: "keeps it fresh and unafraid of change",
  neptune: "softens it and adds imagination",
  pluto: "gives it depth and staying power",
};

/** At or above this a side counts as strong: an exact square from Mars is 1.3, a 6° square from Saturn 0.66. */
export const HEAVY = 1;
/** One side has to outweigh the other by this much to dominate; below it the two are read as balanced. */
export const DOMINANT = 1.6;

export type Tilt = "none" | "light-pressure" | "heavy-pressure" | "balanced" | "support";
function tiltFrom(pressure: number, support: number): Tilt {
  if (!pressure && !support) return "none";
  if (support >= pressure * DOMINANT) return "support";
  if (pressure >= support * DOMINANT) return pressure >= HEAVY ? "heavy-pressure" : "light-pressure";
  return "balanced";
}
/** The summed weight on each side: the aspects a planet receives and its essential dignity together. */
export function weightsOf(ctx: AspectContext): { pressure: number; support: number } {
  const t = totals(ctx), d = dignityWeights(ctx.dignity);
  // Sect counts in every reading of the planet, natal placements included.
  const sectPressure = ctx.sect && !ctx.sect.inSect ? SECT_WEIGHT : 0, sectSupport = ctx.sect?.inSect ? SECT_WEIGHT : 0;
  return { pressure: t.pressure + d.pressure + sectPressure, support: t.support + d.support + sectSupport };
}
/** Which way a planet is tipped by its aspects and its essential dignity together. */
export function tiltOf(ctx: AspectContext): Tilt {
  const { pressure, support } = weightsOf(ctx);
  return tiltFrom(pressure, support);
}
/** Which way the aspects alone tip it, leaving dignity out. */
export function aspectTiltOf(ctx: AspectContext): Tilt {
  const { pressure, support } = totals(ctx);
  return tiltFrom(pressure, support);
}

/** A context built by hand has only labels: each then counts the same. */
function totals(ctx: AspectContext): { detail: AspectDetail[]; pressure: number; support: number } {
  if (ctx.detail) return { detail: ctx.detail, pressure: ctx.pressure ?? 0, support: ctx.support ?? 0 };
  const plain = (label: string, hard: boolean): AspectDetail => {
    const [aspect, ...name] = label.split(" ");
    const other = (Object.keys(POINT_NAMES) as BodyId[]).find((id) => POINT_NAMES[id] === name.join(" ")) ?? "sun";
    return { label, other, aspect: aspect as AspectName, orb: NaN, weight: 0.7, hard, roles: [] };
  };
  const detail = [...ctx.hard.map((l) => plain(l, true)), ...ctx.flowing.map((l) => plain(l, false))];
  return { detail, pressure: ctx.hard.length * 0.7, support: ctx.flowing.length * 0.7 };
}

/** "the Sun", "the Moon", "Saturn". */
export const the = (id: BodyId) => (id === "sun" || id === "moon" ? `the ${POINT_NAMES[id]}` : POINT_NAMES[id]);
const degrees = (orb: number) => (Number.isNaN(orb) ? "" : `, ${orb.toFixed(1)}° from exact`);
/** "Saturn (square, 1.2° from exact; ruler of the chart)" */
export const aspectPhrase = (d: AspectDetail) => `${the(d.other)} (${d.aspect}${degrees(d.orb)}${d.roles.length ? `; ${d.roles.join(" and ")}` : ""})`;

export interface Weighed {
  body: string;
  expressions: string[];
  lean: string;
  basis: string;
  /** The planet's dignity as it goes in a basis line, e.g. "in detriment"; "" when it has none worth naming. */
  dignity: string;
}

const The = (id: BodyId) => (id === "sun" || id === "moon" ? `The ${POINT_NAMES[id]}` : POINT_NAMES[id]);
/** A dignity worth naming: anything but peregrine, or a mutual reception. */
const named = (d: PlanetDignity | undefined | null): d is PlanetDignity => !!d && ((!!d.kind && d.kind !== "peregrine") || !!d.reception);
/** "in detriment", "in domicile, in mutual reception with Saturn" */
export const dignityBasis = (d: PlanetDignity | undefined | null): string =>
  named(d) ? [d.kind !== "peregrine" ? d.label.toLowerCase() : "", d.reception ? `in mutual reception with ${the(d.reception)}` : ""].filter(Boolean).join(", ") : "";
/** One or two sentences on a planet's dignity: the sign, what the planet does there, and any mutual reception. */
function dignityLine(d: PlanetDignity): string {
  const reception = d.reception ? `in mutual reception with ${the(d.reception)}, each in a sign the other rules, which strengthens it` : "";
  if (d.kind === "peregrine") return `${The(d.planet)} is in ${d.sign} and ${reception}.`;
  return `${The(d.planet)} is ${d.phrase}: there it ${dignityMeaning(d.planet, d)}.${reception ? ` It is ${reception}.` : ""}`;
}
/** What a tilt means for the expressions listed. Each follows "so its sign is what counts: " or "Taken with its sign, ". */
const verdict = (tilt: Tilt, support: number): string =>
  tilt === "heavy-pressure" ? "the last expressions listed are the likelier ones until that is worked with"
    : tilt === "light-pressure" ? "it tips slightly toward the later expressions listed, mostly under strain"
      : tilt === "support" ? (support >= HEAVY ? "the first expressions listed are the likelier ones" : "the first expressions listed are favoured, without much force")
        : "the whole range of expressions is to be expected";

/** One reading with all its expressions, weighed by the planet's aspects, dignity and sect. */
export function weigh(reading: Reading, ctx: AspectContext, where = "your chart", subject = "this"): Weighed {
  const out = weighCore(reading, ctx, where, subject);
  // Sect is said in a person's own chart, never for the chart of a relationship.
  if (!ctx.sect || !ctx.detail || /relationship/.test(where)) return out;
  // Said only when sect changes how the planet reads on the whole; it is weighed either way.
  const w = weightsOf(ctx);
  if (tiltFrom(w.pressure - (ctx.sect.inSect ? 0 : SECT_WEIGHT), w.support - (ctx.sect.inSect ? SECT_WEIGHT : 0)) === tiltFrom(w.pressure, w.support)) return out;
  const planet = ctx.dignity ? POINT_NAMES[ctx.dignity.planet] : "This planet";
  const line = ctx.sect.inSect ? `${planet} works more constructively in a ${ctx.sect.kind} chart such as this one.` : `${planet} is harder to work with in a ${ctx.sect.kind} chart such as this one.`;
  return { ...out, lean: `${out.lean} ${line}`, basis: `${out.basis}; ${ctx.sect.inSect ? "in sect" : "out of sect"}` };
}

/**
 * One reading with all its expressions, and which way the planet leans. The lean names the planet's
 * essential dignity when it has one (and says what the planet does in that sign), then the planet
 * that counts most on each side by aspect and what it does, and says which end of the listed
 * expressions the two together favour.
 *
 * @param subject what the aspect sentence is about: "this" for a placement, or e.g. "your chart ruler, Mars,".
 */
function weighCore(reading: Reading, ctx: AspectContext, where = "your chart", subject = "this"): Weighed {
  const { hard, flowing } = ctx;
  const base = { body: reading.core, expressions: reading.expressions };
  const { detail, support } = totals(ctx);
  const press = detail.filter((d) => d.hard), help = detail.filter((d) => !d.hard);
  const p = press[0], s = help[0];
  const also = (rest: AspectDetail[], verb: string) => (rest.length ? `, with ${rest.slice(0, 2).map((d) => `${the(d.other)} (${d.aspect})`).join(" and ")} ${verb}` : "");
  const basis = [hard.length ? `under pressure from ${hard.join(", ")}` : "", flowing.length ? `supported by ${flowing.join(", ")}` : ""].filter(Boolean).join("; ");
  const dig = named(ctx.dignity) ? ctx.dignity : null;
  const dignity = dignityBasis(dig);
  // The aspects are worded on their own, then the dignity is set beside them.
  const tilt = aspectTiltOf(ctx);
  const unaspected = tilt === "none" || (!p && !s);
  let lean: string;
  if (unaspected) lean = `Nothing in ${where} aspects this closely, so no expression is favoured.`;
  else if (tilt === "heavy-pressure" && p)
    lean = `In ${where} ${subject} is pressed hard by ${aspectPhrase(p)}, which ${PRESSES[p.other]}${also(press.slice(1), "adding to it")}. The last expressions listed are the likelier ones until that pressure is worked with${s ? `, and the ${s.aspect} from ${the(s.other)} is the help at hand` : ""}.`;
  else if (tilt === "light-pressure" && p)
    lean = `In ${where} ${subject} is under light pressure from ${aspectPhrase(p)}, which ${PRESSES[p.other]}${also(press.slice(1), "adding a little")}. That tips it only slightly toward the later expressions listed, and mostly under strain.`;
  else if (tilt === "balanced" && p && s)
    lean = `In ${where} ${subject} is pressed by ${aspectPhrase(p)}, which ${PRESSES[p.other]}, and supported about as strongly by ${aspectPhrase(s)}, which ${SUPPORTS[s.other]}. Expect the whole range of expressions, with ${the(s.other)} as the way through the harder ones.`;
  else {
    const strong = support >= HEAVY;
    const snag = !p ? "" : p.weight >= HEAVY ? `, though ${aspectPhrase(p)} is close enough that the later ones show under strain` : `; the ${p.aspect} from ${the(p.other)} counts for little beside that`;
    lean = `In ${where} ${subject} is ${strong ? "well" : "lightly"} supported by ${aspectPhrase(s!)}, which ${SUPPORTS[s!.other]}${also(help.slice(1), "helping too")}. ${strong ? "The first expressions listed are the likelier ones" : "That favours the first expressions listed, without much force"}${snag}.`;
  }
  if (!dig) return { ...base, lean, basis: unaspected ? "no close aspects from the other planets" : basis, dignity };

  // With a dignity: say it first, then say what it does to the picture the aspects give.
  const all = weightsOf(ctx);
  const combined = tiltFrom(all.pressure, all.support);
  const d = dignityWeights(dig);
  const weak = d.pressure > d.support;
  const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);
  let close: string;
  if (unaspected) {
    lean = `Nothing in ${where} aspects it closely, so its sign is what counts: ${verdict(combined, all.support)}.`;
    close = "";
  } else if (combined !== tilt) close = `Taken with its sign, ${verdict(combined, all.support)}.`;
  else if (tilt === "balanced") close = `Its sign leans that range a little toward the ${weak ? "harder" : "easier"} end.`;
  else if ((tilt === "support") === !weak) close = "Its sign adds to that.";
  else close = weak ? "Its sign works against that without outweighing it." : "Its sign helps it bear that without outweighing it.";
  return { ...base, lean: [dignityLine(dig), cap(lean), close].filter(Boolean).join(" "), basis: unaspected ? "no close aspects from the other planets" : basis, dignity };
}

/** How a planet works in its own chart: its essential dignity, its sect and the aspects it receives, in one sentence. */
export interface Condition {
  /** Null for Uranus, Neptune and Pluto, and for a Moon whose sign is uncertain. */
  dignity: PlanetDignity | null;
  /**
   * For Jupiter, Saturn, Venus and Mars in a chart with a birth time: whether the planet is in a
   * chart of its own sect (Jupiter and Saturn by day, Venus and Mars by night). Null otherwise.
   */
  inSect: boolean | null;
  /** Aspects, dignity and sect together. */
  tilt: Tilt;
  /** Tipped toward working well, by enough to count. */
  strong: boolean;
  /** Tipped toward working under strain, by enough to count. */
  strained: boolean;
  /** e.g. "Sam’s Moon is in Capricorn, the sign of its detriment, and is squared by Sam’s own Pluto (2.1° from exact), so it works under strain." */
  sentence: string;
  /** For a basis line: "Sam’s Moon in detriment"; "" when the planet has no dignity worth naming. */
  basis: string;
}

/** Below this a tilt is too slight to call a planet strong or strained: a wide aspect from Mercury does not do it; a detriment or a fall does. */
export const NOTABLE = 0.5;
const RECEIVED: Record<AspectName, string> = { conjunction: "joined", opposition: "opposed", square: "squared", trine: "trined", sextile: "sextiled" };

/**
 * The natal condition of a planet: its essential dignity, the weighted aspects it receives in its
 * own chart and, for Jupiter, Saturn, Venus and Mars, its sect (`SECT_WEIGHT`), as one sentence. Used wherever a planet is touched from outside (a contact from
 * another person's chart), so that the contact is read through the state the planet is in.
 *
 * @param opts.name    the chart's owner by name; leave out for the member ("Your …").
 * @param opts.subject what to call the planet, in place of "Your Moon" / "Sam’s Moon", e.g. "The ruler of your Ascendant, Mars,".
 */
export function conditionOf(chart: Chart, planet: BodyId, opts: { name?: string | null; subject?: string } = {}): Condition {
  const owner = opts.name ? `${opts.name}’s` : "your";
  const Owner = opts.name ? `${opts.name}’s` : "Your";
  const subject = opts.subject ?? `${Owner} ${POINT_NAMES[planet]}`;
  const ctx = aspectsTo(chart, planet);
  const dignity = ctx.dignity ?? null;
  const dig = named(dignity) ? dignity : null;
  const sect = SECT_PLANETS.has(planet) ? inSect(chart, planet) : null;
  // weightsOf already counts sect.
  const { pressure, support } = weightsOf(ctx);
  const tilt = tiltFrom(pressure, support);
  const strained = tilt === "heavy-pressure" || (tilt === "light-pressure" && pressure >= NOTABLE);
  const strong = tilt === "support" && support >= NOTABLE;
  const basis = dig ? `${owner} ${POINT_NAMES[planet]} ${dignityBasis(dig)}` : "";

  const detail = ctx.detail ?? [];
  const press = detail.filter((d) => d.hard), help = detail.filter((d) => !d.hard);
  const whom = (d: AspectDetail) => `${owner} own ${POINT_NAMES[d.other]} (${d.orb.toFixed(1)}° from exact)`;
  const by = (d: AspectDetail) => `${RECEIVED[d.aspect]} by ${whom(d)}`;
  // The heaviest aspect on the side that leads, and a second one when it also counts ("trined by A and B" when the two are of one kind).
  const lead = (xs: AspectDetail[]) => (xs[1] && xs[1].weight >= NOTABLE ? `${by(xs[0]!)} and ${xs[1].aspect === xs[0]!.aspect ? whom(xs[1]) : by(xs[1])}` : by(xs[0]!));
  const at = aspectTiltOf(ctx);
  const aspects = at === "none" ? "" : at === "balanced" ? `${by(press[0]!)} and ${by(help[0]!)}` : at === "support" ? lead(help) : lead(press);
  const d = dignityWeights(dig);
  const place = dig ? (dig.kind === "peregrine" ? `in ${dig.sign}` : dig.phrase) + (dig.reception ? `, in mutual reception with ${owner} ${POINT_NAMES[dig.reception]}` : "") : "";
  // "but" when the sign and the leading aspects pull opposite ways.
  const against = at !== "balanced" && at !== "none" && d.pressure !== d.support && (at === "support") === d.pressure > d.support;

  // Sect, in plain words: which kind of chart this is, and what that does to this planet.
  const kind = sectOf(chart)?.sect;
  // Sect is always weighed, and said only when it changes how the planet reads on the whole.
  const sectShown = sect !== null && tiltFrom(pressure - (sect ? 0 : SECT_WEIGHT), support - (sect ? SECT_WEIGHT : 0)) !== tilt;
  const sectClause = !sectShown ? "" : `${POINT_NAMES[planet]} ${sect ? "works more constructively" : "is harder to work with"} in a ${kind} chart such as ${opts.name ? `${opts.name}’s` : "yours"}`;
  if (!place && !aspects && !sectShown) return { dignity, inSect: sect, tilt, strong, strained, basis, sentence: `${subject} makes no close aspect in ${owner} own chart, so nothing there tips it either way.` };
  // "although" when the sect pulls against where the planet ends up on the whole.
  const sectAgainst = sect !== null && (sect ? tilt === "heavy-pressure" || tilt === "light-pressure" : tilt === "support");
  const how =
    tilt === "heavy-pressure" ? "under strain"
      : tilt === "light-pressure" ? (strained ? "under some strain" : "under slight strain")
        : tilt === "support" ? (support >= HEAVY ? "at its best" : strong ? "well" : "with slight support")
          : "unevenly, well at some times and under strain at others";
  const state = place && aspects ? `is ${place}, ${against ? "but" : "and"} is ${aspects}` : place ? `is ${place}, with no close aspect in ${owner} own chart` : aspects ? `is ${aspects}` : `makes no close aspect in ${owner} own chart`;
  return { dignity, inSect: sect, tilt, strong, strained, basis, sentence: !sectClause ? `${subject} ${state}, so it works ${how}.` : sectAgainst ? `${subject} ${state}, and although ${sectClause}, it works ${how}.` : `${subject} ${state}, and ${sectClause}, so it works ${how}.` };
}

/** How a chart ruler in each sign colours the way a person comes across. */
export const SIGN_MANNER = [
  "directly and at speed", "steadily and through the senses", "through talk, wit and curiosity", "protectively and through feeling",
  "warmly and with some theatre", "carefully and by being useful", "gracefully and with an eye to the other person", "intensely and in private",
  "frankly and with humour", "with reserve and self-command", "independently and on your own terms", "gently and by intuition",
];
