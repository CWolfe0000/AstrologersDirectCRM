import { afterEach, describe, expect, it } from "vitest";
import {
  C_MARS_HOUSE, C_MARS_SIGN, C_MOON_HOUSE, C_MOON_SIGN, C_NODES_HOUSE, C_NODES_SIGN, C_OTHER_HOUSE, C_RISING_SIGN,
  C_SATURN_HOUSE, C_SUN_HOUSE, C_SUN_SIGN, C_VENUS_HOUSE, C_VENUS_SIGN,
} from "@/lib/reading/composite-love";
import type { Reading } from "@/lib/reading/context";
import { CHIRON_HOUSE, JUNO_HOUSE, JUNO_SIGN, VERTEX } from "@/lib/reading/extra-points";
import { allEntries, allGroups, applyOverrides, entry, firstSentence, isOverridden, original, readingProblem, reset } from "@/lib/reading/library";
import { HOUSE_LOVE, MARS_LOVE, MOON_LOVE, RISING_LOVE, SUN_LOVE, VENUS_LOVE } from "@/lib/reading/natal-love";
import { NODES_HOUSE_LOVE, NODES_SIGN_LOVE } from "@/lib/reading/natal-nodes";
import { HOUSE_OVERLAY } from "@/lib/reading/synastry";

const natal: Reading[] = [...SUN_LOVE, ...MOON_LOVE, ...RISING_LOVE, ...VENUS_LOVE, ...MARS_LOVE, ...Object.values(HOUSE_LOVE).flatMap((h) => Object.values(h.planets))];
const natalNodes: Reading[] = [...NODES_SIGN_LOVE, ...NODES_HOUSE_LOVE];
const composite: Reading[] = [
  ...C_SUN_SIGN, ...C_SUN_HOUSE, ...C_MOON_SIGN, ...C_MOON_HOUSE, ...C_RISING_SIGN, ...C_VENUS_SIGN, ...C_VENUS_HOUSE, ...C_MARS_SIGN, ...C_MARS_HOUSE,
  ...C_SATURN_HOUSE, ...Object.values(C_OTHER_HOUSE).flat(), ...C_NODES_SIGN, ...C_NODES_HOUSE,
];
const extraPoints: Reading[] = [...CHIRON_HOUSE, ...JUNO_SIGN, ...JUNO_HOUSE, VERTEX];
const everyTableReading: Reading[] = [...natal, ...natalNodes, ...extraPoints, ...composite, ...HOUSE_OVERLAY];

/** Deep copy of every table, taken before any test runs, to prove each test leaves the shared state as it found it. */
const pristine = JSON.stringify(everyTableReading);

const EDIT: Reading = {
  core: "An edited core, written by the owner, long enough to pass the checks.",
  expressions: ["The first edited expression of this placement.", "The second edited expression of this placement.", "The third edited expression of this placement."],
};

// `set` and `applyOverrides` change module state shared with the rest of the suite: put everything back.
afterEach(() => {
  applyOverrides([]);
  for (const e of allEntries()) reset(e.key);
  expect(JSON.stringify(everyTableReading)).toBe(pristine);
});

