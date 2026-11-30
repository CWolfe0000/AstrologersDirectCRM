import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { runBenchmark, bandShares } from "@/lib/reading/scoring/benchmark";
import { BENCHMARK, BANDS, PROPOSED_BANDS, COVERAGE_ORDER } from "@/lib/reading/scoring/settings";
import { chartFor } from "@/lib/server/charts";
import { seeded } from "@/lib/server/reference";

it("bench", { timeout: 120000 }, () => {
  const r = runBenchmark(seeded(BENCHMARK.seed), chartFor, BENCHMARK.pairs);
  const out: any = {};
  for (const c of COVERAGE_ORDER) out[c] = {
    overall: { cur: BANDS.overall, prop: PROPOSED_BANDS.overall[c], curShare: bandShares(r[c].raw.overall, BANDS.overall), propShare: bandShares(r[c].raw.overall, PROPOSED_BANDS.overall[c]) },
    pooled: { n: r[c].raw.pooled.length, cur: BANDS.area, prop: PROPOSED_BANDS.area[c], curShare: bandShares(r[c].raw.pooled, BANDS.area), propShare: bandShares(r[c].raw.pooled, PROPOSED_BANDS.area[c]) },
  };
  writeFileSync(process.env.OUT!, JSON.stringify(out, null, 1));
});
