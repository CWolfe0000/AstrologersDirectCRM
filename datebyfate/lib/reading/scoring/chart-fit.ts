import type { AreaId } from "./settings";
import type { Factor, Scores } from "./engine";

/**
 * Chart Fit (prototype, V3): a 0–100 index of how consistently the chart evidence supports both people's needs.
 * Support and friction are kept apart on every card and never added into one net number.
 * Prototype simplifications, versioned here: contacts are the corrected V2 primary contacts (already orb-tapered and
 * counted once); the 1.2 established-theme modifier and the overlay/composite corroboration are not yet applied.
 */
export const CHART_FIT = {
  version: "3.0.0-prototype",
  /** Weights of the six cards: Core Harmony 15, Emotional 25, Love 15, Communication 20, Chemistry 10, Commitment 15. */
  weights: { identity: 15, emotional: 25, love: 15, intellectual: 20, physical: 10, lasting: 15 } as Record<AreaId, number>,
  tiers: [1, 0.65, 0.35],
  strengthScale: 0.6,
  strengthCap: 0.75,
  offset: 10,
  minCards: 4,
};

const strengthOf = (magnitude: number) => Math.min(Math.max((CHART_FIT.strengthScale * magnitude) / 8, 0), CHART_FIT.strengthCap);
/** 1 − product(1 − tier × strength) over the three strongest independent contacts. */
const combine = (strengths: number[]) =>
  1 - [...strengths].sort((a, b) => b - a).slice(0, 3).reduce((p, s, i) => p * (1 - CHART_FIT.tiers[i]! * s), 1);

export interface FitCard {
  id: AreaId;
  /** The pair card: the mean of the two directions. */
  value: number;
  you: { value: number; support: number; effort: number };
  them: { value: number; support: number; effort: number };
  contacts: number;
  sparse: boolean;
}
export interface ChartFit {
  version: string;
  /** null = Limited Evidence. */
  overall: number | null;
  limited: boolean;
  cards: FitCard[];
}

const direction = (fs: Factor[], who: "you" | "them") => {
  const mine = fs.filter((f) => f.experiencedBy === who || f.experiencedBy === "both");
  const S = combine(mine.filter((f) => f.support > 0).map((f) => strengthOf(f.support)));
  const E = combine(mine.filter((f) => (f.effortAfter ?? f.effort) < 0).map((f) => strengthOf(-(f.effortAfter ?? f.effort))));
  return { value: 50 + 50 * S - 50 * E - 25 * S * E, support: S, effort: E };
};

export function chartFitOf(scores: Scores): ChartFit {
  const cards: FitCard[] = scores.areas.filter((a) => a.computed).map((a) => {
    const fs = a.factors.filter((f) => f.role === "primary");
    const you = direction(fs, "you"), them = direction(fs, "them");
    return { id: a.id, value: (you.value + them.value) / 2, you, them, contacts: fs.length, sparse: fs.length === 0 };
  });
  const groups = cards.filter((c) => c.contacts > 0);
  const have = (id: AreaId) => cards.some((c) => c.id === id);
  const limited = cards.length < CHART_FIT.minCards || !have("emotional") || !have("intellectual") || groups.reduce((t, c) => t + c.contacts, 0) < 2 || groups.length < 2;
  const w = cards.reduce((t, c) => t + CHART_FIT.weights[c.id], 0);
  const overall = limited ? null : Math.round(Math.exp(cards.reduce((t, c) => t + CHART_FIT.weights[c.id] * Math.log(c.value + CHART_FIT.offset), 0) / w) - CHART_FIT.offset);
  return { version: CHART_FIT.version, overall, limited, cards };
}
