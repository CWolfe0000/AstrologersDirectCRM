import type { BodyId, Chart } from "@/lib/astro/types";
import { SIGNS, aspectBetween, signIndex, type AspectName } from "@/lib/astro/zodiac";
import { taper, type Scores } from "./engine";
import { ASPECT_ORDER, SETTINGS, type AreaId } from "./settings";

/**
 * TEST ONLY, not used by the app. Two proposed credits, each worked out on its own so its effect can be seen alone.
 * Each returns the extra points per card, and the lines that explain them.
 */
export interface Credit { area: AreaId; points: number; line: string }
export interface Experiment { credits: Credit[]; separate: Credit[] }

const orbs = Object.fromEntries(ASPECT_ORDER.map((n) => [n, SETTINGS.orbs[n]])) as Record<AspectName, number>;
const rulerOf = (c: Chart) => SIGNS[signIndex(c.houses!.asc)]!.ruler as BodyId;

/** +2 for a trine or a conjunction, +1 for a sextile, between the rulers of the two Ascendants, with the normal orb taper, added once to the pair's existing contact. */
export function rulerCredit(you: Chart, them: Chart): Experiment {
  const out: Experiment = { credits: [], separate: [] };
  if (!you.houses || !them.houses) return out;
  const ry = rulerOf(you), rt = rulerOf(them);
  const asp = aspectBetween(you.bodies[ry].lon, them.bodies[rt].lon, orbs);
  if (!asp || !["conjunction", "trine", "sextile"].includes(asp.name)) return out;
  const base = asp.name === "sextile" ? 1 : 2;
  const points = Math.round(base * taper(asp.orb, orbs[asp.name]) * 10) / 10;
  const idx = ASPECT_ORDER.indexOf(asp.name);
  const rule = SETTINGS.contacts.find((r) => (r.a === ry && r.b === rt) || (r.a === rt && r.b === ry));
  const supportive = rule ? rule.pts[idx]![0] + Math.max(0, rule.pts[idx]![1]) > 0 : false;
  const line = `Ascendant rulers: your ${ry} (${SIGNS[signIndex(you.houses.asc)]!.name} rising) ${asp.name} their ${rt} (${SIGNS[signIndex(them.houses.asc)]!.name} rising), ${asp.orb.toFixed(1)}°: +${base} × orb weight = +${points}`;
  if (rule && supportive) out.credits.push({ area: rule.area, points, line: `${line}, added to the existing ${ry}–${rt} contact on its card` });
  else out.separate.push({ area: "identity", points, line: `${line}. No scoring row supports this ruler pair${rule ? " for this aspect" : ""}, so this is a PROPOSED Core Harmony rule, shown apart from the totals` });
  return out;
}

/** +2 in Chemistry when one person's Venus and the other's Mars share a sign, in each direction; where a degree-based aspect already gives support, the higher support value stands. */
export function venusMarsSign(you: Chart, them: Chart, scores: Scores): Experiment {
  const out: Experiment = { credits: [], separate: [] };
  const physical = scores.areas.find((a) => a.id === "physical");
  for (const [venus, mars, who] of [[you, them, "your Venus, their Mars"], [them, you, "their Venus, your Mars"]] as const) {
    if (signIndex(venus.bodies.venus.lon) !== signIndex(mars.bodies.mars.lon)) continue;
    const existing = (physical?.factors ?? []).filter((f) => f.layer === "synastry" && f.role === "primary" && f.b && [f.a.point, f.b.point].sort().join() === "mars,venus" && f.a.owner !== f.b.owner && (f.a.point === "venus" ? f.a.owner : f.b!.owner) === (venus === you ? "you" : "them"));
    const have = existing.reduce((m, f) => Math.max(m, f.support), 0);
    const points = Math.max(0, Math.round((2 - have) * 10) / 10);
    out.credits.push({ area: "physical", points, line: `${who} in ${SIGNS[signIndex(venus.bodies.venus.lon)]!.name}: support 2${have ? `, the existing ${existing[0]!.aspect} already gives ${have}, so ${points ? `it rises to 2 (+${points})` : "the higher value stands (+0)"}; its friction is kept` : ` (+${points}), no degree-based aspect`}` });
  }
  return out;
}

export function applyCredits(scores: Scores, credits: Credit[]) {
  const weights = SETTINGS.areaWeights;
  const cards = scores.areas.filter((a) => a.computed).map((a) => ({ id: a.id, before: a.raw, after: Math.min(100, a.raw + credits.filter((c) => c.area === a.id).reduce((t, c) => t + c.points, 0)) }));
  const w = cards.reduce((t, c) => t + weights[c.id], 0);
  const overall = (k: "before" | "after") => cards.reduce((t, c) => t + c[k] * weights[c.id], 0) / w;
  return { cards, before: overall("before"), after: overall("after") };
}
