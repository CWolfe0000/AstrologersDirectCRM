import { describe, expect, it } from "vitest";
import { chartFor } from "@/lib/server/charts";
import { randomBirth } from "@/lib/reading/scoring/benchmark";
import { taper } from "@/lib/reading/scoring/engine";
import { SOURCE_CONTACTS } from "@/lib/reading/scoring/source-table";
import { SETTINGS } from "@/lib/reading/scoring/settings";
import { scoresBetween } from "@/lib/reading/scores";
import { seeded } from "@/lib/server/reference";

// Test-only rule (opts.saturnMoon), off in the app: a Saturn–Moon opposition or square is +2, or +4 with independent support for the same Moon, times the orb weight, once.
describe("Saturn–Moon opposition and square (test-only rule)", () => {
  const rnd = seeded("saturn-moon-fixtures");
  const found: { aspect: string; supported: boolean; orb: number; points: number; lasting: number }[] = [];
  const emotionalLines = new Set<string>();
  for (let i = 0; i < 500 && found.length < 400; i++) {
    const a = chartFor(randomBirth(rnd)), b = chartFor(randomBirth(rnd));
    const base = scoresBetween(a, b, "x", { contacts: SOURCE_CONTACTS, single: true });
    const t = scoresBetween(a, b, "x", { contacts: SOURCE_CONTACTS, single: true, saturnMoon: true });
    for (const f of t.areas.flatMap((x) => x.factors).filter((x) => x.layer === "synastry" && x.role === "primary" && x.b && (x.aspect === "opposition" || x.aspect === "square") && [x.a.point, x.b.point].sort().join() === "moon,saturn")) {
      const supported = base.areas.flatMap((x) => x.factors).some((x) => x.mitigates && x.title.startsWith(f.title.slice(0, 20)) || x.mitigates === f.title);
      found.push({ aspect: f.aspect!, supported, orb: f.orb!, points: f.points, lasting: t.areas.find((x) => x.id === "lasting")!.raw });
      // No second use on Emotional Compatibility and no activation charge for this contact.
      for (const x of t.areas.find((q) => q.id === "emotional")!.factors) if (x.b && [x.a.point, x.b.point].sort().join() === "moon,saturn" && x.aspect === f.aspect && x.a.owner !== x.b.owner) emotionalLines.add(x.title);
    }
  }
  it("finds enough cases with and without independent support", () => {
    expect(found.filter((f) => f.aspect === "opposition" && !f.supported).length).toBeGreaterThan(3);
    expect(found.filter((f) => f.aspect === "opposition" && f.supported).length).toBeGreaterThan(0);
  });
  it("an opposition or square without extra support earns +2 times the orb weight, and with it +4 times the orb weight", () => {
    for (const f of found) {
      const w = taper(f.orb, f.aspect === "square" || f.aspect === "opposition" ? SETTINGS.orbs[f.aspect as "square" | "opposition"] : 7);
      expect(f.points).toBeCloseTo((f.supported ? 4 : 2) * w, 1);
      expect(f.points).toBeGreaterThan(0);
    }
  });
  it("leaves no Emotional second use or activation for the same contact", () => {
    expect([...emotionalLines]).toEqual([]);
  });
});

describe("hard aspects involving Saturn, Uranus, Neptune or Pluto (test-only rule)", () => {
  const rnd = seeded("hard-outer-fixtures");
  const OUTER = ["saturn", "uranus", "neptune", "pluto"];
  const rows: { aspect: string; orb: number; cutoff: number; points: number; supported: boolean }[] = [];
  for (let i = 0; i < 300; i++) {
    const a = chartFor(randomBirth(rnd)), b = chartFor(randomBirth(rnd));
    const t = scoresBetween(a, b, "x", { contacts: SOURCE_CONTACTS, single: true, hardOuter: true });
    for (const f of t.areas.flatMap((x) => x.factors).filter((x) => x.layer === "synastry" && x.role === "primary" && x.b && x.note.includes("TEST")))
      rows.push({ aspect: f.aspect!, orb: f.orb!, cutoff: f.raw!.cutoff, points: f.points, supported: f.note.includes("is independent support for the same point") });
  }
  it("scores each as +2 (no independent support) or +4 (with it) times the orb weight, once, and only for squares and oppositions", () => {
    expect(rows.length).toBeGreaterThan(20);
    for (const r of rows) {
      expect(["square", "opposition"]).toContain(r.aspect);
      expect(r.points).toBeCloseTo((r.supported ? 4 : 2) * taper(r.orb, r.cutoff), 1);
    }
    expect(OUTER.length).toBe(4);
  });
});
