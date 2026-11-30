import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { runBenchmark } from "@/lib/reading/scoring/benchmark";
import { BENCHMARK } from "@/lib/reading/scoring/settings";
import { chartFor } from "@/lib/server/charts";
import { seeded } from "@/lib/server/reference";

it("bench", { timeout: 120000 }, () => {
  writeFileSync(process.env.OUT!, JSON.stringify(runBenchmark(seeded(BENCHMARK.seed), chartFor, BENCHMARK.pairs), null, 1));
});
