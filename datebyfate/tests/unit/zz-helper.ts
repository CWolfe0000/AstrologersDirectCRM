import { meanNode } from "@/lib/reading/scores";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const sw = require("sweph");
export function sweph() {
  const out: number[] = [];
  for (const iso of ["1955-03-01T00:00:00Z", "1980-07-15T12:00:00Z", "2001-11-30T06:00:00Z"]) {
    const ms = Date.parse(iso);
    const jd = ms / 86400000 + 2440587.5;
    const r = sw.calc_ut(jd, sw.constants.SE_MEAN_NODE, sw.constants.SEFLG_MOSEPH);
    out.push(r.data[0], meanNode(ms));
  }
  return out;
}
