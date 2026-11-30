import { describe, expect, it } from "vitest";
import type { Birth, BodyId, Chart } from "@/lib/astro/types";
import { aspectsTo, tiltOf, weigh, type Reading } from "@/lib/reading/context";
import { chartSynthesis, coupleSynthesis, type Synthesis } from "@/lib/reading/synthesis";
import { chartFor } from "@/lib/server/charts";

const london = { place: "London", lat: 51.5074, lon: -0.1278, tz: "Europe/London" };
const born = (date: string, time: string | null = null): Birth => ({ date, time, ...london });
const me = chartFor(born("1990-06-15", "14:30"));
const sam = chartFor(born("1988-03-10", "09:15"));
const untimed = chartFor(born("1990-06-15"));

const lon = (sign: number, deg: number) => sign * 30 + deg;
const body = (l: number) => ({ lon: l, speed: 1 });
/** Aries rising at 10°, Mars in Gemini ruling the chart, Pluto in Scorpio making only trines. */
const base: Chart = {
  utc: "1990-03-10T06:00:00.000Z",
  moonSignCertain: true,
  houses: { cusps: Array.from({ length: 12 }, (_, i) => lon(i, 10)), asc: lon(0, 10), mc: lon(9, 10) },
  bodies: {
    sun: body(lon(11, 7)), moon: body(lon(3, 6)), mercury: body(lon(10, 25)), venus: body(lon(11, 5)), mars: body(lon(2, 20)),
    jupiter: body(lon(3, 22)), saturn: body(lon(9, 24)), uranus: body(lon(9, 9)), neptune: body(lon(9, 14)), pluto: body(lon(7, 5)), node: body(lon(10, 12)),
  },
};
const move = (chart: Chart, moves: Partial<Record<BodyId, number>>): Chart => ({ ...chart, bodies: { ...chart.bodies, ...Object.fromEntries(Object.entries(moves).map(([id, l]) => [id, body(l!)])) } });
const reading: Reading = { core: "Core.", expressions: ["First.", "Second.", "Third.", "Hardest."] };

