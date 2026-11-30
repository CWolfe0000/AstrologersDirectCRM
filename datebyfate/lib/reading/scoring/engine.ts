import type { BodyId, Chart, PointId } from "@/lib/astro/types";
import { midpoint, separation } from "@/lib/astro/spherical";
import { aspectAcross, type Arc } from "@/lib/astro/moon-day";
import { NATAL_ORBS, POINT_NAMES, SIGNS, aspectBetween, elementOf, houseOf, ordinal, signIndex, signName, type AspectName, type Orbs } from "@/lib/astro/zodiac";
import { conditionOf } from "../context";
import { relationOf } from "../elements";
import { JUNO_SIGN } from "../extra-points";
import { difficultAspects, gifts } from "../triggers";
import { AREA_ORDER, AREA_TITLES, ASPECT_ORDER, BANDS, BENCHMARK, FACETS, SCORING_VERSION, SETTINGS, type AreaId, type CoverageId, type ByAspect, type ContactRule, type Pts, type RuleTarget } from "./settings";
import { ANGLE_THEME, AREA_ABOUT, COMPOSITE_TEXT, CONTACT_NOTE, CONTACT_TEXT, ELEMENT_FEEL, JUNO_TEXT, OVERLAY_TEXT, SECONDARY_TEXT, type Voice } from "./text";

/**
 * Compatibility scores between two charts, version 2 (settings.ts holds every number).
 *
 * Each card starts at a neutral base and is moved by evidence, every piece of which is listed with
 * its signed points:
 *
 * - Synastry: each eligible aspect between the two charts scores by planet pair, kind of aspect
 *   and orb, tapering toward the cutoff. Every contact has one card where it counts in full
 *   (role "primary"); where it also measures something on another card it counts there as a
 *   capped adjustment. The two descriptions of a contact to the relationship axis (conjunct the
 *   Descendant, opposite the Ascendant) are one contact.
 * - Natal promise and activation: the partner sets off, eases or brings out an aspect in the
 *   person's own chart (triggers.ts), and the natal condition of the planets in a Saturn contact.
 * - House overlays, read from the house owner's side.
 * - The midpoint composite: tight aspects between two of its own planets.
 * - Juno, on Commitment & Stability only.
 *
 * The elements are compared planet by planet in the wording (after Stephen Arroyo) and carry no
 * points: an aspect and the sign-level pairing of the same two planets are one signal. The lunar
 * nodes and the Vertex are shown on the Fated card (fated.ts) and are kept out of every total.
 *
 * Deterministic, and it makes no ephemeris calls: everything comes from the two charts passed in.
 */

export type Layer = "synastry" | "natal-activation" | "overlay" | "composite" | "juno";
export type Who = "you" | "them" | "both";

/** One end of a piece of evidence. */
export interface EvidencePoint {
  owner: Who;
  /** A planet, "asc" for the Ascendant–Descendant axis, "juno", or "composite". */
  point: string;
  /** "Moon", "Descendant", "Juno", "Composite Venus". */
  name: string;
  sign: string | null;
  /** The house it falls in in its owner's chart, when the birth time is known. */
  house: number | null;
}

export interface Factor {
  area: AreaId;
  /** "Your Saturn in Capricorn opposite Sam’s Moon in Cancer" */
  title: string;
  /** The title with the orb: "…, 0.3° from exact". */
  label: string;
  layer: Layer;
  role: "primary" | "adjustment";
  a: EvidencePoint;
  b: EvidencePoint | null;
  aspect: AspectName | null;
  orb: number | null;
  /** What it adds, never negative. */
  support: number;
  /** What it asks for, never positive, before any mitigation. */
  effort: number;
  /** The effort left after same-target mitigation, when a supportive contact softens it. */
  effortAfter?: number;
  /** Signed: support plus effort, as it enters the card before caps (mitigation is listed as its own line). */
  points: number;
  /** Who chiefly experiences it: the house owner of an overlay, the person whose point Saturn touches, the owner of an activated natal pattern. */
  experiencedBy: Who;
  /** What it adds and what it asks for, in plain words; "" when it has no such side. */
  supports: string;
  strains: string;
  /** How it was counted, in a sentence or two. */
  note: string;
  /** For a contact: its points on the card's two facets (settings.ts, `FACETS`). */
  facet?: [number, number];
  /** For a contact: the points before any orb weight, and the orb cutoff, so another weighting can be tried without recounting. */
  raw?: { support: number; effort: number; cutoff: number };
  /** On the line that records same-target mitigation: the title of the Saturn contact whose strain it softens. */
  mitigates?: string;
}

export interface AreaScore {
  id: AreaId;
  title: string;
  /** What this card measures. */
  about: string;
  score: number;
  /** The card before rounding (one decimal, clamped to 0–100): the overall is worked out from this, then rounded once. */
  raw: number;
  band: string;
  /** False when the evidence this card needs is not available (the Moon without a birth time): it is left out of the overall number. */
  computed: boolean;
  /** One or two sentences: what supports, what strains, and how the elements compare. */
  synthesis: string;
  /** The two things this card shows separately, from its primary contacts (the second includes any mitigation). */
  facets: [{ label: string; points: number }, { label: string; points: number }];
  /** Everything that is not a primary contact, after its caps. */
  adjustments: number;
  /** All that adds and all that asks for effort on this card, before caps. */
  support: number;
  effort: number;
  factors: Factor[];
  /** The caps that were applied, and anything that was left out and why. */
  caps: string[];
  /** The natal condition of the planets involved (Commitment & Stability). */
  context: string[];
  /** What stands out on the card itself: one planet in the very sign of the other's. */
  highlights: string[];
}

export type EvidenceMode = "full" | "common";

export interface Coverage {
  /** Which benchmark this pair is read against (settings.ts, `BENCHMARK`). */
  id: CoverageId;
  evidence: EvidenceMode;
  /** "Full Evidence" or "Common Evidence". */
  label: string;
  /** What was used and what was left out, in a sentence. */
  summary: string;
  yourBirthTime: boolean;
  theirBirthTime: boolean;
  /** Which kinds of evidence took part. */
  used: { label: string; used: boolean }[];
}

export interface Scores {
  version: string;
  overall: number;
  band: string;
  /** The relationship in a few sentences: the strongest support, the clearest friction, and any angle contact that leads. */
  synthesis: string;
  strongest: Factor | null;
  friction: Factor | null;
  /** Every natal-pattern activation found, including those not charged because the contact is already scored on its card: Chart Fit reads them as each person's own experience. */
  activations: Factor[];
  /** The adjustments that moved a card the most. */
  changed: Factor[];
  /** Angle contacts by outer planets: they lead the synthesis and carry no points. */
  prominent: { title: string; body: string; orb: number; established: boolean }[];
  areas: AreaScore[];
  coverage: Coverage;
  notes: string[];
  /**
   * "comparable": the Moon of a chart without a birth time is read across the whole local birth day
   * (every score in a comparison, every ring, every table). "selected": a conditional reading in
   * which a member's selected Moon sign narrows that day to the sign's part of it; it is shown on the
   * pair page only, labelled `CONDITIONAL_LABEL`, and is never the comparable score.
   */
  moonBasis: MoonBasis;
}

export type MoonBasis = "comparable" | "selected";
export const CONDITIONAL_LABEL = "Conditional On The Selected Moon Sign";

/* ---------- Small helpers ---------- */

const WORD: Record<AspectName, string> = { conjunction: "conjunct", opposition: "opposite", square: "square", trine: "trine", sextile: "sextile" };
/** To one decimal, so that sums are exact whatever order they are taken in. */
const tenths = (x: number) => Math.round(x * 10);
const r1 = (x: number) => tenths(x) / 10 || 0;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const signed = (x: number) => (x > 0 ? `+${x.toFixed(1)}` : x < 0 ? `−${Math.abs(x).toFixed(1)}` : "0");
const deg = (x: number) => `${x.toFixed(1)}°`;
const lower = (s: string) => s.replace(/^Your\b/, "your").replace(/^Composite\b/, "composite");
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** 1 within `fullWithin` of exact, falling in a straight line to `floor` at the cutoff, 0 beyond it. */
export function taper(orb: number, cutoff: number, t: { fullWithin: number; floor: number } = SETTINGS.taper): number {
  if (orb > cutoff) return 0;
  if (orb <= t.fullWithin || cutoff <= t.fullWithin) return 1;
  return 1 - ((1 - t.floor) * (orb - t.fullWithin)) / (cutoff - t.fullWithin);
}

