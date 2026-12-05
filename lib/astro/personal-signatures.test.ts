import {describe,it,expect} from "vitest";
import {compareSignatures,signatureFeatures,type SignatureObservation,type SignatureEvidence} from "./personal-signatures";
function evidence(date:string,venus=true):SignatureEvidence{
  return {eventDate:date,version:"event-evidence-v1",activeContacts:venus?[
    {technique:"solar-arc",source:"sun",target:"venus",aspect:"square"},
    {technique:"progressed",source:"sun",target:"venus",aspect:"square"},
    {technique:"transit",source:"venus",target:"sun",aspect:"trine"},
  ]:[],midpointContacts:[],patterns:[],profection:{lord:"mars",house:1}};
}
function event(id:string,date:string,type:string,venus=true):SignatureObservation{
  return {id,date,areas:[],outlook:"",source:"historical",eventTypes:[type],evidence:evidence(date,venus)};
}
describe("personal signatures",()=>{
  it("deduplicates equivalent directed Sun contacts and unordered planetary pairs",()=>{
    const f=signatureFeatures(evidence("2020-01-01"));
    expect(f.filter(x=>x.kind==="direct-contact")).toHaveLength(2);
    expect(f.filter(x=>x.kind==="planet-pair")).toHaveLength(1);
  });
  it("counts duplicate event reports on a date once and excludes ambiguous dates",()=>{
    const rows=[event("1","2020-01-01","marriage"),event("2","2020-01-01","marriage"),event("3","2021-01-01","marriage"),event("4","2022-01-01","separation",false),event("5","2023-01-01","separation"),event("6","2023-01-01","marriage")];
    const r=compareSignatures(rows,"event","marriage","separation");
    expect(r.leftTotal).toBe(2);expect(r.rightTotal).toBe(1);
    expect(r.excludedOverlapDates).toEqual(["2023-01-01"]);
    const pair=r.features.find(f=>f.kind==="planet-pair");
    expect(pair?.matches).toBe(2);expect(pair?.otherMatches).toBe(0);
  });
  it("supports recurring signatures when only one category is documented",()=>{
    const r=compareSignatures([event("1","2020-01-01","marriage"),event("2","2021-01-01","marriage")],"event","marriage","__other__");
    expect(r.leftTotal).toBe(2);expect(r.rightTotal).toBe(0);
    expect(r.features.some(f=>f.kind==="planet-pair")).toBe(true);
  });
  it("does not count mismatched evidence or a single occurrence as recurrence",()=>{
    const a=event("1","2020-01-01","marriage");
    const b={...event("2","2021-01-01","marriage"),evidence:evidence("2021-01-02")};
    const r=compareSignatures([a,b],"event","marriage","__other__");
    expect(r.leftTotal).toBe(1);expect(r.features).toHaveLength(0);
  });
});
