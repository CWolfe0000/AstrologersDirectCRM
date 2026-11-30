import type { AreaId } from "./settings";
import type { Factor, Scores } from "./engine";

/**
 * Chart Fit (prototype, V3): a 0–100 index of how consistently the chart evidence supports both people's needs.
 * Support and friction are kept apart on every card and never added into one net number. Not shown in the live app.
 * Each layer can be switched off, so the effect of adding it can be measured on the same pairs (`FIT_STEPS`).
 */
export const CHART_FIT = {
  version: "3.0.0-prototype",
  /** Core Harmony 15, Emotional 25, Love Language 15, Communication 20, Chemistry 10, Commitment & Stability 15. */
  weights: { identity: 15, emotional: 25, love: 15, intellectual: 20, physical: 10, lasting: 15 } as Record<AreaId, number>,
  tiers: [1, 0.65, 0.35],
  strengthScale: 0.6,
  strengthCap: 0.75,
  /** An established natal theme the contact reaches, in the direction the contact points. */
  natalModifier: 1.2,
  /** The most one corroborating layer (overlay, composite) can add to a facet. */
  layerCap: 0.2,
  offset: 10,
  minCards: 4,
};

/** `composite`: off, pooled with direct contacts (it can displace one in the top three), or only corroboration behind them (it never displaces a direct contact). */
export interface FitOptions { direction: boolean; natal: boolean; overlay: boolean; composite: boolean | "behind"; smooth: boolean }
export const FIT_STEPS: { key: string; label: string; options: FitOptions }[] = [
  { key: "mirrored", label: "Starting Prototype (Both Directions Read Alike)", options: { direction: false, natal: false, overlay: false, composite: false, smooth: false } },
  { key: "direction", label: "Direction Fixed", options: { direction: true, natal: false, overlay: false, composite: false, smooth: false } },
  { key: "natal", label: "+ Natal-Theme Modifier", options: { direction: true, natal: true, overlay: false, composite: false, smooth: false } },
  { key: "overlay", label: "+ Directional House Overlays", options: { direction: true, natal: true, overlay: true, composite: false, smooth: false } },
  { key: "composite", label: "+ Composite Corroboration", options: { direction: true, natal: true, overlay: true, composite: true, smooth: false } },
  { key: "smooth", label: "+ Smooth Orb Curve", options: { direction: true, natal: true, overlay: true, composite: true, smooth: true } },
];
export const FIT_ALL = FIT_STEPS[FIT_STEPS.length - 1]!.options;

const strengthOf = (m: number) => Math.min(Math.max((CHART_FIT.strengthScale * m) / 8, 0), CHART_FIT.strengthCap);
/** 1 at 1° and inside, falling smoothly to 0 at the cutoff: 1 − 3t² + 2t³. */
export const smoothOrb = (orb: number, cutoff: number) => {
  if (orb <= 1) return 1;
  if (orb >= cutoff) return 0;
  const t = (orb - 1) / (cutoff - 1);
  return 1 - 3 * t * t + 2 * t * t * t;
};

type Who = "you" | "them";
export interface Entry { label: string; strength: number; touches: string }
const combine = (es: Entry[]) => {
  const top = [...es].sort((a, b) => b.strength - a.strength || a.label.localeCompare(b.label)).slice(0, 3);
  return { value: 1 - top.reduce((p, e, i) => p * (1 - CHART_FIT.tiers[i]! * e.strength), 1), top };
};

export interface FitSide { value: number; support: number; effort: number; topSupport: Entry[]; topEffort: Entry[] }
export interface FitCard {
  id: AreaId;
  /** Unrounded: the mean of the two directions. */
  value: number;
  you: FitSide;
  them: FitSide;
  contacts: number;
  /** True when nothing qualifying reached this card: it rests at 50 because there is little evidence, not because support and friction balance. */
  sparse: boolean;
}
export interface ChartFit {
  version: string;
  /** null = Limited Evidence. */
  overall: number | null;
  /** Before rounding, computed even when the evidence gate says Limited Evidence. */
  unrounded: number;
  limited: boolean;
  cards: FitCard[];
  coverage: string;
}

const pointOf = (f: Factor, who: Who) => (f.a.owner === who ? f.a : f.b?.owner === who ? f.b : null);

