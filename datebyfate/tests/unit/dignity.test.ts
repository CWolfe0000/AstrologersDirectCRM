import { describe, expect, it } from "vitest";
import type { BodyId, Chart } from "@/lib/astro/types";
import { DIGNITY_MEANING, dignityOf, mutualReception } from "@/lib/astro/dignity";
import { aspectsTo, conditionOf, tiltOf, weigh, type Reading } from "@/lib/reading/context";
import { coupleReport } from "@/lib/reading/couple";
import { ownPattern } from "@/lib/reading/own";

const lon = (sign: number, deg: number) => sign * 30 + deg;
const body = (l: number) => ({ lon: l, speed: 1 });
/** A chart in which nothing aspects the Moon or Venus until a test moves a planet onto them. */
const quiet: Chart = {
  utc: "1990-03-10T06:00:00.000Z",
  moonSignCertain: true,
  houses: { cusps: Array.from({ length: 12 }, (_, i) => lon(i, 10)), asc: lon(0, 10), mc: lon(9, 10) },
  bodies: {
    sun: body(lon(4, 27)), moon: body(lon(9, 12)), mercury: body(lon(4, 28)), venus: body(lon(11, 22)), mars: body(lon(4, 26)),
    jupiter: body(lon(4, 29)), saturn: body(lon(5, 0)), uranus: body(lon(5, 1)), neptune: body(lon(5, 2)), pluto: body(lon(5, 3)), node: body(lon(10, 12)),
  },
};
const move = (chart: Chart, moves: Partial<Record<BodyId, number>>): Chart => ({ ...chart, bodies: { ...chart.bodies, ...Object.fromEntries(Object.entries(moves).map(([id, l]) => [id, body(l!)])) } });
const reading: Reading = { core: "Core.", expressions: ["First.", "Second.", "Third.", "Hardest."] };
const TITLE_CASE = /^(?!.*(^|[\s\-/(“‘"])[a-z])/;

describe("essential dignity", () => {
  it("follows the traditional table for the Sun through Saturn", () => {
    expect(dignityOf("moon", lon(9, 5))).toMatchObject({ kind: "detriment", label: "In Detriment", phrase: "in Capricorn, the sign of its detriment" });
    expect(dignityOf("venus", lon(11, 5)).kind).toBe("exaltation");
    expect(dignityOf("mercury", lon(5, 5)).kind).toBe("domicile");
    expect(dignityOf("mercury", lon(11, 5))).toMatchObject({ kind: "detriment", both: true, label: "In Detriment And Fall" });
    expect(dignityOf("moon", lon(7, 5)).kind).toBe("fall");
    expect(dignityOf("mars", lon(9, 5)).kind).toBe("exaltation");
    expect(dignityOf("saturn", lon(0, 5)).kind).toBe("fall");
    expect(dignityOf("sun", lon(2, 5)).kind).toBe("peregrine");
    for (const outer of ["uranus", "neptune", "pluto", "node", "asc"]) expect(dignityOf(outer, lon(7, 5)).kind).toBeNull();
    expect(dignityOf("pluto", lon(7, 5))).toEqual({ kind: null, both: false, label: "", phrase: "" });
  });

  it("labels are in Title Case and every condition that can occur has a line about the planet", () => {
    for (const planet of Object.keys(DIGNITY_MEANING))
      for (let sign = 0; sign < 12; sign++) {
        const d = dignityOf(planet, lon(sign, 15));
        expect(d.label).toMatch(TITLE_CASE);
        if (d.kind !== "peregrine") expect(DIGNITY_MEANING[planet as "sun"][d.kind!]!.length, `${planet} ${sign}`).toBeGreaterThan(20);
      }
    for (const line of Object.values(DIGNITY_MEANING).flatMap((m) => Object.values(m))) expect(line).not.toMatch(/dangerous|alarm|intimidat|always|never/i);
  });

  it("finds mutual reception by domicile", () => {
    expect(mutualReception({ venus: lon(9, 5), saturn: lon(6, 5) }, "venus")).toBe("saturn");
    expect(mutualReception({ venus: lon(9, 5), saturn: lon(5, 5) }, "venus")).toBeNull();
    expect(mutualReception({ venus: lon(1, 5), saturn: lon(6, 5) }, "venus")).toBeNull();
  });
});

describe("the natal condition of a planet", () => {
  it("a Moon in Capricorn squared by Pluto is strained, and the sentence names both", () => {
    const chart = move(quiet, { pluto: lon(6, 14) });
    const c = conditionOf(chart, "moon", { name: "Chris" });
    expect(c.dignity?.kind).toBe("detriment");
    expect(c.strained).toBe(true);
    expect(c.strong).toBe(false);
    expect(c.tilt).toBe("heavy-pressure");
    expect(c.sentence).toBe("Chris’s Moon is in Capricorn, the sign of its detriment, and is squared by Chris’s own Pluto (2.0° from exact), so it works under strain.");
    expect(c.basis).toBe("Chris’s Moon in detriment");
    expect(conditionOf(chart, "moon").sentence).toMatch(/^Your Moon is in Capricorn, the sign of its detriment, and is squared by your own Pluto/);
  });

  it("an exalted, supported Venus works at its best, and an unaspected outer planet is left alone", () => {
    const chart = move(quiet, { pluto: lon(7, 23) });
    const c = conditionOf(chart, "venus");
    expect(c.strong).toBe(true);
    expect(c.sentence).toBe("Your Venus is in Pisces, the sign of its exaltation, and is trined by your own Pluto (1.0° from exact), and Venus works more constructively in a night chart such as yours, so it works at its best.");
    expect(conditionOf(quiet, "venus").sentence).toBe("Your Venus is in Pisces, the sign of its exaltation, with no close aspect in your own chart, and Venus works more constructively in a night chart such as yours, so it works well.");
    const lone = move(quiet, { uranus: lon(2, 20), sun: lon(0, 1), mercury: lon(0, 2), mars: lon(0, 3), moon: lon(0, 4), venus: lon(0, 5) });
    expect(conditionOf(lone, "uranus").sentence).toBe("Your Uranus makes no close aspect in your own chart, so nothing there tips it either way.");
    expect(conditionOf(lone, "uranus").dignity).toBeNull();
  });

  it("a planet in fall with only a wide sextile leans toward the harder end; the same planet in domicile does not", () => {
    // The Moon with one sextile from Mercury, 5° wide: in Scorpio (fall), then in Cancer (domicile).
    const fall = move(quiet, { moon: lon(7, 12), mercury: lon(5, 17), venus: lon(0, 1) });
    const home = move(quiet, { moon: lon(3, 12), mercury: lon(5, 17), venus: lon(0, 1) });
    for (const c of [fall, home]) expect(aspectsTo(c, "moon")).toEqual({ hard: [], flowing: ["sextile Mercury"] });
    expect(tiltOf(aspectsTo(fall, "moon"))).toBe("light-pressure");
    expect(tiltOf(aspectsTo(home, "moon"))).toBe("support");
    const hard = weigh(reading, aspectsTo(fall, "moon")), easy = weigh(reading, aspectsTo(home, "moon"));
    expect(hard.lean).toMatch(/^The Moon is in Scorpio, the sign of its fall: there it feels at full intensity/);
    expect(hard.lean).toMatch(/Taken with its sign, it tips slightly toward the later expressions listed, mostly under strain\.$/);
    expect(easy.lean).toMatch(/^The Moon is in Cancer, the sign it rules/);
    expect(easy.lean).toMatch(/Its sign adds to that\.$/);
    expect(hard.dignity).toBe("in fall");
    expect(conditionOf(fall, "moon").strained).toBe(true);
    expect(conditionOf(home, "moon").strained).toBe(false);
  });

  it("the natal reading names the dignity in the lean and in the basis", () => {
    const p = ownPattern(move(quiet, { pluto: lon(6, 14) }));
    const moon = p.core.find((i) => i.title === "What Your Heart Needs")!;
    expect(moon.basis).toMatch(/^Moon in Capricorn, 10th house, in detriment; under pressure from square Pluto/);
    expect(moon.lean).toMatch(/^The Moon is in Capricorn, the sign of its detriment: there it holds feeling in and is slow to ask for comfort\. In your chart this is pressed hard by Pluto/);
    expect(moon.lean).toMatch(/Its sign adds to that\.$/);
    // The rising card is read through the chart ruler (Mars for Aries rising), named in full.
    const rising = p.core.find((i) => i.title === "How You Come Across")!;
    expect(rising.lean).toMatch(/your chart ruler, Mars, is |Nothing in your chart aspects/);
    expect(rising.lean).not.toMatch(/this is/);
  });
});

describe("a contact between two charts", () => {
  const chris = move(quiet, { pluto: lon(6, 14) }); // Moon in Capricorn, squared by Pluto
  const you = move(quiet, { moon: lon(2, 1), neptune: lon(9, 13), venus: lon(1, 13), sun: lon(5, 14) }); // Neptune on Chris's Moon, trined by your Venus and Sun
  const report = coupleReport(you, chris, "Chris");
  const all = [...report.fusions, ...report.flowing, ...report.challenging];

  it("gives every contact its best case and its most challenging case, whatever the aspect", () => {
    expect(report.fusions.length).toBeGreaterThan(0);
    expect(report.flowing.length).toBeGreaterThan(0);
    expect(report.challenging.length).toBeGreaterThan(0);
    for (const i of all) {
      expect(i.cases).toBe(true);
      expect(i.expressions).toHaveLength(2);
      expect(i.expressions![0]).toMatch(/^At Its Best: \S/);
      expect(i.expressions![1]).toMatch(/^At Its Most Challenging: \S/);
      expect(i.expressions![0]!.slice(13)).not.toBe(i.expressions![1]!.slice(26));
      for (const text of [i.body, i.lean!, i.basis, ...i.expressions!]) expect(text).not.toMatch(/[{}]|undefined|NaN|null|\s{2,}|\.\./);
      expect(i.body).toMatch(/^Chris’s \w+ is (conjunct|opposite|square|trine|sextile) your \w+\. What meets here is /);
      // The lean speaks of both people's planets.
      expect(i.lean).toMatch(/Chris’s/);
      expect(i.lean).toMatch(/\b[Yy]our\b/);
    }
  });

  it("weighs the contact by the natal condition of both planets", () => {
    const card = all.find((i) => i.title === "Chris’s Moon Conjunct Your Neptune")!;
    expect(card.expressions![0]).toMatch(/^At Its Best: Undefended closeness and near-telepathic empathy/);
    expect(card.expressions![1]).toMatch(/^At Its Most Challenging: The same closeness becomes too much merging/);
    expect(card.lean).toMatch(/^Chris’s Moon is in Capricorn, the sign of its detriment, and is squared by Chris’s own Pluto \(2\.0° from exact\), so it works under strain\. Your Neptune is trined by your own Venus \(0\.0° from exact\) and your own Sun \(1\.0° from exact\), so it works at its best\./);
    expect(card.lean).toMatch(/So the challenging form is the likelier one from Chris’s side, and your Neptune, working well in its own chart, is what steadies it\.$/);
    expect(card.basis).toMatch(/^conjunction, 1\.0° from exact; Chris’s Moon in detriment$/);
  });
});
