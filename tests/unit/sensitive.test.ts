import { describe, expect, it } from "vitest";
import { HARD_ASPECTS, MAJOR_ASPECTS, overlapping, sensitiveDegrees, sensitiveEvents } from "@/lib/astro/sensitive";
import type { TimelineContact } from "@/lib/astro/timeline";

// Sun 10° Aries opposite Moon 10° Libra, both square Mars 11° Cancer: a natal T-square.
const natal = [{ id: "sun" as const, lon: 10 }, { id: "moon" as const, lon: 190 }, { id: "mars" as const, lon: 101 }, { id: "venus" as const, lon: 250 }];
const win = (start: string, end: string, exact?: string) => ({ start, end, startOpen: false, endOpen: false, exacts: exact ? [{ utc: exact, pass: 1, retrograde: false }] : [], minOrb: exact ? 0 : 0.4, closest: exact ?? start, stations: [] });
const contact = (technique: TimelineContact["technique"], source: string, aspect: string, target: string, windows: ReturnType<typeof win>[]) => ({ id: `${technique}-${source}-${aspect}-${target}`, technique, source, aspect, target, targetHouse: null, weight: 1, layer: "trigger", durationDays: 10, windows }) as unknown as TimelineContact;

describe("sensitive points", () => {
  const degs = sensitiveDegrees(natal, { aspects: HARD_ASPECTS, orb: 1.5 });
  const near = (lon: number) => degs.find((d) => Math.abs(d.lon - lon) < 1.5)!;

  it("finds the degrees that reach several natal points, with each orb", () => {
    const apex = near(100.5);
    expect(apex.hits.map((h) => [h.id, h.aspect]).sort()).toEqual([["mars", "conjunction"], ["moon", "square"], ["sun", "square"]]);
    expect(apex.lon).toBeCloseTo(100.5, 5);
    expect(apex.hits.find((h) => h.id === "mars")!.orb).toBeCloseTo(0.5, 5);
    expect(apex.hits.find((h) => h.id === "sun")!.exactAt).toBeCloseTo(100, 5);
    // Venus is alone: no degree lists only her.
    expect(degs.every((d) => d.points >= 2)).toBe(true);
  });

  it("names the pattern a planet there would make", () => {
    expect(near(100.5).pattern).toBe("Sets Off a Natal T-Square");
    expect(near(280.5).pattern).toBe("Completes a Grand Cross");
    expect(near(10).pattern).toBe("Sets Off a Natal T-Square");
    const opp = sensitiveDegrees([natal[0]!, natal[1]!], { aspects: HARD_ASPECTS, orb: 1.5 });
    expect(opp.find((d) => Math.abs(d.lon - 100) < 0.01)!.pattern).toBe("Completes a T-Square");
    expect(opp.find((d) => Math.abs(d.lon - 100) < 0.01)!.twoSided).toBe(true);
    expect(opp.find((d) => Math.abs(d.lon - 10) < 0.01)!.pattern).toBe("On a Natal Opposition");
    const trine = sensitiveDegrees([{ id: "sun", lon: 0 }, { id: "jupiter", lon: 120 }], { aspects: MAJOR_ASPECTS, orb: 1 });
    expect(trine.find((d) => Math.abs(d.lon - 240) < 0.01)!.pattern).toBe("Completes a Grand Trine");
  });

  it("works across 0° Aries", () => {
    const d = sensitiveDegrees([{ id: "sun", lon: 359.5 }, { id: "moon", lon: 0.7 }], { aspects: ["conjunction"], orb: 1 });
    expect(d).toHaveLength(1);
    expect(d[0]!.lon).toBeCloseTo(0.1, 5);
  });

  it("times a hit when one planet reaches two of the points on the same pass", () => {
    const apex = near(100.5);
    const contacts = [
      contact("transit", "saturn", "square", "sun", [win("2027-03-01", "2027-03-20", "2027-03-10T00:00:00Z"), win("2027-09-01", "2027-09-20")]),
      contact("transit", "saturn", "conjunction", "mars", [win("2027-03-12", "2027-04-02", "2027-03-22T00:00:00Z")]),
      contact("transit", "jupiter", "square", "moon", [win("2027-05-01", "2027-05-09")]),
      contact("solar-arc", "venus", "square", "moon", [win("2027-01-01", "2027-12-31", "2027-06-01T00:00:00Z")]),
      contact("solar-arc", "venus", "square", "sun", [win("2027-01-01", "2027-12-31", "2027-06-01T00:00:00Z")]),
      contact("transit", "saturn", "trine", "sun", [win("2027-03-01", "2027-03-20")]),
    ];
    const ev = sensitiveEvents(apex, contacts);
    expect(ev.map((e) => [e.technique, e.source, e.start, e.end])).toEqual([["solar-arc", "venus", "2027-01-01", "2027-12-31"], ["transit", "saturn", "2027-03-01", "2027-04-02"]]);
    const saturn = ev[1]!;
    expect(saturn.parts.map((p) => p.hit.id).sort()).toEqual(["mars", "sun"]);
    expect(saturn.closest).toBe("2027-03-10T00:00:00Z");
    expect(overlapping(saturn, ev).map((e) => e.technique)).toEqual(["solar-arc"]);
  });

  it("adds midpoints for reference when asked", () => {
    const d = sensitiveDegrees(natal, { aspects: HARD_ASPECTS, orb: 1.5, midpoints: true });
    expect(d.some((x) => x.hits.some((h) => h.mid))).toBe(true);
  });
});
