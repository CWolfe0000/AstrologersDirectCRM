import { describe, expect, it } from "vitest";
import type { BodyId, Chart } from "@/lib/astro/types";
import { relationshipNeeds, illustrativeProfiles } from "@/lib/reading/ideal-partner/profile";

function chart(overrides:Partial<Record<BodyId,number>>={},timed=true):Chart{
  const ids:BodyId[]=["sun","moon","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto","node"];
  return {bodies:Object.fromEntries(ids.map((id,i)=>[id,{lon:overrides[id]??(12+i*23)%360,speed:0}])) as Chart["bodies"],
    houses:timed?{asc:20,mc:290,cusps:Array.from({length:12},(_,i)=>(20+30*i)%360)}:null,
    moonSignCertain:timed,utc:"2000-01-01T12:00:00Z"};
}
describe("Ideal Partner needs and profiles",()=>{
  it("uses seven distinct areas and preserves natal opposition evidence",()=>{
    const p=relationshipNeeds(chart({moon:90,saturn:270,neptune:270}));
    expect(p.areas).toHaveLength(7);
    const emotional=p.areas.find(a=>a.id==="emotional")!;
    expect(emotional.links.some(l=>l.aspect==="opposition"&&[l.a,l.b].includes("moon")&&[l.a,l.b].includes("saturn"))).toBe(true);
    expect(emotional.contribution).toBeTruthy();
    expect(emotional.observation).toBeTruthy();
  });
  it("leaves untimed Moon degrees, angles, house evidence and sect out",()=>{
    const p=relationshipNeeds(chart({},false));
    expect(p.areas.every(a=>a.coverage==="partial")).toBe(true);
    expect(p.areas.flatMap(a=>a.evidence).every(e=>!["moon","asc","dsc","mc"].includes(e.point.id)&&e.point.house===null&&e.sect===null)).toBe(true);
    expect(p.areas.find(a=>a.id==="emotional")?.existingReading).toBeNull();
    expect(p.areas.flatMap(a=>a.links).every(l=>l.a!=="moon"&&l.b!=="moon")).toBe(true);
  });
  it("returns distinct single-function illustrative profiles without invented charts",()=>{
    const profiles=illustrativeProfiles(chart({moon:90,saturn:270}));
    expect(profiles.length).toBeGreaterThan(0);
    expect(profiles.length).toBeLessThanOrEqual(5);
    expect(new Set(profiles.map(p=>p.anchor)).size).toBe(profiles.length);
    for(const p of profiles){
      expect(p.kind).toBe("illustrative-profile");
      expect(p.verified).toBe(false);
      expect(p.reciprocalStatus).toBe("planetary-functions-only");
      expect(p.whatTheyMayOffer).toBeTruthy();
      expect(p.whatYouMayOffer).toBeTruthy();
      expect(p.alternatives.every(b=>b.representative.candidate===p.anchor)).toBe(true);
      expect(new Set(p.alternatives.map(b=>b.sign)).size).toBe(p.alternatives.length);
    }
  });
  it("allows essential priorities to change emphasis without changing natal evidence",()=>{
    const c=chart({moon:90,saturn:270});
    const neutral=relationshipNeeds(c),preferred=relationshipNeeds(c,{"intellectual-stimulation":"essential"});
    expect(neutral.areas).toEqual(preferred.areas);
    expect(preferred.priorities["intellectual-stimulation"]).toBe("essential");
    const profiles=illustrativeProfiles(c,preferred.priorities);
    expect(profiles[0]?.emphasis).toBe("intellectual");
  });
  it("respects a zero profile limit",()=>expect(illustrativeProfiles(chart(),{},0)).toEqual([]));
});
