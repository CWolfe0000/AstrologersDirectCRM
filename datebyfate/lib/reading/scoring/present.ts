import type { Chart } from "@/lib/astro/types";
import { benchmarkSentence, CONDITIONAL_LABEL, scoresBetween, type Factor, type Scores } from "./engine";
import { AREA_TITLES, type AreaId } from "./settings";

/**
 * How a score is put to a reader. The band leads (Very High … Very Low) and is the headline; the raw
 * number out of 100 and what random pairs score go in a details line. Nothing here changes a
 * number: the raw version 2 values are kept, with no multiplier.
 */

export const BANDS_IN_ORDER = ["Very High", "High", "Mixed", "Low", "Very Low"] as const;
export type Band = (typeof BANDS_IN_ORDER)[number];

/** A tint for each band. The band is always written out, so nothing rests on colour. */
export const BAND_TONE: Record<Band, { bar: string; ring: string; tint: string }> = {
  "Very High": { bar: "bg-sage", ring: "#5E7266", tint: "bg-sage-100" },
  High: { bar: "bg-sage", ring: "#5E7266", tint: "bg-sage-50" },
  Mixed: { bar: "bg-warn", ring: "#9A6B1F", tint: "" },
  Low: { bar: "bg-accent", ring: "#824B59", tint: "bg-warn-50" },
  "Very Low": { bar: "bg-accent", ring: "#824B59", tint: "bg-accent-50" },
};
export const toneOf = (band: string) => BAND_TONE[band as Band] ?? BAND_TONE.Mixed;

/** "High", the headline of the overall score. */
export const headline = (scores: Pick<Scores, "band">) => scores.band;

/** The details line under the headline: the raw number, then what random pairs score on this pair's evidence. */
export const overallDetails = (scores: Pick<Scores, "overall" | "coverage">) => `${scores.overall} out of 100 overall. ${benchmarkSentence(scores.coverage.id)}`;

/** A card's details: its raw number. */
export const cardDetails = (area: { score: number }) => `${area.score} out of 100`;

/** The sign of a factor's contribution: what it adds and what it asks for, net, before any mitigation. */
const size = (f: Factor) => Math.abs(f.points);

/**
 * The one plain-language insight a free member sees beside the overall band: the single strongest
 * primary contact between the two charts, by the size of its net signed points (ties by the size of
 * what it adds and asks for together, then by title), put in one sentence with the existing factor
 * wording, its owners and its orb. It names no card and gives no card's score.
 */
export interface FreeInsight {
  sentence: string;
  factor: Factor;
}

export function freeInsight(scores: Scores): FreeInsight | null {
  const primaries = scores.areas.flatMap((a) => a.factors).filter((f) => f.layer === "synastry" && f.role === "primary" && (f.supports || f.strains));
  const factor = [...primaries].sort((p, q) => size(q) - size(p) || q.support - q.effort - (p.support - p.effort) || p.label.localeCompare(q.label))[0];
  if (!factor) return null;
  const adds = factor.supports, asks = factor.strains;
  const leadsWithEffort = factor.points < 0 && !!asks;
  const sentence = leadsWithEffort
    ? `${factor.label}, which asks for effort: ${asks}${adds ? `, and adds ${adds}` : ""}.`
    : `${factor.label}, which adds ${adds || "nothing on its own"}${asks ? `, and asks for effort: ${asks}` : ""}.`;
  return { sentence, factor };
}

/** The pair page's additional, labelled reading when a member selected a Moon sign for a chart without a birth time. */
export interface ConditionalReading {
  label: typeof CONDITIONAL_LABEL;
  scores: Scores;
  /** One line: the overall band and number under the selected sign, against the comparable score. */
  line: string;
  /** The cards whose number moves under the selected sign. */
  changed: { id: AreaId; title: string; from: number; to: number }[];
}

export const hasSelectedMoon = (...charts: Chart[]) => charts.some((c) => !c.houses && c.moon?.source === "selected");

/** null unless one of the charts has a selected Moon sign and no birth time. Never feeds a comparable score, a ring or Everyone Compared. */
export function conditionalReading(you: Chart, them: Chart, name: string, comparable: Scores): ConditionalReading | null {
  if (!hasSelectedMoon(you, them) || comparable.coverage.evidence !== "full") return null;
  const scores = scoresBetween(you, them, name, { moon: "selected" });
  const changed = scores.areas.flatMap((a) => {
    const before = comparable.areas.find((x) => x.id === a.id)!;
    return a.computed && before.computed && a.score !== before.score ? [{ id: a.id, title: AREA_TITLES[a.id], from: before.score, to: a.score }] : [];
  });
  const gained = scores.areas.filter((a) => a.computed && !comparable.areas.find((x) => x.id === a.id)!.computed).map((a) => AREA_TITLES[a.id]);
  const same = scores.overall === comparable.overall && scores.band === comparable.band;
  const line = `If the selected Moon sign is right, the overall band is ${scores.band} (${scores.overall} out of 100), ${same ? "the same as the comparable score" : `against ${comparable.band} (${comparable.overall}) for the comparable score`}${gained.length ? `, and ${gained.join(" and ")} can be scored` : ""}.`;
  return { label: CONDITIONAL_LABEL, scores, line, changed };
}

/**
 * Everything a free member is shown of a pair's score, and nothing else: the overall band, the raw
 * overall number and what random pairs score (the details line), and the one insight. No card's
 * score, factor list, adjustment or radar is ever part of it.
 */
export interface FreeView {
  band: string;
  overall: number;
  details: string;
  /** The sentence alone: not the contact's card, points or factor. */
  insight: string | null;
  coverage: Scores["coverage"];
}

export function freeView(scores: Scores): FreeView {
  return { band: headline(scores), overall: scores.overall, details: overallDetails(scores), insight: freeInsight(scores)?.sentence ?? null, coverage: scores.coverage };
}
