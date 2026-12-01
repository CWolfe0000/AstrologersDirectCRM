import type { BodyId, Chart } from "@/lib/astro/types";
import { NATAL_ORBS, POINT_NAMES, SIGNS, aspectBetween, houseOf, signIndex, signName } from "@/lib/astro/zodiac";
import { angleOf } from "./context";

/**
 * Shared themes (prototype, tracked and shown, NOT scored): what the two charts have in common or put in each other's key places.
 * Each theme names its evidence and who it describes. Nothing here changes a score until the owner approves a rule for it.
 */
export interface SharedTheme {
  kind: "both-angular" | "in-the-others-seventh" | "shared-natal-pattern" | "chart-rulers-share-a-sign";
  title: string;
  evidence: string;
}
const PLANETS: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const ANGLE_NAME = { asc: "Ascendant", dsc: "Descendant", mc: "Midheaven", ic: "Imum Coeli" } as const;
const HARD = new Set(["square", "opposition"]);

const natal = (c: Chart, a: BodyId, b: BodyId) => aspectBetween(c.bodies[a].lon, c.bodies[b].lon, NATAL_ORBS);
const cls = (n: string) => (HARD.has(n) ? "hard" : n === "conjunction" ? "conjunct" : "easy");

export function sharedThemes(you: Chart, them: Chart, name: string): SharedTheme[] {
  const out: SharedTheme[] = [];
  const timed = !!you.houses && !!them.houses;
  if (timed) {
    for (const p of PLANETS) {
      const y = angleOf(you, p), t = angleOf(them, p);
      if (y && t) out.push({ kind: "both-angular", title: `${POINT_NAMES[p]} Is Angular In Both Charts`, evidence: `Yours is ${y.distance.toFixed(1)}° from your ${ANGLE_NAME[y.angle]}, ${name}’s is ${t.distance.toFixed(1)}° from ${name === "" ? "their" : `${name}’s`} ${ANGLE_NAME[t.angle]}.` });
    }
    // owner: whose houses; other: whose planets. `who` is the planet owner, `whose` the house owner.
    for (const [owner, other, who, whose] of [[you, them, `${name}’s`, "Your"], [them, you, "Your", `${name}’s`]] as const) {
      for (const p of PLANETS) {
        const h = houseOf(other.bodies[p].lon, owner.houses!.cusps);
        if (h === 7 || h === 1) out.push({ kind: "in-the-others-seventh", title: `${who} ${POINT_NAMES[p]} Falls In ${whose} ${h === 7 ? "7th" : "1st"} House`, evidence: `${who} ${POINT_NAMES[p]} in ${signName(other.bodies[p].lon)} lands in the ${h === 7 ? "partnership" : "self"} house of the other chart.` });
      }
    }
  }
  for (let i = 0; i < PLANETS.length; i++) for (let j = i + 1; j < PLANETS.length; j++) {
    const a = PLANETS[i]!, b = PLANETS[j]!, y = natal(you, a, b), t = natal(them, a, b);
    if (y && t && cls(y.name) === cls(t.name) && cls(y.name) !== "easy") {
      if (!(["jupiter", "saturn", "uranus", "neptune", "pluto"].includes(a) && ["jupiter", "saturn", "uranus", "neptune", "pluto"].includes(b)))
        out.push({ kind: "shared-natal-pattern", title: `Both Charts Have ${POINT_NAMES[a]} ${cls(y.name) === "hard" ? "In A Hard Aspect To" : "Conjunct"} ${POINT_NAMES[b]}`, evidence: `Yours is ${y.name} (${y.orb.toFixed(1)}°); ${name}’s is ${t.name} (${t.orb.toFixed(1)}°).` });
    }
  }
  if (timed) {
    const ry = SIGNS[signIndex(you.houses!.asc)]!.ruler as BodyId, rt = SIGNS[signIndex(them.houses!.asc)]!.ruler as BodyId;
    if (signIndex(you.bodies[ry].lon) === signIndex(them.bodies[rt].lon)) out.push({ kind: "chart-rulers-share-a-sign", title: "Both Chart Rulers Are In The Same Sign", evidence: `Your ${POINT_NAMES[ry]} and ${name}’s ${POINT_NAMES[rt]} are both in ${signName(you.bodies[ry].lon)}.` });
  }
  return out;
}
