import batch0 from "@/lib/reading/library/moon-neptune.json";
import batch1 from "@/lib/reading/library/moon-pluto.json";
import batch2 from "@/lib/reading/library/moon-uranus.json";
import batch3 from "@/lib/reading/library/moon-jupiter.json";
import batch4 from "@/lib/reading/library/moon-mars.json";
import batch5 from "@/lib/reading/library/moon-venus.json";
import batch6 from "@/lib/reading/library/moon-mercury.json";
import batch7 from "@/lib/reading/library/moon-sun.json";
import batch8 from "@/lib/reading/library/moon-moon.json";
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

const allMoonEntries = [...entries, ...batch0, ...batch1, ...batch2, ...batch3, ...batch4, ...batch5, ...batch6, ...batch7, ...batch8] as LibraryEntry[];
describe("Complete Moon library",()=>{
  it("covers all ten lunar pairings with five canonical aspects each",()=>{
    expect(allMoonEntries).toHaveLength(50);
    expect(new Set(allMoonEntries.map(r=>r.key)).size).toBe(50);
    for(const r of allMoonEntries){
      expect(r.key).toBe(synastryKey(r.planetA,r.planetB,r.aspect as Parameters<typeof synastryKey>[2]));
      for(const k of CONTENT_SECTIONS) expect(r.content[k].trim()).not.toBe("");
      const f=orientSynastry(r,r.planetA,r.planetB), reverse=orientSynastry(r,r.planetB,r.planetA);
      expect(f.yourExperience).toBe(reverse.theirExperience);
      expect(f.sharedPlanetaryFunction).toBe(r.planetA===r.planetB);
      if(f.sharedPlanetaryFunction) expect(f.yourExperience).toBe(f.theirExperience);
      else expect(f.yourExperience).not.toBe(f.theirExperience);
    }
  });
});
