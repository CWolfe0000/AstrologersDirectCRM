import type { BodyId, Chart, ExtraId } from "@/lib/astro/types";
import { separation } from "@/lib/astro/spherical";
import { extraAspect } from "@/lib/astro/wheel";
import { EXTRA_ORBS, LUMINARY_ORBS, NATAL_ORBS, POINT_NAMES, SIGNS, VERTEX_ORB, aspectBetween, signIndex, type AspectName } from "@/lib/astro/zodiac";

/**
 * A placement is never read alone, and it is never watered down. Every reading of a planet by sign
 * or house has a core (what the placement is and needs, at the strength the source gives it) and
 * several expressions: distinct forms the same placement takes in real lives, ordered from the most
 * constructive to the hardest. All of them are shown. The aspects the planet actually makes in the
 * chart say which way it leans.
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
      if (!chart.houses && (other === "moon" || point === "moon")) continue;
      const luminary = [point, other].some((p) => p === "sun" || p === "moon");
      const orbs = luminary ? LUMINARY_ORBS : NATAL_ORBS;
      const asp = aspectBetween(chart.bodies[point].lon, chart.bodies[other].lon, orbs);
      if (!asp) continue;
      const label = `${asp.name} ${POINT_NAMES[other]}`;
      // Sun with Venus or Jupiter is the easiest conjunction there is; it is never read as pressure.
      const sunEasy = (point === "sun" && (other === "venus" || other === "jupiter")) || (other === "sun" && (point === "venus" || point === "jupiter"));
      const hard = asp.cls === "hard" || (asp.cls === "conjunction" && !sunEasy && point !== "mercury" && other !== "mercury" && SOFT.has(point) !== SOFT.has(other));
      (hard ? out.hard : out.flowing).push(label);
      const roles = [other === rulers.chart ? "ruler of the chart" : "", other === rulers.sun && other !== "sun" ? "ruler of the Sun sign" : "", angleOf(chart, other) ? "on an angle" : ""].filter(Boolean);
      const closeness = 1 - 0.75 * (asp.orb / orbs[asp.name]);
      const standing = (other === rulers.chart ? RULES_CHART : 1) * (other === rulers.sun && other !== "sun" ? RULES_SUN : 1) * (angleOf(chart, other) ? ANGULAR : 1);
      const weight = closeness * KIND_WEIGHT[asp.name] * (hard ? PRESS_WEIGHT : SUPPORT_WEIGHT)[other]! * standing;
      detail.push({ label, other, aspect: asp.name, orb: asp.orb, weight, hard, roles });
    }
  detail.sort((a, b) => b.weight - a.weight);
  const sum = (hard: boolean) => detail.filter((d) => d.hard === hard).reduce((t, d) => t + d.weight, 0);
  Object.defineProperties(out, { detail: { value: detail }, pressure: { value: sum(true) }, support: { value: sum(false) } });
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
      if (!chart.houses && other === "moon") continue;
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
/** Which way a planet's aspects tip it. */
export function tiltOf(ctx: AspectContext): Tilt {
  const { pressure, support } = totals(ctx);
  if (!pressure && !support) return "none";
  if (support >= pressure * DOMINANT) return "support";
  if (pressure >= support * DOMINANT) return pressure >= HEAVY ? "heavy-pressure" : "light-pressure";
  return "balanced";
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

export interface Weighed { body: string; expressions: string[]; lean: string; basis: string }

/**
 * One reading with all its expressions, and which way the planet's aspects lean it. The lean names
 * the planet that counts most on each side, says what that planet does, and says which end of the
 * listed expressions it favours.
 */
export function weigh(reading: Reading, ctx: AspectContext, where = "your chart"): Weighed {
  const { hard, flowing } = ctx;
  const base = { body: reading.core, expressions: reading.expressions };
  const { detail, support } = totals(ctx);
  const press = detail.filter((d) => d.hard), help = detail.filter((d) => !d.hard);
  const p = press[0], s = help[0];
  const also = (rest: AspectDetail[], verb: string) => (rest.length ? `, with ${rest.slice(0, 2).map((d) => `${the(d.other)} (${d.aspect})`).join(" and ")} ${verb}` : "");
  const basis = [hard.length ? `under pressure from ${hard.join(", ")}` : "", flowing.length ? `supported by ${flowing.join(", ")}` : ""].filter(Boolean).join("; ");
  const tilt = tiltOf(ctx);
  let lean: string;
  if (tilt === "none" || (!p && !s)) return { ...base, lean: `Nothing in ${where} aspects this closely, so no expression is favoured.`, basis: "no close aspects from the other planets" };
  if (tilt === "heavy-pressure" && p)
    lean = `In ${where} this is pressed hard by ${aspectPhrase(p)}, which ${PRESSES[p.other]}${also(press.slice(1), "adding to it")}. The last expressions listed are the likelier ones until that pressure is worked with${s ? `, and the ${s.aspect} from ${the(s.other)} is the help at hand` : ""}.`;
  else if (tilt === "light-pressure" && p)
    lean = `In ${where} this is under light pressure from ${aspectPhrase(p)}, which ${PRESSES[p.other]}${also(press.slice(1), "adding a little")}. That tips it only slightly toward the later expressions listed, and mostly under strain.`;
  else if (tilt === "balanced" && p && s)
    lean = `In ${where} this is pressed by ${aspectPhrase(p)}, which ${PRESSES[p.other]}, and supported about as strongly by ${aspectPhrase(s)}, which ${SUPPORTS[s.other]}. Expect the whole range of expressions, with ${the(s.other)} as the way through the harder ones.`;
  else {
    const strong = support >= HEAVY;
    const snag = !p ? "" : p.weight >= HEAVY ? `, though ${aspectPhrase(p)} is close enough that the later ones show under strain` : `; the ${p.aspect} from ${the(p.other)} counts for little beside that`;
    lean = `In ${where} this is ${strong ? "well" : "lightly"} supported by ${aspectPhrase(s!)}, which ${SUPPORTS[s!.other]}${also(help.slice(1), "helping too")}. ${strong ? "The first expressions listed are the likelier ones" : "That favours the first expressions listed, without much force"}${snag}.`;
  }
  return { ...base, lean, basis };
}

/** How a chart ruler in each sign colours the way a person comes across. */
export const SIGN_MANNER = [
  "directly and at speed", "steadily and through the senses", "through talk, wit and curiosity", "protectively and through feeling",
  "warmly and with some theatre", "carefully and by being useful", "gracefully and with an eye to the other person", "intensely and in private",
  "frankly and with humour", "with reserve and self-command", "independently and on your own terms", "gently and by intuition",
];
