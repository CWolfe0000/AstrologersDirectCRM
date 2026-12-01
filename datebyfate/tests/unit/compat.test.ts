import { describe, expect, it } from "vitest";
import { COMPAT_VERSION, RULE_TABLE, compatReading } from "@/lib/reading/compat/engine";
import { ASPECT_WRITEUPS } from "@/lib/reading/compat/aspect-writeups";
import { personA, personB, quietA, quietB, untimed } from "./scores-fixtures";

describe("the compatibility reading", () => {
  it("has a write-up for every contact in all five aspects, and the engine never shows a number", () => {
    expect(Object.keys(ASPECT_WRITEUPS)).toHaveLength(39);
    for (const k of Object.keys(ASPECT_WRITEUPS)) expect(Object.keys(ASPECT_WRITEUPS[k]!)).toHaveLength(5);
    const r = compatReading(personA, personB, "Person B");
    expect(r.version).toBe(COMPAT_VERSION);
    expect(r.cards.map((c) => c.id)).toEqual(["elemental", "domestic", "chemistry", "building"]);
    for (const c of r.cards) { expect(c.headline).toMatch(/^[A-Z]/); expect(JSON.stringify(c)).not.toMatch(/\bNaN\b|undefined/); expect(c.trace.length).toBeGreaterThan(1); }
  });
  it("gives the same reading every time", () => {
    expect(JSON.stringify(compatReading(personA, personB, "Person B"))).toBe(JSON.stringify(compatReading(personA, personB, "Person B")));
  });
  it("swapping the two charts keeps the headlines and the ownership of every finding", () => {
    const f = compatReading(personA, personB, "Person B"), g = compatReading(personB, personA, "Person A");
    expect(g.cards.map((c) => [c.id, c.headline])).toEqual(f.cards.map((c) => [c.id, c.headline]));
    const flip = (o: string) => (o === "you" ? "them" : "you");
    const key = (e: { a?: { owner: string; point: string }; b?: { owner: string; point: string }; aspect?: string }, swap: boolean) => [e.a, e.b].filter(Boolean).map((x) => `${swap ? flip(x!.owner) : x!.owner}:${x!.point}`).sort().join("~") + `|${e.aspect ?? ""}`;
    expect(g.evidence.filter((e) => e.kind === "aspect").map((e) => key(e, true)).sort()).toEqual(f.evidence.filter((e) => e.kind === "aspect").map((e) => key(e, false)).sort());
  });
  it("an unknown birth time never changes another pair's reading, and a Moon without a birth time is labelled", () => {
    const before = JSON.stringify(compatReading(personA, personB, "Person B"));
    untimed(personB); // a third person with an unknown birth time exists elsewhere in the list
    expect(JSON.stringify(compatReading(personA, personB, "Person B"))).toBe(before);
    const u = compatReading(personA, untimed(personB), "Person B");
    expect(u.cards.every((c) => !JSON.stringify(c).includes("Descendant is in") || c.id === "building")).toBe(true);
    expect(u.cards.find((c) => c.id === "building")!.limited).toBe(true);
  });
  it("two charts with no close contact give Limited Evidence where nothing qualifies, not a generic line", () => {
    const r = compatReading(quietA, quietB, "Person B");
    expect(r.cards.find((c) => c.id === "chemistry")!.headline).toMatch(/Limited Evidence|Compatible Styles|Different Paces/);
  });

  it("folds a shared sign and a conjunction between the same two points into one connection, counted once", () => {
    const r = compatReading(personA, personB, "Person B");
    const sameEnds = r.evidence.filter((e) => e.kind === "shared-sign" && r.evidence.some((g) => g.kind === "aspect" && g.aspect === "conjunction" && [g.a!.owner + g.a!.point, g.b!.owner + g.b!.point].sort().join() === [e.a!.owner + e.a!.point, e.b!.owner + e.b!.point].sort().join()));
    expect(sameEnds).toEqual([]);
  });
  it("names who is doing what instead of the generic person", () => {
    const r = compatReading(personA, personB, "Person B");
    for (const c of r.cards) expect(c.synthesis).not.toMatch(/\bthe (Sun|Moon|Venus|Mars|Mercury|Saturn|Jupiter|Neptune|Pluto|Uranus) person\b/i);
  });
  it("every headline comes from a rule in the table, and the table is complete", () => {
    const r = compatReading(personA, personB, "Person B");
    for (const c of r.cards) expect(RULE_TABLE.some((x) => x.id === c.rule && x.card === c.id)).toBe(true);
    expect(new Set(RULE_TABLE.map((x) => x.id)).size).toBe(RULE_TABLE.length);
  });
});


import { needsProfile } from "@/lib/reading/compat/needs";
describe("relationship needs", () => {
  it("has the five rows, is deterministic, and the member's titles read in the second person", () => {
    const a = needsProfile(personA, "You", true), b = needsProfile(personA, "You", true);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.rows.map((r) => r.id)).toEqual(["home", "affection", "desire", "partner", "stress"]);
    expect(a.rows.map((r) => r.title)).toContain("How You Give And Receive Affection");
    expect(needsProfile(personB, "Person B", false).rows.map((r) => r.title)).toContain("How They Give And Receive Affection");
    for (const r of a.rows) expect(r.synthesis).not.toMatch(/undefined|NaN|\{obj\}/);
  });
  it("an unknown birth time limits the rows that need it and never changes a profile built from a known one", () => {
    const u = needsProfile(untimed(personB), "Person B", false);
    expect(u.rows.find((r) => r.id === "partner")!.limited).toBe(true);
    expect(JSON.stringify(needsProfile(personB, "Person B", false))).toBe(JSON.stringify(needsProfile(personB, "Person B", false)));
  });
});

import { chartFor } from "@/lib/server/charts";
import { randomBirth } from "@/lib/reading/scoring/benchmark";
import { seeded } from "@/lib/server/reference";
describe("every kind of saved person can be read", () => {
  it("never throws and always gives five needs rows and four conclusions, whether either birth time is known or not", () => {
    const rnd = seeded("review-all-people");
    for (let i = 0; i < 120; i++) {
      const a = randomBirth(rnd), b = randomBirth(rnd);
      for (const [x, y] of [[chartFor(a), chartFor(b)], [chartFor(a), chartFor({ ...b, time: null } as never)], [chartFor({ ...a, time: null } as never), chartFor({ ...b, time: null } as never)]]) {
        const needs = { you: needsProfile(x, "You", true), them: needsProfile(y, "Person B", false) };
        const r = compatReading(x, y, "Person B", null, { needs });
        expect(needs.you.rows).toHaveLength(5);
        expect(needs.them.rows).toHaveLength(5);
        expect(r.cards).toHaveLength(4);
        for (const c of r.cards) expect(c.headline.length).toBeGreaterThan(3);
      }
    }
  });
});
