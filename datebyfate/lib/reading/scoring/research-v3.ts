/**
 * Research-only v3 compatibility layer. No production callers, no published
 * benchmark, and no inference about safety, maturity or actual behavior.
 * The v2 engine remains independently reproducible.
 */
import type { Chart } from "@/lib/astro/types";
import { scoresBetween, type Scores } from "./engine";
import { SETTINGS, type AreaId } from "./settings";

export const RESEARCH_VERSION = "3.0.0-research.1";
export const BOUNDARY_TITLE = "Power, Autonomy & Boundaries";
export type ResearchArea = AreaId | "boundaries";
export type Geometry = "conjunction" | "opposition" | "square" | "trine" | "sextile";
type Point = "sun" | "moon" | "mercury" | "venus" | "mars" | "saturn" | "uranus" | "neptune" | "pluto" | "asc";
type Side = "a" | "b";
type Endpoint = { owner: Side; point: Point; lon: number };
type Theme = "authority" | "freedom" | "communication" | "emotional-restraint";
type Rule = { support: number; effort: number; theme: Theme };
export interface ResearchConfig {
  boundaryWeight: number;
  base: number;
  orbs: Record<Geometry, number>;
  rules: Readonly<Partial<Record<string, Partial<Record<Geometry, Rule>>>>>;
  themeCap: number;
  totalCap: number;
  criticalFloor: number;
  criticalCount: number;
  severeFloor: number;
  maxOverallWhenLimited: number;
}
const hard = (theme: Theme, effort: number) => ({ conjunction: { support: 0, effort, theme }, opposition: { support: 0, effort, theme }, square: { support: 0, effort, theme } });
/** All numbers are provisional research hypotheses, NOT calibrated thresholds. */
export const RESEARCH_CONFIG: ResearchConfig = {
  boundaryWeight: 2.5, base: 50,
  orbs: { conjunction: 5, opposition: 5, square: 5, trine: 4, sextile: 3 },
  rules: {
    "mercury-pluto": hard("communication", 6),
    "mars-pluto": hard("authority", 7),
    "sun-pluto": hard("authority", 6),
    "moon-pluto": hard("authority", 7),
    "venus-pluto": hard("authority", 5),
    "saturn-pluto": hard("authority", 5),
    "asc-pluto": hard("authority", 6),
    "moon-saturn": hard("emotional-restraint", 6),
    "mercury-saturn": hard("communication", 4),
    "mars-saturn": hard("authority", 5),
    "sun-saturn": hard("authority", 4),
    "venus-saturn": hard("emotional-restraint", 4),
    "moon-uranus": hard("freedom", 4),
    "mars-uranus": hard("freedom", 5),
    "sun-uranus": hard("freedom", 4),
    "asc-uranus": hard("freedom", 4),
  },
  themeCap: 14, totalCap: 32, criticalFloor: 40, criticalCount: 2,
  severeFloor: 25, maxOverallWhenLimited: 54,
};
const points: Point[] = ["sun", "moon", "mercury", "venus", "mars", "saturn", "uranus", "neptune", "pluto", "asc"];
const targets: Record<Geometry, number> = { conjunction: 0, opposition: 180, square: 90, trine: 120, sextile: 60 };
const sep = (a: number, b: number) => Math.abs((((a - b + 180) % 360) + 360) % 360 - 180);
const clamp = (x: number) => Math.max(0, Math.min(100, x));
const round = (x: number) => Math.round(x * 10) / 10;
const key = (a: Point, b: Point) => [a, b].sort().join("-");
const endKey = (e: Endpoint) => e.owner + ":" + e.point;
function endpoints(chart: Chart, owner: Side, common: boolean): Endpoint[] {
  return points.flatMap(point => {
    // Deliberately conservative in this initial research layer. Untimed Moons
    // are excluded rather than treated as exact or selected-sign evidence.
    if (point === "moon" && !chart.houses && !chart.moonExact) return [];
    if (point === "asc" && (common || !chart.houses)) return [];
    const lon = point === "asc" ? chart.houses!.asc : chart.bodies[point].lon;
    return Number.isFinite(lon) ? [{ owner, point, lon }] : [];
  });
}
function aspect(a: Endpoint, b: Endpoint, config: ResearchConfig) {
  const d = sep(a.lon, b.lon);
  for (const name of Object.keys(targets) as Geometry[]) {
    const orb = Math.abs(d - targets[name]);
    if (orb <= config.orbs[name]) return { name, orb };
  }
  return null;
}
export interface BoundaryEvidence {
  id: string; a: Endpoint; b: Endpoint; aspect: Geometry; orb: number;
  theme: Theme; support: number; effort: number;
}
export interface Activation {
  id: string; owner: Side; natal: [Endpoint, Endpoint]; apex: Endpoint;
  orbs: [number, number, number];
  kind: "natal-opposition-activated-by-t-square";
}
export function boundaryEvidence(you: Chart, them: Chart, config = RESEARCH_CONFIG, common = false): BoundaryEvidence[] {
  const result: BoundaryEvidence[] = [];
  for (const a of endpoints(you, "a", common)) for (const b of endpoints(them, "b", common)) {
    const h = aspect(a, b, config);
    if (!h) continue;
    const rule = config.rules[key(a.point, b.point)]?.[h.name];
    if (!rule) continue;
    const scale = config.orbs[h.name] === 0 ? 1 : 1 - 0.5 * h.orb / config.orbs[h.name];
    result.push({ id: [endKey(a), endKey(b), h.name].join("|"), a, b, aspect: h.name, orb: h.orb, theme: rule.theme, support: round(rule.support * scale), effort: round(rule.effort * scale) });
  }
  return result;
}
/** Mixed-chart T-squares with the opposition in either natal chart.
 * Evidence only: no extra points until activation weighting is calibrated. */
