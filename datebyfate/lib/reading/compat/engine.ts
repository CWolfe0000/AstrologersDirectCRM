import type { BodyId, Chart } from "@/lib/astro/types";
import { POINT_NAMES, SIGNS, aspectBetween, elementOf, houseOf, signIndex, signName, type AspectName, type Element, type Orbs } from "@/lib/astro/zodiac";
import { ASPECT_WRITEUPS, type WriteupAspect } from "./aspect-writeups";
import type { NeedRowId, NeedsProfile } from "./needs";
import { pronounSet, type Pronouns } from "@/lib/pronouns";

/**
 * The pair reading's Compatibility section: four descriptive conclusions, each chosen by explicit rules from chart
 * evidence and rendered from prewritten copy. No number, band or ring is produced for a member. The whole-number
 * priorities only decide which evidence leads. The same charts and the same version always give the same reading.
 */
export const COMPAT_VERSION = "1.0.0-draft";

/** Eligibility by orb, with no taper: a contact qualifies or it does not. */
export const COMPAT_ORBS = {
  /** Any contact not named below. */
  default: 4,
  /** A planet-to-planet conjunction involving a Sun or Moon. */
  luminaryConjunction: 7,
  /** Venus or Jupiter by conjunction, trine or sextile to a personal planet. */
  beneficSoft: 5,
  /** Contacts to the Ascendant–Descendant axis. */
  axis: 4,
  /** Venus or Mars with Pluto. */
  pluto: 3,
  /** Juno, by conjunction or opposition only. */
  juno: 3,
  /** A specific exception, under test: a Venus–Mars square between the two charts. */
  venusMarsSquare: 5,
};

/** Internal grades (whole numbers) that rank evidence within a card. Never shown to a member. */
export const COMPAT_PRIORITY = {
  /** Times the absolute grade of the contact's write-up (1–8). */
  perGrade: 10,
  /** Within 1° of exact, and within 2°. */
  within1: 20,
  within2: 10,
  /** Each end that rules its owner's Ascendant or Descendant. */
  ruler: 15,
  /** A hard Saturn or outer-planet contact whose target is independently supported from the same chart. */
  corroborated: 10,
  /** Sign and element evidence outside aspect orb. */
  sharedSign: 45,
  sameElement: 30,
  compatibleElement: 20,
  overlay: 40,
  composite: 35,
};

export type Who = "you" | "them";
export type CardId = "elemental" | "domestic" | "chemistry" | "building";
export const CARD_TITLES: Record<CardId, string> = { elemental: "Elemental Compatibility", domestic: "Domestic Harmony", chemistry: "Physical Chemistry", building: "Building A Life Together" };

export interface Evidence {
  id: string;
  kind: "aspect" | "shared-sign" | "element" | "overlay" | "composite";
  /** Title Case, with ownership: "Your Mercury Conjunct Khaled’s Mars In Pisces". */
  title: string;
  /** The prewritten passage for this finding. */
  text: string;
  a?: { owner: Who; point: string };
  b?: { owner: Who; point: string };
  aspect?: AspectName;
  orb?: number;
  /** What the finding describes. */
  interaction: "support" | "pressure";
  /** Internal whole-number grade. */
  priority: number;
  /** Rulerships, corroboration and reliability, in words. */
  notes: string[];
  /** For a hard Saturn or outer-planet contact: the id of the independent support reaching the same point. */
  supportedBy?: string;
  /** Descriptions of the same connection folded into this one (a shared sign and a conjunction between the same two points). */
  merged?: string[];
}

export interface CompatCard {
  id: CardId;
  title: string;
  headline: string;
  synthesis: string;
  evidence: Evidence[];
  /** The id of the rule that chose the headline, and why. */
  rule: string;
  trace: string[];
  limited: boolean;
  /** The natal needs and recurring patterns this conclusion draws on, and whose they are. */
  draws: string[];
}
export interface CompatReading { version: string; cards: CompatCard[]; evidence: Evidence[] }

const PERSONAL = new Set(["sun", "moon", "mercury", "venus", "mars"]);
const OUTER = new Set(["saturn", "uranus", "neptune", "pluto"]);
const SOFT = new Set<AspectName>(["conjunction", "trine", "sextile"]);
const WORD: Record<AspectName, string> = { conjunction: "Conjunct", trine: "Trine", sextile: "Sextile", opposition: "Opposite", square: "Square" };
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

function orbFor(a: string, b: string, aspect: AspectName): number {
  if (aspect === "square" && ((a === "venus" && b === "mars") || (a === "mars" && b === "venus"))) return COMPAT_ORBS.venusMarsSquare;
  if (a === "axis" || b === "axis") return COMPAT_ORBS.axis;
  if ((a === "pluto" || b === "pluto") && (a === "venus" || b === "venus" || a === "mars" || b === "mars")) return COMPAT_ORBS.pluto;
  if (aspect === "conjunction" && (a === "sun" || a === "moon" || b === "sun" || b === "moon")) return COMPAT_ORBS.luminaryConjunction;
  if (SOFT.has(aspect) && ((["venus", "jupiter"].includes(a) && PERSONAL.has(b)) || (["venus", "jupiter"].includes(b) && PERSONAL.has(a)))) return COMPAT_ORBS.beneficSoft;
  return COMPAT_ORBS.default;
}

const relation = (x: Element, y: Element): "same" | "compatible" | "different" =>
  x === y ? "same" : (x === "fire" && y === "air") || (x === "air" && y === "fire") || (x === "earth" && y === "water") || (x === "water" && y === "earth") ? "compatible" : "different";

interface Side { who: Who; chart: Chart; poss: string; Poss: string; name: string; moonDegree: boolean; moonSign: boolean; asc: BodyId | null; dsc: BodyId | null }

function side(chart: Chart, who: Who, name: string): Side {
  const h = chart.houses;
  return {
    who, chart, name: who === "you" ? "you" : name, poss: who === "you" ? "your" : `${name}’s`, Poss: who === "you" ? "Your" : `${name}’s`,
    // The Moon's degree needs a birth time; its sign can still be certain without one.
    moonDegree: !!h || !!chart.moonExact, moonSign: !!h || !!chart.moonExact || chart.moonSignCertain,
    asc: h ? (SIGNS[signIndex(h.asc)]!.ruler as BodyId) : null, dsc: h ? (SIGNS[signIndex(h.asc + 180)]!.ruler as BodyId) : null,
  };
}

const lonOf = (s: Side, point: string): number | null => {
  if (point === "axis") return s.chart.houses ? s.chart.houses.asc : null;
  if (point === "ruler7") return s.dsc ? s.chart.bodies[s.dsc].lon : null;
  if (point === "moon" && !s.moonDegree) return null;
  return s.chart.bodies[point as BodyId].lon;
};
const rulerNote = (s: Side, point: string): string | null => {
  if (!PERSONAL.has(point) && !OUTER.has(point) && point !== "jupiter") return null;
  const roles = [s.asc === point ? "Ascendant" : null, s.dsc === point ? "Descendant" : null].filter(Boolean);
  const parts: string[] = [];
  if (roles.length) parts.push(`${cap(s.poss)} ${POINT_NAMES[point as BodyId]} rules ${s.poss} ${roles.join(" and ")}.`);
  // A planet that rules the sign where its owner's own chart ruler sits is tied to that ruler.
  if (s.asc && s.asc !== point && SIGNS[signIndex(s.chart.bodies[s.asc].lon)]!.ruler === point)
    parts.push(`${cap(s.poss)} ${POINT_NAMES[point as BodyId]} rules ${signName(s.chart.bodies[s.asc].lon)}, where ${s.poss} chart ruler, ${POINT_NAMES[s.asc]}, sits.`);
  return parts.length ? parts.join(" ") : null;
};

