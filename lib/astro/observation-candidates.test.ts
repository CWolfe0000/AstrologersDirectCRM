import { describe,it,expect } from "vitest";
import type { TimelineContact } from "./timeline";
import { observationCandidates } from "./observation-candidates";
const from="2027-01-01T00:00:00Z",to="2027-02-01T00:00:00Z";
function contact(id:string,technique:TimelineContact["technique"],source:TimelineContact["source"],target:TimelineContact["target"],day:number):TimelineContact{
  const utc="2027-01-"+String(day).padStart(2,"0")+"T00:00:00Z";
  return {id,technique,source,target,aspect:"square",targetHouse:null,weight:1,layer:"background",durationDays:1,windows:[{start:utc,end:utc,startOpen:false,endOpen:false,exacts:[{utc,pass:1,retrograde:false}],minOrb:0,closest:utc,stations:[]}]};
}
describe("observation trigger candidates",()=>{
  it("recognizes different techniques hitting the same target within 14 days",()=>{
    const items=observationCandidates([contact("a","solar-arc","venus","moon",1),contact("b","transit","saturn","moon",15)],from,to);
    expect(items).toHaveLength(1);
    expect(items[0]?.evidence).toHaveLength(2);
  });
  it("does not chain contacts over the 14-day limit",()=>{
    expect(observationCandidates([contact("a","solar-arc","venus","moon",1),contact("b","transit","saturn","moon",16)],from,to)).toHaveLength(0);
  });
  it("requires the same target",()=>{
    expect(observationCandidates([contact("a","solar-arc","venus","moon",1),contact("b","transit","saturn","sun",2)],from,to)).toHaveLength(0);
  });
  it("does not count the directed and progressed Sun independently",()=>{
    expect(observationCandidates([contact("a","solar-arc","sun","moon",1),contact("b","progressed","sun","moon",1)],from,to)).toHaveLength(0);
  });
  it("excludes isolated fast transit reinforcement",()=>{
    expect(observationCandidates([contact("a","solar-arc","venus","moon",1),contact("b","transit","mercury","moon",2)],from,to)).toHaveLength(0);
  });
  it("does not promote repeated passes of a single technique to convergence",()=>{
    expect(observationCandidates([contact("a","transit","saturn","moon",1),contact("a","transit","saturn","moon",10)],from,to)).toHaveLength(0);
  });
  it("counts a shared directed Sun only once when a distinct transit reinforces it",()=>{
    const items=observationCandidates([contact("a","solar-arc","sun","moon",1),contact("b","progressed","sun","moon",1),contact("c","transit","saturn","moon",5)],from,to);
    expect(items).toHaveLength(1);
    expect(items[0]?.evidence).toHaveLength(2);
  });
  it("excludes contacts outside the requested scan period",()=>{
    expect(observationCandidates([contact("a","solar-arc","venus","moon",1),contact("b","transit","saturn","moon",2)],"2027-01-03T00:00:00Z",to)).toHaveLength(0);
  });
});