const byAspect = (pts: ByAspect, aspect: AspectName): Pts => pts[ASPECT_ORDER.indexOf(aspect)]!;

export const bandOf = (score: number) => (score >= BANDS.area.veryHigh ? "Very High" : score >= BANDS.area.high ? "High" : score >= BANDS.area.mixed ? "Mixed" : score >= BANDS.area.low ? "Low" : "Very Low");
export const overallBandOf = (score: number) => (score >= BANDS.overall.veryHigh ? "Very High" : score >= BANDS.overall.high ? "High" : score >= BANDS.overall.mixed ? "Mixed" : score >= BANDS.overall.low ? "Low" : "Very Low");

/** "Two charts picked at random score about 52, and eight in ten fall between 46 and 58." For two charts with both birth times. */
export const BENCHMARK_SENTENCE = `Two charts picked at random score about ${BENCHMARK.timed.overall.median}, and eight in ten fall between ${BENCHMARK.timed.overall.p10} and ${BENCHMARK.timed.overall.p90}.`;

/** The same sentence for the birth-data coverage of a pair: without birth times random pairs bunch more closely. */
export const benchmarkSentence = (id: CoverageId) => {
  const d = BENCHMARK[id].overall;
  return `Two charts picked at random score about ${d.median} on this evidence, and eight in ten fall between ${d.p10} and ${d.p90}.`;
};

/**
 * Which evidence a side-by-side comparison should use: the fuller evidence only when every chart
 * in it has a birth time, otherwise the common set every one of them can supply.
 */
export const comparableEvidence = (charts: Chart[]): EvidenceMode => (charts.every((c) => !!c.houses) ? "full" : "common");

/* ---------- The two people ---------- */

interface Side {
  who: "you" | "them";
  chart: Chart;
  /** The birth time is known, so the Moon is exact. True even on the common evidence set, where the houses are put aside. */
  timed: boolean;
  /** Without a birth time, the stretch of the zodiac the Moon may occupy (null when the chart carries none: the Moon is then left out). */
  moonArc: Arc | null;
  /** Whether that stretch is the whole local birth day, or the selected sign's part of it. */
  moonAcross: "day" | "selected";
  name: string | null;
  poss: string;
  Poss: string;
  subj: string;
}

function sideOf(chart: Chart, who: "you" | "them", name: string, mode: EvidenceMode, basis: MoonBasis): Side {
  const timed = !!chart.houses;
  const narrowed = basis === "selected" && chart.moon?.source === "selected";
  const moonArc: Arc | null = timed || !chart.moon ? null : narrowed ? { from: chart.moon.from, to: chart.moon.to } : chart.moon.day ?? { from: chart.moon.from, to: chart.moon.to };
  const moonAcross: Side["moonAcross"] = narrowed ? "selected" : "day";
  // The common evidence set: no houses, angles or Vertex for anyone.
  const used: Chart = mode === "common" ? { ...chart, houses: null, moonExact: !!chart.houses, extra: chart.extra ? { chiron: chart.extra.chiron, juno: chart.extra.juno } : undefined } : chart;
  return who === "you" ? { who, chart: used, timed, moonArc, moonAcross, name: null, poss: "your", Poss: "Your", subj: "you" } : { who, chart: used, timed, moonArc, moonAcross, name, poss: `${name}’s`, Poss: `${name}’s`, subj: name };
}

const voice = (s: Side): Voice => (s.who === "you" ? { subj: "you", poss: "your", s: (v) => v, are: "are" } : { subj: s.subj, poss: s.poss, s: (v) => `${v}s`, are: "is" });

interface Resolved {
  /** The point as evidence. */
  id: string;
  lon: number;
  /** Where the point may be: its longitude, or for the Moon without a birth time the stretch it covers. */
  arc: Arc | number;
  /** For such a Moon, what the stretch is: the whole local day, or the selected sign’s part of it. */
  across: Side["moonAcross"] | null;
  name: string;
  sign: string | null;
  house: number | null;
  /** A planet that stands in for something: "the ruler of Sam’s Descendant". */
  suffix: string;
}

const SEVENTH_RULERS = new Set<BodyId>(["mercury", "mars", "jupiter"]);

function resolve(s: Side, target: RuleTarget): Resolved | null {
  const h = s.chart.houses;
  if (target === "axis") return h ? { id: "asc", lon: h.asc, arc: h.asc, across: null, name: "Ascendant", sign: signName(h.asc), house: 1, suffix: "" } : null;
  if (target === "ruler7") {
    if (!h) return null;
    const ruler = SIGNS[signIndex(h.asc + 180)]!.ruler as BodyId;
    // The Sun, Moon and Venus have their own rule, and Saturn to Saturn is shared by an age group.
    if (!SEVENTH_RULERS.has(ruler)) return null;
    const lon = s.chart.bodies[ruler].lon;
    return { id: ruler, lon, arc: lon, across: null, name: POINT_NAMES[ruler], sign: signName(lon), house: houseOf(lon, h.cusps), suffix: `, the ruler of ${s.poss} Descendant` };
  }
  const body = s.chart.bodies[target];
  const untimedMoon = target === "moon" && !s.timed;
  // Without a birth time the Moon is read over the actual local birth day (or the selected sign's part of it), never from noon.
  if (untimedMoon && !s.moonArc) return null;
  const signKnown = !untimedMoon || s.chart.moonSignCertain || (s.moonAcross === "selected" && s.chart.moon?.sign != null);
  return {
    id: target,
    lon: body.lon,
    arc: untimedMoon ? s.moonArc! : body.lon,
    across: untimedMoon ? s.moonAcross : null,
    name: POINT_NAMES[target],
    sign: signKnown ? signName(body.lon) : null,
    house: h ? houseOf(body.lon, h.cusps) : null,
    suffix: "",
  };
}

/**
 * The aspect between two points, if one holds. A Moon without a birth time is an interval of
 * degrees (the actual local birth day): the contact counts only if the same aspect is within the
 * cutoff at every position in it, and it is weighed at its widest orb there.
 */
function contactBetween(a: Resolved, b: Resolved, cutoffs: Orbs): { name: AspectName; orb: number; across: Side["moonAcross"] | null } | null {
  const found = aspectAcross(a.arc, b.arc, cutoffs);
  if (!found) return null;
  const across = a.across === "selected" || b.across === "selected" ? "selected" : a.across ?? b.across;
  return { name: found.name, orb: found.maxOrb, across };
}

const point = (s: Side, r: Resolved, name = r.name, sign = r.sign): EvidencePoint => ({ owner: s.who, point: r.id, name, sign, house: r.house });
const named = (s: Side, r: Resolved, capital: boolean) => `${capital ? s.Poss : s.poss} ${r.name}${r.sign ? ` in ${r.sign}` : ""}`;

/** When the signs of an aspect are not in the elements that aspect usually joins: both things, said once. */
function elementAside(aspect: AspectName, a: Resolved, b: Resolved): string {
  if (!a.sign || !b.sign || a.id === "asc" || b.id === "asc") return "";
  const ea = elementOf(a.lon), eb = elementOf(b.lon);
  const actual = relationOf(ea, eb);
  const usual = aspect === "square" ? "discordant" : aspect === "opposition" || aspect === "sextile" ? "compatible" : "same";
  if (actual === usual) return "";
  const hard = aspect === "square" || aspect === "opposition";
  if (hard && actual === "same") return ` The two signs, ${a.sign} and ${b.sign}, are both ${ea}, so there is a shared feel for ${ELEMENT_FEEL[ea]} alongside the ${aspect}. Both are true, and they are counted once, as this ${aspect}.`;
  if (hard && actual === "compatible") return ` The two signs, ${a.sign} and ${b.sign}, are ${ea} and ${eb}, which feed each other, so the ${aspect} comes with some natural give. It is counted once, as this ${aspect}.`;
  if (actual === "discordant") return ` The two signs, ${a.sign} and ${b.sign}, are ${ea} and ${eb}, which do not mix unaided, so this ${aspect} joins two different styles. It is counted once, as this ${aspect}.`;
  return ` The two signs, ${a.sign} and ${b.sign}, are ${ea} and ${eb}, so this ${aspect} blends two different manners. It is counted once, as this ${aspect}.`;
}