/** House style: no word of a heading or label starts with a lowercase letter. */
const lowercaseWords = (s: string) => s.split(/[\s/:(),.“”"–-]+/).filter((w) => /^\p{Ll}/u.test(w));

describe("reading library", () => {
  it("registers every reading in the tables exactly once", () => {
    expect(natal).toHaveLength(120);
    expect(natalNodes).toHaveLength(24);
    expect(composite).toHaveLength(204);
    expect(HOUSE_OVERLAY).toHaveLength(12);
    // Chiron by house, Juno by sign and by house, and the Vertex: 12 + 12 + 12 + 1.
    expect(extraPoints).toHaveLength(37);
    expect(allEntries()).toHaveLength(397);
    expect(new Set(allEntries().map((e) => e.key)).size).toBe(397);

    // Each entry points at its own table object: marking through `set` reaches every table reading once.
    allEntries().forEach((e, i) => e.set({ core: `mark ${i}`, expressions: e.get().expressions }));
    const marks = everyTableReading.map((r) => r.core);
    expect(marks.every((m) => /^mark \d+$/.test(m))).toBe(true);
    expect(new Set(marks).size).toBe(397);
  });

  it("counts entries per part of the library", () => {
    const count = (prefix: string) => allEntries().filter((e) => e.key.startsWith(prefix)).length;
    expect(count("natal.nodes.")).toBe(24);
    expect(count("natal.")).toBe(144);
    expect(count("extra.")).toBe(37);
    expect(count("composite.")).toBe(204);
    expect(count("synastry.overlay.")).toBe(12);
  });

  it("uses the documented key scheme and labels", () => {
    expect(entry("natal.venus.sign.11")?.label).toBe("Venus In Pisces");
    expect(entry("natal.venus.sign.11")?.group).toBe("Natal: Venus By Sign");
    expect(entry("natal.venus.sign.11")?.get()).toEqual(VENUS_LOVE[11]);
    expect(entry("natal.house.7.pluto")?.label).toBe("Pluto In The 7th House");
    expect(entry("natal.house.7.pluto")?.get()).toEqual(HOUSE_LOVE[7].planets.pluto);
    expect(entry("natal.nodes.sign.3")?.label).toBe("South Node In Cancer / North Node In Capricorn");
    expect(entry("natal.nodes.house.1")?.label).toBe("South Node In The 1st House / North Node In The 7th House");
    expect(entry("natal.nodes.house.12")?.label).toBe("South Node In The 12th House / North Node In The 6th House");
    expect(entry("composite.sun.house.8")?.get()).toEqual(C_SUN_HOUSE[7]);
    expect(entry("composite.other.pluto.house.10")?.get()).toEqual(C_OTHER_HOUSE.pluto[9]);
    expect(entry("synastry.overlay.5")?.get()).toEqual(HOUSE_OVERLAY[4]);
    expect(entry("extra.chiron.house.7")?.label).toBe("Chiron In The 7th House");
    expect(entry("extra.chiron.house.7")?.get()).toEqual(CHIRON_HOUSE[6]);
    expect(entry("extra.juno.sign.6")?.label).toBe("Juno In Libra");
    expect(entry("extra.juno.house.12")?.get()).toEqual(JUNO_HOUSE[11]);
    expect(entry("extra.vertex")?.get()).toEqual(VERTEX);
    expect(entry("natal.venus.sign.12")).toBeUndefined();
  });

  it("writes labels, groups and sources in Title Case", () => {
    for (const e of allEntries()) {
      expect(lowercaseWords(e.label), `${e.key} label "${e.label}"`).toEqual([]);
      expect(lowercaseWords(e.group), `${e.key} group "${e.group}"`).toEqual([]);
      expect(lowercaseWords(e.source), `${e.key} source "${e.source}"`).toEqual([]);
      expect(e.source.length).toBeGreaterThan(0);
    }
    expect(new Set(allEntries().map((e) => e.label)).size).toBe(397);
    expect(allGroups().length).toBeGreaterThan(10);
  });

  it("set is visible through the original table import, and reset restores", () => {
    const before = { core: VENUS_LOVE[11]!.core, expressions: [...VENUS_LOVE[11]!.expressions] };
    const same = VENUS_LOVE[11];
    entry("natal.venus.sign.11")!.set(EDIT);
    expect(VENUS_LOVE[11]).toBe(same);
    expect(VENUS_LOVE[11]).toEqual(EDIT);
    expect(original("natal.venus.sign.11")).toEqual(before);

    entry("natal.house.7.pluto")!.set(EDIT);
    expect(HOUSE_LOVE[7].planets.pluto).toEqual(EDIT);
    entry("composite.other.pluto.house.10")!.set(EDIT);
    expect(C_OTHER_HOUSE.pluto[9]).toEqual(EDIT);
    entry("synastry.overlay.5")!.set(EDIT);
    expect(HOUSE_OVERLAY[4]).toEqual(EDIT);

    expect(reset("natal.venus.sign.11")).toBe(true);
    expect(VENUS_LOVE[11]).toEqual(before);
    expect(reset("no.such.key")).toBe(false);
  });

  it("does not share arrays with the caller", () => {
    const mine = { core: EDIT.core, expressions: [...EDIT.expressions] };
    entry("natal.sun.sign.0")!.set(mine);
    mine.expressions.push("Added afterwards by the caller.");
    expect(SUN_LOVE[0]!.expressions).toHaveLength(3);
    entry("natal.sun.sign.0")!.get().expressions.pop();
    expect(SUN_LOVE[0]!.expressions).toHaveLength(3);
    original("natal.sun.sign.0")!.expressions.pop();
    expect(original("natal.sun.sign.0")!.expressions.length).toBeGreaterThanOrEqual(3);
  });

  it("applyOverrides applies a full set and resets keys no longer overridden", () => {
    const moon = { core: MOON_LOVE[2]!.core, expressions: [...MOON_LOVE[2]!.expressions] };
    const mars = { core: MARS_LOVE[5]!.core, expressions: [...MARS_LOVE[5]!.expressions] };
    expect(applyOverrides([{ key: "natal.moon.sign.2", ...EDIT }, { key: "natal.mars.sign.5", ...EDIT }]).sort()).toEqual(["natal.mars.sign.5", "natal.moon.sign.2"]);
    expect(MOON_LOVE[2]).toEqual(EDIT);
    expect(MARS_LOVE[5]).toEqual(EDIT);
    expect(isOverridden("natal.moon.sign.2")).toBe(true);

    applyOverrides([{ key: "natal.mars.sign.5", ...EDIT }]);
    expect(MOON_LOVE[2]).toEqual(moon);
    expect(isOverridden("natal.moon.sign.2")).toBe(false);
    expect(MARS_LOVE[5]).toEqual(EDIT);

    applyOverrides([]);
    expect(MARS_LOVE[5]).toEqual(mars);
    expect(allEntries().some((e) => isOverridden(e.key))).toBe(false);
  });

  it("applyOverrides ignores unknown keys and malformed rows", () => {
    const rows = [
      { key: "natal.pluto.sign.99", ...EDIT },
      { key: "natal.sun.sign.1", core: EDIT.core, expressions: "not a list" as unknown as string[] },
      { key: "natal.sun.sign.2", ...EDIT },
    ];
    expect(applyOverrides(rows)).toEqual(["natal.sun.sign.2"]);
    expect(SUN_LOVE[2]).toEqual(EDIT);
    expect(JSON.stringify(SUN_LOVE[1])).not.toContain("edited");
  });

  it("validates edited text, and every built-in reading passes", () => {
    for (const e of allEntries()) expect(readingProblem(e.get()), e.key).toBeNull();
    expect(readingProblem(EDIT)).toBeNull();
    expect(readingProblem({ ...EDIT, core: "Too short." })).toMatch(/core/);
    expect(readingProblem({ ...EDIT, core: "x".repeat(901) })).toMatch(/at most 900/);
    expect(readingProblem({ ...EDIT, expressions: EDIT.expressions.slice(0, 2) })).toMatch(/three or four/);
    expect(readingProblem({ ...EDIT, expressions: [...EDIT.expressions, EDIT.expressions[0]!, EDIT.expressions[1]!] })).toMatch(/three or four/);
    expect(readingProblem({ ...EDIT, expressions: [EDIT.expressions[0]!, EDIT.expressions[1]!, "This one has no full stop at the end"] })).toMatch(/Expression 3 must end with a full stop/);
    expect(readingProblem({ ...EDIT, expressions: [EDIT.expressions[0]!, "Short.", EDIT.expressions[2]!] })).toMatch(/Expression 2/);
    expect(readingProblem({ ...EDIT, expressions: [EDIT.expressions[0]!, `${"x".repeat(400)}.`, EDIT.expressions[2]!] })).toMatch(/at most 400/);
    expect(readingProblem({ ...EDIT, expressions: [EDIT.expressions[0]!, EDIT.expressions[0]!, EDIT.expressions[2]!] })).toMatch(/the same/);
  });

  it("takes the first sentence of a core for the list", () => {
    expect(firstSentence("One thing. Another thing.")).toBe("One thing.");
    expect(firstSentence("No full stop here")).toBe("No full stop here");
  });
});
