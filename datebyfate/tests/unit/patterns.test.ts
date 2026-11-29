import { describe, expect, it } from "vitest";
import { BODIES, type BodyId, type Chart } from "@/lib/astro/types";
import { detectPatterns, type Pattern } from "@/lib/astro/patterns";

/**
 * A chart with the given longitudes. Planets that are not named are parked close together around
 * `park`, where they make no opposition, square, trine, sextile or quincunx to the named ones.
 */
function chartOf(lons: Partial<Record<BodyId, number>>, { park = 55, timed = true }: { park?: number; timed?: boolean } = {}): Chart {
  let n = 0;
  const bodies = Object.fromEntries(BODIES.map((id) => [id, { lon: lons[id] ?? park - 2 + 0.5 * n++, speed: 1 }])) as Chart["bodies"];
  return { bodies, houses: timed ? { cusps: Array.from({ length: 12 }, (_, i) => i * 30), asc: 0, mc: 270 } : null, moonSignCertain: true, utc: "" };
}
const of = (ps: Pattern[], kind: Pattern["kind"]) => ps.filter((p) => p.kind === kind);

describe("aspect patterns", () => {
  it("finds a grand trine and names its element", () => {
    const ps = detectPatterns(chartOf({ sun: 100, mars: 220, jupiter: 340 }));
    const trines = of(ps, "grand-trine");
    expect(trines).toHaveLength(1);
    expect(trines[0]!.bodies).toEqual(["sun", "mars", "jupiter"]);
    expect(trines[0]!.element).toBe("water");
    expect(trines[0]!.title).toBe("Grand Trine In Water");
    expect(of(ps, "t-square")).toHaveLength(0);
    expect(of(ps, "grand-cross")).toHaveLength(0);
    expect(of(ps, "yod")).toHaveLength(0);
  });

  it("does not call a trine out of element a grand trine in an element", () => {
    // Sun at 29° Cancer, Mars at 1° Sagittarius, Jupiter at 0° Aries: all within orb, signs mixed.
    const t = of(detectPatterns(chartOf({ sun: 119, mars: 241, jupiter: 0 })), "grand-trine");
    expect(t).toHaveLength(1);
    expect(t[0]!.element).toBeUndefined();
    expect(t[0]!.title).toBe("Grand Trine");
  });

  it("finds a T-square with its apex in the middle", () => {
    const ps = detectPatterns(chartOf({ sun: 10, moon: 190, mars: 100 }));
    const ts = of(ps, "t-square");
    expect(ts).toHaveLength(1);
    expect(ts[0]!.apex).toBe("mars");
    expect(ts[0]!.bodies).toEqual(["sun", "mars", "moon"]);
    expect(ts[0]!.title).toBe("T-Square With Mars At The Apex");
    expect(ts[0]!.body).toContain("The Sun and the Moon pull against each other across your chart, and both press on Mars.");
    expect(of(ps, "grand-cross")).toHaveLength(0);
  });

  it("leaves the Moon out of figures when the birth time is unknown", () => {
    expect(of(detectPatterns(chartOf({ sun: 10, moon: 190, mars: 100 }, { timed: false })), "t-square")).toHaveLength(0);
  });

  it("finds a grand cross, and does not repeat it as T-squares", () => {
    const ps = detectPatterns(chartOf({ sun: 10, mars: 100, moon: 190, saturn: 280 }));
    const cs = of(ps, "grand-cross");
    expect(cs).toHaveLength(1);
    expect(cs[0]!.bodies).toEqual(["sun", "mars", "moon", "saturn"]);
    expect(cs[0]!.title).toBe("Grand Cross In Cardinal Signs");
    expect(of(ps, "t-square")).toHaveLength(0);
  });

  it("finds a yod: a sextile with both ends 150° from the apex, within 3°", () => {
    const ys = of(detectPatterns(chartOf({ venus: 10, mars: 70, saturn: 220 }, { park: 130 })), "yod");
    expect(ys).toHaveLength(1);
    expect(ys[0]!.apex).toBe("saturn");
    expect(ys[0]!.bodies).toEqual(["venus", "saturn", "mars"]);
    expect(ys[0]!.title).toBe("Yod Pointing To Saturn");
  });

  it("holds the yod to its 3° orb", () => {
    expect(of(detectPatterns(chartOf({ venus: 10, mars: 70, saturn: 218 }, { park: 130 })), "yod")).toHaveLength(1); // 152° and 148°
    expect(of(detectPatterns(chartOf({ venus: 10, mars: 70, saturn: 224.5 }, { park: 130 })), "yod")).toHaveLength(0); // 145.5° and 154.5°
  });

  const spread = { sun: 335, moon: 20, mercury: 340, venus: 355, mars: 75, jupiter: 130, saturn: 281, uranus: 285, neptune: 290, pluto: 225, node: 170 };

  it("finds a stellium of three or more planets in one sign", () => {
    const ss = of(detectPatterns(chartOf(spread)), "stellium");
    expect(ss).toHaveLength(1); // Saturn, Uranus and Neptune in Capricorn are a generation's cluster, not a stellium
    expect(ss[0]!.sign).toBe(11);
    expect(ss[0]!.element).toBe("water");
    expect(ss[0]!.bodies).toEqual(["sun", "mercury", "venus"]);
    expect(ss[0]!.title).toBe("Stellium In Pisces");
    expect(ss[0]!.body).toContain("Three planets stand together in Pisces: the Sun, Mercury and Venus.");
  });

  it("counts a cluster of slow planets only when asked", () => {
    const ss = of(detectPatterns(chartOf(spread), { generational: true }), "stellium");
    expect(ss.map((s) => s.title).sort()).toEqual(["Stellium In Capricorn", "Stellium In Pisces"]);
  });

  it("needs three planets for a stellium, and skips an uncertain Moon", () => {
    const two = chartOf({ ...spread, venus: 40 });
    expect(of(detectPatterns(two), "stellium")).toHaveLength(0);
    const withMoon = { ...chartOf({ ...spread, venus: 40, moon: 350 }), moonSignCertain: false };
    expect(of(detectPatterns(withMoon), "stellium")).toHaveLength(0);
    expect(of(detectPatterns({ ...withMoon, moonSignCertain: true }), "stellium")).toHaveLength(1);
  });

  it("writes every title in Title Case and every reading in one or two sentences", () => {
    const all = [
      ...detectPatterns(chartOf({ sun: 100, mars: 220, jupiter: 340 })),
      ...detectPatterns(chartOf({ sun: 119, mars: 241, jupiter: 0 })),
      ...detectPatterns(chartOf({ sun: 10, moon: 190, mars: 100 })),
      ...detectPatterns(chartOf({ sun: 10, mars: 100, moon: 190, saturn: 280 })),
      ...detectPatterns(chartOf({ venus: 10, mars: 70, saturn: 220 }, { park: 130 })),
      ...detectPatterns(chartOf(spread), { generational: true }),
    ];
    expect(new Set(all.map((p) => p.kind))).toEqual(new Set(["grand-trine", "t-square", "grand-cross", "yod", "stellium"]));
    for (const p of all) {
      expect(p.title, p.title).not.toMatch(/(^|[\s-])[a-z]/);
      expect(p.body.endsWith("."), p.body).toBe(true);
      expect(p.body.split(/\.\s+/).length, p.body).toBeLessThanOrEqual(2);
      expect(p.body).not.toMatch(/\b(may|might|perhaps|possibly|could)\b/i);
      expect(p.body).not.toMatch(/dangerous|alarm|intimidat/i);
      expect(p.bodies.length).toBeGreaterThanOrEqual(3);
    }
  });
});