/* ---------- The engine ---------- */

const SAME_SIGN: { area: AreaId; a: BodyId; b: BodyId }[] = [
  { area: "identity", a: "sun", b: "moon" },
  { area: "emotional", a: "moon", b: "moon" },
  { area: "love", a: "venus", b: "venus" },
  { area: "love", a: "venus", b: "moon" },
  { area: "love", a: "venus", b: "mars" },
  { area: "intellectual", a: "mercury", b: "mercury" },
  { area: "physical", a: "mars", b: "venus" },
];

/** One planet in the very sign of the other person's planet, stated on the card. It explains; it adds no points. `A` owns `a`. */
function sameSignNote(area: AreaId, a: BodyId, b: BodyId, A: Side, B: Side, sign: string): string | null {
  const pair = `${a}-${b}`;
  const verb = (s: Side, v: string) => (s.who === "you" ? v : `${v}s`);
  const does = (s: Side, v: string) => (s.who === "you" ? v : `${v}es`);
  if (area === "love" && pair === "venus-mars") return `${B.Poss} Mars is in ${sign}, the sign of ${A.poss} Venus: ${B.subj} ${does(B, "go")} after love the way ${A.subj} ${verb(A, "want")} to be loved.`;
  if (area === "love" && pair === "venus-venus") return `${A.Poss} Venus and ${B.poss} Venus are both in ${sign}: you show love, and want it shown, in the same way.`;
  if (area === "love" && pair === "venus-moon") return `${A.Poss} Venus is in ${sign}, the sign of ${B.poss} Moon: the way ${A.subj} ${verb(A, "show")} love is what makes ${B.subj} feel safe.`;
  if (area === "emotional" && pair === "moon-moon") return `${A.Poss} Moon and ${B.poss} Moon are both in ${sign}: you need the same things in order to feel at home.`;
  if (area === "physical" && pair === "mars-venus") return `${A.Poss} Mars is in ${sign}, the sign of ${B.poss} Venus: what ${A.subj} ${does(A, "go")} after is what ${B.subj} ${A.who === "you" ? "is" : "are"} drawn to.`;
  if (area === "intellectual" && pair === "mercury-mercury") return `${A.Poss} Mercury and ${B.poss} Mercury are both in ${sign}: you think and talk in the same register.`;
  if (area === "identity" && pair === "sun-moon") return `${A.Poss} Sun is in ${sign}, the sign of ${B.poss} Moon: who ${A.subj} ${A.who === "you" ? "are" : "is"} is what ${B.subj} ${verb(B, "need")}.`;
  return null;
}

/** The pairs whose elements are described on each card when no aspect between them is counted. */
const ELEMENT_PAIRS: Record<AreaId, [BodyId, BodyId][]> = {
  identity: [["sun", "sun"], ["sun", "moon"]],
  emotional: [["moon", "moon"]],
  love: [["venus", "venus"]],
  intellectual: [["mercury", "mercury"]],
  physical: [["mars", "mars"], ["venus", "mars"]],
  lasting: [],
};

const NATAL_AREA: Partial<Record<PointId, AreaId>> = { sun: "identity", moon: "emotional", venus: "love", mercury: "intellectual", mars: "physical", saturn: "lasting" };
const TRIGGER_KINDS: { name: AspectName; angle: number; limit: number }[] = [
  { name: "conjunction", angle: 0, limit: 4 }, { name: "opposition", angle: 180, limit: 3 }, { name: "square", angle: 90, limit: 3 }, { name: "trine", angle: 120, limit: 3 }, { name: "sextile", angle: 60, limit: 2 },
];
/** On one end of a difficult natal aspect, these meet it with care; any other planet there sets it off, as in triggers.ts. */
const GENTLE = new Set<PointId>(["moon", "venus", "jupiter"]);

/** Juno counts by conjunction or opposition only, within `SETTINGS.juno.orb`. */
const JUNO_ORBS: Orbs = { conjunction: SETTINGS.juno.orb, opposition: SETTINGS.juno.orb, square: -1, trine: -1, sextile: -1 };

const COMPOSITE_PLANETS: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus"];

/**
 * `you` is the member, `them` the other person.
 * @param opts.evidence "full" (the pair page: everything the two charts can supply) or "common"
 *   (a side-by-side comparison in which not everyone has a birth time: no houses, angles, overlays
 *   or Vertex for anyone, and the Moon only where a contact holds through the whole day).
 */
