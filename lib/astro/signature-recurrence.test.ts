import {describe,it,expect} from "vitest";
import {directFeatureKeys,recurrenceWindows} from "./signature-recurrence";
import type {TimelineContact} from "./timeline";
const at=(day:number)=>"2027-01-"+String(day).padStart(2,"0")+"T00:00:00.000Z";
function contact(id:string,start:number,end:number,technique:TimelineContact["technique"]="transit",source:TimelineContact["source"]="saturn",target:TimelineContact["target"]="venus"):TimelineContact{
 return {id,technique,source,target,aspect:"square",targetHouse:null,weight:1,layer:"background",durationDays:end-start,
 windows:[{start:at(start),end:at(end),startOpen:false,endOpen:false,exacts:[{utc:at(start+1),pass:1,retrograde:false}],minOrb:0,closest:at(start+1),stations:[]}]};
}
const feature={kind:"planet-pair" as const,key:JSON.stringify(["planet-pair","saturn","venus"])};
describe("future signature recurrence",()=>{
 it("merges overlapping contact windows, not separated passes",()=>{
  const r=recurrenceWindows(feature,[contact("a",2,5),contact("b",4,7),contact("c",10,12)],at(1),at(15));
  expect(r.map(w=>[w.start,w.end])).toEqual([[at(2),at(7)],[at(10),at(12)]]);
  expect(r[0]?.contacts).toHaveLength(2);
 });
 it("clips existing and continuing windows and marks open boundaries",()=>{
  const r=recurrenceWindows(feature,[contact("a",1,12)],at(2),at(10));
  expect(r[0]).toMatchObject({start:at(2),end:at(10),startOpen:true,endOpen:true});
 });
 it("ignores unrelated features and unsupported families",()=>{
  expect(recurrenceWindows(feature,[contact("a",2,5,"transit","saturn","moon")],at(1),at(15))).toEqual([]);
  expect(recurrenceWindows({kind:"geometry",key:"x"},[contact("a",2,5)],at(1),at(15))).toEqual([]);
 });
 it("uses the same directed-Sun key as historical signatures",()=>{
  const a=contact("a",2,5,"solar-arc","sun"),b=contact("b",2,5,"progressed","sun");
  expect(directFeatureKeys(a)).toEqual(directFeatureKeys(b));
 });
 it("does not include contacts entirely before the scan",()=>{
  expect(recurrenceWindows(feature,[contact("a",1,4)],at(5),at(15))).toEqual([]);
 });
});
