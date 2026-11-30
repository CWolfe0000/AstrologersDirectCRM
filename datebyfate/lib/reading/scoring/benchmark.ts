import type { Birth, Chart } from "@/lib/astro/types";
import { scoresBetween, type EvidenceMode } from "./engine";
import { AREA_ORDER, COVERAGE_ORDER, type AreaId, type BandCutoffs, type CoverageId, type Distribution } from "./settings";

/**
 * The random-pair benchmark: what the engine gives for pairs of charts drawn at random. The score
 * bands and the "two charts picked at random score about …" sentences are set from what it
 * reports (settings.ts, `BENCHMARK` and `BANDS`), and tests/unit/scores.test.ts reruns it.
 *
 * Each person is a birth moment drawn evenly between 1950 and 2005, at a random hour, at a place
 * drawn evenly between 55° south and 60° north. The two people of a pair are drawn independently.
 * Everything comes from the seeded generator passed in, so a run can be repeated exactly.
 */

export function distribution(values: number[]): Distribution {
  const xs = [...values].sort((a, b) => a - b);
  const at = (q: number) => xs[Math.min(xs.length - 1, Math.max(0, Math.round(q * (xs.length - 1))))]!;
  return { min: xs[0]!, p10: at(0.1), p25: at(0.25), median: at(0.5), p75: at(0.75), p90: at(0.9), max: xs[xs.length - 1]! };
}

export function randomBirth(random: () => number): Birth & { time: string } {
  const start = Date.UTC(1950, 0, 1), span = Date.UTC(2005, 0, 1) - start;
  const d = new Date(start + Math.floor(random() * span));
  const two = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`,
    time: `${two(Math.floor(random() * 24))}:${two(Math.floor(random() * 60))}`,
    place: "Benchmark",
    lat: Math.round((-55 + random() * 115) * 100) / 100,
    lon: Math.round((-180 + random() * 360) * 100) / 100,
    tz: "UTC",
  };
}

export interface BenchmarkRun {
  overall: Distribution;
  areas: Record<AreaId, Distribution>;
  pooledAreas: Distribution;
  /** On how many pairs each card could be scored (the Moon without a birth time often rules a card out). */
  scored: Record<AreaId, number>;
  /** Every score the run produced, for the share of pairs in each band: the overall numbers, and the scored cards of all pairs pooled. */
  raw: { overall: number[]; pooled: number[] };
}

export type BenchmarkResult = { pairs: number } & Record<CoverageId, BenchmarkRun>;

/**
 * @param cast turns a birth into a chart (the server's `chartFor`); passed in so this file needs no ephemeris itself.
 *
 * For every pair, by birth-data coverage: both timed; the second person untimed; both untimed (all
 * three on the fuller evidence); and the second person untimed on the common evidence set.
 */
export function runBenchmark(random: () => number, cast: (birth: Birth) => Chart, pairs: number, score: (a: Chart, b: Chart, mode: EvidenceMode) => { overall: number; areas: { id: string; score: number; computed?: boolean }[] } = (a, b, mode) => scoresBetween(a, b, "Sam", { evidence: mode })): BenchmarkResult {
  const runs = Object.fromEntries(COVERAGE_ORDER.map((id) => [id, { overall: [] as number[], areas: empty() }])) as Record<CoverageId, { overall: number[]; areas: Record<AreaId, number[]> }>;
  for (let i = 0; i < pairs; i++) {
    const a = randomBirth(random), b = randomBirth(random);
    const ca = cast(a), cb = cast(b), caUntimed = cast({ ...a, time: null }), cbUntimed = cast({ ...b, time: null });
    const add = (key: CoverageId, s: ReturnType<typeof score>) => {
      runs[key].overall.push(s.overall);
      for (const area of s.areas) if (area.computed !== false) runs[key].areas[area.id as AreaId]?.push(area.score);
    };
    add("timed", score(ca, cb, "full"));
    add("oneUntimed", score(ca, cbUntimed, "full"));
    add("bothUntimed", score(caUntimed, cbUntimed, "full"));
    add("common", score(ca, cbUntimed, "common"));
  }
  const close = (r: (typeof runs)[CoverageId]): BenchmarkRun => ({
    overall: distribution(r.overall),
    areas: Object.fromEntries(AREA_ORDER.map((id) => [id, distribution(r.areas[id].length ? r.areas[id] : [0])])) as Record<AreaId, Distribution>,
    pooledAreas: distribution(AREA_ORDER.flatMap((id) => r.areas[id])),
    scored: Object.fromEntries(AREA_ORDER.map((id) => [id, r.areas[id].length])) as Record<AreaId, number>,
    raw: { overall: r.overall, pooled: AREA_ORDER.flatMap((id) => r.areas[id]) },
  });
  return { pairs, ...(Object.fromEntries(COVERAGE_ORDER.map((id) => [id, close(runs[id])])) as Record<CoverageId, BenchmarkRun>) };
}

function empty(): Record<AreaId, number[]> {
  return { identity: [], emotional: [], love: [], intellectual: [], physical: [], lasting: [] };
}

const BAND_NAMES = ["Very High", "High", "Mixed", "Low", "Very Low"] as const;

/**
 * The share of scores (percent, one decimal) falling in each band under a set of cut-offs: Very High
 * from `veryHigh`, High from `high`, Mixed from `mixed`, Low from `low`, Very Low below. Used to
 * compare the published bands with the proposed ones on the same benchmark run.
 */
export function bandShares(values: number[], cut: BandCutoffs): Record<(typeof BAND_NAMES)[number], number> {
  const count = [0, 0, 0, 0, 0];
  for (const v of values) count[v >= cut.veryHigh ? 0 : v >= cut.high ? 1 : v >= cut.mixed ? 2 : v >= cut.low ? 3 : 4]!++;
  const pct = (n: number) => Math.round((n / (values.length || 1)) * 1000) / 10;
  return Object.fromEntries(BAND_NAMES.map((b, i) => [b, pct(count[i]!)])) as Record<(typeof BAND_NAMES)[number], number>;
}
