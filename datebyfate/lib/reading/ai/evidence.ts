import type { BodyId, Chart } from "@/lib/astro/types";
import { POINT_NAMES, SIGNS, houseOf, ordinal, signIndex, signName, type AspectName } from "@/lib/astro/zodiac";
import { moonSignKnown } from "@/lib/astro/moon-day";
import { aspectsOf } from "../own";
import { evaluateNatal } from "../compat/rules/moon-saturn";
import { natalFacts } from "../compat/rules/moon-saturn-facts";
import type { Pronouns } from "@/lib/pronouns";

/**
 * Evidence for the AI interpretation writer. The chart engine decides what qualifies; the writer only
 * words it. Every record has a stable id, one owner, and the exact geometry, so a validator can check
 * each sentence against what it cites. Owners are pseudonymous ids ("p1", "p2"), never names.
 */
export const EVIDENCE_VERSION = "1.0.0-draft";

export type Certainty = "reliable" | "conditional";
export interface Evidence {
  id: string;
  kind: "placement" | "aspect" | "angle" | "ruler" | "overlay";
  /** Pseudonymous owner id. */
  owner: string;
  /** Lowercase point names, e.g. ["moon"] or ["moon", "saturn"]. */
  points: string[];
  signs: string[];
  /** The owner's own house, only when the birth time makes it reliable. */
  house: number | null;
  aspect: AspectName | null;
  /** Unrounded orb in degrees. */
  orb: number | null;
  certainty: Certainty;
  /** Plain statement shown in the Evidence block. */
  display: string;
}

export type NeedsSectionId = "what_feels_like_home" | "how_you_give_and_receive_affection" | "how_you_express_desire" | "what_you_look_for_in_a_partner" | "what_gets_sensitive_under_stress";
export const NEEDS_SECTIONS: { id: NeedsSectionId; title: string }[] = [
  { id: "what_feels_like_home", title: "What Feels Like Home" },
  { id: "how_you_give_and_receive_affection", title: "How You Give And Receive Affection" },
  { id: "how_you_express_desire", title: "How You Express Desire" },
  { id: "what_you_look_for_in_a_partner", title: "What You Look For In A Partner" },
  { id: "what_gets_sensitive_under_stress", title: "What Gets Sensitive Under Stress" },
];

export interface SectionInput {
  id: NeedsSectionId;
  title: string;
  evidence: Evidence[];
  /** Approved source notes for the findings in this section. */
  notes: string[];
  /** Set when missing or uncertain birth data limits the section. */
  coverage: string | null;
}
export interface NeedsInput { version: string; owner: string; pronouns: Pronouns; birthTimeKnown: boolean; sections: SectionInput[]; evidence: Record<string, Evidence> }

const PERSONAL: BodyId[] = ["sun", "moon", "mercury", "venus", "mars"];
const ALL_PLANETS: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const lc = (id: string) => id.toLowerCase();

