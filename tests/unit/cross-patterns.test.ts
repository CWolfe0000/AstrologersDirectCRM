import { describe, expect, it } from "vitest";
import { patternsAt, type XPoint } from "@/lib/astro/cross-patterns";

const pt = (layer: XPoint["layer"], id: string, lon: number): XPoint => ({ key: `${layer}:${id}`, layer, id, lon });

describe("patterns across layers", () => {
  it("finds a T-square made from three layers, with its apex and orbs", () => {
    const ps = patternsAt([pt("natal", "sun", 10), pt("solar-arc", "mars", 190.5), pt("progressed", "moon", 100.8), pt("natal", "venus", 250)], 1.5);
    expect(ps).toHaveLength(1);
    expect(ps[0]!.kind).toBe("T-Square");
    expect(ps[0]!.apex).toBe("progressed:moon");
    expect(ps[0]!.maxOrb).toBeCloseTo(0.8, 5);
    expect(ps[0]!.aspects.map((a) => a.type).sort()).toEqual(["opposition", "square", "square"]);
    // A tighter orb leaves it out.
    expect(patternsAt([pt("natal", "sun", 10), pt("solar-arc", "mars", 190.5), pt("progressed", "moon", 100.8)], 0.5)).toHaveLength(0);
  });

  it("reports a grand cross once, without its four T-squares", () => {
    const ps = patternsAt([pt("natal", "sun", 0), pt("natal", "moon", 180), pt("transit", "saturn", 90), pt("solar-arc", "mars", 270)], 1);
    expect(ps.map((p) => p.kind)).toEqual(["Grand Cross"]);
  });

  it("finds a grand trine, a kite, a yod and a mystic rectangle", () => {
    expect(patternsAt([pt("natal", "sun", 0), pt("progressed", "venus", 120), pt("transit", "jupiter", 240)], 1).map((p) => p.kind)).toEqual(["Grand Trine"]);
    const kite = patternsAt([pt("natal", "sun", 0), pt("natal", "moon", 120), pt("natal", "jupiter", 240), pt("transit", "saturn", 180)], 1);
    expect(kite.map((p) => p.kind)).toEqual(["Kite"]);
    expect(kite[0]!.apex).toBe("transit:saturn");
    const yod = patternsAt([pt("natal", "sun", 0), pt("natal", "moon", 60), pt("solar-arc", "pluto", 210)], 1);
    expect(yod.map((p) => [p.kind, p.apex])).toEqual([["Yod", "solar-arc:pluto"]]);
    expect(patternsAt([pt("natal", "sun", 0), pt("natal", "moon", 180), pt("transit", "mars", 120), pt("transit", "venus", 300)], 1).map((p) => p.kind)).toEqual(["Mystic Rectangle"]);
  });

  it("measures across 0° Aries", () => {
    expect(patternsAt([pt("natal", "sun", 359.6), pt("natal", "moon", 179.9), pt("transit", "mars", 90.2)], 1).map((p) => p.kind)).toEqual(["T-Square"]);
  });
});