/** Every qualifying finding between the two charts, as one record each. */
export function gatherEvidence(you: Chart, them: Chart, name: string): Evidence[] {
  const Y = side(you, "you", name), T = side(them, "them", name);
  const out: Evidence[] = [];
  const seen = new Set<string>();

  for (const key of Object.keys(ASPECT_WRITEUPS)) {
    const [ka, kb] = key.split("-") as [string, string];
    for (const [A, B] of [[Y, T], [T, Y]] as const) {
      if (ka === kb && A.who === "them") continue;
      const la = lonOf(A, ka), lb = lonOf(B, kb);
      if (la == null || lb == null) continue;
      // Saturn to the Descendant ruler is a fallback: a named row for that planet takes precedence.
      if (kb === "ruler7" && ASPECT_WRITEUPS[`saturn-${B.dsc}`]) continue;
      const orbs = Object.fromEntries((["conjunction", "trine", "sextile", "opposition", "square"] as AspectName[]).map((n) => [n, orbFor(ka, kb === "ruler7" ? B.dsc! : kb, n)])) as Orbs;
      const asp = aspectBetween(la, lb, orbs);
      if (!asp) continue;
      const pa = ka === "axis" ? "asc" : ka, pb = kb === "axis" ? "asc" : kb === "ruler7" ? B.dsc! : kb;
      const id = [`${A.who}:${pa}`, `${B.who}:${pb}`].sort().join("~") + `|${asp.name}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const w = ASPECT_WRITEUPS[key]![asp.name as WriteupAspect];
      const onDsc = kb === "axis" && asp.name === "opposition";
      const nameOf = (s: Side, k: string, p: string) => (k === "axis" ? `${s.Poss} ${onDsc ? "Descendant" : "Ascendant"}` : `${s.Poss} ${POINT_NAMES[p as BodyId]}${k === "ruler7" ? " (Descendant Ruler)" : ""} In ${signName(lonOf(s, k)!)}`);
      const notes = [ka !== "axis" ? rulerNote(A, pa) : null, kb !== "axis" ? rulerNote(B, pb) : null].filter((x): x is string => !!x);
      const close = asp.orb <= 1 ? COMPAT_PRIORITY.within1 : asp.orb <= 2 ? COMPAT_PRIORITY.within2 : 0;
      out.push({
        id, kind: "aspect", title: `${nameOf(A, ka, pa)} ${onDsc ? "Conjunct" : WORD[asp.name]} ${nameOf(B, kb, pb)}`, text: ka === kb ? w.text : personify(w.text, [{ label: ka === "axis" ? "Ascendant" : POINT_NAMES[pa as BodyId], name: A.who === "you" ? "you" : A.name, poss: A.poss }, { label: kb === "axis" ? "Ascendant" : POINT_NAMES[pb as BodyId], name: B.who === "you" ? "you" : B.name, poss: B.poss }, ...(kb === "axis" || kb === "ruler7" ? [{ label: "angle owner".replace("person", ""), name: B.who === "you" ? "you" : B.name, poss: B.poss }] : [])]),
        a: { owner: A.who, point: pa }, b: { owner: B.who, point: pb }, aspect: asp.name, orb: Math.round(asp.orb * 10) / 10,
        interaction: w.priority >= 0 ? "support" : "pressure",
        priority: Math.abs(w.priority) * COMPAT_PRIORITY.perGrade + close + notes.length * COMPAT_PRIORITY.ruler, notes,
      });
    }
  }

  // A hard Saturn or outer-planet contact is read with any independent support reaching the same point from the same chart.
  for (const f of out) {
    if (f.kind !== "aspect" || (f.aspect !== "square" && f.aspect !== "opposition")) continue;
    const outer = OUTER.has(f.a!.point) ? f.a! : OUTER.has(f.b!.point) ? f.b! : null;
    if (!outer || f.a!.point === "asc" || f.b!.point === "asc") continue;
    const target = outer === f.a ? f.b! : f.a!;
    const giver = (e: { owner: Who; point: string }) => e.owner === outer.owner && ["sun", "moon", "venus", "jupiter"].includes(e.point) && e.point !== outer.point;
    const hit = (e: { owner: Who; point: string }) => e.owner === target.owner && e.point === target.point;
    const s = out.find((g) => g !== f && g.kind === "aspect" && SOFT.has(g.aspect!) && ((giver(g.a!) && hit(g.b!)) || (giver(g.b!) && hit(g.a!))));
    if (s) { f.supportedBy = s.id; f.priority += COMPAT_PRIORITY.corroborated; f.notes.push(`${s.title} independently reaches the same ${POINT_NAMES[target.point as BodyId] ?? "point"}, so the support and the pressure are read together.`); }
  }

  // Contacts to the IC, the root of home and belonging (reliable only with a birth time), by conjunction within the axis orb.
  const IC_TEXT: Partial<Record<string, { text: string; interaction: "support" | "pressure" }>> = {
    moon: { text: "feelings and moods land where the other person feels most at home, which can make the home feel emotionally recognized.", interaction: "support" },
    venus: { text: "affection lands at the foundation of the other person’s sense of home and belonging.", interaction: "support" },
    sun: { text: "presence lands at the foundation of the other person’s sense of home, so the home can feel organized around them.", interaction: "support" },
    jupiter: { text: "generosity and a wider outlook land at the foundation of the other person’s home life.", interaction: "support" },
    saturn: { text: "steadiness and responsibility land at the foundation of the other person’s home, with the weight of expectations that can come with it.", interaction: "support" },
    mars: { text: "energy and directness land at the foundation of the other person’s home, which can stir it or unsettle it.", interaction: "pressure" },
  };
  for (const [G, H] of [[Y, T], [T, Y]] as const) {
    if (!H.chart.houses) continue;
    const ic = H.chart.houses.mc + 180;
    for (const p of Object.keys(IC_TEXT)) {
      if (p === "moon" && !G.moonDegree) continue;
      const asp = aspectBetween(G.chart.bodies[p as BodyId].lon, ic, { conjunction: COMPAT_ORBS.axis, opposition: -1, square: -1, trine: -1, sextile: -1 });
      if (!asp) continue;
      const t = IC_TEXT[p]!;
      const id = `ic|${G.who}:${p}~${H.who}:ic`;
      out.push({ id, kind: "aspect", title: `${G.Poss} ${POINT_NAMES[p as BodyId]} In ${signName(G.chart.bodies[p as BodyId].lon)} Conjunct ${H.Poss} IC`, text: cap(t.text), a: { owner: G.who, point: p }, b: { owner: H.who, point: "ic" }, aspect: "conjunction", orb: Math.round(asp.orb * 10) / 10, interaction: t.interaction, priority: 60 + (asp.orb <= 1 ? COMPAT_PRIORITY.within1 : asp.orb <= 2 ? COMPAT_PRIORITY.within2 : 0), notes: [] });
    }
  }

  // Juno, the point of committed partnership: supporting context only, by conjunction or opposition within 3°.
  for (const [G, H] of [[Y, T], [T, Y]] as const) {
    const juno = G.chart.extra?.juno;
    if (!juno) continue;
    for (const target of ["sun", "moon", "venus", "mars", "axis"]) {
      const lb = lonOf(H, target);
      if (lb == null) continue;
      const asp = aspectBetween(juno.lon, lb, { conjunction: COMPAT_ORBS.juno, opposition: COMPAT_ORBS.juno, square: -1, trine: -1, sextile: -1 });
      if (!asp) continue;
      const dsc = target === "axis" && asp.name === "opposition";
      const tName = target === "axis" ? `${H.Poss} ${dsc ? "Descendant" : "Ascendant"}` : `${H.Poss} ${POINT_NAMES[target as BodyId]} In ${signName(lb)}`;
      out.push({ id: `juno|${G.who}~${H.who}:${target}|${asp.name}`, kind: "aspect", title: `${G.Poss} Juno In ${signName(juno.lon)} ${dsc || asp.name === "conjunction" ? "Conjunct" : "Opposite"} ${tName}`, text: `Juno, the point of committed partnership, ${asp.name === "conjunction" || dsc ? "joins" : "faces"} ${target === "axis" ? `${H.poss} ${dsc ? "Descendant" : "Ascendant"}` : `${H.poss} ${POINT_NAMES[target as BodyId]}`}: supporting context for commitment, where ${asp.name === "opposition" && !dsc ? "expectations of partnership may differ" : "the idea of a lasting partnership feels close to hand"}.`, a: { owner: G.who, point: "juno" }, b: { owner: H.who, point: target === "axis" ? "asc" : target }, aspect: asp.name, orb: Math.round(asp.orb * 10) / 10, interaction: "support", priority: 50, notes: [] });
    }
  }

  // Sign and element affinity, labelled as such and never as an aspect.
  const signPairs: [Side, string, Side, string, string][] = [[Y, "sun", T, "sun", "Suns"], [Y, "moon", T, "moon", "Moons"], [Y, "sun", T, "moon", ""], [Y, "moon", T, "sun", ""], [Y, "venus", T, "mars", ""], [T, "venus", Y, "mars", ""]];
  for (const [A, pa, B, pb, plural] of signPairs) {
    if ((pa === "moon" && !A.moonSign) || (pb === "moon" && !B.moonSign)) continue;
    const la = A.chart.bodies[pa as BodyId].lon, lb = B.chart.bodies[pb as BodyId].lon;
    const rel = relation(elementOf(la), elementOf(lb));
    const same = signIndex(la) === signIndex(lb);
    const venusMars = pa === "venus";
    const apart = Math.abs(((la - lb + 540) % 360) - 180);
    const pair = plural ? `Both ${plural}` : `${A.Poss} ${POINT_NAMES[pa as BodyId]} And ${B.Poss} ${POINT_NAMES[pb as BodyId]}`;
    const notes = [rulerNote(A, pa), rulerNote(B, pb)].filter((x): x is string => !!x);
    if (same)
      out.push({ id: `sign|${A.who}:${pa}~${B.who}:${pb}`, kind: "shared-sign", title: `${pair} In ${signName(la)}`, a: { owner: A.who, point: pa }, b: { owner: B.who, point: pb }, interaction: "support", notes,
        text: venusMars ? `A shared-sign connection, about ${Math.round(apart)}° apart: ${A.poss} way of giving affection and ${B.poss} way of pursuing what is wanted speak the same ${signName(la)} language, even without a close aspect.` : `A shared sign: the two of you meet the world${pa === "moon" || pb === "moon" ? " and settle" : ""} in the same ${signName(la)} manner, which gives a familiarity that does not depend on a close aspect.`,
        priority: COMPAT_PRIORITY.sharedSign + notes.length * COMPAT_PRIORITY.ruler });
    else if (!venusMars || rel !== "different")
      out.push({ id: `element|${A.who}:${pa}~${B.who}:${pb}`, kind: "element", title: `${A.Poss} ${POINT_NAMES[pa as BodyId]} In ${signName(la)} And ${B.Poss} ${POINT_NAMES[pb as BodyId]} In ${signName(lb)}`, a: { owner: A.who, point: pa }, b: { owner: B.who, point: pb }, interaction: rel === "different" ? "pressure" : "support", notes,
        text: rel === "same" ? `Both are ${elementOf(la)} signs, an elemental affinity: the same kind of energy, which tends to be understood without explanation.` : rel === "compatible" ? `${cap(elementOf(la))} and ${elementOf(lb)} are compatible elements: different in style, and able to feed each other.` : `${cap(elementOf(la))} and ${elementOf(lb)} are elements that do not blend unaided, so each may need the other’s way of responding explained.`,
        priority: (rel === "same" ? COMPAT_PRIORITY.sameElement : rel === "compatible" ? COMPAT_PRIORITY.compatibleElement : 15) + notes.length * COMPAT_PRIORITY.ruler });
  }

  // Directional overlays: whose house receives whose planet.
  for (const [G, H] of [[Y, T], [T, Y]] as const) {
    if (!H.chart.houses) continue;
    for (const p of ["saturn", "sun", "moon", "venus", "jupiter", "mars"] as BodyId[]) {
      if (p === "moon" && !G.moonDegree) continue;
      const house = houseOf(G.chart.bodies[p].lon, H.chart.houses.cusps);
      if (house !== 7 && !(house === 4 && ["moon", "venus", "jupiter", "saturn"].includes(p))) continue;
      const text = house === 7
        ? p === "saturn" ? `${G.Poss} Saturn falls in ${H.poss} house of partnership: ${G.name === "you" ? "you bring" : `${G.name} brings`} seriousness, consistency and a sense of responsibility to what ${H.name === "you" ? "you look" : `${H.name} looks`} for in a partner.` : `${G.Poss} ${POINT_NAMES[p]} falls in ${H.poss} house of partnership, so ${G.name === "you" ? "you can" : `${G.name} can`} readily look like a partner to ${H.name === "you" ? "you" : H.name}.`
        : `${G.Poss} ${POINT_NAMES[p]} falls in ${H.poss} house of home, which touches where ${H.name === "you" ? "you settle" : `${H.name} settles`} and feels private.`;
      out.push({ id: `overlay|${G.who}:${p}|${H.who}:${house}`, kind: "overlay", title: `${G.Poss} ${POINT_NAMES[p]} In ${H.Poss} ${house === 7 ? "7th" : "4th"} House`, text, a: { owner: G.who, point: p }, b: { owner: H.who, point: `house${house}` }, interaction: "support", priority: COMPAT_PRIORITY.overlay + (p === "saturn" && house === 7 ? 15 : 0), notes: [] });
    }
  }
  return out.sort((p, q) => q.priority - p.priority || p.id.localeCompare(q.id));
}

const has = (e: Evidence, owner: Who | null, point: string) => (e.a?.point === point && (!owner || e.a.owner === owner)) || (e.b?.point === point && (!owner || e.b.owner === owner));
const between = (e: Evidence, p: string, q: string) => e.a && e.b && ((e.a.point === p && e.b.point === q) || (e.a.point === q && e.b.point === p)) && e.a.owner !== e.b.owner;
/** Names who is doing what in a write-up: "the Moon person" becomes the owner's name, and "you" agrees with its verb. */
function personify(text: string, ends: { label: string; name: string; poss: string }[]): string {
  let t = text;
  for (const e of ends) {
    t = t.replace(new RegExp(`\\b([Tt])he ${e.label} person’s`, "g"), (_m, c: string) => (c === "T" ? cap(e.poss) : e.poss));
    t = t.replace(new RegExp(`\\b([Tt])he ${e.label} person's`, "g"), (_m, c: string) => (c === "T" ? cap(e.poss) : e.poss));
    t = t.replace(new RegExp(`\\b([Tt])he ${e.label} person\\b`, "g"), (_m, c: string) => (c === "T" ? cap(e.name) : e.name));
  }
  const FIX: Record<string, string> = { feels: "feel", hears: "hear", sees: "see", wants: "want", needs: "need", has: "have", is: "are", struggles: "struggle", gets: "get", takes: "take", looks: "look", expects: "expect", offers: "offer", seeks: "seek", prefers: "prefer", brings: "bring", values: "value", treats: "treat" };
  return t.replace(/\b([Yy]ou) (?:(?:may|can|might|will|could) )?(\w+s)\b/g, (m, y: string, v: string) => (FIX[v] && !/\b(may|can|might|will|could)\b/.test(m) ? `${y} ${FIX[v]}` : m));
}
const once = (text: string) => { const seen = new Set<string>(); return text.split(/(?<=\.) /).filter((x) => (seen.has(x) ? false : (seen.add(x), true))).join(" "); };
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const low = (s: string) => s.replace(/\b(In|And|Conjunct|Trine|Sextile|Opposite|Square|Both|House|Your)\b/g, (m) => m.toLowerCase());
const lowFirst = (s: string) => s[0]!.toLowerCase() + s.slice(1);

const COMPOSITE_ORBS: Record<AspectName, number> = { conjunction: 6, opposition: 6, square: 6, trine: 6, sextile: 3 };
const COMPOSITE_TEXT: Record<string, Partial<Record<AspectName, string>>> = {
  "venus-saturn": {
    conjunction: "the composite Venus joins the composite Saturn, a theme of affection that gains continuity through steady attention.",
    trine: "the composite Venus is trine the composite Saturn, which supports affection that shows up consistently.",
    sextile: "the composite Venus is sextile the composite Saturn, which gives small, repeatable promises a secure rhythm.",
    opposition: "the composite Venus is opposite the composite Saturn, a practical question about keeping affection visible as obligations grow.",
    square: "the composite Venus is square the composite Saturn, a practical question about keeping affection visible when obligations increase.",
  },
  "saturn-sun": { conjunction: "the composite Sun joins the composite Saturn: the relationship takes itself seriously and builds around shared aims.", trine: "the composite Sun is trine the composite Saturn: shared aims turn into follow-through.", sextile: "the composite Sun is sextile the composite Saturn: practical planning supports shared aims.", opposition: "the composite Sun is opposite the composite Saturn: duty and shared aims need to be balanced deliberately.", square: "the composite Sun is square the composite Saturn: shared responsibilities can feel heavier than shared aims." },
  "moon-saturn": { conjunction: "the composite Moon joins the composite Saturn: the home life is taken seriously and asks for dependability.", trine: "the composite Moon is trine the composite Saturn: the pair can rely on routines that settle them.", sextile: "the composite Moon is sextile the composite Saturn: simple routines support emotional security.", opposition: "the composite Moon is opposite the composite Saturn: emotional needs and responsibilities can pull against each other.", square: "the composite Moon is square the composite Saturn: comfort has to be made room for among obligations." },
  "jupiter-venus": { conjunction: "the composite Venus joins the composite Jupiter: generosity and shared enjoyment.", trine: "the composite Venus is trine the composite Jupiter: affection grows through shared pleasures.", sextile: "the composite Venus is sextile the composite Jupiter: small pleasures deepen affection.", opposition: "the composite Venus is opposite the composite Jupiter: enjoyment is a strength if limits are set.", square: "the composite Venus is square the composite Jupiter: gestures can outgrow what either can sustain." },
};
interface CompositeFinding { title: string; text: string; pressure: boolean; orb: number; cutoff: number }
/** Composite themes for Building A Life Together, from the composite chart (midpoints). `candidates` lists the nearest aspect of each pair, in or out of orb, for the trace. */
function compositeFindings(c: Chart | null): { found: CompositeFinding[]; candidates: string[] } {
  if (!c) return { found: [], candidates: [] };
  const found: CompositeFinding[] = [], candidates: string[] = [];
  const widest: Orbs = { conjunction: 20, opposition: 20, square: 20, trine: 20, sextile: 20 };
  for (const key of Object.keys(COMPOSITE_TEXT)) {
    const [p, q] = key.split("-") as [BodyId, BodyId];
    if (p === "moon" && !c.moonSignCertain && !c.houses) continue;
    const near = aspectBetween(c.bodies[p].lon, c.bodies[q].lon, widest);
    const asp = aspectBetween(c.bodies[p].lon, c.bodies[q].lon, COMPOSITE_ORBS);
    const title = `Composite ${POINT_NAMES[p]} ${near ? WORD[near.name] : "—"} Composite ${POINT_NAMES[q]}`;
    candidates.push(`${title}: ${near ? `${near.orb.toFixed(1)}° from exact` : "no aspect"}; cutoff ${near ? COMPOSITE_ORBS[near.name] : "—"}°; ${asp ? "within the cutoff, so it qualifies" : "outside the cutoff, so it is not used"}.`);
    const text = asp ? COMPOSITE_TEXT[key]![asp.name] : null;
    if (asp && text) found.push({ title: `Composite ${POINT_NAMES[p]} ${WORD[asp.name]} Composite ${POINT_NAMES[q]}`, text: cap(text), pressure: asp.name === "square" || asp.name === "opposition", orb: Math.round(asp.orb * 10) / 10, cutoff: COMPOSITE_ORBS[asp.name] });
  }
  return { found, candidates };
}

/** What each outer planet can describe when it reaches a Moon, in prewritten words. */
const OUTER_ROLE: Record<string, string> = {
  saturn: "Saturn can describe responsibility and consistency.",
  neptune: "Neptune can describe moments when emotional signals are hard to read.",
  uranus: "Uranus can describe a need for space that arrives just when reassurance is wanted.",
  pluto: "Pluto can describe an intensity that makes sharing feelings feel exposing.",
};

/** The headline and rule tables, for review. Rules are tried in order within each card. */
export const RULE_TABLE: { id: string; card: CardId; when: string; headline: string }[] = [
  { id: "E1", card: "elemental", when: "The Suns or the Moons share a sign, or are conjunct (the sign and the conjunction are one connection, counted once)", headline: "A Shared Temperament (… That Carries Into Conversation, when a Mercury contact carries it)" },
  { id: "E2", card: "elemental", when: "At least two compatible Sun and Moon pairings, outnumbering the difficult ones", headline: "Compatible Temperaments (… With Easy Conversation)" },
  { id: "E3", card: "elemental", when: "Both compatible and differing Sun and Moon pairings", headline: "Different Temperaments, With Common Ground" },
  { id: "E4", card: "elemental", when: "One compatible Sun and Moon pairing", headline: "Some Natural Common Ground" },
  { id: "E5", card: "elemental", when: "No compatible Sun and Moon pairing", headline: "Different Temperaments That Take Translation" },
  { id: "D0", card: "domestic", when: "A Moon without a birth time and nothing that holds across the day", headline: "Limited Evidence" },
  { id: "D1", card: "domestic", when: "Moons that share a sign or are conjunct, trine or sextile", headline: "Reassurance Comes Naturally" },
  { id: "D2", card: "domestic", when: "Different Moon needs bridged by at least two supportive contacts to a Moon", headline: "Different Comfort Styles, With Real Warmth" },
  { id: "D3", card: "domestic", when: "Moons in the same or compatible elements with no aspect between them", headline: "Compatible Ways Of Settling" },
  { id: "D4", card: "domestic", when: "Different Moon needs with one supportive contact to a Moon", headline: "Different Comfort Styles, With Some Warmth" },
  { id: "D5", card: "domestic", when: "Different Moon needs and no supportive contact to either Moon", headline: "Different Comfort Styles That Need Explaining" },
  { id: "P1", card: "chemistry", when: "Venus and Mars joined by a conjunction, trine or sextile (degree aspect)", headline: "Strong, Easy Attraction (… With Pacing To Work Out, when other contacts clash)" },
  { id: "P2", card: "chemistry", when: "Venus and Mars joined by a square or opposition (degree aspect; a square counts to 5°)", headline: "Strong Attraction, Different Paces" },
  { id: "P3", card: "chemistry", when: "Venus and Mars share a sign with no degree aspect", headline: "A Shared Style Of Desire" },
  { id: "P4", card: "chemistry", when: "Venus and Mars in the same or compatible elements only (elemental affinity, no aspect or shared sign)", headline: "Compatible Styles Of Affection And Pursuit" },
  { id: "P5", card: "chemistry", when: "No Venus and Mars link; other contacts both spark and clash", headline: "Energy That Sparks And Clashes" },
  { id: "P6", card: "chemistry", when: "Only pacing friction qualifies", headline: "Different Paces To Negotiate" },
  { id: "P7", card: "chemistry", when: "Nothing qualifies", headline: "Limited Evidence" },
  { id: "B1", card: "building", when: "Structure (Saturn in the other's 7th, or a supportive Saturn contact) with a hard Saturn contact to a Moon that is independently supported", headline: "A Serious Bond That Benefits From Reassurance" },
  { id: "B2", card: "building", when: "Structure with hard Saturn contacts around affection or how feedback lands", headline: "Structure And Follow-Through, With Work Around Affection (And How Feedback Lands)" },
  { id: "B3", card: "building", when: "Structure with another hard Saturn contact", headline: "A Serious Bond With Some Effort Involved" },
  { id: "B4", card: "building", when: "Structure and no hard Saturn contact", headline: "Steady Ground For Commitment" },
  { id: "B5", card: "building", when: "A hard Saturn contact and no structure", headline: "Commitment Takes Deliberate Effort" },
  { id: "B6", card: "building", when: "Partnership fit or Jupiter support without Saturn", headline: "Drawn Together, With Structure Still To Build" },
  { id: "B7", card: "building", when: "Nothing qualifies", headline: "Limited Evidence" },
];

export interface CompatContext {
  needs?: { you: NeedsProfile; them: NeedsProfile };
  /** IANA time zones of the two birthplaces, to give the Moon's sign change in local time. */
  tz?: { you?: string; them?: string };
  /** From each person's profile; "they" where none was chosen. */
  pronouns?: { you?: Pronouns | null; them?: Pronouns | null };
}

const THEME_POINTS: Record<string, string[]> = { reassurance: ["moon", "venus", "saturn", "neptune"], tenderness: ["moon", "venus", "neptune"], depth: ["pluto", "moon", "venus"], space: ["uranus", "moon", "venus"], steadiness: ["saturn", "moon", "venus"] };
const ROW_FOR_POINT: Record<string, NeedRowId[]> = { moon: ["home"], venus: ["affection"], mars: ["desire"], saturn: ["partner"], asc: ["partner"], jupiter: ["partner"] };

/** Which natal needs and recurring patterns the evidence on a card reaches, and whose they are. */
function drawsOn(evidence: Evidence[], needs: CompatContext["needs"], name: string): string[] {
  if (!needs) return [];
  const out = new Set<string>();
  for (const e of evidence) for (const end of [e.a, e.b]) {
    if (!end || end.point.startsWith("house") || end.point === "ic" || end.point === "juno") continue;
    const profile = needs[end.owner];
    const owner = end.owner === "you" ? "Your" : `${name}’s`;
    for (const r of ROW_FOR_POINT[end.point] ?? []) { const row = profile.rows.find((x) => x.id === r); if (row) out.add(`${owner} ${row.title}: ${row.why[0] ?? ""}`.replace(/\.$/, "")); }
    for (const t of profile.themes) if ((THEME_POINTS[t.id] ?? []).includes(end.point)) out.add(`${owner} ${t.title}: ${t.evidence.slice(0, 2).join("; ")}`);
  }
  return [...out];
}

/** Both possibilities for a Moon that changes sign during the local birth day, with the change time and a conditional label. */
function moonPossibilities(S: Side, other: Side, tz?: string): { lines: string[]; trace: string } | null {
  const m = S.chart.moon;
  if (S.moonSign || !m || m.possible.length < 2) return null;
  const when = m.ingress ? new Intl.DateTimeFormat("en-US", { timeZone: tz ?? "UTC", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(m.ingress)) : null;
  const o = other.moonSign ? other.chart.bodies.moon.lon : null;
  const lines = m.possible.map((sg, i) => {
    const rel = o == null ? "" : signIndex(o) === sg ? `, the same sign as ${other.poss} Moon (${signName(o)})` : relation(SIGNS[sg]!.element as Element, elementOf(o)) === "compatible" ? `, a compatible element to ${other.poss} Moon in ${signName(o)}` : relation(SIGNS[sg]!.element as Element, elementOf(o)) === "same" ? `, the same element as ${other.poss} Moon in ${signName(o)}` : `, a different element from ${other.poss} Moon in ${signName(o)}`;
    return `If ${S.poss} Moon is in ${SIGNS[sg]!.name}${i === 0 && when ? ` (before ${when}, local time)` : i === 1 && when ? ` (from ${when}, local time)` : ""}${rel}, this is a conditional reading.`;
  });
  return { lines, trace: `${cap(S.poss)} Moon changed sign on the birth day${when ? ` at ${when} local time` : ""}: possibilities ${m.possible.map((sg) => SIGNS[sg]!.name).join(" and ")}. Both are shown and labelled conditional.` };
}

/** The reading. */
export function compatReading(you: Chart, them: Chart, name: string, compositeChart: Chart | null = null, ctx: CompatContext = {}): CompatReading {
  const { found: composite, candidates: compositeCandidates } = compositeFindings(compositeChart);
  const Y = side(you, "you", name), T = side(them, "them", name);
  const gathered = gatherEvidence(you, them, name);

  // A shared sign and a conjunction between the same two points are one connection described twice: fold them together.
  const endsKey = (e: Evidence) => [`${e.a!.owner}:${e.a!.point}`, `${e.b!.owner}:${e.b!.point}`].sort().join("~");
  const mergeTrace: string[] = [];
  const all = gathered.filter((e) => {
    if (e.kind !== "shared-sign") return true;
    const conj = gathered.find((g) => g.kind === "aspect" && g.aspect === "conjunction" && endsKey(g) === endsKey(e));
    if (!conj) return true;
    const sign = e.title.split(" In ").pop()!;
    conj.merged = [...(conj.merged ?? []), `shared sign ${sign}`];
    conj.text = `Both are in ${sign}, so the shared sign and the conjunction describe one connection. ${conj.text}`;
    mergeTrace.push(`${e.title} and ${conj.title} are two descriptions of the same connection: counted once, as the conjunction.`);
    return false;
  });
  const comp: Evidence[] = composite.map((c, i) => ({ id: `composite|${i}|${c.title}`, kind: "composite", title: c.title, text: c.text, orb: c.orb, interaction: c.pressure ? "pressure" : "support", priority: COMPAT_PRIORITY.composite + Math.round((c.cutoff - c.orb) * 2), notes: [`${c.orb.toFixed(1)}° from exact, within the composite cutoff of ${c.cutoff}°.`] }));
  const aspects = all.filter((e) => e.kind === "aspect");
  const top = (xs: Evidence[], n = 6) => [...xs].sort((p, q) => q.priority - p.priority || p.id.localeCompare(q.id)).slice(0, n);
  const cards: CompatCard[] = [];
  const nameOf = (o: Who) => (o === "you" ? "you" : name);
  const possOf = (o: Who) => (o === "you" ? "your" : `${name}’s`);
  const finish = (card: Omit<CompatCard, "draws">): CompatCard => ({ ...card, trace: [...card.trace, ...mergeTrace.filter((m) => card.evidence.some((e) => e.merged && m.includes(e.title.split(" Conjunct ")[0]!.slice(0, 12))))], draws: drawsOn(card.evidence, ctx.needs, name) });

  /* --- Elemental Compatibility --- */
  {
    const lights = all.filter((e) => e.a && e.b && ["sun", "moon"].includes(e.a.point) && ["sun", "moon"].includes(e.b.point));
    const shared = lights.filter((e) => e.kind === "shared-sign" || (e.kind === "aspect" && e.aspect === "conjunction"));
    const easy = lights.filter((e) => e.interaction === "support");
    const hard = lights.filter((e) => e.interaction === "pressure");
    const carry = top(aspects.filter((e) => e.interaction === "support" && PERSONAL.has(e.a!.point) && PERSONAL.has(e.b!.point) && !lights.includes(e) && (has(e, null, "mercury") || e.notes.length > 0)), 3);
    const viaTalk = carry.some((e) => has(e, null, "mercury"));
    const trace = [`Sun and Moon findings: ${lights.map((e) => `${e.title} [${e.kind}${e.merged ? ` + ${e.merged.join(", ")} (one connection)` : ""}, ${e.interaction}, ${e.priority}]`).join("; ") || "none"}.`, `Carried into practice by: ${carry.map((e) => `${e.title} [${e.priority}]`).join("; ") || "nothing qualifying"}.`];
    const limited = !Y.moonSign || !T.moonSign;
    let rule: string, headline: string;
    if (shared.length) { rule = "E1"; headline = viaTalk ? "A Shared Temperament That Carries Into Conversation" : "A Shared Temperament"; }
    else if (easy.length >= 2 && easy.length > hard.length) { rule = "E2"; headline = viaTalk ? "Compatible Temperaments, With Easy Conversation" : "Compatible Temperaments"; }
    else if (easy.length && hard.length) { rule = "E3"; headline = "Different Temperaments, With Common Ground"; }
    else if (easy.length) { rule = "E4"; headline = "Some Natural Common Ground"; }
    else { rule = "E5"; headline = "Different Temperaments That Take Translation"; }
    if (limited) headline += " (Moon Sign Uncertain)";
    const lead = top(shared.length ? shared : easy.length ? easy : lights, 2);
    const synthesis = once([
      lead.length ? `${cap(lead.map((e) => low(e.title)).join(", and "))}${lead[0]!.orb != null ? ` (about ${lead[0]!.orb}°)` : ""}: ${lead[0]!.text}` : "No close link joins your Suns and Moons, so this reading rests on the elements of each.",
      ...carry.slice(0, 2).map((e, i) => `${i === 0 ? "Where it shows in practice: " : ""}${cap(low(e.title))}${e.orb != null ? ` (about ${e.orb}°)` : ""}. ${e.text}${e.notes.length ? ` ${e.notes.join(" ")}` : ""}`),
      hard.length && (easy.length || shared.length) ? `Alongside that, ${low(hard[0]!.title)}: ${hard[0]!.text}` : "",
    ].filter(Boolean).join(" ").trim());
    cards.push(finish({ id: "elemental", title: CARD_TITLES.elemental, headline, synthesis, evidence: top([...lights, ...carry], 8), rule, trace: [...trace, `Rule fired: ${rule} (${RULE_TABLE.find((r) => r.id === rule)!.when}).`], limited }));
  }

  /* --- Domestic Harmony --- */
  {
    const moon = all.filter((e) => has(e, null, "moon") && e.kind !== "composite");
    const moonMoon = moon.filter((e) => e.a?.point === "moon" && e.b?.point === "moon");
    const sharedMoon = moonMoon.filter((e) => e.kind === "shared-sign" || (e.kind === "aspect" && SOFT.has(e.aspect!)) || (e.kind === "element" && e.interaction === "support"));
    const close = moonMoon.filter((e) => e.kind === "shared-sign" || (e.kind === "aspect" && SOFT.has(e.aspect!)));
    const warm = moon.filter((e) => e.kind === "aspect" && e.interaction === "support" && !moonMoon.includes(e) && e.a!.point !== "saturn" && e.b!.point !== "saturn" && e.b!.point !== "ic");
    const pressure = moon.filter((e) => e.kind === "aspect" && (e.interaction === "pressure" || ((e.aspect === "opposition" || e.aspect === "square") && (OUTER.has(e.a!.point) || OUTER.has(e.b!.point)))));
    const ic = all.filter((e) => e.b?.point === "ic");
    const home = all.filter((e) => e.kind === "overlay" && e.b!.point === "house4");
    const limited = !Y.moonDegree || !T.moonDegree;
    const possY = moonPossibilities(Y, T, ctx.tz?.you), possT = moonPossibilities(T, Y, ctx.tz?.them);
    const trace = [`Moon to Moon: ${moonMoon.map((e) => `${e.title} [${e.kind}${e.merged ? ` + ${e.merged.join(", ")} = one connection` : ""}, ${e.priority}]`).join("; ") || "no shared sign, compatible element or aspect"}.`, `Supportive contacts to either Moon: ${warm.map((e) => e.title).join("; ") || "none"}.`, `Pressure on either Moon: ${pressure.map((e) => `${e.title}${e.supportedBy ? " (independently supported)" : ""}`).join("; ") || "none"}.`, `Contacts to either IC: ${ic.map((e) => `${e.title} (${e.orb}°)`).join("; ") || "none"}.`, ...[possY?.trace, possT?.trace].filter((x): x is string => !!x)];
    let rule: string, headline: string;
    if (limited && !moonMoon.length) { rule = "D0"; headline = "Limited Evidence"; }
    else if (close.length) { rule = "D1"; headline = "Reassurance Comes Naturally"; }
    else if (warm.length >= 2) { rule = "D2"; headline = "Different Comfort Styles, With Real Warmth"; }
    else if (sharedMoon.length) { rule = "D3"; headline = "Compatible Ways Of Settling"; }
    else if (warm.length) { rule = "D4"; headline = "Different Comfort Styles, With Some Warmth"; }
    else { rule = "D5"; headline = "Different Comfort Styles That Need Explaining"; }
    const lead = top(close.length ? close : warm.length ? warm : moonMoon, 2);
    // Pressure on a Moon, grouped by who brings it, who receives it and the independent evidence that reaches the same Moon.
    const groups = new Map<string, Evidence[]>();
    for (const e of top(pressure.filter((x) => has(x, null, "saturn") || OUTER.has(x.a!.point) || OUTER.has(x.b!.point)), 4)) {
      const outer = OUTER.has(e.a!.point) ? e.a! : e.b!;
      const k = `${outer.owner}|${e.supportedBy ?? ""}`;
      groups.set(k, [...(groups.get(k) ?? []), e]);
    }
    const pressureLines: string[] = [];
    for (const [k, es] of groups) {
      const owner = k.split("|")[0] as Who, target: Who = owner === "you" ? "them" : "you";
      const sup = es[0]!.supportedBy ? all.find((x) => x.id === es[0]!.supportedBy) : null;
      for (const e of es) { const outer = OUTER.has(e.a!.point) ? e.a! : e.b!; pressureLines.push(`${cap(low(e.title))}${e.orb != null ? ` (about ${e.orb}°)` : ""}: ${e.text} ${OUTER_ROLE[outer.point] ?? ""}`.trim()); }
      if (sup) {
        const moonConj = sup.a?.point === "moon" && sup.b?.point === "moon";
        pressureLines.push(`${moonConj ? "The Moon conjunction" : cap(low(sup.title))} is the independent evidence for why ${possOf(owner)} reassurance can still come naturally to ${nameOf(target)}, alongside ${possOf(owner)} ${list(es.map((e) => POINT_NAMES[(OUTER.has(e.a!.point) ? e.a! : e.b!).point as BodyId]))} ${es.length > 1 ? "contacts" : "contact"} to ${possOf(target)} Moon.`);
      }
    }
    const synthesis = once([
      lead.length ? `${cap(low(lead[0]!.title))}${lead[0]!.orb != null ? ` (about ${lead[0]!.orb}°)` : ""}: ${lead[0]!.text}` : "The two Moons ask for different things, so comfort is something each of you learns to offer in the other’s form.",
      lead[1] ? `${cap(low(lead[1].title))}: ${lead[1].text}` : "",
      ...pressureLines,
      ...ic.slice(0, 2).map((e) => `${cap(low(e.title))} (about ${e.orb}°): ${e.text}`),
      home.length ? `${home[0]!.text}` : "",
      ...(possY?.lines ?? []), ...(possT?.lines ?? []),
    ].filter(Boolean).join(" ").trim());
    cards.push(finish({ id: "domestic", title: CARD_TITLES.domestic, headline, synthesis, evidence: top([...moonMoon, ...warm, ...pressure, ...ic, ...home], 10), rule, trace: [...trace, `Rule fired: ${rule} (${RULE_TABLE.find((r) => r.id === rule)!.when}).`], limited: limited || !!possY || !!possT }));
  }

  /* --- Physical Chemistry --- */
  {
    const vm = all.filter((e) => between(e, "venus", "mars"));
    const vmAspect = vm.filter((e) => e.kind === "aspect");
    const vmSoft = vmAspect.filter((e) => SOFT.has(e.aspect!)), vmHard = vmAspect.filter((e) => !SOFT.has(e.aspect!));
    const vmSign = vm.filter((e) => e.kind === "shared-sign"), vmElement = vm.filter((e) => e.kind === "element" && e.interaction === "support");
    const other = aspects.filter((e) => !vm.includes(e) && (between(e, "venus", "venus") || between(e, "mars", "mars") || between(e, "sun", "mars") || between(e, "moon", "mars") || (e.a!.point === "venus" && e.b!.point === "venus") || (e.a!.point === "mars" && e.b!.point === "mars") || between(e, "venus", "uranus") || between(e, "venus", "pluto") || between(e, "mars", "pluto") || (has(e, null, "mars") && has(e, null, "asc"))));
    const spark = other.filter((e) => e.interaction === "support"), clash = other.filter((e) => e.interaction === "pressure");
    const kind = (e: Evidence) => (e.kind === "aspect" ? `degree aspect, ${e.orb}°` : e.kind === "shared-sign" ? "shared sign, outside any aspect orb" : "elemental affinity");
    const trace = [`Venus and Mars, both directions: ${vm.map((e) => `${e.title} [${kind(e)}; ${e.priority}]`).join("; ") || "no degree aspect, shared sign or compatible element"}.`, `Other attraction and pacing evidence: ${other.map((e) => `${e.title} [${e.interaction}]`).join("; ") || "none"}.`];
    let rule: string, headline: string;
    if (vmSoft.length) { rule = "P1"; headline = clash.length || vmHard.length ? "Strong Attraction, With Pacing To Work Out" : "Strong, Easy Attraction"; }
    else if (vmHard.length) { rule = "P2"; headline = "Strong Attraction, Different Paces"; }
    else if (vmSign.length) { rule = "P3"; headline = "A Shared Style Of Desire"; }
    else if (vmElement.length) { rule = "P4"; headline = "Compatible Styles Of Affection And Pursuit"; }
    else if (spark.length && clash.length) { rule = "P5"; headline = "Energy That Sparks And Clashes"; }
    else if (clash.length) { rule = "P6"; headline = "Different Paces To Negotiate"; }
    else if (spark.length) { rule = "P4"; headline = "Compatible Styles Of Affection And Pursuit"; }
    else { rule = "P7"; headline = "Limited Evidence"; }
    const ordered = [...vmAspect, ...vmSign, ...vmElement];
    const lead = ordered.length ? ordered : top(spark, 2);
    // Rulerships are stated once, whichever finding they came from.
    const rulerLines = [...new Set(lead.flatMap((e) => e.notes))];
    const bridge = ([[Y, T], [T, Y]] as const).flatMap(([V, M]) => (V.dsc === "venus" && M.asc === "mars" && vm.some((e) => (e.kind === "shared-sign" || e.kind === "aspect") && ((e.a?.owner === V.who && e.a.point === "venus" && e.b?.owner === M.who && e.b.point === "mars") || (e.b?.owner === V.who && e.b.point === "venus" && e.a?.owner === M.who && e.a.point === "mars")))
      ? [`Because of those rulerships, ${M.name === "you" ? "your" : `${M.name}’s`} way of pursuing what is wanted can speak to the qualities ${V.name === "you" ? "you look" : `${V.name} looks`} for in a partner, and ${V.poss} way of giving affection can speak to how ${M.name === "you" ? "you pursue" : `${M.name} pursues`} what ${M.name === "you" ? "you want" : `${pronounSet(ctx.pronouns?.[M.who]).subj} ${pronounSet(ctx.pronouns?.[M.who]).s("want")}`}.`] : []));
    const synthesis = once([
      ...lead.map((e) => `${cap(low(e.title))}${e.kind === "aspect" && e.orb != null ? ` (about ${e.orb}°)` : ""}: ${e.text}`),
      ...rulerLines, ...bridge,
      clash.length ? `${cap(low(top(clash, 1)[0]!.title))}: ${top(clash, 1)[0]!.text}` : "",
      !lead.length && !clash.length ? "No link between Venus and Mars qualifies, and no other contact speaks clearly to attraction or pacing." : "",
    ].filter(Boolean).join(" ").trim());
    cards.push(finish({ id: "chemistry", title: CARD_TITLES.chemistry, headline, synthesis, evidence: top([...vm, ...other], 8), rule, trace: [...trace, `Rule fired: ${rule} (${RULE_TABLE.find((r) => r.id === rule)!.when}).`], limited: rule === "P7" }));
  }

  /* --- Building A Life Together --- */
  {
    const saturn = aspects.filter((e) => has(e, null, "saturn"));
    const seventh = all.filter((e) => e.kind === "overlay" && e.b!.point === "house7");
    const saturn7 = seventh.filter((e) => e.a!.point === "saturn");
    const steady = saturn.filter((e) => e.interaction === "support" || e.supportedBy);
    const hardSaturn = saturn.filter((e) => (e.aspect === "opposition" || e.aspect === "square" || e.interaction === "pressure") && !(e.a!.point === "asc" || e.b!.point === "asc"));
    const toMoon = hardSaturn.filter((e) => has(e, null, "moon") && e.supportedBy);
    const toAffection = hardSaturn.filter((e) => has(e, null, "venus"));
    const toFeedback = hardSaturn.filter((e) => has(e, null, "mercury"));
    const axis = aspects.filter((e) => has(e, null, "asc") && !has(e, null, "saturn") && e.interaction === "support");
    const jupiter = aspects.filter((e) => has(e, null, "jupiter") && e.interaction === "support");
    const juno = aspects.filter((e) => e.a?.point === "juno");
    const needs = [Y, T].filter((s) => s.chart.houses).map((s) => {
      const inSeventh = (["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"] as BodyId[]).filter((p) => houseOf(s.chart.bodies[p].lon, s.chart.houses!.cusps) === 7);
      return `${cap(s.poss)} Descendant is in ${signName(s.chart.houses!.asc + 180)}, ruled by ${s.poss} ${POINT_NAMES[s.dsc!]} in ${signName(s.chart.bodies[s.dsc!].lon)}${inSeventh.length ? `, with ${list(inSeventh.map((p) => POINT_NAMES[p]))} in the 7th house` : ""}.`;
    });
    const structure = steady.length + saturn7.length;
    const limited = !Y.chart.houses || !T.chart.houses;
    let rule: string, headline: string;
    if (structure && toMoon.length) { rule = "B1"; headline = "A Serious Bond That Benefits From Reassurance"; }
    else if (structure && (toAffection.length || toFeedback.length)) { rule = "B2"; headline = `Structure And Follow-Through, With Work Around ${toAffection.length && toFeedback.length ? "Affection And How Feedback Lands" : toAffection.length ? "Affection" : "How Feedback Lands"}`; }
    else if (structure && hardSaturn.length) { rule = "B3"; headline = "A Serious Bond With Some Effort Involved"; }
    else if (structure) { rule = "B4"; headline = "Steady Ground For Commitment"; }
    else if (hardSaturn.length) { rule = "B5"; headline = "Commitment Takes Deliberate Effort"; }
    else if (seventh.length || axis.length || jupiter.length) { rule = "B6"; headline = "Drawn Together, With Structure Still To Build"; }
    else { rule = "B7"; headline = "Limited Evidence"; }
    if (limited && rule !== "B7") headline += " (Houses Unavailable)";
    const overlayTrace = ([[Y, T], [T, Y]] as const).filter(([, H]) => H.chart.houses).map(([G, H]) => `${G.Poss} Saturn (${(G.chart.bodies.saturn.lon % 360).toFixed(1)}°) falls in ${H.poss} house ${houseOf(G.chart.bodies.saturn.lon, H.chart.houses!.cusps)} (cusps 7 and 8 at ${H.chart.houses!.cusps[6]!.toFixed(1)}° and ${H.chart.houses!.cusps[7]!.toFixed(1)}°).`);
    const compSorted = [...comp].sort((p, q) => (p.orb ?? 99) - (q.orb ?? 99) || p.id.localeCompare(q.id));
    const trace = [`Saturn contacts: ${saturn.map((e) => `${e.title} [${e.interaction}${e.supportedBy ? ", independently supported" : ""}, ${e.priority}]`).join("; ") || "none"}.`, `Whose Saturn is in whose 7th house, from the house cusps: ${overlayTrace.join(" ") || "no houses"}`, `Hard Saturn contacts by theme: to a Moon ${toMoon.length}, around affection ${toAffection.length}, around feedback ${toFeedback.length}.`, `Axis and Jupiter support: ${[...axis, ...jupiter].map((e) => e.title).join("; ") || "none"}.`, `Juno (conjunction or opposition within ${COMPAT_ORBS.juno}°), supporting context: ${juno.map((e) => `${e.title} (${e.orb}°)`).join("; ") || "none"}.`, `Composite candidates, nearest aspect of each pair: ${compositeCandidates.join(" ") || "no composite chart passed in"}`, `Composite rendered: ${compSorted.map((e) => `${e.title} (${e.orb}°)`).join("; ") || "none"}; the card leads with the composite contact that has the smallest orb.`];
    const lead = [...saturn7, ...top(steady, 2)].slice(0, 3);
    const e1 = top(hardSaturn.filter((e) => !lead.includes(e)), 2);
    const synthesis = once([
      needs.join(" "),
      ...lead.map((e) => `${cap(low(e.title))}${e.orb != null ? ` (about ${e.orb}°)` : ""}: ${e.text}`),
      ...e1.map((e) => `${cap(low(e.title))}${e.orb != null ? ` (about ${e.orb}°)` : ""}: ${e.text}`),
      !lead.length && jupiter.length ? `${cap(low(top(jupiter, 1)[0]!.title))}: ${top(jupiter, 1)[0]!.text}` : "",
      ...compSorted.slice(0, 2).map((c, i) => `${i === 0 ? "In the composite chart, " : "Also in the composite chart, "}${lowFirst(c.text)}`),
      juno.length ? `Supporting context: ${lowFirst(cap(low(juno[0]!.title)))} (about ${juno[0]!.orb}°). ${juno[0]!.text}` : "",
    ].filter(Boolean).join(" ").trim());
    cards.push(finish({ id: "building", title: CARD_TITLES.building, headline, synthesis, evidence: [...top([...saturn, ...seventh, ...axis, ...jupiter, ...juno], 9), ...comp], rule, trace: [...trace, `Rule fired: ${rule} (${RULE_TABLE.find((r) => r.id === rule)!.when}).`], limited: limited || rule === "B7" }));
  }

  return { version: COMPAT_VERSION, cards, evidence: [...all, ...comp] };
}
