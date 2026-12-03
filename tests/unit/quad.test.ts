import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, type BodyId, type ChartPoints } from "@/lib/astro";
import { findTriggers, ringContacts, type Ring } from "@/lib/astro/quad";

const chart = (bodies: Partial<Record<BodyId, number>>, asc = 0, mc = 270): ChartPoints => ({
  bodies: Object.entries(bodies).map(([id, lon]) => ({ id: id as BodyId, lon: lon!, speed: 1, house: 1 })),
  cusps: Array.from({ length: 12 }, (_, i) => (asc + i * 30) % 360),
  asc,
  mc,
});
const ring = (kind: Ring["kind"], points: ChartPoints, personId?: string): Ring => ({ key: kind, kind, label: kind, color: "#000", points, personId });
const settings = { ...DEFAULT_SETTINGS, bodies: [] };
const name = (r: number, id: BodyId) => `${r}:${id}`;
const MAJOR = ["conjunction", "opposition", "square", "trine", "sextile"] as const;

describe("multi-wheel contacts and triggers", () => {
  // Natal: Venus 10° Aries, Mars 10.5° Cancer (a tight square), Ascendant 0° Aries.
  const natal = ring("natal", chart({ venus: 10, mars: 100.5, jupiter: 200 }), "p1");

  it("lists contacts between rings within the orb, tightest first", () => {
    const transits = ring("transits", chart({ saturn: 190.4, moon: 45 }));
    const c = ringContacts([natal, transits], settings, 1, [...MAJOR]);
    // Transiting Saturn opposite natal Venus (0.4°) and square natal Mars (0.1°).
    expect(c.map((x) => `${x.from.id}-${x.type}-${x.to.id}`)).toEqual(["saturn-square-mars", "saturn-opposition-venus"]);
    expect(c[0]!.from.ring).toBe(1);
    expect(c[0]!.to.ring).toBe(0);
  });

  it("leaves out slow progressed planets on their own natal place", () => {
    const prog = ring("progressed", chart({ jupiter: 200.2, sun: 40.3 }), "p1");
    const c = ringContacts([natal, prog], settings, 1, [...MAJOR]);
    expect(c.some((x) => x.from.id === "jupiter" && x.to.id === "jupiter")).toBe(false);
    expect(c.some((x) => x.from.id === "sun" && x.to.id === "mars")).toBe(true); // progressed Sun sextile natal Mars
  });

  it("flags a fast planet on a point a slow contact is working on", () => {
    const transits = ring("transits", chart({ saturn: 190.4, mars: 10.3 }));
    const rings = [natal, transits];
    const c = ringContacts(rings, settings, 1, [...MAJOR]);
    const t = findTriggers(rings, c, settings, name);
    const marsOnVenus = c.findIndex((x) => x.from.id === "mars" && x.to.id === "venus");
    expect(marsOnVenus).toBeGreaterThanOrEqual(0);
    const hit = t.find((x) => x.contact === marsOnVenus);
    expect(hit?.reason).toBe("sets off 1:saturn opposition 0:venus");
  });

  it("flags a fast planet on an angle, and on a tight natal aspect", () => {
    const transits = ring("transits", chart({ moon: 0.2, sun: 100.3 }));
    const rings = [natal, transits];
    const c = ringContacts(rings, settings, 1, [...MAJOR]);
    const t = findTriggers(rings, c, settings, name);
    const reasons = t.map((x) => x.reason);
    expect(reasons).toContain("on 0:asc");
    expect(reasons.some((r) => /^sets off 0:(venus|mars) square 0:(venus|mars)$/.test(r))).toBe(true);
  });

  it("a slow transit is never a trigger", () => {
    const transits = ring("transits", chart({ pluto: 10.2 }));
    const rings = [natal, transits];
    const c = ringContacts(rings, settings, 1, [...MAJOR]);
    expect(c.length).toBeGreaterThan(0);
    expect(findTriggers(rings, c, settings, name)).toEqual([]);
  });
});