export function oppositionActivations(you: Chart, them: Chart, config = RESEARCH_CONFIG, common = false): Activation[] {
  const a = endpoints(you, "a", common), b = endpoints(them, "b", common);
  const out: Activation[] = [];
  for (const [own, partner] of [[a, b], [b, a]] as const) {
    for (let i = 0; i < own.length; i++) for (let j = i + 1; j < own.length; j++) {
      const x = own[i]!, y = own[j]!;
      const opposition = aspect(x, y, config);
      if (opposition?.name !== "opposition") continue;
      for (const apex of partner) {
        const first = aspect(x, apex, config), second = aspect(y, apex, config);
        if (first?.name !== "square" || second?.name !== "square") continue;
        out.push({ id: [endKey(x), endKey(y)].sort().concat(endKey(apex)).join("|"), owner: x.owner, natal: [x, y], apex, orbs: [opposition.orb, first.orb, second.orb], kind: "natal-opposition-activated-by-t-square" });
      }
    }
  }
  return out;
}
export interface BoundaryScore {
  computed: boolean; score: number | null; raw: number | null;
  support: number; effort: number; evidence: BoundaryEvidence[];
  themes: { theme: Theme; count: number; support: number; effort: number }[];
}
export function scoreBoundaries(evidence: BoundaryEvidence[], config = RESEARCH_CONFIG): BoundaryScore {
  const unique = [...new Map(evidence.map(e => [e.id, e])).values()];
  const groups = new Map<Theme, BoundaryEvidence[]>();
  for (const e of unique) groups.set(e.theme, [...(groups.get(e.theme) ?? []), e]);
  const themes = [...groups].map(([theme, es]) => ({
    theme, count: es.length,
    support: Math.min(config.themeCap, es.reduce((n,e) => n + e.support, 0)),
    effort: Math.min(config.themeCap, es.reduce((n,e) => n + e.effort, 0)),
  }));
  const support = round(Math.min(config.totalCap, themes.reduce((n,t) => n + t.support, 0)));
  const effort = round(Math.min(config.totalCap, themes.reduce((n,t) => n + t.effort, 0)));
  // No observed contact is not proof of good boundaries. Leave unscored.
  const raw = unique.length ? round(clamp(config.base + support - effort)) : null;
  return { computed: raw !== null, raw, score: raw === null ? null : Math.round(raw), support, effort, evidence: unique, themes };
}
export type ResearchCard = { id: ResearchArea; raw: number | null; computed: boolean };
export function assessOverall(cards: ResearchCard[], config = RESEARCH_CONFIG) {
  const usable = cards.filter(c => c.computed && c.raw !== null);
  const weight = (id: ResearchArea) => id === "boundaries" ? config.boundaryWeight : SETTINGS.areaWeights[id];
  const totalWeight = usable.reduce((n,c) => n + weight(c.id), 0);
  const weighted = totalWeight ? round(usable.reduce((n,c) => n + c.raw! * weight(c.id), 0) / totalWeight) : null;
  const critical: ResearchArea[] = ["emotional", "intellectual", "boundaries"];
  const known = usable.filter(c => critical.includes(c.id));
  const low = known.filter(c => c.raw! < config.criticalFloor);
  const severe = known.filter(c => c.raw! < config.severeFloor);
  const limited = low.length >= config.criticalCount || severe.length > 0;
  const overall = weighted === null ? null : Math.round(limited ? Math.min(weighted, config.maxOverallWhenLimited) : weighted);
  return { weighted, overall, limited, low: low.map(c=>c.id), severe: severe.map(c=>c.id),
    missingCritical: critical.filter(id => !known.some(c=>c.id===id)),
    classification: limited ? "substantial-compatibility-challenges" as const : "unclassified-research" as const };
}
export function researchScoresBetween(you: Chart, them: Chart, name: string, config = RESEARCH_CONFIG, evidence: "full" | "common" = "full") {
  const legacy: Scores = scoresBetween(you, them, name, { evidence });
  const boundaries = scoreBoundaries(boundaryEvidence(you, them, config, evidence === "common"), config);
  const cards: ResearchCard[] = [...legacy.areas.map(a=>({ id:a.id, raw:a.computed?a.raw:null, computed:a.computed })), {id:"boundaries",raw:boundaries.raw,computed:boundaries.computed}];
  return { version: RESEARCH_VERSION, legacy, boundaries, cards,
    assessment: assessOverall(cards, config), activations: oppositionActivations(you, them, config, evidence === "common"),
    status: "research-only-unvalidated" as const };
}