export function chartFitOf(scores: Scores, o: FitOptions = FIT_ALL): ChartFit {
  const acts = scores.activations;
  const cards: FitCard[] = scores.areas.filter((a) => a.computed).map((a) => {
    const S: Record<Who, Entry[]> = { you: [], them: [] }, E: Record<Who, Entry[]> = { you: [], them: [] };
    let contacts = 0;
    for (const f of a.factors) {
      if (f.layer !== "synastry" || f.role !== "primary" || !f.b) continue;
      contacts++;
      const smooth = o.smooth && f.raw && f.orb != null ? smoothOrb(f.orb, f.raw.cutoff) : null;
      const sup = smooth != null ? f.raw!.support * smooth : f.support;
      const eff0 = f.effortAfter ?? f.effort;
      const ratio = f.effort ? eff0 / f.effort : 1;
      const eff = smooth != null ? -(f.raw!.effort * smooth * ratio) : -eff0;
      for (const who of ["you", "them"] as const) {
        const own = pointOf(f, who);
        const partner = who === f.a.owner ? f.b : f.a;
        // Support reaches both people; effort reaches the person it is aimed at (Saturn's target), or both when the contact is mutual.
        const gets = !o.direction || f.experiencedBy === "both" || f.experiencedBy === who;
        const act = o.natal && own ? acts.find((x) => x.b!.owner === who && x.b!.point === own.point && x.a.point === partner.point) : null;
        const touches = own ? own.name : "";
        if (sup > 0) S[who].push({ label: f.title, touches, strength: Math.min(strengthOf(sup * (act && act.points > 0 ? CHART_FIT.natalModifier : 1)), CHART_FIT.strengthCap) });
        if (eff > 0 && (o.direction ? gets : f.experiencedBy === who || f.experiencedBy === "both")) E[who].push({ label: f.title, touches, strength: Math.min(strengthOf(eff * (act && act.points < 0 ? CHART_FIT.natalModifier : 1)), CHART_FIT.strengthCap) });
      }
    }
    const layers = (id: "overlay" | "composite") => {
      const best = (who: Who, facet: "support" | "effort") => {
        const fs = a.factors.filter((f) => f.layer === id && (f.experiencedBy === "both" || f.experiencedBy === who) && (facet === "support" ? f.support > 0 : f.effort < 0));
        const top = fs.sort((p, q) => Math.abs(q[facet]) - Math.abs(p[facet]) || p.label.localeCompare(q.label))[0];
        return top ? ({ label: top.title, touches: "", strength: Math.min(strengthOf(Math.abs(top[facet])), CHART_FIT.layerCap) } as Entry) : null;
      };
      for (const who of ["you", "them"] as const) {
        const s = best(who, "support"), e = best(who, "effort");
        if (s) { S[who].push(s); contacts++; }
        if (e) E[who].push(e);
      }
    };
    if (o.overlay) layers("overlay");
    let behind: Record<Who, { s: number; e: number }> = { you: { s: 0, e: 0 }, them: { s: 0, e: 0 } };
    if (o.composite === true) layers("composite");
    if (o.composite === "behind") {
      // Composite evidence adds a capped share on top of the direct contacts and is never one of the three counted.
      const keep = { S: { you: [...S.you], them: [...S.them] }, E: { you: [...E.you], them: [...E.them] } };
      layers("composite");
      for (const who of ["you", "them"] as const) {
        behind[who] = { s: S[who].slice(keep.S[who].length).reduce((m, e) => Math.max(m, e.strength), 0), e: E[who].slice(keep.E[who].length).reduce((m, e) => Math.max(m, e.strength), 0) };
        S[who] = keep.S[who]; E[who] = keep.E[who];
      }
    }
    const side = (who: Who): FitSide => {
      const base = combine(S[who]), eb = combine(E[who]);
      const s = { ...base, value: 1 - (1 - base.value) * (1 - behind[who].s) }, e = { ...eb, value: 1 - (1 - eb.value) * (1 - behind[who].e) };
      return { value: 50 + 50 * s.value - 50 * e.value - 25 * s.value * e.value, support: s.value, effort: e.value, topSupport: s.top, topEffort: e.top };
    };
    const you = side("you"), them = side("them");
    return { id: a.id, value: (you.value + them.value) / 2, you, them, contacts, sparse: S.you.length + S.them.length + E.you.length + E.them.length === 0 };
  });
  const have = (id: AreaId) => cards.some((c) => c.id === id);
  const evidenced = cards.filter((c) => !c.sparse);
  const limited = cards.length < CHART_FIT.minCards || !have("emotional") || !have("intellectual") || evidenced.length < 2;
  const unrounded = aggregate(cards, "geometric");
  return { version: CHART_FIT.version, overall: limited ? null : Math.round(unrounded), unrounded, limited, cards, coverage: scores.coverage.label };
}

export type Aggregation = "geometric" | "geometricNoSparse" | "weakness";
/** A card is a well-supported weakness when it is below 50 on real evidence: at least two qualifying contacts, so a sparse card never triggers this. */
export const wellSupportedWeakness = (c: FitCard) => !c.sparse && c.contacts >= 2 && c.value < 50;
/** Combine the cards, on identical inputs: the weighted geometric mean (unrounded), with or without sparse cards, or with extra weight on a well-supported weakness in Emotional Compatibility or Communication. */
export function aggregate(cards: FitCard[], mode: Aggregation, extra = 1.5): number {
  const used = mode === "geometricNoSparse" ? cards.filter((c) => !c.sparse) : cards;
  const wt = (c: FitCard) => CHART_FIT.weights[c.id] * (mode === "weakness" && (c.id === "emotional" || c.id === "intellectual") && wellSupportedWeakness(c) ? extra : 1);
  const w = used.reduce((t, c) => t + wt(c), 0);
  return Math.exp(used.reduce((t, c) => t + wt(c) * Math.log(c.value + CHART_FIT.offset), 0) / w) - CHART_FIT.offset;
}