/** House style: no word of a heading may start with a lowercase letter. */
const TITLE_CASE = /^(?!.*(^|[\s\-/(“‘"])[a-z])/;

function wellFormed(s: Synthesis) {
  expect(s.factors.length).toBeGreaterThanOrEqual(3);
  expect(s.factors.length).toBeLessThanOrEqual(6);
  expect(s.factors.map((f) => f.rank)).toEqual(s.factors.map((_, i) => i + 1));
  expect(s.headline).toMatch(TITLE_CASE);
  expect(s.headline.split(/\s+/).length).toBeLessThanOrEqual(8);
  expect(s.paragraphs.length).toBeGreaterThanOrEqual(2);
  expect(s.paragraphs.length).toBeLessThanOrEqual(4);
  for (const f of s.factors) {
    expect(f.title).toMatch(TITLE_CASE);
    expect(f.why.trim().split(/(?<=[.!?])\s+/).length).toBeLessThanOrEqual(2);
    expect(f.body.trim().split(/(?<=[.!?])\s+/).length).toBeLessThanOrEqual(3);
  }
  for (const text of [s.headline, ...s.paragraphs, ...s.notes, ...s.factors.flatMap((f) => [f.title, f.why, f.body])]) {
    expect(text.trim().length).toBeGreaterThan(0);
    expect(text).not.toMatch(/[{}]|undefined|NaN|null|\s{2,}|\.\./);
    expect(text).not.toMatch(/dangerous|alarm|intimidat/i);
  }
  for (const text of [...s.paragraphs, ...s.factors.flatMap((f) => [f.why, f.body])]) expect(text).toMatch(/[.!?]$/);
}

describe("weighing a planet by its aspects", () => {
  it("weighs each aspect by orb, by the other planet and by its standing in the chart", () => {
    const ctx = aspectsTo(base, "pluto");
    // The plain shape is unchanged; the detail rides along without changing it.
    expect(ctx).toEqual({ hard: [], flowing: ["trine Sun", "trine Moon", "trine Venus"] });
    expect(ctx.detail!.map((d) => d.other).sort()).toEqual(["moon", "sun", "venus"]);
    expect(ctx.pressure).toBe(0);
    expect(ctx.support).toBeGreaterThan(2);
    // Venus is exact, the Sun 2° out: closer counts for more.
    const of = (id: BodyId) => ctx.detail!.find((d) => d.other === id)!;
    expect(of("venus").orb).toBeCloseTo(0);
    expect(of("venus").weight).toBeGreaterThan(of("sun").weight);

    // The same square counts for more from Saturn than from Mercury, and more again when the planet rules the chart.
    const squareFrom = (id: BodyId, chart = base) => aspectsTo(move(chart, { [id]: lon(4, 5) } as Partial<Record<BodyId, number>>), "pluto").detail!.find((d) => d.other === id)!;
    expect(squareFrom("mars").weight).toBeGreaterThan(squareFrom("mercury").weight * 2);
    expect(squareFrom("mars").roles).toEqual(["ruler of the chart"]);
    expect(weigh(reading, aspectsTo(move(base, { mars: lon(4, 5) }), "pluto")).lean).toMatch(/Mars \(square, 0\.0° from exact; ruler of the chart\)/);
    const taurusRising: Chart = { ...base, houses: { ...base.houses!, asc: lon(1, 10) } };
    expect(squareFrom("mars").weight).toBeGreaterThan(squareFrom("mars", taurusRising).weight);
    // A wide square counts for less than an exact one.
    const wide = aspectsTo(move(base, { mars: lon(4, 12) }), "pluto").detail!.find((d) => d.other === "mars")!;
    expect(wide.weight).toBeLessThan(squareFrom("mars").weight);
    // An angular planet counts for more: Uranus is 1° from the Midheaven.
    expect(aspectsTo(base, "sun").detail!.find((d) => d.other === "uranus")!.roles).toContain("on an angle");
  });

  it("the lean names the planet responsible and differs between a pressed and a supported planet", () => {
    // Venus alone with Saturn square it, against Venus alone with Jupiter trine it.
    const quiet = move(base, { sun: lon(5, 5), moon: lon(0, 1), mars: lon(6, 4), jupiter: lon(0, 20), saturn: lon(4, 20), uranus: lon(6, 1), neptune: lon(6, 2), pluto: lon(6, 3), mercury: lon(6, 5) });
    const pressed = move(quiet, { venus: lon(1, 20) });
    const supported = move(quiet, { venus: lon(8, 20) });
    const hard = weigh(reading, aspectsTo(pressed, "venus"));
    const easy = weigh(reading, aspectsTo(supported, "venus"));
    expect(tiltOf(aspectsTo(pressed, "venus"))).toBe("heavy-pressure");
    expect(tiltOf(aspectsTo(supported, "venus"))).toBe("support");
    // Venus is in Taurus here, the sign it rules: the lean now names that dignity first and sets it beside the square.
    expect(hard.lean).toContain("Venus is in Taurus, the sign it rules: there it gives and receives affection easily and knows what it likes. In your chart this is pressed hard by Saturn (square, 0.0° from exact), which slows it and makes it earn its place. The last expressions listed are the likelier ones until that pressure is worked with. Its sign helps it bear that without outweighing it.");
    expect(hard.dignity).toBe("in domicile");
    expect(easy.lean).toMatch(/^In your chart this is well supported by Jupiter \(trine, 0\.0° from exact\), which gives it room and confidence/);
    expect(easy.lean).toMatch(/The first expressions listed are the likelier ones/);
    expect(hard.lean).not.toBe(easy.lean);
    expect(hard.basis).toMatch(/^under pressure from square Saturn/);
    expect(easy.basis).toMatch(/supported by trine Jupiter/);
    expect(hard.expressions).toEqual(reading.expressions); // every expression is still shown
  });

  it("covers light pressure, balance and no aspects, each in its own words", () => {
    const light = weigh(reading, { hard: ["square Mercury"], flowing: [], detail: [{ label: "square Mercury", other: "mercury", aspect: "square", orb: 6, weight: 0.26, hard: true, roles: [] }], pressure: 0.26, support: 0 });
    expect(light.lean).toMatch(/under light pressure from Mercury \(square, 6\.0° from exact\), which keeps it argued over and second-guessed\. That tips it only slightly toward the later expressions/);
    const balanced = weigh(reading, {
      hard: ["square Saturn"], flowing: ["trine Jupiter"], pressure: 1.2, support: 1.3,
      detail: [{ label: "trine Jupiter", other: "jupiter", aspect: "trine", orb: 1, weight: 1.3, hard: false, roles: [] }, { label: "square Saturn", other: "saturn", aspect: "square", orb: 2, weight: 1.2, hard: true, roles: ["ruler of the chart"] }],
    }, "the relationship’s chart");
    expect(balanced.lean).toMatch(/^In the relationship’s chart this is pressed by Saturn \(square, 2\.0° from exact; ruler of the chart\), which slows it/);
    expect(balanced.lean).toMatch(/supported about as strongly by Jupiter .* Expect the whole range of expressions, with Jupiter as the way through the harder ones\.$/);
    expect(weigh(reading, { hard: [], flowing: [] }).lean).toBe("Nothing in your chart aspects this closely, so no expression is favoured.");
    // A context built by hand, with labels only, still reads.
    expect(weigh(reading, { hard: ["square Saturn"], flowing: [] }).lean).toMatch(/Saturn \(square\), which slows it/);
    const leans = [light.lean, balanced.lean];
    for (const l of leans) expect(l).not.toMatch(/[{}]|undefined|NaN/);
  });

  it("keeps Sun with Venus or Jupiter out of the pressure, and Mars with Jupiter in it", () => {
    const c = move(base, { sun: lon(5, 10), venus: lon(5, 12), mars: lon(1, 1), jupiter: lon(1, 3) });
    expect(aspectsTo(c, "sun").detail!.find((d) => d.other === "venus")!.hard).toBe(false);
    expect(aspectsTo(c, "venus").detail!.find((d) => d.other === "sun")!.hard).toBe(false);
    expect(aspectsTo(c, "mars").detail!.find((d) => d.other === "jupiter")!.hard).toBe(true);
  });
});

describe("the synthesis of one chart", () => {
  it("ranks three to six factors and connects them in a few paragraphs", () => {
    for (const s of [chartSynthesis(me), chartSynthesis(sam), chartSynthesis(base), chartSynthesis(untimed), chartSynthesis(sam, { person: "Sam" }), chartSynthesis(untimed, { person: "Sam" })]) wellFormed(s);
    const s = chartSynthesis(me);
    // Libra rising with Mars 0.2° from the Descendant: the angular planet leads and the chart ruler, Venus, follows.
    expect(s.factors.slice(0, 2).map((f) => f.title)).toEqual(["Mars On Your Descendant", "Venus Rules Your Chart From Taurus"]);
    expect(s.headline).toBe("Mars On The Descendant Runs This Chart");
    expect(s.paragraphs[0]).toMatch(/^What runs your chart in love, more than anything else in it, is Mars on the Descendant\./);
    // The paragraphs connect the factors; they do not repeat one sentence.
    expect(new Set(s.paragraphs.join(" ").split(/(?<=[.!?])\s+/)).size).toBe(s.paragraphs.join(" ").split(/(?<=[.!?])\s+/).length);
    // The chart ruler is always among the leading factors of a timed chart.
    for (const c of [me, sam, base]) expect(chartSynthesis(c).factors.slice(0, 3).some((f) => /Rules Your Chart From/.test(f.title))).toBe(true);
  });

  it("ranks a planet on the Ascendant", () => {
    const s = chartSynthesis(move(base, { saturn: lon(0, 12) })); // 2° from the Ascendant
    const f = s.factors.find((x) => x.title === "Saturn On Your Ascendant")!;
    expect(f).toBeDefined();
    expect(f.kind).toBe("angle");
    expect(f.rank).toBeLessThanOrEqual(2);
    expect(f.why).toMatch(/2\.0° from your Ascendant/);
    expect(chartSynthesis(base).factors.some((x) => /On Your Ascendant/.test(x.title))).toBe(false);
  });

  it("never reads the chart ruler or an angular planet without its aspects", () => {
    const s = chartSynthesis(base);
    for (const f of s.factors.filter((x) => x.kind === "ruler" || x.kind === "angle")) expect(f.body).toMatch(/presses on it|supports it|No planet aspects/);
  });

  it("leaves out the ruler and the angles without a birth time, and says so", () => {
    const s = chartSynthesis(untimed);
    expect(s.notes.join(" ")).toMatch(/Without a birth time/);
    expect(s.factors.some((f) => f.kind === "ruler" || f.kind === "angle")).toBe(false);
    expect(s.factors.map((f) => `${f.title} ${f.why} ${f.body}`).join(" ")).not.toMatch(/Ascendant|Descendant|Midheaven|house/);
    expect(chartSynthesis(me).notes).toHaveLength(0);
  });

  it("speaks about someone else in the third person", () => {
    const s = chartSynthesis(sam, { person: "Sam" });
    const text = [...s.paragraphs, ...s.factors.flatMap((f) => [f.title, f.why, f.body])].join(" ");
    expect(text).toMatch(/Sam/);
    expect(text).not.toMatch(/\b[Yy]ou(r|rs|rself)?\b/);
  });

  it("is deterministic", () => {
    expect(chartSynthesis(me)).toEqual(chartSynthesis(me));
    expect(chartSynthesis(chartFor(born("1990-06-15", "14:30")))).toEqual(chartSynthesis(me));
  });
});

describe("the synthesis of two charts", () => {
  it("ranks what carries the pair and where the work is, and names the other person", () => {
    const s = coupleSynthesis(me, sam, "Sam");
    wellFormed(s);
    expect(s.paragraphs.join(" ")).toMatch(/Sam/);
    expect(s.paragraphs[0]).toMatch(/^Between you and Sam, start with the bedrock\./);
    expect(s.factors.some((f) => f.kind === "contact")).toBe(true);
    expect(s.factors.every((f) => ["luminary", "contact", "aspect", "element", "score", "composite"].includes(f.kind))).toBe(true);
    expect(s).toEqual(coupleSynthesis(me, sam, "Sam"));
  });

  it("holds up across many pairs, with and without birth times", () => {
    const dates = ["1985-01-20", "1987-11-02", "1989-03-15", "1991-07-04", "1993-09-23", "1996-12-30"];
    for (const [i, d] of dates.entries()) {
      const other = chartFor(born(d, i % 2 ? "08:18" : null));
      wellFormed(coupleSynthesis(me, other, "Alex"));
      wellFormed(coupleSynthesis(other, me, "Alex"));
      wellFormed(chartSynthesis(other));
      wellFormed(chartSynthesis(other, { person: "Alex" }));
    }
    expect(coupleSynthesis(me, untimed, "Alex").notes.join(" ")).toMatch(/birth time/);
  });
});
