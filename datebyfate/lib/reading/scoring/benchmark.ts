import type { Birth, Chart } from "@/lib/astro/types";
import { scoresBetween, type EvidenceMode } from "./engine";
import { AREA_ORDER, type AreaId, type Distribution } from "./settings";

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

export interface BenchmarkRun { overall: Distribution; areas: Record<AreaId, Distribution>; pooledAreas: Distribution }

export interface BenchmarkResult {
  pairs: number;
  /** Both birth times known, the fuller evidence. */
  timed: BenchmarkRun;
  /** The same pairs with the second person's birth time removed, still on the fuller evidence. */
  untimed: BenchmarkRun;
  /** The same pairs, second birth time removed, on the common evidence set. */
  common: BenchmarkRun;
}

/** @param cast turns a birth into a chart (the server's `chartFor`); passed in so this file needs no ephemeris itself. */
export function runBenchmark(random: () => number, cast: (birth: Birth) => Chart, pairs: number, score: (a: Chart, b: Chart, mode: EvidenceMode) => { overall: number; areas: { id: string; score: number; computed?: boolean }[] } = (a, b, mode) => scoresBetween(a, b, "Sam", { evidence: mode })): BenchmarkResult {
  const runs: Record<"timed" | "untimed" | "common", { overall: number[]; areas: Record<AreaId, number[]> }> = {
    timed: { overall: [], areas: empty() }, untimed: { overall: [], areas: empty() }, common: { overall: [], areas: empty() },
  };
  for (let i = 0; i < pairs; i++) {
    const a = randomBirth(random), b = randomBirth(random);
    const ca = cast(a), cb = cast(b), cbUntimed = cast({ ...b, time: null });
    const add = (key: keyof typeof runs, s: ReturnType<typeof score>) => {
      runs[key].overall.push(s.overall);
      for (const area of s.areas) if (area.computed !== false) runs[key].areas[area.id as AreaId]?.push(area.score);
    };
    add("timed", score(ca, cb, "full"));
    add("untimed", score(ca, cbUntimed, "full"));
    add("common", score(ca, cbUntimed, "common"));
  }
  const close = (r: (typeof runs)["timed"]): BenchmarkRun => ({
    overall: distribution(r.overall),
    areas: Object.fromEntries(AREA_ORDER.map((id) => [id, distribution(r.areas[id].length ? r.areas[id] : [0])])) as Record<AreaId, Distribution>,
    pooledAreas: distribution(AREA_ORDER.flatMap((id) => r.areas[id])),
  });
  return { pairs, timed: close(runs.timed), untimed: close(runs.untimed), common: close(runs.common) };
}

function empty(): Record<AreaId, number[]> {
  return { identity: [], emotional: [], love: [], intellectual: [], physical: [], lasting: [] };
}
