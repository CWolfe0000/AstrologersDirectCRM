import type { BodyId, Chart } from "@/lib/astro/types";
import { POINT_NAMES, SIGNS, aspectBetween, elementOf, houseOf, signIndex, signName, type AspectName, type Element, type Orbs } from "@/lib/astro/zodiac";
import { ASPECT_WRITEUPS, type WriteupAspect } from "./aspect-writeups";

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
}
export interface CompatReading { version: string; cards: CompatCard[]; evidence: Evidence[] }

const PERSONAL = new Set(["sun", "moon", "mercury", "venus", "mars"]);
const OUTER = new Set(["saturn", "uranus", "neptune", "pluto"]);
const SOFT = new Set<AspectName>(["conjunction", "trine", "sextile"]);
const WORD: Record<AspectName, string> = { conjunction: "Conjunct", trine: "Trine", sextile: "Sextile", opposition: "Opposite", square: "Square" };
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

function orbFor(a: string, b: string, aspect: AspectName): number {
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
        id, kind: "aspect", title: `${nameOf(A, ka, pa)} ${onDsc ? "Conjunct" : WORD[asp.name]} ${nameOf(B, kb, pb)}`, text: w.text,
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
const once = (text: string) => { const seen = new Set<string>(); return text.split(/(?<=\.) /).filter((x) => (seen.has(x) ? false : (seen.add(x), true))).join(" "); };
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const low = (s: string) => s.replace(/\b(In|And|Conjunct|Trine|Sextile|Opposite|Square|Both|House|Your)\b/g, (m) => m.toLowerCase());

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
/** Composite themes for Building A Life Together, from the composite chart (midpoints), by conjunction, opposition, square, trine or sextile. */
function compositeFindings(c: Chart | null): { title: string; text: string; pressure: boolean }[] {
  if (!c) return [];
  const out: { title: string; text: string; pressure: boolean }[] = [];
  for (const key of Object.keys(COMPOSITE_TEXT)) {
    const [p, q] = key.split("-") as [BodyId, BodyId];
    if (p === "moon" && !c.moonSignCertain && !c.houses) continue;
    const asp = aspectBetween(c.bodies[p].lon, c.bodies[q].lon, COMPOSITE_ORBS);
    const text = asp ? COMPOSITE_TEXT[key]![asp.name] : null;
    if (asp && text) out.push({ title: `Composite ${POINT_NAMES[p]} ${WORD[asp.name]} Composite ${POINT_NAMES[q]}`, text: cap(text), pressure: asp.name === "square" || asp.name === "opposition" });
  }
  return out;
}

/** The reading. */
export function compatReading(you: Chart, them: Chart, name: string, compositeChart: Chart | null = null): CompatReading {
  const composite = compositeFindings(compositeChart);
  const Y = side(you, "you", name), T = side(them, "them", name);
  const all = gatherEvidence(you, them, name);
  const comp: Evidence[] = composite.map((c, i) => ({ id: `composite|${i}|${c.title}`, kind: "composite", title: c.title, text: c.text, interaction: c.pressure ? "pressure" : "support", priority: COMPAT_PRIORITY.composite, notes: [] }));
  const aspects = all.filter((e) => e.kind === "aspect");
  const top = (xs: Evidence[], n = 6) => [...xs].sort((p, q) => q.priority - p.priority || p.id.localeCompare(q.id)).slice(0, n);
  const cards: CompatCard[] = [];

  /* --- Elemental Compatibility --- */
  {
    const lights = all.filter((e) => e.a && e.b && ["sun", "moon"].includes(e.a.point) && ["sun", "moon"].includes(e.b.point));
    const shared = lights.filter((e) => e.kind === "shared-sign" || (e.kind === "aspect" && e.aspect === "conjunction"));
    const easy = lights.filter((e) => e.interaction === "support");
    const hard = lights.filter((e) => e.interaction === "pressure");
    // Where the affinity shows in practice: the closest personal-planet contact, favouring one that involves a chart ruler.
    const carry = top(aspects.filter((e) => e.interaction === "support" && PERSONAL.has(e.a!.point) && PERSONAL.has(e.b!.point) && !lights.includes(e) && (has(e, null, "mercury") || e.notes.length > 0)), 3);
    const viaTalk = carry.some((e) => has(e, null, "mercury"));
    const trace = [`Sun and Moon findings: ${lights.map((e) => `${e.title} [${e.kind}, ${e.interaction}, ${e.priority}]`).join("; ") || "none"}.`, `Carried into practice by: ${carry.map((e) => `${e.title} [${e.priority}]`).join("; ") || "nothing qualifying"}.`];
    const limited = !Y.moonSign || !T.moonSign;
    let rule: string, headline: string;
    if (shared.length) { rule = "E1 shared sign or conjunction between the Suns and Moons"; headline = viaTalk ? "A Shared Temperament That Carries Into Conversation" : "A Shared Temperament"; }
    else if (easy.length >= 2 && easy.length > hard.length) { rule = "E2 at least two compatible Sun and Moon pairings, outnumbering the difficult ones"; headline = viaTalk ? "Compatible Temperaments, With Easy Conversation" : "Compatible Temperaments"; }
    else if (easy.length && hard.length) { rule = "E3 both compatible and differing Sun and Moon pairings"; headline = "Different Temperaments, With Common Ground"; }
    else if (easy.length) { rule = "E4 one compatible Sun and Moon pairing"; headline = "Some Natural Common Ground"; }
    else { rule = "E5 no compatible Sun and Moon pairing"; headline = "Different Temperaments That Take Translation"; }
    if (limited) headline += " (Moon Sign Uncertain)";
    const lead = top(shared.length ? shared : easy.length ? easy : lights, 2);
    const synthesis = once([
      lead.length ? `${cap(lead.map((e) => low(e.title)).join(", and "))}: ${lead[0]!.text}` : "No close link joins your Suns and Moons, so this reading rests on the elements of each.",
      ...carry.slice(0, 2).map((e, i) => `${i === 0 ? "Where it shows in practice: " : ""}${cap(low(e.title))}${e.orb != null ? ` (about ${e.orb}°)` : ""}. ${e.text}${e.notes.length ? ` ${e.notes.join(" ")}` : ""}`),
      hard.length && (easy.length || shared.length) ? `Alongside that, ${low(hard[0]!.title)}: ${hard[0]!.text}` : "",
    ].filter(Boolean).join(" ").trim());
    cards.push({ id: "elemental", title: CARD_TITLES.elemental, headline, synthesis, evidence: top([...lights, ...carry], 8), rule, trace: [...trace, `Rule fired: ${rule}.`], limited });
  }

  /* --- Domestic Harmony --- */
  {
    const moon = all.filter((e) => has(e, null, "moon") && e.kind !== "composite");
    const moonMoon = moon.filter((e) => between(e, "moon", "moon") || (e.a?.point === "moon" && e.b?.point === "moon"));
    const sharedMoon = moonMoon.filter((e) => e.kind === "shared-sign" || (e.kind === "aspect" && SOFT.has(e.aspect!)) || (e.kind === "element" && e.interaction === "support"));
    const close = moonMoon.filter((e) => e.kind === "shared-sign" || (e.kind === "aspect" && SOFT.has(e.aspect!)));
    const warm = moon.filter((e) => e.kind === "aspect" && e.interaction === "support" && !moonMoon.includes(e) && e.a!.point !== "saturn" && e.b!.point !== "saturn");
    const pressure = moon.filter((e) => e.kind === "aspect" && e.interaction === "pressure" || (e.kind === "aspect" && (e.aspect === "opposition" || e.aspect === "square") && (OUTER.has(e.a!.point) || OUTER.has(e.b!.point))));
    const supported = pressure.filter((e) => e.supportedBy);
    const home = all.filter((e) => e.kind === "overlay" && e.b!.point === "house4");
    const limited = !Y.moonDegree || !T.moonDegree;
    const trace = [`Moon to Moon: ${moonMoon.map((e) => `${e.title} [${e.kind}, ${e.priority}]`).join("; ") || "no shared sign, compatible element or aspect"}.`, `Supportive contacts to either Moon: ${warm.map((e) => e.title).join("; ") || "none"}.`, `Pressure on either Moon: ${pressure.map((e) => `${e.title}${e.supportedBy ? " (independently supported)" : ""}`).join("; ") || "none"}.`];
    let rule: string, headline: string;
    if (limited && !moonMoon.length) { rule = "D0 a Moon without a birth time and no finding that holds across the day"; headline = "Limited Evidence"; }
    else if (close.length) { rule = "D1 shared Moon sign or a conjunction, trine or sextile between the Moons"; headline = "Reassurance Comes Naturally"; }
    else if (warm.length >= 2) { rule = "D2 different Moon needs bridged by at least two supportive contacts to a Moon"; headline = "Different Comfort Styles, With Real Warmth"; }
    else if (sharedMoon.length) { rule = "D3 Moons in the same or compatible elements, with no aspect between them"; headline = "Compatible Ways Of Settling"; }
    else if (warm.length) { rule = "D4 different Moon needs with one supportive contact to a Moon"; headline = "Different Comfort Styles, With Some Warmth"; }
    else { rule = "D5 different Moon needs with no supportive contact to either Moon"; headline = "Different Comfort Styles That Need Explaining"; }
    const lead = top(close.length ? close : warm.length ? warm : moonMoon, 2);
    const ps = top([...pressure.filter((e) => has(e, null, "saturn")), ...pressure.filter((e) => !has(e, null, "saturn"))], 2);
    const synthesis = once([
      lead.length ? `${cap(low(lead[0]!.title))}${lead[0]!.orb != null ? ` (about ${lead[0]!.orb}°)` : ""}: ${lead[0]!.text}` : "The two Moons ask for different things, so comfort is something each of you learns to offer in the other’s form.",
      lead[1] ? `${cap(low(lead[1].title))}: ${lead[1].text}` : "",
      ...ps.map((p) => { const sup = p.supportedBy ? all.find((e) => e.id === p.supportedBy) : null; return `${cap(low(p.title))}${p.orb != null ? ` (about ${p.orb}°)` : ""}: ${p.text}${sup ? ` Here ${low(sup.title)} independently reaches that same point, which helps explain why the same person can also be experienced as reassuring.` : ""}`; }),
      home.length ? `${home[0]!.text}` : "",
    ].filter(Boolean).join(" ").trim());
    cards.push({ id: "domestic", title: CARD_TITLES.domestic, headline, synthesis, evidence: top([...moonMoon, ...warm, ...pressure, ...home], 8), rule, trace: [...trace, `Rule fired: ${rule}.`], limited });
  }

  /* --- Physical Chemistry --- */
  {
    const vm = all.filter((e) => between(e, "venus", "mars"));
    const vmSoft = vm.filter((e) => e.kind === "aspect" && SOFT.has(e.aspect!));
    const vmHard = vm.filter((e) => e.kind === "aspect" && !SOFT.has(e.aspect!));
    const vmSign = vm.filter((e) => e.kind === "shared-sign");
    const vmElement = vm.filter((e) => e.kind === "element");
    const other = aspects.filter((e) => !vm.includes(e) && (between(e, "venus", "venus") || between(e, "mars", "mars") || between(e, "sun", "mars") || between(e, "moon", "mars") || (e.a!.point === "venus" && e.b!.point === "venus") || (e.a!.point === "mars" && e.b!.point === "mars") || between(e, "venus", "uranus") || between(e, "venus", "pluto") || between(e, "mars", "pluto") || (has(e, null, "mars") && has(e, null, "asc"))));
    const spark = other.filter((e) => e.interaction === "support"), clash = other.filter((e) => e.interaction === "pressure");
    const trace = [`Venus and Mars, both directions: ${vm.map((e) => `${e.title} [${e.kind}, ${e.priority}]`).join("; ") || "no aspect, shared sign or compatible element"}.`, `Other attraction and pacing evidence: ${other.map((e) => `${e.title} [${e.interaction}]`).join("; ") || "none"}.`];
    let rule: string, headline: string;
    if (vmSoft.length) { rule = "P1 Venus and Mars joined by conjunction, trine or sextile"; headline = clash.length ? "Strong Attraction, With Pacing To Work Out" : "Strong, Easy Attraction"; }
    else if (vmHard.length) { rule = "P2 Venus and Mars joined by square or opposition"; headline = "Strong Attraction, Different Paces"; }
    else if (vmSign.length) { rule = "P3 Venus and Mars share a sign without a close aspect"; headline = "A Shared Style Of Desire"; }
    else if (spark.length && clash.length) { rule = "P4 no Venus and Mars link; other contacts both spark and clash"; headline = "Energy That Sparks And Clashes"; }
    else if (vmElement.length || spark.length) { rule = "P5 Venus and Mars in compatible elements, or attraction through other contacts"; headline = "Compatible Styles Of Affection And Pursuit"; }
    else if (clash.length) { rule = "P6 only pacing friction qualifies"; headline = "Different Paces To Negotiate"; }
    else { rule = "P7 nothing qualifying"; headline = "Limited Evidence"; }
    const lead = top(vm.length ? vm : spark, 2);
    // Venus ruling one person's Descendant and Mars ruling the other's Ascendant: each speaks to the other's side of attraction.
    const bridge = ([[Y, T], [T, Y]] as const).flatMap(([V, M]) => (V.dsc === "venus" && M.asc === "mars" && vm.some((e) => (e.kind === "shared-sign" || e.kind === "aspect") && ((e.a?.owner === V.who && e.a.point === "venus" && e.b?.owner === M.who && e.b.point === "mars") || (e.b?.owner === V.who && e.b.point === "venus" && e.a?.owner === M.who && e.a.point === "mars")))
      ? [`${V.Poss} Venus rules ${V.poss} Descendant and ${M.poss} Mars rules ${M.poss} Ascendant, so ${M.name === "you" ? "your" : `${M.name}’s`} way of pursuing what is wanted can speak to the qualities ${V.name === "you" ? "you look" : `${V.name} looks`} for in a partner, and ${V.poss} way of giving affection can speak to how ${M.name === "you" ? "you pursue" : `${M.name} pursues`} what ${M.name === "you" ? "you want" : "they want"}.`] : []));
    const synthesis = once([
      ...lead.map((e) => `${cap(low(e.title))}${e.orb != null ? ` (about ${e.orb}°)` : ""}: ${e.text}${e.notes.length ? ` ${e.notes.join(" ")}` : ""}`),
      ...bridge,
      clash.length ? `${cap(low(top(clash, 1)[0]!.title))}: ${top(clash, 1)[0]!.text}` : "",
      !lead.length && !clash.length ? "No link between Venus and Mars qualifies, and no other contact speaks clearly to attraction or pacing." : "",
    ].filter(Boolean).join(" ").trim());
    cards.push({ id: "chemistry", title: CARD_TITLES.chemistry, headline, synthesis, evidence: top([...vm, ...other], 8), rule, trace: [...trace, `Rule fired: ${rule}.`], limited: rule.startsWith("P7") });
  }

  /* --- Building A Life Together --- */
  {
    const saturn = aspects.filter((e) => has(e, null, "saturn"));
    const steady = saturn.filter((e) => e.interaction === "support" || e.supportedBy);
    const effort = saturn.filter((e) => e.interaction === "pressure" || ((e.aspect === "opposition" || e.aspect === "square") && !(e.a!.point === "asc" || e.b!.point === "asc")));
    const seventh = all.filter((e) => e.kind === "overlay" && e.b!.point === "house7");
    const saturn7 = seventh.filter((e) => e.a!.point === "saturn");
    const axis = aspects.filter((e) => has(e, null, "asc") && !has(e, null, "saturn") && e.interaction === "support");
    const jupiter = aspects.filter((e) => has(e, null, "jupiter") && e.interaction === "support");
    const needs = [Y, T].filter((s) => s.chart.houses).map((s) => {
      const inSeventh = (["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"] as BodyId[]).filter((p) => houseOf(s.chart.bodies[p].lon, s.chart.houses!.cusps) === 7);
      return `${cap(s.poss)} Descendant is in ${signName(s.chart.houses!.asc + 180)}, ruled by ${s.poss} ${POINT_NAMES[s.dsc!]} in ${signName(s.chart.bodies[s.dsc!].lon)}${inSeventh.length ? `, with ${list(inSeventh.map((p) => POINT_NAMES[p]))} in the 7th house` : ""}.`;
    });
    const structure = steady.length + saturn7.length;
    const trace = [`Saturn contacts: ${saturn.map((e) => `${e.title} [${e.interaction}${e.supportedBy ? ", independently supported" : ""}, ${e.priority}]`).join("; ") || "none"}.`, `7th-house overlays: ${seventh.map((e) => e.title).join("; ") || "none"}.`, `Axis and Jupiter support: ${[...axis, ...jupiter].map((e) => e.title).join("; ") || "none"}.`, `Composite: ${comp.map((e) => e.title).join("; ") || "none passed in"}.`];
    const limited = !Y.chart.houses || !T.chart.houses;
    let rule: string, headline: string;
    if (structure && effort.length) { rule = "B1 structural support from Saturn together with a hard Saturn contact"; headline = "A Serious Bond That Benefits From Reassurance"; }
    else if (structure) { rule = "B2 structural support from Saturn with no hard Saturn contact"; headline = "Steady Ground For Commitment"; }
    else if (effort.length) { rule = "B3 a hard Saturn contact with no structural support"; headline = "Commitment Takes Deliberate Effort"; }
    else if (seventh.length || axis.length || jupiter.length) { rule = "B4 partnership fit or shared growth without Saturn"; headline = "Drawn Together, With Structure Still To Build"; }
    else { rule = "B5 nothing qualifying"; headline = "Limited Evidence"; }
    if (limited && rule !== "B5 nothing qualifying") headline += " (Houses Unavailable)";
    const s1 = top([...steady, ...saturn7], 2), e1 = top(effort.filter((e) => !s1.includes(e)), 1)[0], c1 = comp[0];
    const synthesis = once([
      needs.join(" "),
      ...s1.map((e) => `${cap(low(e.title))}${e.orb != null ? ` (about ${e.orb}°)` : ""}: ${e.text}`),
      e1 ? `${cap(low(e1.title))}${e1.orb != null ? ` (about ${e1.orb}°)` : ""}: ${e1.text}` : "",
      !s1.length && jupiter.length ? `${cap(low(top(jupiter, 1)[0]!.title))}: ${top(jupiter, 1)[0]!.text}` : "",
      c1 ? `In the composite chart, ${c1.text[0]!.toLowerCase()}${c1.text.slice(1)}` : "",
    ].filter(Boolean).join(" ").trim());
    cards.push({ id: "building", title: CARD_TITLES.building, headline, synthesis, evidence: [...top([...saturn, ...seventh, ...axis, ...jupiter], 8), ...comp], rule, trace: [...trace, `Rule fired: ${rule}.`], limited: limited || rule.startsWith("B5") });
  }

  return { version: COMPAT_VERSION, cards, evidence: [...all, ...comp] };
}
