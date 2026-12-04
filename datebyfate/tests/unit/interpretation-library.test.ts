import { describe,it,expect } from "vitest";
import entries from "@/lib/reading/library/moon-saturn.json";
import { CONTENT_SECTIONS, orientSynastry, synastryKey, type LibraryEntry } from "@/lib/reading/library/types";

const rows=entries as LibraryEntry[];
describe("Interpretation library",()=>{
  it("contains five distinct and complete Moon–Saturn drafts",()=>{
    expect(rows).toHaveLength(5);
    expect(new Set(rows.map(r=>r.key)).size).toBe(5);
    expect(new Set(rows.map(r=>r.aspect)).size).toBe(5);
    for(const r of rows) {
      expect(r.status).toBe("draft");
      for(const k of CONTENT_SECTIONS) expect(r.content[k].trim().length).toBeGreaterThan(0);
      expect(r.sources.length).toBeGreaterThan(0);
    }
  });
  it("reverses the displayed experience without duplicating the master entry",()=>{
    const r=rows.find(x=>x.aspect==="opposition")!;
    expect(synastryKey("saturn","moon","opposition")).toBe(r.key);
    const moon=orientSynastry(r,"moon","saturn"), saturn=orientSynastry(r,"saturn","moon");
    expect(moon.yourExperience).toBe(saturn.theirExperience);
    expect(moon.theirExperience).toBe(saturn.yourExperience);
    expect(moon.yourExperience).not.toBe(moon.theirExperience);
  });
  it("rejects mismatched planetary ownership",()=>{
    expect(()=>orientSynastry(rows[0]!,"moon","venus")).toThrow();
  });
});
