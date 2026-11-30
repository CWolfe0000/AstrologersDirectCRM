import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { runBenchmark } from "@/lib/reading/scoring/benchmark";
import { scoresBetween as v1 } from "@/lib/reading/scoring/_old/scores-v1";
import { chartFor } from "@/lib/server/charts";
import { seeded } from "@/lib/server/reference";
import { sweph } from "./zz-helper";

it("bench", () => {
  const t0 = Date.now();
  const now = runBenchmark(seeded("datebyfate-scores-v2"), chartFor, 600);
  const t1 = Date.now();
  const old = runBenchmark(seeded("datebyfate-scores-v2"), chartFor, 600, (a, b) => v1(a, b, "Sam"));
  writeFileSync(process.env.BENCH_OUT!, JSON.stringify({ ms: t1 - t0, now, old, node: sweph() }, null, 1));
}, 600000);
