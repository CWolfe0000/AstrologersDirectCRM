import type { BodyId, Chart } from "@/lib/astro/types";
import { aspectBetween, signName, type AspectName } from "@/lib/astro/zodiac";
import { aspectsOf } from "../../own";
import { gatherEvidence } from "../engine";
import type { Pronouns } from "@/lib/pronouns";
import type { NatalFacts, SynastryFacts } from "./moon-saturn";

/** DRAFT: the chart facts the Moon–Saturn rules read. Nothing here writes any words. */
const SOFT_ORB = { conjunction: 5, trine: 5, sextile: 5, opposition: -1, square: -1 } as const;

export function natalFacts(chart: Chart): NatalFacts {
  const aspects = aspectsOf(chart);
  const find = (a: BodyId, b: BodyId) => aspects.find((x) => (x.x === a && x.y === b) || (x.x === b && x.y === a));
  const ms = find("moon", "saturn"), mn = find("moon", "neptune");
  const sup: NatalFacts["moonSupport"] = [];
  for (const [id, from] of [["sun", "Sun"], ["venus", "Venus"], ["jupiter", "Jupiter"]] as const) {
    const x = aspectBetween(chart.bodies.moon.lon, chart.bodies[id].lon, SOFT_ORB as never);
    if (x && (x.name === "trine" || x.name === "sextile")) sup.push({ from, aspect: x.name, orb: x.orb });
  }
  const moonReliable = !!chart.houses || !!chart.moonExact || chart.moonSignCertain;
  return {
    moonReliable,
    moonSaturn: ms ? { aspect: ms.aspect as AspectName as never, orb: ms.orb } : null,
    moonNeptuneHard: mn && mn.hard && mn.aspect !== "conjunction" ? { orb: mn.orb } : null,
    moonSupport: sup,
    moonSign: moonReliable ? signName(chart.bodies.moon.lon) : null,
  };
}

/** One set of facts for each hard Saturn–Moon contact between the two charts, in either direction. */
export function synastryFacts(you: Chart, them: Chart, name: string, pronouns: { you?: Pronouns | null; them?: Pronouns | null } = {}): SynastryFacts[] {
  const ev = gatherEvidence(you, them, name);
  const chartOf = { you, them };
  const out: SynastryFacts[] = [];
  for (const e of ev) {
    if (e.kind !== "aspect" || !e.a || !e.b || e.aspect == null || (e.aspect !== "square" && e.aspect !== "opposition")) continue;
    const sat = e.a.point === "saturn" ? e.a : e.b.point === "saturn" ? e.b : null, moon = e.a.point === "moon" ? e.a : e.b.point === "moon" ? e.b : null;
    if (!sat || !moon || sat.owner === moon.owner) continue;
    const X = sat.owner, Y = moon.owner;
    const support = ev.filter((g) => g.kind === "aspect" && g.aspect && ["conjunction", "trine", "sextile"].includes(g.aspect) && ((g.a?.owner === X && g.b?.owner === Y && g.b.point === "moon" && ["sun", "moon", "venus", "jupiter"].includes(g.a.point)) || (g.b?.owner === X && g.a?.owner === Y && g.a.point === "moon" && ["sun", "moon", "venus", "jupiter"].includes(g.b.point))))
      .map((g) => { const giver = g.a!.owner === X ? g.a! : g.b!; return { from: (giver.point[0]!.toUpperCase() + giver.point.slice(1)) as "Sun", aspect: g.aspect as "conjunction", orb: g.orb ?? 0, sign: signName(chartOf[X].bodies[giver.point as BodyId].lon) }; });
    const neptune = ev.some((g) => g.kind === "aspect" && (g.aspect === "square" || g.aspect === "opposition") && ((g.a?.owner === Y && g.a.point === "moon" && g.b?.point === "neptune") || (g.b?.owner === Y && g.b.point === "moon" && g.a?.point === "neptune")));
    const yFacts = natalFacts(chartOf[Y]);
    out.push({
      x: { name: X === "you" ? "you" : name, you: X === "you", pronouns: pronouns[X] }, y: { name: Y === "you" ? "you" : name, you: Y === "you", pronouns: pronouns[Y] },
      aspect: e.aspect, orb: e.orb ?? 0, moonReliable: Y === "you" ? natalFacts(you).moonReliable : natalFacts(them).moonReliable,
      support, yHasNatalMoonSaturnHard: !!yFacts.moonSaturn && ["square", "opposition"].includes(yFacts.moonSaturn.aspect) && yFacts.moonSaturn.orb <= 4,
      neptuneHardToYMoon: neptune,
    });
  }
  return out;
}
