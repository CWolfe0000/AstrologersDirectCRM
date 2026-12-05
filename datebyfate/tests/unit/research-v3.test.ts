import { describe, expect, it } from "vitest";
import type { BodyId, Chart } from "@/lib/astro/types";
import { assessOverall, boundaryEvidence, oppositionActivations, scoreBoundaries, RESEARCH_CONFIG, type ResearchCard } from "@/lib/reading/scoring/research-v3";

function chart(overrides: Partial<Record<BodyId, number>>, timed = true): Chart {
  const ids: BodyId[] = ["sun","moon","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto","node"];
  return {
    bodies: Object.fromEntries(ids.map(id => [id, {lon: overrides[id] ?? 17, speed: 0}])) as Chart["bodies"],
    houses: timed ? {asc: 17, mc: 287, cusps: Array.from({length:12},(_,i)=>(17+30*i)%360)} : null,
    moonSignCertain: timed, utc: "2000-01-01T12:00:00Z",
  };
}
const example: ResearchCard[] = ([
  ["identity",75], ["emotional",30], ["love",70], ["intellectual",35],
  ["physical",95], ["lasting",75], ["boundaries",20],
] as const).map(([id,raw])=>({id,raw,computed:true}));
describe("v3 research compatibility", () => {
  it("limits the overall without altering the seven source scores", () => {
    const result = assessOverall(example);
    expect(result.limited).toBe(true);
    expect(result.classification).toBe("substantial-compatibility-challenges");
    expect(result.overall).toBeLessThanOrEqual(RESEARCH_CONFIG.maxOverallWhenLimited);
    expect(result.weighted).toBeGreaterThan(result.overall!);
    expect(example.find(c=>c.id==="physical")?.raw).toBe(95);
  });
  it("keeps unavailable critical evidence distinct from a low score", () => {
    const cards = example.map(c=>({...c,raw: c.id==="boundaries" ? null : 70,computed:c.id!=="boundaries"}));
    const result = assessOverall(cards);
    expect(result.missingCritical).toContain("boundaries");
    expect(result.limited).toBe(false);
    expect(result.classification).toBe("unclassified-research");
  });
  it("detects a partner activating a natal opposition in both chart orders", () => {
    const a = chart({moon:0,saturn:180}), b = chart({moon:90});
    expect(oppositionActivations(a,b).some(x=>x.owner==="a" && x.natal.some(p=>p.point==="moon") && x.natal.some(p=>p.point==="saturn") && x.apex.point==="moon")).toBe(true);
    expect(oppositionActivations(b,a).some(x=>x.owner==="b" && x.natal.some(p=>p.point==="moon") && x.natal.some(p=>p.point==="saturn") && x.apex.point==="moon")).toBe(true);
  });
  it("excludes untimed Moon and angles, and common-evidence angles", () => {
    const a = chart({moon:0,saturn:180}), b = chart({moon:90,pluto:17},false);
    expect(oppositionActivations(a,b).some(x=>x.apex.owner==="b" && x.apex.point==="moon")).toBe(false);
    expect(boundaryEvidence(a,b).every(e=>e.b.point!=="moon" && e.b.point!=="asc")).toBe(true);
    expect(boundaryEvidence(a,chart({pluto:17}),RESEARCH_CONFIG,true).every(e=>e.a.point!=="asc" && e.b.point!=="asc")).toBe(true);
  });
  it("detects Pluto contacts without planet-order dependence", () => {
    const a = chart({pluto:90}), b = chart({sun:0,mercury:0,mars:90,venus:180,saturn:90});
    for (const point of ["sun","mercury","mars","venus","saturn"]) {
      expect(boundaryEvidence(a,b).some(e=>e.a.point==="pluto" && e.b.point===point)).toBe(true);
      expect(boundaryEvidence(b,a).some(e=>e.a.point===point && e.b.point==="pluto")).toBe(true);
    }
  });
  it("does not duplicate evidence or allow unlimited repeated theme penalties", () => {
    const evidence = boundaryEvidence(chart({pluto:90}),chart({sun:0,mars:90,venus:180,saturn:90}));
    const once = scoreBoundaries(evidence);
    expect(scoreBoundaries([...evidence,...evidence])).toEqual(once);
    expect(once.themes.every(t=>t.effort<=RESEARCH_CONFIG.themeCap)).toBe(true);
    expect(once.effort).toBeLessThanOrEqual(RESEARCH_CONFIG.totalCap);
    expect(scoreBoundaries([]).score).toBeNull();
  });
});
