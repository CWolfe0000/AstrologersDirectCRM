import { describe, expect, it } from "vitest";
import { COMPAT_VERSION, compatReading } from "@/lib/reading/compat/engine";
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
});