export function needsInput(chart: Chart, owner: string, pronouns: Pronouns): NeedsInput {
  const b = chart.bodies, h = chart.houses;
  const reg: Record<string, Evidence> = {};
  const put = (e: Evidence) => (reg[e.id] ??= e);
  const moonKnown = moonSignKnown(chart);
  const certainOf = (id: BodyId): Certainty => (id === "moon" && !moonKnown ? "conditional" : "reliable");

  const sign = (id: BodyId): Evidence => {
    if (id === "moon" && !moonKnown) {
      const spans = (chart.moon?.possible ?? []).map((s) => SIGNS[s]!.name);
      return put({ id: `${owner}.moon.sign`, kind: "placement", owner, points: ["moon"], signs: spans, house: null, aspect: null, orb: null, certainty: "conditional", display: `Moon in ${spans.join(" or ")} (the Moon changed sign on the day of birth)` });
    }
    return put({ id: `${owner}.${id}.sign`, kind: "placement", owner, points: [id], signs: [signName(b[id].lon)], house: null, aspect: null, orb: null, certainty: "reliable", display: `${POINT_NAMES[id]} in ${signName(b[id].lon)}` });
  };
  const house = (id: BodyId): Evidence | null => {
    if (!h || (id === "moon" && !moonKnown)) return null;
    const n = houseOf(b[id].lon, h.cusps);
    return put({ id: `${owner}.${id}.house`, kind: "placement", owner, points: [id], signs: [signName(b[id].lon)], house: n, aspect: null, orb: null, certainty: "reliable", display: `${POINT_NAMES[id]} in ${signName(b[id].lon)}, ${ordinal(n)} house` });
  };
  const aspects = aspectsOf(chart).filter((a) => a.tight);
  const aspectRec = (a: (typeof aspects)[number]): Evidence => put({
    id: `${owner}.asp.${a.x}-${a.y}`, kind: "aspect", owner, points: [a.x, a.y], signs: [signName(b[a.x].lon), signName(b[a.y].lon)], house: null,
    aspect: a.aspect, orb: a.orb, certainty: certainOf(a.x) === "conditional" || certainOf(a.y) === "conditional" ? "conditional" : "reliable",
    display: `${a.label}, ${a.orb.toFixed(1)}° from exact`,
  });
  const aspectsTo = (ids: BodyId[], pred: (a: (typeof aspects)[number]) => boolean = () => true, n = 4) =>
    aspects.filter((a) => (ids.includes(a.x) || ids.includes(a.y)) && pred(a)).sort((p, q) => p.orb - q.orb || p.key.localeCompare(q.key)).slice(0, n).map(aspectRec);
  const compact = (xs: (Evidence | null | undefined)[]) => xs.filter((x): x is Evidence => !!x);
  const unique = (xs: Evidence[]) => [...new Map(xs.map((x) => [x.id, x])).values()];

  // Approved source notes: the Moon–Saturn rule text is the only one drafted so far.
  const moonNotes: string[] = [];
  const natalRule = evaluateNatal(natalFacts(chart), { you: true, name: "You", pronouns });
  if (natalRule.fired) moonNotes.push(`Approved wording for a close hard Moon–Saturn aspect (cite ${owner}.asp.moon-saturn): ${natalRule.text}`);

  const sections: SectionInput[] = [];
  const add = (id: NeedsSectionId, evidence: Evidence[], notes: string[], coverage: string | null) => sections.push({ id, title: NEEDS_SECTIONS.find((s) => s.id === id)!.title, evidence: unique(evidence), notes, coverage });

  // Home: Moon sign, house, aspects, the IC and the 4th house.
  {
    const ic: Evidence[] = [];
    if (h) {
      ic.push(put({ id: `${owner}.ic`, kind: "angle", owner, points: ["ic"], signs: [signName(h.mc + 180)], house: 4, aspect: null, orb: null, certainty: "reliable", display: `IC in ${signName(h.mc + 180)}` }));
      for (const p of ALL_PLANETS.filter((p) => p !== "moon" && houseOf(b[p].lon, h.cusps) === 4)) ic.push(house(p)!);
    }
    add("what_feels_like_home", compact([sign("moon"), house("moon"), ...aspectsTo(["moon"], (a) => !a.hard), ...aspectsTo(["moon"], (a) => a.hard), ...ic]), moonNotes,
      moonKnown ? null : "The Moon changed sign on the day of birth, so its sign is uncertain without a birth time. Describe both possibilities and make no claim from the Moon's degree.");
  }
  // Affection: Venus, with the Moon where it clarifies care.
  add("how_you_give_and_receive_affection", compact([sign("venus"), house("venus"), sign("moon"), ...aspectsTo(["venus"])]), [], null);
  // Desire: Mars, Venus, the chart ruler, the 5th house.
  {
    const ev: Evidence[] = compact([sign("mars"), house("mars"), sign("venus"), ...aspectsTo(["mars"], () => true, 3)]);
    if (h) {
      const rulerId = SIGNS[signIndex(h.asc)]!.ruler as BodyId;
      ev.push(put({ id: `${owner}.asc`, kind: "angle", owner, points: ["asc"], signs: [signName(h.asc)], house: 1, aspect: null, orb: null, certainty: "reliable", display: `Ascendant in ${signName(h.asc)}` }));
      ev.push(put({ id: `${owner}.ruler`, kind: "ruler", owner, points: [rulerId], signs: [signName(b[rulerId].lon)], house: houseOf(b[rulerId].lon, h.cusps), aspect: null, orb: null, certainty: "reliable", display: `Chart ruler ${POINT_NAMES[rulerId]} in ${signName(b[rulerId].lon)}, ${ordinal(houseOf(b[rulerId].lon, h.cusps))} house` }));
      for (const p of PERSONAL.filter((p) => p !== "moon" && houseOf(b[p].lon, h.cusps) === 5)) ev.push(house(p)!);
    }
    add("how_you_express_desire", ev, [], h ? null : "No birth time: the Ascendant, the chart ruler and houses are left out. Describe Venus and Mars by sign only.");
  }
  // Partner: Descendant, its ruler, aspects to the ruler, 7th-house planets.
  {
    if (!h) add("what_you_look_for_in_a_partner", compact([sign("venus")]), [], "No birth time: the Descendant, the 7th house and its ruler cannot be placed. Use Venus by sign only, and say that the fuller picture needs a birth time.");
    else {
      const dsc = (h.asc + 180) % 360, rulerId = SIGNS[signIndex(dsc)]!.ruler as BodyId;
      const ev: Evidence[] = [
        put({ id: `${owner}.dsc`, kind: "angle", owner, points: ["dsc"], signs: [signName(dsc)], house: 7, aspect: null, orb: null, certainty: "reliable", display: `Descendant in ${signName(dsc)}` }),
        put({ id: `${owner}.dsc.ruler`, kind: "ruler", owner, points: [rulerId], signs: [signName(b[rulerId].lon)], house: houseOf(b[rulerId].lon, h.cusps), aspect: null, orb: null, certainty: "reliable", display: `Ruler of the 7th house, ${POINT_NAMES[rulerId]}, in ${signName(b[rulerId].lon)}, ${ordinal(houseOf(b[rulerId].lon, h.cusps))} house` }),
        ...aspectsTo([rulerId], () => true, 3),
      ];
      for (const p of ALL_PLANETS.filter((p) => houseOf(b[p].lon, h.cusps) === 7)) ev.push(house(p)!);
      add("what_you_look_for_in_a_partner", ev, [], null);
    }
  }
  // Stress: the closest hard aspects to personal planets or the chart ruler.
  {
    const rulerId = h ? (SIGNS[signIndex(h.asc)]!.ruler as BodyId) : null;
    const pts = [...PERSONAL.filter((p) => p !== "moon" || moonKnown || !!h), ...(rulerId ? [rulerId] : [])];
    const hard = aspectsTo(pts, (a) => a.hard, 3);
    add("what_gets_sensitive_under_stress", hard, moonNotes, hard.length ? null : "No close hard aspect to a personal planet or the chart ruler stands out. Say so plainly and do not invent a sensitivity.");
  }
  return { version: EVIDENCE_VERSION, owner, pronouns, birthTimeKnown: !!h, sections, evidence: reg };
}