export function scoresBetween(you: Chart, them: Chart, name: string, opts: { evidence?: EvidenceMode; moon?: MoonBasis; contacts?: ContactRule[]; single?: boolean; saturnMoon?: boolean; hardOuter?: boolean } = {}): Scores {
  const mode: EvidenceMode = opts.evidence ?? "full";
  const basis: MoonBasis = opts.moon ?? "comparable";
  const Y = sideOf(you, "you", name, mode, basis), T = sideOf(them, "them", name, mode, basis);
  const sides: [Side, Side][] = [[Y, T], [T, Y]];
  const factors: Factor[] = [];
  const caps: Record<AreaId, string[]> = { identity: [], emotional: [], love: [], intellectual: [], physical: [], lasting: [] };
  const context: Record<AreaId, string[]> = { identity: [], emotional: [], love: [], intellectual: [], physical: [], lasting: [] };
  /** "<guest>:<planet>:<house>" for a planet already counted as a conjunction with the other's Ascendant (1) or Descendant (7). */
  const onAngle = new Set<string>();

  /* --- Synastry: each contact once, on its own card, and on a second card where the rule says so --- */
  const ruleKey = (r: ContactRule) => `${r.a}-${r.b}`;
  for (const rule of opts.contacts ?? SETTINGS.contacts)
    for (const [A, B] of sides) {
      // The same planet in both charts is one contact, not two.
      if (rule.a === rule.b && A.who === "them") continue;
      const ra = resolve(A, rule.a), rb = resolve(B, rule.b);
      if (!ra || !rb) continue;
      const cutoffs = Object.fromEntries(ASPECT_ORDER.map((n) => [n, Math.min(rule.maxOrb ?? 99, SETTINGS.orbs[n])])) as Orbs;
      const asp = contactBetween(ra, rb, cutoffs);
      if (!asp) continue;
      const weight = taper(asp.orb, cutoffs[asp.name]);
      const axis = rule.b === "axis";
      // The axis is one thing: an opposition to the Ascendant is a conjunction with the Descendant, and is named that way.
      const dsc = axis && asp.name === "opposition";
      const bName = dsc ? "Descendant" : rb.name, bSign = dsc ? signName(rb.lon + 180) : rb.sign;
      const second = axis && asp.name === "square" ? `square ${B.poss} Ascendant–Descendant axis` : `${dsc ? "conjunct" : WORD[asp.name]} ${B.poss} ${bName}${bSign && !(axis && asp.name !== "conjunction" && !dsc) ? ` in ${bSign}` : ""}${rb.suffix}`;
      const title = `${named(A, ra, true)} ${second}`;
      const orbText = asp.across === "selected" ? `at most ${deg(asp.orb)} from exact across the selected Moon sign’s part of the day` : asp.across ? `at most ${deg(asp.orb)} from exact whatever the birth time that day` : `${deg(asp.orb)} from exact`;
      const house = axis && (asp.name === "conjunction" || dsc) && B.chart.houses ? houseOf(ra.lon, B.chart.houses.cusps) : null;
      if (axis && (asp.name === "conjunction" || dsc)) onAngle.add(`${A.who}:${ra.id}:${dsc ? 7 : 1}`);
      const add = (area: AreaId, pts: Pts, role: Factor["role"], text: { plus: string; minus: string }, extra: string) => {
        const first = r1(pts[0] * weight), secondFacet = r1(pts[1] * weight);
        const support = r1(first + Math.max(0, secondFacet)), effort = r1(Math.min(0, secondFacet));
        if (!support && !effort) return;
        const parts = [
          support ? `Adds ${text.plus} (${signed(support)}).` : "",
          effort ? `Asks for effort: ${text.minus} (${signed(effort)}).` : "",
          weight < 1 ? `Weighted at ${Math.round(weight * 100)}% for its orb.` : "",
        ].filter(Boolean).join(" ");
        factors.push({
          area, title, label: `${title}, ${orbText}`, layer: "synastry", role,
          a: point(A, ra), b: point(B, rb, bName, bSign), aspect: asp.name, orb: r1(asp.orb),
          support, effort, points: r1(support + effort),
          experiencedBy: rule.a === "saturn" ? B.who : "both",
          supports: support ? text.plus : "", strains: effort ? text.minus : "",
          note: parts + extra,
          facet: [first, secondFacet],
          raw: { support: r1(pts[0] + Math.max(0, pts[1])), effort: r1(Math.min(0, pts[1])), cutoff: cutoffs[asp.name] },
        });
      };
      const overlayAside = house ? ` It falls in ${B.poss} ${ordinal(house)} house; the house overlay and the conjunction are one contribution, counted here.` : "";
      const context = CONTACT_NOTE[ruleKey(rule)];
      const contextAside = context ? ` ${asp.name === "square" || asp.name === "opposition" ? context.hard : context.soft}` : "";
      add(rule.area, byAspect(rule.pts, asp.name), "primary", CONTACT_TEXT[ruleKey(rule)]!, elementAside(asp.name, ra, rb) + overlayAside + contextAside);
      if (rule.secondary)
        add(rule.secondary.area, byAspect(rule.secondary.pts, asp.name), "adjustment", SECONDARY_TEXT[`${ruleKey(rule)}|${rule.secondary.area}`]!, ` Its main contribution is on ${AREA_TITLES[rule.area]}; here it counts for what it measures on this card, within the cap for such second uses.`);
    }
  const facetOf = (f: Factor): [number, number] => f.facet ?? [f.support, f.effort];
  const primaries = () => factors.filter((f) => f.role === "primary");

  /* --- Same-target mitigation: a supportive contact from the Saturn person softens their Saturn's strain on the same point, once --- */
  const spent = new Set<Factor>();
  // In an order that does not depend on which of the two people is "you": the heaviest strain first.
  const order = (f: Factor) => `${f.aspect}|${f.a.point}|${f.b?.point}|${f.orb}`;
  const strained = primaries().filter((x) => x.area === "lasting" && x.a.point === "saturn" && x.effort < 0 && x.b && ["sun", "moon", "venus"].includes(x.b.point)).sort((p, q) => p.effort - q.effort || q.support - p.support || order(p).localeCompare(order(q)));
  for (const f of strained) {
    const m = SETTINGS.mitigation;
    const helper = primaries()
      .filter((g) => g !== f && !spent.has(g) && g.b && g.aspect && m.aspects.includes(g.aspect) && g.support >= m.minSupport)
      .filter((g) => {
        const ends = [g.a, g.b!];
        const fromSaturnPerson = ends.find((e) => e.owner === f.a.owner && (m.planets as readonly string[]).includes(e.point));
        const toTarget = ends.find((e) => e.owner === f.b!.owner && e.point === f.b!.point);
        return !!fromSaturnPerson && !!toTarget && fromSaturnPerson !== toTarget;
      })
      .sort((p, q) => q.support - p.support || order(p).localeCompare(order(q)))[0];
    if (!helper) continue;
    spent.add(helper);
    const amount = r1(Math.min(m.cap, helper.support, -f.effort));
    f.effortAfter = r1(f.effort + amount);
    f.note += ` ${helper.title} reaches the same point and softens this strain by ${amount.toFixed(1)} (to ${signed(f.effortAfter)}). The structural support is left as it is.`;
    factors.push({
      area: "lasting", title: `${helper.title} softens the Saturn strain on the same ${f.b!.name}`, label: `${helper.title} softens the Saturn strain on the same ${f.b!.name}`,
      layer: "synastry", role: "adjustment", a: helper.a, b: helper.b, aspect: helper.aspect, orb: helper.orb,
      support: amount, effort: 0, points: amount, experiencedBy: f.b!.owner,
      supports: `the strain on the same point lands more softly, because the same person also meets it with ${helper.supports || "support"}`, strains: "",
      note: `Same-target support: the contact is counted in full on ${AREA_TITLES[helper.area]}, and here it reduces the Saturn strain once, by at most ${m.cap}.`,
      mitigates: f.title,
    });
  }

  /* --- Natal promise and activation --- */
  for (const [owner, other] of sides) {
    type Touch = { by: PointId; end: BodyId; aspect: AspectName; orb: number; limit: number; cls: "complicates" | "supports" | "bringsOut"; tight: boolean; pattern: string; key: string };
    const touches: Touch[] = [];
    const lonBy = (id: PointId) => (id === "asc" ? other.chart.houses?.asc : other.chart.bodies[id as BodyId]?.lon);
    const kindOf = (by: PointId, end: BodyId) => {
      const lon = lonBy(by);
      if (lon === undefined) return null;
      const sep = separation(lon, owner.chart.bodies[end].lon);
      return TRIGGER_KINDS.map((k) => ({ ...k, orb: Math.abs(sep - k.angle) })).sort((p, q) => p.orb - q.orb)[0]!;
    };
    const take = (by: PointId, end: BodyId, key: string, basis: string, cls: (k: AspectName) => Touch["cls"] | null) => {
      // The nodes are shown on the Fated card and stay out of every total.
      if (by === "node") return;
      const k = kindOf(by, end);
      if (!k) return;
      const c = cls(k.name);
      if (c) touches.push({ by, end, aspect: k.name, orb: k.orb, limit: k.limit, cls: c, tight: basis.endsWith("close"), pattern: basis.replace(/, (close|wide)$/, "").replace(" opposition ", " opposite ").replace(" conjunction ", " conjunct "), key });
    };
    for (const d of difficultAspects(owner.chart, other.chart, owner.name, other.name)) {
      for (const t of d.triggers) take(t.by, t.end, d.key, d.basis, (k) => (k === "conjunction" && GENTLE.has(t.by) ? "supports" : "complicates"));
      for (const t of d.eased) take(t.by, t.end, d.key, d.basis, () => "supports");
    }
    for (const g of gifts(owner.chart, other.chart, owner.name, other.name)) for (const t of g.broughtOut) take(t.by, t.end, g.key, g.basis, () => "bringsOut");

    const n = SETTINGS.natal;
    const worth = (t: Touch) => (t.cls === "complicates" ? n.complicates : t.cls === "supports" ? n.supports : n.bringsOut) * taper(t.orb, t.limit, n.taper) * (t.tight ? 1 : n.wideShare);
    const areaOf = (t: Touch): AreaId | null => {
      if (NATAL_AREA[t.by]) return NATAL_AREA[t.by]!;
      if (NATAL_AREA[t.end]) return NATAL_AREA[t.end]!;
      const otherEnd = t.key.split("-").find((p) => p !== t.end) as PointId | undefined;
      return (otherEnd && NATAL_AREA[otherEnd]) ?? null;
    };
    // One partner planet on one person's patterns is one activation, however many of that person's aspects share the point.
    const groups = new Map<string, Touch[]>();
    for (const t of touches) {
      const k = `${t.cls === "complicates" ? "c" : "s"}|${t.by}`;
      groups.set(k, [...(groups.get(k) ?? []), t]);
    }
    for (const group of groups.values()) {
      const lead = [...group].sort((p, q) => Math.abs(worth(q)) - Math.abs(worth(p)) || p.orb - q.orb || p.end.localeCompare(q.end))[0]!;
      const area = areaOf(lead);
      const pts = r1(worth(lead));
      if (!area || !pts) continue;
      const patterns = [...new Set([lead.pattern, ...group.map((t) => t.pattern).sort()])];
      const listed = patterns.length > 3 ? `${patterns.slice(0, 3).join("; ")}; and ${patterns.length - 3} more` : patterns.join("; ");
      const ends = [...new Set(group.map((t) => `${WORD[t.aspect]} ${owner.poss} ${POINT_NAMES[t.end]} (${deg(t.orb)})`))];
      const title = `${other.Poss} ${POINT_NAMES[lead.by]} ${WORD[lead.aspect]} ${owner.poss} ${POINT_NAMES[lead.end]}, one end of ${owner.poss} own ${lead.pattern.split(",")[0]!}`;
      const what = lead.cls === "complicates" ? "sets off" : lead.cls === "supports" ? "eases" : "brings out";
      factors.push({
        area, title, label: `${title}, ${deg(lead.orb)} from exact`, layer: "natal-activation", role: "adjustment",
        a: { owner: other.who, point: lead.by, name: POINT_NAMES[lead.by], sign: lead.by === "asc" || (lead.by === "moon" && !other.chart.moonSignCertain) ? null : signName(lonBy(lead.by)!), house: null },
        b: { owner: owner.who, point: lead.end, name: POINT_NAMES[lead.end], sign: signName(owner.chart.bodies[lead.end].lon), house: owner.chart.houses ? houseOf(owner.chart.bodies[lead.end].lon, owner.chart.houses.cusps) : null },
        aspect: lead.aspect, orb: r1(lead.orb),
        support: Math.max(0, pts), effort: Math.min(0, pts), points: pts, experiencedBy: owner.who,
        supports: pts > 0 ? `a ${lead.cls === "supports" ? "difficult" : "supportive"} pattern already in ${owner.poss} own chart is ${lead.cls === "supports" ? "met with support" : "brought out"}` : "",
        strains: pts < 0 ? `a pattern already in ${owner.poss} own chart is set off, and ${owner.subj} ${owner.who === "you" ? "feel" : "feels"} it first` : "",
        note: `${other.Poss} ${POINT_NAMES[lead.by]} ${what} what is already in ${owner.poss} own chart: ${listed}. It is ${ends.slice(0, 3).join(" and ")}. One activation, whatever the number of ${owner.poss} aspects that share the point.`,
      });
    }
  }

  // The natal condition of the planets in a Saturn contact: read as context, and counted once per planet.
  {
    const n = SETTINGS.natal;
    const done = new Set<string>();
    const condition = (s: Side, planet: BodyId, role: "saturn" | "target") => {
      const key = `${s.who}:${planet}`;
      if (done.has(key)) return;
      done.add(key);
      const c = conditionOf(s.chart, planet, { name: s.name });
      context.lasting.push(c.sentence);
      const pts = c.strong ? (role === "saturn" ? n.saturnStrong : n.targetStrong) : c.strained ? (role === "saturn" ? n.saturnStrained : n.targetStrained) : 0;
      if (!pts) return;
      const lon = s.chart.bodies[planet].lon;
      const title = `${s.Poss} ${POINT_NAMES[planet]} in ${signName(lon)} works ${c.strong ? "well" : "under strain"} in ${s.poss} own chart`;
      factors.push({
        area: "lasting", title, label: title, layer: "natal-activation", role: "adjustment",
        a: { owner: s.who, point: planet, name: POINT_NAMES[planet], sign: signName(lon), house: s.chart.houses ? houseOf(lon, s.chart.houses.cusps) : null }, b: null, aspect: null, orb: null,
        support: Math.max(0, pts), effort: Math.min(0, pts), points: pts, experiencedBy: s.who,
        supports: pts > 0 ? (role === "saturn" ? "a Saturn that works well in its own chart brings its steadier side to every contact it makes" : "the point Saturn presses on is well supported in its own chart, and carries the pressure") : "",
        strains: pts < 0 ? (role === "saturn" ? "a Saturn that works under strain in its own chart brings more of its caution and distance" : "the point Saturn presses on is already under strain in its own chart") : "",
        note: `${c.sentence} Counted once for this planet, not once for each contact it makes.`,
      });
    };
    const side = (who: Who) => (who === "you" ? Y : T);
    for (const f of primaries().filter((x) => x.area === "lasting" && x.a.point === "saturn")) {
      condition(side(f.a.owner), "saturn", "saturn");
      if (f.b && ["sun", "moon", "venus"].includes(f.b.point) && f.aspect && f.aspect !== "trine" && f.aspect !== "sextile") condition(side(f.b.owner), f.b.point as BodyId, "target");
    }
  }

  /* --- House overlays: the house owner experiences them --- */
  for (const [guest, host] of sides) {
    const h = host.chart.houses;
    if (!h) continue;
    for (const rule of SETTINGS.overlays.rules) {
      if (rule.planet === "moon" && !guest.timed) continue;
      const lon = guest.chart.bodies[rule.planet].lon;
      if (houseOf(lon, h.cusps) !== rule.house) continue;
      const text = OVERLAY_TEXT[`${rule.planet}-${rule.house}`]!(voice(host), voice(guest));
      const counted = primaries().some((f) => f.area === rule.area && [f.a, f.b].some((e) => e && e.owner === guest.who && e.point === rule.planet));
      const onAxis = onAngle.has(`${guest.who}:${rule.planet}:${rule.house}`);
      const pts = onAxis || !counted ? 0 : rule.points;
      const title = `${guest.Poss} ${POINT_NAMES[rule.planet]} in ${host.poss} ${ordinal(rule.house)} house`;
      factors.push({
        area: rule.area, title, label: title, layer: "overlay", role: "adjustment",
        a: { owner: guest.who, point: rule.planet, name: POINT_NAMES[rule.planet], sign: signName(lon), house: guest.chart.houses ? houseOf(lon, guest.chart.houses.cusps) : null },
        b: { owner: host.who, point: `house-${rule.house}`, name: `${ordinal(rule.house)} House`, sign: null, house: rule.house },
        aspect: null, orb: null, support: Math.max(0, pts), effort: Math.min(0, pts), points: pts, experiencedBy: host.who,
        supports: rule.points > 0 ? text : "", strains: rule.points < 0 ? text : "",
        note: `${upper(text)}. ${onAxis ? `Already counted as the conjunction with ${host.poss} ${rule.house === 7 ? "Descendant" : "Ascendant"}, so it adds nothing a second time.` : counted ? "It reinforces a contact already on this card." : `Context only: no contact on this card involves ${guest.poss} ${POINT_NAMES[rule.planet]}, so there is nothing for it to reinforce and it carries no points.`}`,
      });
    }
  }

  /* --- The midpoint composite: tight aspects between two of its own planets --- */
  {
    const c = SETTINGS.composite;
    const moonOk = Y.timed && T.timed;
    const lon = Object.fromEntries(COMPOSITE_PLANETS.map((id) => [id, midpoint(you.bodies[id].lon, them.bodies[id].lon)])) as Record<BodyId, number>;
    const cls = (name: AspectName) => (name === "conjunction" ? "conj" : name === "trine" || name === "sextile" ? "soft" : "hard");
    const orbs: Orbs = { conjunction: c.orb, opposition: c.orb, square: c.orb, trine: c.orb, sextile: c.sextileOrb };
    for (const rule of c.rules) {
      if (!moonOk && (rule.a === "moon" || rule.b === "moon")) continue;
      const asp = aspectBetween(lon[rule.a], lon[rule.b], orbs);
      if (!asp) continue;
      // The inner planets never really oppose the Sun: such a composite opposition is read as a conjunction.
      const kind = asp.name === "opposition" && rule.a === "sun" && (rule.b === "venus" || rule.b === "mercury") ? "conj" : cls(asp.name);
      const sameKind = (x: Chart, p: BodyId, y: Chart, q: BodyId, table: Orbs) => {
        const found = aspectBetween(x.bodies[p].lon, y.bodies[q].lon, table);
        return !!found && cls(found.name) === kind;
      };
      // A midpoint that only repeats what both birth charts, or both directions of the synastry, already show is not new evidence.
      const inherited = (sameKind(you, rule.a, you, rule.b, NATAL_ORBS) && sameKind(them, rule.a, them, rule.b, NATAL_ORBS)) || (sameKind(you, rule.a, them, rule.b, SETTINGS.orbs) && sameKind(them, rule.a, you, rule.b, SETTINGS.orbs));
      const weight = inherited ? 0 : taper(asp.orb, orbs[asp.name], c.taper);
      const pts = rule[kind];
      const first = r1(pts[0] * weight), second = r1(pts[1] * weight);
      const support = r1(first + Math.max(0, second)), effort = r1(Math.min(0, second));
      if (!inherited && !support && !effort) continue;
      const text = COMPOSITE_TEXT[`${rule.a}-${rule.b}`]!;
      const title = `Composite ${POINT_NAMES[rule.a]} ${WORD[asp.name]} composite ${POINT_NAMES[rule.b]}`;
      const end = (id: BodyId): EvidencePoint => ({ owner: "both", point: `composite-${id}`, name: `Composite ${POINT_NAMES[id]}`, sign: signName(lon[id]), house: null });
      factors.push({
        area: rule.area, title, label: `${title}, ${deg(asp.orb)} from exact`, layer: "composite", role: "adjustment", a: end(rule.a), b: end(rule.b), aspect: asp.name, orb: r1(asp.orb),
        support, effort, points: r1(support + effort), experiencedBy: "both",
        supports: support ? text.plus : "", strains: effort ? text.minus : "",
        note: inherited
          ? "This follows from the midpoint calculation: both birth charts, or both directions between them, already show the same aspect, so it corroborates that theme and adds no points of its own."
          : [support ? `Adds ${text.plus} (${signed(support)}).` : "", effort ? `Asks for effort: ${text.minus} (${signed(effort)}).` : "", "From the chart of the relationship itself, the midpoints of your two charts."].filter(Boolean).join(" "),
      });
    }
  }

  /* --- Juno, on Commitment & Stability: only where a partnership theme is already established there --- */
  {
    const j = SETTINGS.juno;
    const established = primaries().some((f) => f.area === "lasting" && f.support > 0);
    const found: Factor[] = [];
    for (const [A, B] of sides) {
      const juno = A.chart.extra?.juno;
      if (!juno) continue;
      for (const target of j.targets) {
        const rb = resolve(B, target);
        if (!rb) continue;
        // A conjunction or an opposition, within 2° at every position the point may occupy.
        const held = aspectAcross(juno.lon, rb.arc, JUNO_ORBS);
        if (!held) continue;
        const conj = held.name === "conjunction";
        const orb = held.maxOrb;
        const axis = target === "axis";
        const bName = axis ? (conj ? "Ascendant" : "Descendant") : rb.name;
        const bSign = axis && !conj ? signName(rb.lon + 180) : rb.sign;
        const word = axis ? "conjunct" : conj ? "conjunct" : "opposite";
        const title = `${A.Poss} Juno in ${signName(juno.lon)} ${word} ${B.poss} ${bName}${bSign ? ` in ${bSign}` : ""}`;
        const pts = r1(j.points * taper(orb, j.orb, j.taper));
        const expectation = JUNO_SIGN[signIndex(juno.lon)]!.core.split(/(?<=\.)\s+/)[0]!;
        found.push({
          area: "lasting", title, label: `${title}, ${deg(orb)} from exact`, layer: "juno", role: "adjustment",
          a: { owner: A.who, point: "juno", name: "Juno", sign: signName(juno.lon), house: A.chart.houses ? houseOf(juno.lon, A.chart.houses.cusps) : null },
          b: point(B, rb, bName, bSign), aspect: conj || axis ? "conjunction" : "opposition", orb: r1(orb),
          support: pts, effort: 0, points: pts, experiencedBy: "both",
          supports: JUNO_TEXT[target], strains: "",
          note: `Juno marks the terms on which a person commits. ${A.who === "you" ? `${expectation} ` : ""}Here ${JUNO_TEXT[target]}.${!conj && !axis ? " As an opposition it describes a difference in expectations to talk through. It is not counted as a penalty." : ""}`,
        });
      }
    }
    if (found.length && !established) caps.lasting.push(`${found.map((f) => f.title).join("; ")}: within 2°, but no Saturn contact has established a partnership theme on this card for it to reinforce, so Juno adds nothing.`);
    else factors.push(...found);
  }

  /* --- Angle contacts by outer planets: they lead the synthesis and carry no points --- */
  const prominent: Scores["prominent"] = [];
  for (const [A, B] of sides) {
    const h = B.chart.houses;
    if (!h) continue;
    for (const planet of SETTINGS.anglePlanets) {
      const lon = A.chart.bodies[planet].lon;
      const sep = separation(lon, h.asc);
      const dsc = sep > 90;
      const orb = dsc ? 180 - sep : sep;
      if (orb > SETTINGS.angleOrb) continue;
      const established = B.chart.bodies[planet] && houseOf(B.chart.bodies[planet].lon, h.cusps) === (dsc ? 7 : 1);
      prominent.push({
        title: `${A.Poss} ${POINT_NAMES[planet]} conjunct ${B.poss} ${dsc ? "Descendant" : "Ascendant"}`,
        body: `${A.Poss} ${POINT_NAMES[planet]} is conjunct ${B.poss} ${dsc ? "Descendant" : "Ascendant"}, ${deg(orb)} from exact: an angle contact, which puts ${ANGLE_THEME[planet]} at the centre of how ${B.subj} ${B.who === "you" ? "experience" : "experiences"} the relationship.${established ? ` ${B.Poss} own ${POINT_NAMES[planet]} is in ${B.poss} ${dsc ? "7th" : "1st"} house, so this reaches a theme already in ${B.poss} chart, through the relationship axis and not by a direct aspect to that ${POINT_NAMES[planet]}.` : ""} It leads the reading and is kept out of the stability and ease scores.`,
        orb: r1(orb), established: !!established,
      });
    }
  }
  prominent.sort((p, q) => Number(q.established) - Number(p.established) || p.orb - q.orb || p.title.localeCompare(q.title));

  /* TEST ONLY (opts.saturnMoon): every Saturn–Moon opposition or square is one positive contribution on Commitment & Stability, crediting the structure and staying power Saturn can bring: +2 base, +4 when an independent supportive contact reaches the same Moon from the Saturn person's chart (the evidence that gives same-target mitigation), times the usual orb taper, once. No separate mitigation line, no second use on Emotional Compatibility, no activation charge for the same contact. The pressure is described in the reading and is not scored. */
  if (opts.saturnMoon) {
    const isSM = (f: Factor) => f.layer === "synastry" && (f.aspect === "opposition" || f.aspect === "square") && f.b && [f.a.point, f.b.point].sort().join() === "moon,saturn";
    for (const f of factors.filter((x) => x.role === "primary" && isSM(x))) {
      const soft = factors.find((x) => x.mitigates === f.title);
      const base = soft ? 4 : 2;
      const v = r1(base * taper(f.orb ?? 0, f.raw?.cutoff ?? SETTINGS.orbs[f.aspect!]));
      f.support = v; f.effort = 0; f.effortAfter = undefined; f.points = v; f.facet = [v, 0];
      f.note = `${f.note} TEST: scored once as +${v} (${base} at exactness${soft ? ", because independent support for the same Moon is present" : ", with no independent support for the same Moon"}, with the orb weight); the pressure is described in the reading and is not scored.`;
      const key = [`${f.a.owner}:${f.a.point}`, `${f.b!.owner}:${f.b!.point}`].sort().join("~");
      for (let i = factors.length - 1; i >= 0; i--) {
        const x = factors[i]!;
        if (x === soft || (x.role === "adjustment" && (x.layer === "synastry" || x.layer === "natal-activation") && x.b && [`${x.a.owner}:${x.a.point}`, `${x.b.owner}:${x.b.point}`].sort().join("~") === key && (x.aspect === "opposition" || x.aspect === "square"))) factors.splice(i, 1);
      }
    }
  }

  /* TEST ONLY (opts.hardOuter): every square or opposition involving Saturn, Uranus, Neptune or Pluto is one positive contribution on its primary card, crediting what the planet can bring (structure, change, depth): +2 base, +4 when an independent supportive contact (conjunction, trine or sextile, with a support of at least the same-target mitigation minimum) reaches the same point from the outer planet's owner's Sun, Moon, Venus or Jupiter, times the usual orb taper, once. No mitigation line, no second use and no activation charge for the same contact; the pressure is described in the reading. All other aspects keep their table value. An opposition to the Ascendant is the Descendant conjunction and keeps its table value. */
  if (opts.hardOuter) {
    const OUTER = new Set<string>(["saturn", "uranus", "neptune", "pluto"]);
    const GIVERS = new Set<string>(SETTINGS.mitigation.planets);
    const keyOf = (x: Factor) => [`${x.a.owner}:${x.a.point}`, `${x.b!.owner}:${x.b!.point}`].sort().join("~");
    const prims = factors.filter((x) => x.layer === "synastry" && x.role === "primary" && x.b);
    for (const f of prims) {
      if (f.aspect !== "opposition" && f.aspect !== "square") continue;
      const aOuter = OUTER.has(f.a.point), bOuter = OUTER.has(f.b!.point);
      if (!aOuter && !bOuter) continue;
      if (f.aspect === "opposition" && (f.a.point === "asc" || f.b!.point === "asc")) continue;
      const outer = aOuter ? f.a : f.b!, target = aOuter ? f.b! : f.a;
      const soft = prims.find((g) => g !== f && (g.aspect === "conjunction" || g.aspect === "trine" || g.aspect === "sextile") && g.support >= SETTINGS.mitigation.minSupport && ((g.a.owner === outer.owner && GIVERS.has(g.a.point) && g.a.point !== outer.point && g.b!.owner === target.owner && g.b!.point === target.point) || (g.b!.owner === outer.owner && GIVERS.has(g.b!.point) && g.b!.point !== outer.point && g.a.owner === target.owner && g.a.point === target.point)));
      const base = soft ? 4 : 2;
      const v = r1(base * taper(f.orb ?? 0, f.raw?.cutoff ?? SETTINGS.orbs[f.aspect]));
      const key = keyOf(f);
      f.support = v; f.effort = 0; f.effortAfter = undefined; f.points = v; f.facet = [v, 0];
      f.note = `${f.note} TEST: scored once as +${v} (${base} at exactness${soft ? `, because ${soft.title} is independent support for the same point` : ", with no independent support for the same point"}, with the orb weight); the pressure is described in the reading and is not scored.`;
      for (let i = factors.length - 1; i >= 0; i--) {
        const x = factors[i]!;
        if (x === f || !x.b) { if (x.mitigates === f.title) factors.splice(i, 1); continue; }
        if (x.mitigates === f.title || (x.role === "adjustment" && (x.layer === "synastry" || x.layer === "natal-activation") && (x.aspect === "opposition" || x.aspect === "square") && keyOf(x) === key)) factors.splice(i, 1);
      }
    }
  }

  const activations = factors.filter((f) => f.layer === "natal-activation" && f.b).map((f) => ({ ...f }));

  /* --- Counting a contact once ---
   * One contact between the two charts is scored in full on one card. Anywhere else it can leave at most
   * one capped adjustment (a second use, or an activation of a natal pattern, whichever is larger), and a
   * separate natal-activation charge on the contact's own card needs distinct evidence, so it is not made.
   * An outer planet on the other person's Ascendant or Descendant is an angle contact: it leads the
   * summary and the Fated card, and does not also activate a natal pattern. */
  {
    const contactKey = (f: Factor) => (f.a && f.b && f.aspect ? [`${f.a.owner}:${f.a.point}`, `${f.b.owner}:${f.b.point}`].sort().join("~") + `|${f.aspect}` : null);
    const primaryAreas = new Map<string, Set<AreaId>>();
    for (const f of factors) {
      const k = f.role === "primary" ? contactKey(f) : null;
      if (k) primaryAreas.set(k, (primaryAreas.get(k) ?? new Set()).add(f.area));
    }
    const outer = new Set(["uranus", "neptune", "pluto"]);
    const drop = new Set<Factor>();
    const secondary = new Map<string, Factor[]>();
    for (const f of factors) {
      if (f.mitigates || f.role !== "adjustment") continue;
      if (f.layer === "natal-activation" && f.b && f.a.point === "asc" && outer.has(f.b.point) && (f.orb ?? 99) <= SETTINGS.angleOrb) { drop.add(f); continue; }
      if (f.layer !== "synastry" && f.layer !== "natal-activation") continue;
      const k = contactKey(f);
      if (!k) continue;
      if (f.layer === "natal-activation" && (primaryAreas.get(k)?.has(f.area) || (opts.single && primaryAreas.has(k)))) { drop.add(f); continue; }
      secondary.set(k, [...(secondary.get(k) ?? []), f]);
    }
    for (const group of secondary.values()) {
      const byCard = new Map<AreaId, Factor[]>();
      for (const f of group) if (!drop.has(f)) byCard.set(f.area, [...(byCard.get(f.area) ?? []), f]);
      // At most one adjustment line for this contact across every card other than its own.
      const all = [...byCard.values()].flat().sort((p, q) => Math.abs(q.points) - Math.abs(p.points) || Number(p.layer !== "synastry") - Number(q.layer !== "synastry") || AREA_ORDER.indexOf(p.area) - AREA_ORDER.indexOf(q.area) || `${p.a.point}>${p.b?.point ?? ""}`.localeCompare(`${q.a.point}>${q.b?.point ?? ""}`));
      for (const f of all.slice(1)) drop.add(f);
    }
    if (drop.size) for (let i = factors.length - 1; i >= 0; i--) if (drop.has(factors[i]!)) factors.splice(i, 1);
  }

  /* --- The cards --- */
  const moonsExact = Y.timed && T.timed;
  const usableMoon = (s: Side) => s.timed || s.chart.moonSignCertain || (s.moonAcross === "selected" && s.chart.moon?.sign != null);
  const areas: AreaScore[] = AREA_ORDER.map((id) => {
    const own = factors.filter((f) => f.area === id).sort((p, q) => Math.abs(q.support) + Math.abs(q.effort) - (Math.abs(p.support) + Math.abs(p.effort)) || p.label.localeCompare(q.label));
    const sum = (xs: Factor[], of: (f: Factor) => number) => xs.reduce((t, f) => t + tenths(of(f)), 0) / 10;
    const prim = own.filter((f) => f.role === "primary");
    const mitigation = sum(own.filter((f) => !!f.mitigates), (f) => f.points);
    const layer = (pick: (f: Factor) => boolean, cap: number, what: string, positiveOnly = false) => {
      const raw = sum(own.filter(pick), (f) => f.points);
      const capped = clamp(raw, positiveOnly ? 0 : -cap, cap);
      if (capped !== raw) caps[id].push(`${what} add up to ${signed(raw)} and are capped at ${signed(capped)}.`);
      return capped;
    };
    const secondary = layer((f) => f.layer === "synastry" && f.role === "adjustment" && !f.mitigates, SETTINGS.secondaryCap, "Contacts counted here a second time");
    const natal = layer((f) => f.layer === "natal-activation", SETTINGS.natal.cap, "Natal promise and activation");
    const overlay = layer((f) => f.layer === "overlay", SETTINGS.overlays.cap, "House overlays");
    const comp = layer((f) => f.layer === "composite", SETTINGS.composite.cap, "Composite aspects");
    const juno = layer((f) => f.layer === "juno", SETTINGS.juno.cap, "Juno contacts", true);
    const first = sum(prim, (f) => facetOf(f)[0]), second = r1(sum(prim, (f) => facetOf(f)[1]) + mitigation);
    const adjustments = r1(secondary + natal + overlay + comp + juno);
    const total = SETTINGS.base + first + second + adjustments;
    const raw = clamp(r1(total), 0, 100);
    const score = Math.round(raw);
    const computed = id !== "emotional" || moonsExact || own.length > 0;

    const highlights: string[] = [];
    for (const s of SAME_SIGN.filter((x) => x.area === id))
      for (const [A, B] of sides) {
        if (s.a === s.b && A.who === "them") continue;
        if ((s.a === "moon" && !usableMoon(A)) || (s.b === "moon" && !usableMoon(B))) continue;
        const la = A.chart.bodies[s.a].lon, lb = B.chart.bodies[s.b].lon;
        if (signIndex(la) !== signIndex(lb)) continue;
        const note = sameSignNote(id, s.a, s.b, A, B, signName(la));
        if (note && !highlights.includes(note)) highlights.push(note);
      }

    // The elements, planet by planet, for the pairs no counted aspect already describes.
    const clauses: string[] = [];
    for (const [a, b] of ELEMENT_PAIRS[id])
      for (const [A, B] of sides) {
        if (a === b && A.who === "them") continue;
        if ((a === "moon" && !usableMoon(A)) || (b === "moon" && !usableMoon(B))) continue;
        if (own.some((f) => f.layer === "synastry" && f.a.owner === A.who && f.a.point === a && f.b?.owner === B.who && f.b.point === b)) continue;
        if (own.some((f) => f.layer === "synastry" && f.a.owner === B.who && f.a.point === b && f.b?.owner === A.who && f.b.point === a)) continue;
        const la = A.chart.bodies[a].lon, lb = B.chart.bodies[b].lon;
        const ea = elementOf(la), eb = elementOf(lb);
        const relation = relationOf(ea, eb);
        clauses.push(`${A.poss} ${POINT_NAMES[a]} in ${signName(la)} and ${B.poss} ${POINT_NAMES[b]} in ${signName(lb)} are ${relation === "same" ? `both ${ea}, the same kind of energy` : relation === "compatible" ? `${ea} and ${eb}, which feed each other` : `${ea} and ${eb}, which do not mix unaided`}`);
      }
    const elements = clauses.length ? ` By element, where no close aspect joins them: ${clauses.join("; ")}. This describes rapport and carries no points.` : "";

    const eff = (f: Factor) => f.effortAfter ?? f.effort;
    const first1 = (f: Factor) => Number(f.role === "primary");
    const best = [...own].filter((f) => f.support > 0 && f.supports).sort((p, q) => first1(q) - first1(p) || q.support - p.support || p.label.localeCompare(q.label))[0];
    const worst = [...own].filter((f) => eff(f) < 0 && f.strains).sort((p, q) => first1(q) - first1(p) || eff(p) - eff(q) || p.label.localeCompare(q.label))[0];
    const lead = !computed
      ? "Without both birth times the Moon cannot be placed closely enough for any contact to hold through the day, so this card is not scored and is left out of the overall number."
      : !best && !worst
        ? `No close contact between your charts adds to this card or takes from it, so it rests at its starting point of ${SETTINGS.base}.`
        : [
            best ? `The strongest support here is ${lower(best.title)}: ${best.supports}.` : "Nothing close between your charts adds support here.",
            worst ? (worst === best ? `The same contact is also the clearest strain: ${worst.strains}.` : `The clearest strain is ${lower(worst.title)}: ${worst.strains}.`) : "No close contact strains it.",
          ].join(" ");

    return {
      id, title: AREA_TITLES[id], about: AREA_ABOUT[id], score, raw, band: bandOf(score), computed, synthesis: lead + elements,
      facets: [{ label: FACETS[id][0], points: first }, { label: FACETS[id][1], points: second }],
      adjustments, support: sum(own, (f) => f.support), effort: sum(own, (f) => f.effort), factors: own, caps: caps[id], context: context[id], highlights,
    };
  });

  const usable = areas.filter((a) => a.computed);
  const weight = usable.reduce((t, a) => t + SETTINGS.areaWeights[a.id], 0);
  // The overall comes from the unrounded cards and is rounded once; the band is read from that displayed number.
  const overall = Math.round(usable.reduce((t, a) => t + a.raw * SETTINGS.areaWeights[a.id], 0) / weight);

  /* --- The relationship in brief --- */
  const all = areas.flatMap((a) => a.factors);
  const eff = (f: Factor) => f.effortAfter ?? f.effort;
  const strongest = [...all].filter((f) => f.support > 0 && f.supports).sort((p, q) => Number(q.role === "primary") - Number(p.role === "primary") || q.support - p.support || p.label.localeCompare(q.label))[0] ?? null;
  const friction = [...all].filter((f) => eff(f) < 0 && f.strains).sort((p, q) => Number(q.role === "primary") - Number(p.role === "primary") || eff(p) - eff(q) || p.label.localeCompare(q.label))[0] ?? null;
  const changed = all.filter((f) => f.role === "adjustment" && f.points !== 0).sort((p, q) => Math.abs(q.points) - Math.abs(p.points) || p.label.localeCompare(q.label)).slice(0, 4);
  const synthesis = [
    ...prominent.slice(0, 1).map((p) => p.body),
    strongest ? `What most supports you and ${name} is ${lower(strongest.title)} (${AREA_TITLES[strongest.area]}): ${strongest.supports}.` : `No close contact between your charts stands out as support for you and ${name}.`,
    friction ? (friction === strongest ? `The same contact is the clearest friction: ${friction.strains}.` : `The clearest friction is ${lower(friction.title)} (${AREA_TITLES[friction.area]}): ${friction.strains}.`) : "No close contact stands out as friction.",
  ].join(" ");

  /* --- Coverage --- */
  const houses = !!Y.chart.houses && !!T.chart.houses;
  const coverage: Coverage = {
    id: mode === "common" ? "common" : Y.timed && T.timed ? "timed" : !Y.timed && !T.timed ? "bothUntimed" : "oneUntimed",
    evidence: mode,
    label: mode === "common" ? "Common Evidence" : "Full Evidence",
    yourBirthTime: Y.timed,
    theirBirthTime: T.timed,
    summary:
      mode === "common"
        ? "Common evidence: houses, angles, house overlays and the Vertex are left out for everyone, and the Moon counts only where a contact holds whatever the birth time that day, so that people with and without a birth time are scored on the same footing."
        : moonsExact
          ? "Full evidence: both birth times are known, so the Moon, the relationship axis, house overlays and the composite Moon all take part."
          : `Fuller evidence where it exists: ${!Y.timed && !T.timed ? "neither birth time is known" : `${!Y.timed ? "your" : `${name}’s`} birth time is not known`}, so that chart has no houses or angles, and its Moon counts only where a contact holds whatever the birth time that day.`,
    used: [
      { label: "Aspects Between The Charts", used: true },
      { label: "Moon Contacts", used: moonsExact || all.some((f) => f.a.point === "moon" || f.b?.point === "moon") },
      { label: "Relationship Axis", used: !!Y.chart.houses || !!T.chart.houses },
      { label: "House Overlays", used: !!Y.chart.houses || !!T.chart.houses },
      { label: "Composite Moon", used: moonsExact },
      { label: "Juno", used: !!you.extra?.juno && !!them.extra?.juno },
    ],
  };
  const notes: string[] = [];
  if (mode === "common") notes.push("These scores use the common evidence set, so that everyone in the comparison is scored on the same footing. Each person’s own page uses the fuller evidence where a birth time allows it, so a number there can differ from the one here.");
  else if (!houses) notes.push("Without both birth times the relationship axis, the houses and the composite Moon are left out, and a Moon without a birth time counts only where a contact holds through the whole day, so these scores rest on less evidence.");

  if (basis === "selected") {
    const who = [Y, T].filter((x) => x.moonAcross === "selected" && x.moonArc && !x.timed).map((x) => (x.who === "you" ? "your" : x.poss));
    coverage.summary = `${CONDITIONAL_LABEL}: ${who.join(" and ")} Moon is read across the selected sign’s part of the birth day, which is shorter than the whole day, so more Moon contacts can hold. It holds only if the selected sign is right, and it is not the comparable score. ${coverage.summary}`;
    notes.unshift(`${CONDITIONAL_LABEL}. This reading is true only if the selected Moon sign is right. The comparable score, which is the one used in every comparison, reads the Moon across the whole day.`);
  }

  return { version: SCORING_VERSION, overall, band: overallBandOf(overall), synthesis, strongest, friction, activations, changed, prominent, areas, coverage, notes, moonBasis: basis };
}
