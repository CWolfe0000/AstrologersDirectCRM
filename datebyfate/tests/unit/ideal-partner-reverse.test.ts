import { describe, expect, it } from "vitest";
import type { BodyId, Chart } from "@/lib/astro/types";
import { evaluatePlacement, natalEvidence, scanDegreeBands, priorityAreas, SEARCH_SETTINGS } from "@/lib/reading/ideal-partner/reverse";

function chart(overrides: Partial<Record<BodyId,number>>, timed=true): Chart {
  const ids: BodyId[]=["sun","moon","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto","node"];
  return {bodies:Object.fromEntries(ids.map((id,i)=>[id,{lon:overrides[id]??(13+i*19)%360,speed:0}])) as Chart["bodies"],
    houses:timed?{asc:20,mc:290,cusps:Array.from({length:12},(_,i)=>(20+30*i)%360)}:null,
    moonSignCertain:timed,utc:"2000-01-01T12:00:00Z"};
}
describe("reverse synastry research",()=>{
  it("detects a trine-sextile outlet and records both contacts",()=>{
    const a=chart({moon:90,saturn:270,neptune:270});
    const x=evaluatePlacement(a,"moon",210);
    expect(x.configurations.some(c=>c.kind==="opposition-outlet"&&c.natal.includes("moon")&&c.natal.includes("saturn"))).toBe(true);
    expect(x.configurations.some(c=>c.kind==="opposition-outlet"&&c.natal.includes("moon")&&c.natal.includes("neptune"))).toBe(true);
    expect(x.kind).toBe("illustrative-placement");
    expect(x.reciprocalStatus).toBe("planetary-functions-only");
  });
  it("does not hide a square to another planet just because an outlet exists",()=>{
    const x=evaluatePlacement(chart({moon:90,saturn:270,mars:120}),"moon",210);
    expect(x.configurations.some(c=>c.kind==="opposition-outlet")).toBe(true);
    expect(x.challenging.some(c=>c.natal.id==="mars")).toBe(true);
  });
  it("identifies the alternative T-square and does not treat it as an outlet",()=>{
    const x=evaluatePlacement(chart({moon:90,saturn:270}),"moon",0);
    expect(x.configurations.some(c=>c.kind==="opposition-t-square"&&c.natal.includes("moon")&&c.natal.includes("saturn"))).toBe(true);
    expect(x.configurations.some(c=>c.kind==="opposition-outlet"&&c.natal.includes("moon")&&c.natal.includes("saturn"))).toBe(false);
  });
  it("excludes unsupported angles, houses and untimed Moon degrees",()=>{
    const a=chart({moon:90,saturn:270},false);
    expect(natalEvidence(a).every(p=>!["moon","asc","dsc","mc"].includes(p.id)&&p.house===null)).toBe(true);
    expect(natalEvidence(a).every(p=>!p.roles.some(r=>r.includes("House")||r==="Chart Ruler"))).toBe(true);
    expect(evaluatePlacement(a,"moon",210).configurations.every(c=>!c.natal.includes("moon"))).toBe(true);
  });
  it("retains reciprocal planetary functions and maps existing category evidence",()=>{
    const x=evaluatePlacement(chart({moon:90}),"mercury",90).contacts.find(c=>c.natal.id==="moon");
    expect(x?.areas).toContain("intellectual");
    expect(x?.userFunction).toContain("emotional");
    expect(x?.partnerFunction).toContain("communication");
  });
  it("returns sign-local sampled bands and does not fabricate a birth chart",()=>{
    const a=chart({moon:90,saturn:270});
    const bands=scanDegreeBands(a,"moon",{...SEARCH_SETTINGS,step:0.5});
    expect(bands.length).toBeGreaterThan(0);
    expect(bands.every(b=>b.firstSample>=0&&b.lastSample<30&&b.sampleCount===1+(b.lastSample-b.firstSample)/b.step)).toBe(true);
    expect(bands.some(b=>b.sign==="Scorpio"&&b.firstSample===0&&b.representative.configurations.some(c=>c.kind==="opposition-outlet"))).toBe(true);
  });
  it("priorities are optional and map to emphasis only",()=>{
    expect(priorityAreas({})).toEqual([]);
    expect(priorityAreas({"provider-partnership":"essential","adventure":"unimportant"})).toEqual(["lasting","love"]);
  });
});
