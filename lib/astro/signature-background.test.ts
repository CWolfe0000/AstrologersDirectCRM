import {describe,it,expect} from "vitest";
import {backgroundFrequency,descriptiveEnrichment} from "./signature-background";
import type {RecurrenceWindow} from "./signature-recurrence";
const w=(start:string,end:string):RecurrenceWindow=>({start,end,startOpen:false,endOpen:false,contacts:[]});
describe("signature background",()=>{
 it("counts each calendar day and overlapping duration once",()=>{
  const r=backgroundFrequency([
    w("2020-01-01T12:00:00Z","2020-01-02T12:00:00Z"),
    w("2020-01-02T00:00:00Z","2020-01-03T12:00:00Z")
  ],"2020-01-01","2020-01-04",[]);
  expect(r.activeDays).toBe(3);
  expect(r.activeHours).toBe(48);
  expect(r.dayFrequency).toBe(.75);
  expect(r.timeFrequency).toBe(.5);
 });
 it("excludes overlapping documented event windows once",()=>{
  const r=backgroundFrequency([w("2020-01-01T00:00:00Z","2020-01-04T23:59:59Z")],"2020-01-01","2020-01-04",[{from:"2020-01-02",to:"2020-01-03"},{from:"2020-01-03",to:"2020-01-03"}]);
  expect(r.eligibleDays).toBe(2);
  expect(r.excludedDays).toBe(2);
  expect(r.activeDays).toBe(2);
  expect(r.activeHours).toBeCloseTo(48,2);
 });
 it("clips exposures to the selected date interval",()=>{
  const r=backgroundFrequency([w("2019-12-01T00:00:00Z","2020-02-01T00:00:00Z")],"2020-01-01","2020-01-03",[]);
  expect(r.activeHours).toBe(72);
 });
 it("retains zero-time exact boundary touches for day counts only",()=>{
  const r=backgroundFrequency([w("2019-12-31T12:00:00Z","2020-01-01T00:00:00Z")],"2020-01-01","2020-01-01",[]);
  expect(r.activeDays).toBe(1);expect(r.activeHours).toBe(0);
 });
 it("returns no ratio for zero baseline or no eligible days",()=>{
  expect(descriptiveEnrichment(4,5,0).enrichment).toBeNull();
  expect(descriptiveEnrichment(4,5,null).enrichment).toBeNull();
  expect(backgroundFrequency([],"2020-01-01","2020-01-01",[{from:"2020-01-01",to:"2020-01-01"}]).dayFrequency).toBeNull();
  expect(descriptiveEnrichment(4,5,.2).enrichment).toBe(4);
 });
});
