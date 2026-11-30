import { it } from "vitest";
import { scoresBetween, fatedBetween } from "@/lib/reading/scores";
import { chart } from "./scores-fixtures";
const QUIET = { sun: 3, moon: 48, mercury: 14, venus: 71, mars: 126, jupiter: 160, saturn: 205, uranus: 228, neptune: 262, pluto: 296, node: 331 };
it("debug", () => {
  const out: string[] = [];
  for (let k = 1; k < 360; k++) {
    const rot = Object.fromEntries(Object.entries(QUIET).map(([id, l]) => [id, (l + k) % 360]));
    const a = chart({ asc: 100, bodies: {}, juno: 20, vertex: 250 }), b = chart({ asc: (100 + k) % 360, bodies: rot, juno: (20 + k) % 360, vertex: (250 + k) % 360 });
    const s = scoresBetween(a, b, "B");
    const n = s.areas.reduce((t, x) => t + x.factors.length, 0);
    const f = fatedBetween(a, b, "B").signatures.length;
    if (n <= 1) out.push(`${k}:${n}:${f}:${s.prominent.length}`);
  }
  console.log(out.join(" "));
});
