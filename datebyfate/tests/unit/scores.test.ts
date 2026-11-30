import { describe, expect, it } from "vitest";
import type { Chart } from "@/lib/astro/types";
import { runBenchmark } from "@/lib/reading/scoring/benchmark";
import { AREA_TITLES, BANDS, BENCHMARK, BENCHMARK_SENTENCE, COVERAGE_ORDER, FACETS, PROPOSED_BANDS, SCORING_VERSION, SETTINGS, bandOf, benchmarkSentence, bandShares, cardDetails, comparableEvidence, conditionalReading, cutoffsOf, fatedBetween, freeInsight, freeView, hasSelectedMoon, headline, nodeOf, overallBandOf, overallDetails, scoresBetween, taper, toneOf, type AreaId, type Factor, type Scores } from "@/lib/reading/scores";
import { chartFor } from "@/lib/server/charts";
import { seeded } from "@/lib/server/reference";
import { moonAspectAcross } from "@/lib/astro/moon-day";
import { at, move, personA, personB, quietA, quietB, rotate, selectedMoon, untimed } from "./scores-fixtures";

/**
 * The version 2 scoring engine. Every chart here is synthetic (scores-fixtures.ts): the geometry is
 * built by hand, the people are "Person A" and "Person B", and no result is written in by profile.
 */

const NAME = "Person B";
const r1 = (x: number) => Math.round(x * 10) / 10;
const card = (s: Scores, id: AreaId) => s.areas.find((a) => a.id === id)!;
const everything = (s: Scores) => s.areas.flatMap((a) => a.factors);
/** The factors on a card that join these two points, whichever way round they are stored. */
const between = (s: Scores, id: AreaId, a: [Factor["a"]["owner"], string], b: [Factor["a"]["owner"], string]) =>
  card(s, id).factors.filter((f) => {
    const ends = [f.a, f.b].filter((e): e is Factor["a"] => !!e).map((e) => `${e.owner}:${e.point}`);
    return ends.includes(a.join(":")) && ends.includes(b.join(":"));
  });
const TITLE_CASE = /^(?!.*(^|[\s\-/(“‘"])[a-z])/;

describe("the reference pair, from synthetic charts", () => {
  const s = scoresBetween(personA, personB, NAME);
  const lasting = card(s, "lasting"), emotional = card(s, "emotional");

  it("keeps six cards, renamed, and stamps the result with the scoring version", () => {
    expect(s.version).toBe(SCORING_VERSION);
    expect(s.areas.map((a) => a.id)).toEqual(["identity", "emotional", "love", "intellectual", "physical", "lasting"]);
    expect(s.areas.map((a) => a.title)).toEqual(["Core Harmony", "Emotional Compatibility", "Love Language", "Communication", "Chemistry", "Commitment & Stability"]);
    for (const a of s.areas) {
      expect(a.title).toMatch(TITLE_CASE);
      for (const f of a.facets) expect(f.label).toMatch(TITLE_CASE);
      expect(a.synthesis.length).toBeGreaterThan(20);
    }
  });

  it("counts the Moon conjunction as primary evidence on Emotional, once, with no bonus for the shared sign", () => {
    const moons = between(s, "emotional", ["you", "moon"], ["them", "moon"]).filter((f) => f.layer === "synastry");
    expect(moons).toHaveLength(1);
    expect(moons[0]).toMatchObject({ role: "primary", aspect: "conjunction", orb: 3.4, effort: 0, support: r1(8 * taper(3.4, 7)) });
    expect(moons[0]!.a.sign).toBe("Cancer");
    expect(moons[0]!.b!.sign).toBe("Cancer");
    // On every other card it is at most a capped adjustment: nowhere a second full contribution.
    const elsewhere = everything(s).filter((f) => f.layer === "synastry" && f.a.point === "moon" && f.b?.point === "moon" && f.area !== "emotional" && !f.mitigates);
    expect(elsewhere.map((f) => [f.area, f.role])).toEqual([["identity", "adjustment"]]);
    expect(elsewhere[0]!.support).toBeLessThan(moons[0]!.support);
    // The shared sign is said in words and is not a line of its own.
    expect(emotional.highlights).toEqual(["Your Moon and Person B’s Moon are both in Cancer: you need the same things in order to feel at home."]);
    expect(emotional.factors.some((f) => /both in Cancer|water with water/.test(f.label))).toBe(false);
  });

  it("gives Saturn opposite the Moon +8 of structural support and −8 of strain, softened to −4 by the Moon conjunction", () => {
    const [saturn] = between(s, "lasting", ["you", "saturn"], ["them", "moon"]).filter((f) => f.role === "primary");
    expect(saturn).toMatchObject({ layer: "synastry", aspect: "opposition", orb: 0.3, support: 8, effort: -8, effortAfter: -4, experiencedBy: "them" });
    expect(saturn!.a).toMatchObject({ owner: "you", name: "Saturn", sign: "Capricorn", house: 10 });
    expect(saturn!.supports).not.toBe("");
    expect(saturn!.strains).not.toBe("");
    const softened = lasting.factors.filter((f) => f.mitigates);
    expect(softened).toHaveLength(1);
    expect(softened[0]).toMatchObject({ mitigates: saturn!.title, role: "adjustment", points: 4, support: 4, effort: 0 });
    expect(softened[0]!.title).toBe("Your Moon in Cancer conjunct Person B’s Moon in Cancer softens the Saturn strain on the same Moon");
    // Support and effort are both on the card, and the support is left whole.
    expect(lasting.facets[0]).toEqual({ label: "Structural Support", points: r1(8 + r1(8 * taper(5 + 25 / 60, 7))) });
    expect(lasting.facets[1]!.label).toBe("Effort Or Strain");
    expect(lasting.facets[1]!.points).toBe(r1(-8 + 4 + r1(-3 * taper(5 + 25 / 60, 7))));
    // Both Saturns are read in their own charts as context.
    expect(lasting.context.some((c) => c.startsWith("Your Saturn is in Capricorn"))).toBe(true);
    expect(lasting.context.some((c) => c.startsWith("Person B’s Saturn is in Libra"))).toBe(true);
  });

  it("leaves the strain whole when nothing supportive reaches the same point", () => {
    const apart = scoresBetween(move(personA, { moon: at(4, 25) }), personB, NAME);
    const [saturn] = between(apart, "lasting", ["you", "saturn"], ["them", "moon"]).filter((f) => f.role === "primary");
    expect(saturn).toMatchObject({ support: 8, effort: -8 });
    expect(saturn!.effortAfter).toBeUndefined();
    expect(card(apart, "lasting").factors.some((f) => f.mitigates)).toBe(false);
    // The mitigation is worth exactly its 4 points, and never more than the cap.
    expect(SETTINGS.mitigation.cap).toBe(4);
  });

  it("keeps Neptune opposite the Moon as its own emotional contact, and does not charge the same contact again as a natal activation", () => {
    const [neptune] = between(s, "emotional", ["you", "neptune"], ["them", "moon"]).filter((f) => f.layer === "synastry");
    expect(neptune).toMatchObject({ role: "primary", aspect: "opposition", orb: 0.9, support: 1, effort: -4 });
    // The same contact is already the primary line on this card, so it is not charged a second time as a natal activation.
    const activations = emotional.factors.filter((f) => f.layer === "natal-activation" && f.a.owner === "them" && f.a.point === "moon" && f.b?.point === "neptune");
    expect(activations).toHaveLength(0);
  });

  it("adds +2 for Juno opposite Venus, as an expectation and not a penalty", () => {
    const juno = lasting.factors.filter((f) => f.layer === "juno");
    expect(juno).toHaveLength(1);
    expect(juno[0]).toMatchObject({ role: "adjustment", aspect: "opposition", orb: 0.5, points: 2, support: 2, effort: 0 });
    expect(juno[0]!.a).toMatchObject({ owner: "you", name: "Juno", sign: "Leo", house: 5 });
    expect(juno[0]!.b).toMatchObject({ owner: "them", name: "Venus", sign: "Aquarius" });
    expect(juno[0]!.note).toMatch(/difference in expectations/);
    expect(juno[0]!.note).toMatch(/not counted as a penalty/);
  });

  it("shows both sides of the composite Venus square Saturn: +4 and −6", () => {
    const composite = lasting.factors.filter((f) => f.layer === "composite");
    expect(composite).toHaveLength(1);
    expect(composite[0]).toMatchObject({ title: "Composite Venus square composite Saturn", orb: 0.1, support: 4, effort: -6, points: -2 });
    expect(composite[0]!.supports).toBe("the capacity to establish commitments and keep them");
    expect(composite[0]!.strains).toMatch(/^affection under pressure/);
  });

  it("the reference increments are all on the card: +8 structure, +2 Juno, +4 composite, +4 mitigation", () => {
    const [saturn] = between(s, "lasting", ["you", "saturn"], ["them", "moon"]).filter((f) => f.role === "primary");
    const increments = [saturn!.support, lasting.factors.find((f) => f.layer === "juno")!.points, lasting.factors.find((f) => f.layer === "composite")!.support, lasting.factors.find((f) => f.mitigates)!.points];
    expect(increments).toEqual([8, 2, 4, 4]);
    expect(increments.reduce((t, x) => t + x, 0)).toBe(59 - 41);
  });

  it("counts Saturn on the Descendant once, weighted for its wider orb, with the 7th-house overlay in the explanation", () => {
    const onAxis = lasting.factors.filter((f) => f.layer === "synastry" && f.a.owner === "them" && f.a.point === "saturn" && f.b?.owner === "you" && f.b.point === "asc");
    expect(onAxis).toHaveLength(1);
    const weight = taper(5 + 25 / 60, 7);
    expect(weight).toBeLessThan(0.5);
    expect(onAxis[0]).toMatchObject({ title: "Person B’s Saturn in Libra conjunct your Descendant in Libra", role: "primary", orb: 5.4, support: r1(8 * weight), effort: r1(-3 * weight), experiencedBy: "you" });
    expect(onAxis[0]!.note).toMatch(/It falls in your 7th house; the house overlay and the conjunction are one contribution/);
    expect(everything(s).some((f) => /opposite your Ascendant/.test(f.label))).toBe(false);
    const overlay = lasting.factors.filter((f) => f.layer === "overlay" && f.a.owner === "them");
    expect(overlay).toHaveLength(1);
    expect(overlay[0]).toMatchObject({ title: "Person B’s Saturn in your 7th house", points: 0 });
    expect(overlay[0]!.note).toMatch(/Already counted as the conjunction with your Descendant/);
  });

  it("puts Pluto on the Descendant at the head of the synthesis and keeps it out of every number", () => {
    expect(s.prominent[0]).toMatchObject({ title: "Person B’s Pluto conjunct your Descendant", orb: 0.7, established: true });
    expect(s.prominent[0]!.body).toMatch(/trust, vulnerability and the intensity of the bond/);
    expect(s.prominent[0]!.body).toMatch(/Your own Pluto is in your 7th house/);
    expect(s.prominent[0]!.body).toMatch(/through the relationship axis and not by a direct aspect/);
    expect(s.synthesis.startsWith(s.prominent[0]!.body)).toBe(true);
    expect(everything(s).some((f) => f.a.point === "pluto" && f.b?.point === "asc" && f.layer === "synastry")).toBe(false);
    // No line on Commitment & Stability or on Chemistry (where ease is counted) involves that Pluto at all.
    for (const id of ["lasting", "physical"] as const) expect(card(s, id).factors.some((f) => (f.a.owner === "them" && f.a.point === "pluto") || (f.b?.owner === "them" && f.b.point === "pluto"))).toBe(false);
  });

  it("keeps the direction of the Venus overlays clear, as context for Love Language", () => {
    const love = card(s, "love").factors.filter((f) => f.layer === "overlay");
    // Your Venus now makes the restored Venus–Neptune sextile, so its overlay reinforces a contact on this card and is worth more, which puts it first.
    expect(love.map((f) => [f.title, f.experiencedBy])).toEqual([["Your Venus in Person B’s 5th house", "them"], ["Person B’s Venus in your 11th house", "you"]]);
    expect(love[1]!.note).toMatch(/^You experience Person B’s affection as friendship first\./);
    expect(love[0]!.note).toMatch(/^Person B experiences your affection as courtship, romance and play\./);
    expect(love[0]!.b).toMatchObject({ owner: "them", house: 5 });
  });

  it("shows high mental stimulation and more effort with pacing and tone for Mercury on Mars and square Uranus", () => {
    const talk = card(s, "intellectual");
    const [mars] = between(s, "intellectual", ["you", "mercury"], ["them", "mars"]).filter((f) => f.layer === "synastry");
    const [uranus] = between(s, "intellectual", ["you", "mercury"], ["them", "uranus"]).filter((f) => f.layer === "synastry");
    expect(mars).toMatchObject({ aspect: "conjunction", orb: 0.2, support: 5, effort: -3 });
    expect(uranus).toMatchObject({ aspect: "square", orb: 0.4, support: 3, effort: -3 });
    expect(mars!.supports).toMatch(/high mental stimulation/);
    expect(mars!.strains).toMatch(/pacing and tone/);
    expect(talk.facets.map((f) => f.label)).toEqual(["Stimulation", "Conversational Ease"]);
    expect(talk.facets[0]!.points).toBe(8);
    expect(talk.facets[1]!.points).toBe(-6);
    // Mercury's contacts with Mars and Uranus are already the primary lines here, so Person B's own Mars square Uranus is not charged again.
    expect(talk.factors.filter((f) => f.layer === "natal-activation" && f.a.owner === "you" && f.a.point === "mercury" && f.effort < 0)).toHaveLength(0);
  });

  it("gives Mars square Venus one orb-weighted contribution, with the shared air said in words", () => {
    const chemistry = between(s, "physical", ["you", "mars"], ["them", "venus"]).filter((f) => f.layer === "synastry");
    expect(chemistry).toHaveLength(1);
    const weight = taper(5 + 40 / 60, 7);
    expect(chemistry[0]).toMatchObject({ role: "primary", aspect: "square", orb: 5.7, support: r1(5 * weight), effort: r1(-3 * weight) });
    expect(chemistry[0]!.title).toBe("Person B’s Venus in Aquarius square your Mars in Gemini");
    expect(chemistry[0]!.note).toMatch(/Aquarius and Gemini, are both air, so there is a shared feel for conversation and ideas alongside the square/);
    expect(chemistry[0]!.note).toMatch(/counted once, as this square/);
    // The only other use is the capped second reading on Love Language. Nothing scores the two air signs.
    expect(everything(s).filter((f) => f.layer === "synastry" && f.a.owner === "them" && f.a.point === "venus" && f.b?.point === "mars").map((f) => [f.area, f.role])).toEqual([["love", "adjustment"], ["physical", "primary"]]);
    expect(everything(s).some((f) => /\bair\b/.test(f.label))).toBe(false);
  });

  it("finds no Vertex or node within 2° of an eligible point", () => {
    const fated = fatedBetween(personA, personB, NAME);
    expect(fated.signatures.filter((x) => x.kind !== "pluto")).toEqual([]);
  });

  it("leads with a synthesis and names the strongest support, the clearest friction and what changed the score", () => {
    expect(s.strongest).toMatchObject({ area: "lasting", title: "Your Saturn in Capricorn opposite Person B’s Moon in Cancer" });
    expect(s.friction).not.toBeNull();
    expect(s.friction!.effortAfter ?? s.friction!.effort).toBeLessThan(0);
    expect(s.synthesis).toMatch(/What most supports you and Person B is your Saturn in Capricorn opposite Person B’s Moon in Cancer \(Commitment & Stability\)/);
    expect(s.changed.length).toBeGreaterThan(0);
    expect(s.changed.every((f) => f.role === "adjustment" && f.points !== 0)).toBe(true);
    expect(s.changed[0]!.mitigates).toBeDefined();
  });

  it("makes every factor traceable", () => {
    for (const f of everything(s)) {
      expect(["synastry", "natal-activation", "overlay", "composite", "juno"]).toContain(f.layer);
      expect(["primary", "adjustment"]).toContain(f.role);
      expect(["you", "them", "both"]).toContain(f.a.owner);
      expect(f.support).toBeGreaterThanOrEqual(0);
      expect(f.effort).toBeLessThanOrEqual(0);
      expect(f.points).toBe(r1(f.support + f.effort));
      expect(f.note.length).toBeGreaterThan(10);
      expect(f.label.startsWith(f.title)).toBe(true);
      if (f.aspect && f.layer !== "natal-activation" && !f.mitigates) expect(f.orb).not.toBeNull();
      for (const text of [f.label, f.note, f.supports, f.strains]) expect(text).not.toMatch(/undefined|NaN|\{|\}|dangerous|alarm|intimidat|\s{2,}/);
    }
  });

  it("builds each card from its base, its two facets and its capped adjustments", () => {
    for (const a of s.areas) {
      expect(a.score).toBe(Math.max(0, Math.min(100, Math.round(r1(SETTINGS.base + a.facets[0].points + a.facets[1].points + a.adjustments)))));
      expect(a.facets.map((f) => f.label)).toEqual([...FACETS[a.id]]);
      expect(a.band).toBe(bandOf(a.score));
    }
    expect(s.band).toBe(overallBandOf(s.overall));
  });
});

describe("both directions get equal treatment", () => {
  const forward = scoresBetween(personA, personB, "Person B"), back = scoresBetween(personB, personA, "Person A");
  const flip = (who: string) => (who === "you" ? "them" : who === "them" ? "you" : "both");

  it("reversing the pair preserves every total", () => {
    expect(back.overall).toBe(forward.overall);
    for (const a of forward.areas) {
      const b = card(back, a.id);
      expect([b.score, b.facets[0].points, b.facets[1].points, b.adjustments, b.support, b.effort, b.factors.length]).toEqual([a.score, a.facets[0].points, a.facets[1].points, a.adjustments, a.support, a.effort, a.factors.length]);
    }
  });

  it("and reverses who owns each point, whose house it is and who experiences each contact", () => {
    const key = (f: Factor, swap: boolean) => {
      const end = (e: Factor["a"] | null) => (e ? `${swap ? flip(e.owner) : e.owner}:${e.point}:${e.house}` : "");
      return `${f.area}|${f.layer}|${f.role}|${[end(f.a), end(f.b)].sort().join("~")}|${f.aspect}|${f.points}|${swap ? flip(f.experiencedBy) : f.experiencedBy}`;
    };
    expect(everything(back).map((f) => key(f, true)).sort()).toEqual(everything(forward).map((f) => key(f, false)).sort());
    const [saturn] = between(back, "lasting", ["them", "saturn"], ["you", "moon"]).filter((f) => f.role === "primary");
    expect(saturn).toMatchObject({ title: "Person A’s Saturn in Capricorn opposite your Moon in Cancer", support: 8, effort: -8, effortAfter: -4, experiencedBy: "you" });
    expect(card(back, "love").factors.filter((f) => f.layer === "overlay").map((f) => [f.title, f.experiencedBy])).toEqual([["Person A’s Venus in your 5th house", "you"], ["Your Venus in Person A’s 11th house", "them"]]);
    expect(back.prominent[0]).toMatchObject({ title: "Your Pluto conjunct Person A’s Descendant", established: true });
  });
});

describe("nothing inflates the score", () => {
  it("two charts with no contact rest at the base on every card, whatever their signs", () => {
    const s = scoresBetween(quietA, quietB, NAME);
    expect(everything(s)).toEqual([]);
    expect(s.areas.map((a) => a.score)).toEqual([50, 50, 50, 50, 50, 50]);
    expect(s.overall).toBe(50);
    expect(s.strongest).toBeNull();
    expect(s.friction).toBeNull();
    expect(s.synthesis).toBe("No close contact between your charts stands out as support for you and Person B. No close contact stands out as friction.");
  });

  it("describes elemental rapport in words when there is no close aspect, and gives it no points", () => {
    // Both Suns in fire, 143° apart: no aspect.
    const s = scoresBetween(quietA, move(quietB, { sun: at(4, 29) }), NAME);
    const core = card(s, "identity");
    expect(core.factors).toEqual([]);
    expect(core.score).toBe(50);
    expect(core.synthesis).toMatch(/your Sun in Aries and Person B’s Sun in Leo are both fire, the same kind of energy/);
    expect(core.synthesis).toMatch(/This describes rapport and carries no points\./);
    // A mismatch is described the same way, and is no penalty.
    const mismatch = card(scoresBetween(quietA, quietB, NAME), "identity");
    expect(mismatch.synthesis).toMatch(/your Sun in Aries and Person B’s Sun in Taurus are fire and earth, which do not mix unaided/);
    expect(mismatch.score).toBe(50);
  });

  it("the same geometry scores the same in any signs: sign pairings add nothing to a contact", () => {
    const s = scoresBetween(personA, personB, NAME);
    for (const k of [7, 13, 22]) {
      const turned = scoresBetween(rotate(personA, k), rotate(personB, k), NAME);
      for (const a of s.areas) {
        const b = card(turned, a.id);
        // The contacts between the charts, the overlays, the composite and Juno are untouched by the signs.
        expect(b.facets.map((f) => f.points)).toEqual(a.facets.map((f) => f.points));
        const points = (xs: Factor[]) => xs.filter((f) => f.layer !== "natal-activation").map((f) => f.points).sort();
        expect(points(b.factors)).toEqual(points(a.factors));
      }
    }
  });

  it("the two descriptions of one axis contact are one contact", () => {
    // Person B's Sun exactly opposite Person A's Ascendant is a conjunction with the Descendant, and is counted as that alone.
    const s = scoresBetween(quietA, move(quietB, { sun: 120 }), NAME);
    const sun = everything(s).filter((f) => f.a.owner === "them" && f.a.point === "sun" && f.b?.point === "asc");
    expect(sun).toHaveLength(1);
    expect(sun[0]).toMatchObject({ title: "Person B’s Sun in Leo conjunct your Descendant in Leo", area: "identity", role: "primary", support: 5 });
    // The 7th-house overlay of the same Sun adds nothing a second time.
    const overlay = everything(s).filter((f) => f.layer === "overlay" && f.a.point === "sun" && f.a.owner === "them");
    expect(overlay.map((f) => f.points)).toEqual([0]);
  });

  it("a composite aspect that only repeats both birth charts is corroboration, and adds nothing", () => {
    // Each chart has its own Venus square Saturn, and the two Venuses and the two Saturns are conjunct: the midpoints must square too.
    const a = move(quietA, { venus: at(4, 10), saturn: at(7, 10) }), b = move(quietB, { venus: at(4, 12), saturn: at(7, 12) });
    const composite = card(scoresBetween(a, b, NAME), "lasting").factors.filter((f) => f.layer === "composite" && f.title === "Composite Venus square composite Saturn");
    expect(composite).toHaveLength(1);
    expect(composite[0]).toMatchObject({ support: 0, effort: 0, points: 0 });
    expect(composite[0]!.note).toMatch(/follows from the midpoint calculation/);
  });

  it("the composite is read by its own internal aspects only: never against a birth chart", () => {
    const s = scoresBetween(personA, personB, NAME);
    const composite = everything(s).filter((f) => f.layer === "composite");
    expect(composite.length).toBeGreaterThan(0);
    for (const f of composite) expect([f.a.owner, f.b!.owner]).toEqual(["both", "both"]);
    // The composite Moon sits between the two conjunct Moons, and that is nowhere counted.
    expect(everything(s).some((f) => /Composite Moon/i.test(f.title) && /Your Moon|Person B’s Moon/.test(f.title))).toBe(false);
  });

  it("each layer of adjustments is capped", () => {
    const sum = (a: Scores["areas"][number], layer: Factor["layer"]) => a.factors.filter((f) => f.layer === layer && !f.mitigates && f.role === "adjustment").reduce((t, f) => t + f.points, 0);
    const random = seeded("caps");
    for (let i = 0; i < 40; i++) {
      const a = synthetic(random, true), b = synthetic(random, true);
      for (const area of scoresBetween(a, b, NAME).areas) {
        const clamp = (x: number, cap: number) => Math.max(-cap, Math.min(cap, x));
        const expected = clamp(sum(area, "synastry"), SETTINGS.secondaryCap) + clamp(sum(area, "natal-activation"), SETTINGS.natal.cap) + clamp(sum(area, "overlay"), SETTINGS.overlays.cap) + clamp(sum(area, "composite"), SETTINGS.composite.cap) + Math.min(SETTINGS.juno.cap, sum(area, "juno"));
        expect(area.adjustments).toBeCloseTo(expected, 5);
        expect(Math.abs(area.adjustments)).toBeLessThanOrEqual(SETTINGS.secondaryCap + SETTINGS.natal.cap + SETTINGS.overlays.cap + SETTINGS.composite.cap + SETTINGS.juno.cap);
      }
    }
  });
});

/** A chart with every body at a random longitude: geometry only, nobody's birth. */
function synthetic(random: () => number, timed: boolean): Chart {
  const lon = () => Math.floor(random() * 3600) / 10;
  const ids = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "node"] as const;
  const asc = lon();
  return {
    bodies: Object.fromEntries(ids.map((id) => [id, { lon: lon(), speed: id === "moon" ? 13 : 1 }])) as Chart["bodies"],
    houses: timed ? { cusps: Array.from({ length: 12 }, (_, i) => (asc + i * 30) % 360), asc, mc: (asc + 270) % 360 } : null,
    moonSignCertain: true,
    extra: { chiron: { lon: lon(), speed: 0 }, juno: { lon: lon(), speed: 0 }, ...(timed ? { vertex: { lon: lon() } } : {}) },
    utc: "",
  };
}

describe("support and effort", () => {
  it("can both be present for the same aspect, and both are kept", () => {
    const random = seeded("support-and-effort");
    let seen = 0;
    for (let i = 0; i < 30; i++)
      for (const f of everything(scoresBetween(synthetic(random, true), synthetic(random, true), NAME)))
        if (f.support > 0 && f.effort < 0) {
          seen++;
          expect(f.supports).not.toBe("");
          expect(f.strains).not.toBe("");
          expect(f.points).toBe(r1(f.support + f.effort));
        }
    expect(seen).toBeGreaterThan(10);
  });

  it("weights a contact by its orb, tapering to the cutoff", () => {
    expect(taper(0, 7)).toBe(1);
    expect(taper(1, 7)).toBe(1);
    expect(taper(4, 7)).toBeCloseTo(0.6);
    expect(taper(7, 7)).toBeCloseTo(0.2);
    expect(taper(7.01, 7)).toBe(0);
    // A close and a wide form of the same contact: your Sun on Person B's Moon.
    const close = card(scoresBetween(move(quietA, { sun: 200 }), move(quietB, { moon: 200.5 }), NAME), "identity");
    const wide = card(scoresBetween(move(quietA, { sun: 200 }), move(quietB, { moon: 206.5 }), NAME), "identity");
    const out = card(scoresBetween(move(quietA, { sun: 200 }), move(quietB, { moon: 207.5 }), NAME), "identity");
    const sunMoon = (a: Scores["areas"][number]) => a.factors.filter((f) => f.a.point === "sun" && f.b?.point === "moon" && f.role === "primary");
    expect(sunMoon(close)[0]).toMatchObject({ orb: 0.5, support: 8 });
    expect(sunMoon(wide)[0]).toMatchObject({ orb: 6.5, support: r1(8 * taper(6.5, 7)) });
    expect(sunMoon(wide)[0]!.note).toMatch(/Weighted at 27% for its orb/);
    expect(sunMoon(out)).toEqual([]);
  });

  it("keeps a reciprocal pairing as two contacts, each with its own orb and direction", () => {
    // Your Sun on Person B's Moon at 1°; Person B's Sun trine your Moon at 5°.
    const s = scoresBetween(move(quietA, { sun: 200, moon: 31 }), move(quietB, { moon: 201, sun: 266 }), NAME);
    const mine = between(s, "identity", ["you", "sun"], ["them", "moon"]).filter((f) => f.role === "primary");
    const theirs = between(s, "identity", ["them", "sun"], ["you", "moon"]).filter((f) => f.role === "primary");
    expect(mine).toHaveLength(1);
    expect(theirs).toHaveLength(1);
    expect(mine[0]).toMatchObject({ aspect: "conjunction", orb: 1, support: 8 });
    expect(theirs[0]).toMatchObject({ aspect: "trine", orb: 5, support: r1(6 * taper(5, 7)) });
  });

  it("can show strong chemistry beside mixed basic rapport", () => {
    // Your Mars exactly on Person B's Venus, and the two Suns square.
    const s = scoresBetween(move(quietA, { mars: quietB.bodies.venus.lon, sun: 200 }), move(quietB, { sun: 290 }), NAME);
    expect(between(s, "physical", ["you", "mars"], ["them", "venus"]).filter((f) => f.role === "primary")[0]).toMatchObject({ aspect: "conjunction", support: 8 });
    expect(between(s, "identity", ["you", "sun"], ["them", "sun"])[0]).toMatchObject({ aspect: "square", effort: -5 });
    expect(card(s, "physical").score).toBeGreaterThan(55);
    expect(card(s, "identity").score).toBeLessThan(50);
  });
});

describe("Juno", () => {
  it("adds nothing beyond 2°", () => {
    const s = scoresBetween(move(personA, {}, { juno: personA.extra!.juno.lon + 2 }), personB, NAME);
    expect(everything(s).some((f) => f.layer === "juno")).toBe(false);
  });

  it("adds nothing where no Saturn contact has established a partnership theme, and says so", () => {
    // Juno exactly on Person B's Venus, between two charts with no other contact.
    const s = scoresBetween(move(quietA, {}, { juno: quietB.bodies.venus.lon }), quietB, NAME);
    expect(everything(s).some((f) => f.layer === "juno")).toBe(false);
    expect(card(s, "lasting").score).toBe(50);
    expect(card(s, "lasting").caps.join(" ")).toMatch(/Your Juno in Taurus conjunct Person B’s Venus in Taurus: within 2°, but no Saturn contact has established a partnership theme/);
  });

  it("never adds more than 2 for the pair, both directions together", () => {
    // Each person's Juno exactly on the other's Venus, with the reference Saturn contact in place.
    const s = scoresBetween(move(personA, {}, { juno: personB.bodies.venus.lon }), move(personB, {}, { juno: personA.bodies.venus.lon }), NAME);
    const lasting = card(s, "lasting");
    expect(lasting.factors.filter((f) => f.layer === "juno").map((f) => f.points)).toEqual([2, 2]);
    expect(lasting.caps).toContain("Juno contacts add up to +4.0 and are capped at +2.0.");
    const one = card(scoresBetween(move(personA, {}, { juno: personB.bodies.venus.lon }), move(personB, {}, { juno: at(1, 0) }), NAME), "lasting");
    expect(lasting.adjustments).toBe(one.adjustments);
  });

  it("is the only extra point that reaches a score, and reaches only Commitment & Stability", () => {
    const bare = (c: Chart): Chart => ({ ...c, extra: undefined });
    const full = scoresBetween(personA, personB, NAME), without = scoresBetween(bare(personA), bare(personB), NAME);
    for (const id of ["identity", "emotional", "love", "intellectual", "physical"] as const) expect(card(without, id)).toEqual(card(full, id));
    expect(card(full, "lasting").adjustments - card(without, "lasting").adjustments).toBeCloseTo(2);
  });
});

describe("unknown birth times and comparable scores", () => {
  const b = untimed(personB);

  it("leaves out the other person's houses and angles, and keeps a Moon contact only if it holds all day", () => {
    const s = scoresBetween(personA, b, NAME);
    const all = everything(s);
    expect(all.some((f) => (f.b?.owner === "them" && f.b.point === "asc") || (f.layer === "overlay" && f.b?.owner === "them"))).toBe(false);
    // 3°24′ of orb and half a day's travel is past the cutoff: the Moon conjunction cannot be claimed.
    expect(between(s, "emotional", ["you", "moon"], ["them", "moon"])).toEqual([]);
    // Saturn opposite the Moon at 0°17′ holds wherever the Moon was that day, and is weighed at its widest.
    const [saturn] = between(s, "lasting", ["you", "saturn"], ["them", "moon"]).filter((f) => f.role === "primary");
    expect(saturn!.label).toBe("Your Saturn in Capricorn opposite Person B’s Moon in Cancer, at most 6.8° from exact whatever the birth time that day");
    expect(saturn!.support).toBe(r1(8 * taper(17 / 60 + 6.5, 7)));
    expect(saturn!.support).toBeLessThan(3);
    // Person A's own houses are still there: Person B's planets fall in them.
    expect(s.prominent.map((p) => p.title)).toEqual(["Person B’s Pluto conjunct your Descendant"]);
    expect(s.coverage).toMatchObject({ evidence: "full", label: "Full Evidence", yourBirthTime: true, theirBirthTime: false });
    expect(s.coverage.summary).toMatch(/Person B’s birth time is not known/);
    expect(s.notes.join(" ")).toMatch(/Without both birth times/);
  });

  it("does not score Emotional Compatibility when no Moon contact can be relied on, and leaves it out of the overall number", () => {
    const s = scoresBetween(untimed(quietA), untimed(quietB), NAME);
    const emotional = card(s, "emotional");
    expect(emotional.computed).toBe(false);
    expect(emotional.synthesis).toMatch(/this card is not scored and is left out of the overall number/);
    expect(s.areas.filter((a) => a.computed).map((a) => a.id)).toEqual(["identity", "love", "intellectual", "physical", "lasting"]);
    expect(s.overall).toBe(50);
  });

  it("uses a common evidence set when a comparison mixes known and unknown birth times", () => {
    expect(comparableEvidence([personA, personB])).toBe("full");
    expect(comparableEvidence([personA, personB, b])).toBe("common");
    const s = scoresBetween(personA, personB, NAME, { evidence: "common" });
    const all = everything(s);
    expect(all.some((f) => f.layer === "overlay" || f.a.point === "asc" || f.b?.point === "asc" || f.a.house !== null || (f.b?.house ?? null) !== null)).toBe(false);
    expect(s.prominent).toEqual([]);
    // Both birth times are known here, so the Moons are exact and still count.
    expect(between(s, "emotional", ["you", "moon"], ["them", "moon"]).filter((f) => f.role === "primary")).toHaveLength(1);
    expect(s.coverage).toMatchObject({ evidence: "common", label: "Common Evidence" });
    expect(s.coverage.used.find((u) => u.label === "House Overlays")).toEqual({ label: "House Overlays", used: false });
    expect(s.notes.join(" ")).toMatch(/common evidence set/);
    // The pair page still has the fuller evidence.
    const full = scoresBetween(personA, personB, NAME);
    expect(everything(full).some((f) => f.b?.point === "asc")).toBe(true);
    // And someone without a birth time is scored on the very same footing.
    const mixed = scoresBetween(personA, b, NAME, { evidence: "common" });
    expect(everything(mixed).some((f) => f.layer === "overlay" || f.a.point === "asc" || f.b?.point === "asc")).toBe(false);
    expect(mixed.coverage.theirBirthTime).toBe(false);
  });

  it("is symmetric on the common evidence set too", () => {
    const one = scoresBetween(personA, b, "Person B", { evidence: "common" }), other = scoresBetween(b, personA, "Person A", { evidence: "common" });
    expect(other.overall).toBe(one.overall);
    expect(other.areas.map((a) => a.score)).toEqual(one.areas.map((a) => a.score));
  });
});

describe("the Fated card", () => {
  it("says plainly when nothing is within orb", () => {
    const f = fatedBetween(quietA, quietB, NAME);
    expect(f).toMatchObject({ label: "No Close Signature", subtitle: "Why this connection may feel familiar, striking, or significant.", signatures: [] });
    expect(f.summary).toMatch(/^None of these contacts is within orb between your two charts/);
    expect(f.summary).toMatch(/outside the compatibility scores/);
  });

  it("lists one close signature with its owner, points, aspect and orb", () => {
    const f = fatedBetween(personA, personB, NAME);
    expect(f.label).toBe("One Close Signature");
    expect(f.signatures).toHaveLength(1);
    expect(f.signatures[0]).toMatchObject({ kind: "pluto", owner: "them", point: "Pluto", target: "Descendant", aspect: "conjunction", title: "Your Descendant Conjunct Person B’s Pluto", basis: "conjunction, 0.7° from exact" });
    expect(f.signatures[0]!.orb).toBeCloseTo(44 / 60);
    expect(f.signatures[0]!.meaning).toMatch(/adds context about intensity/);
  });

  it("names the three framings: recognition, familiarity and a turning point", () => {
    // Person B's Venus on Person A's Vertex, Person B's Sun on Person A's South Node, Person A's Mars on Person B's North Node.
    const a = move(quietA, { node: 100, mars: 250.5 }, { vertex: 200 }), b = move(quietB, { venus: 201, sun: 281, node: 250 });
    const f = fatedBetween(a, b, NAME);
    expect(f.label).toBe("Several Reinforcing Signatures");
    expect(f.signatures.map((x) => [x.kind, x.owner, x.title, x.basis])).toEqual([
      ["north-node", "them", "Your Mars Conjunct Person B’s North Node", "conjunction, 0.5° from exact"],
      ["south-node", "you", "Person B’s Sun Conjunct Your South Node", "conjunction, 1.0° from exact"],
      ["vertex", "you", "Person B’s Venus Conjunct Your Vertex", "conjunction, 1.0° from exact"],
    ]);
    expect(f.signatures[0]!.meaning).toMatch(/can suggest a turning point/);
    expect(f.signatures[1]!.meaning).toMatch(/can suggest familiarity/);
    expect(f.signatures[2]!.meaning).toMatch(/can describe a sense of recognition/);
    expect(f.summary).toMatch(/^3 contacts are within 2°: 1 to the Vertex, 1 to the South Node and 1 to the North Node\./);
    for (const x of f.signatures) {
      expect(x.title).toMatch(TITLE_CASE);
      expect(x.meaning).not.toMatch(/destin|meant to be|soulmate|karm/i);
    }
  });

  it("counts an axis once", () => {
    // A planet on the South Node is also opposite the North Node: one signature, not two.
    const nodal = fatedBetween(move(quietA, { node: 100 }), move(quietB, { sun: 281 }), NAME);
    expect(nodal.signatures.map((x) => x.kind)).toEqual(["south-node"]);
    // A node on the Ascendant has its other end on the Descendant: one signature, which says so.
    const angle = fatedBetween(move(quietA, { node: 299 }), quietB, NAME);
    expect(angle.signatures.map((x) => [x.owner, x.title])).toEqual([["you", "Person B’s Ascendant Conjunct Your North Node"]]);
    expect(angle.signatures[0]!.meaning).toMatch(/Person B’s Descendant is on the other end of the same axis, and the two are one contact/);
    // Pluto square the Ascendant is square the Descendant too: one signature for the axis.
    const square = fatedBetween(move(quietA, { pluto: 210.5 }), quietB, NAME);
    expect(square.signatures.map((x) => [x.kind, x.target, x.aspect])).toEqual([["pluto", "Ascendant–Descendant Axis", "square"]]);
    // And the far end of the Vertex axis is the same contact, named as an opposition.
    const vertex = fatedBetween(move(quietA, {}, { vertex: quietB.bodies.venus.lon + 180.5 }), quietB, NAME);
    expect(vertex.signatures.map((x) => [x.kind, x.title])).toEqual([["vertex", "Person B’s Venus Opposite Your Vertex"]]);
  });

  it("reads Pluto by conjunction, square and opposition, and nothing wider than 2°", () => {
    const hit = (pluto: number) => fatedBetween(move(quietA, { pluto }), quietB, NAME).signatures.filter((x) => x.kind === "pluto").map((x) => `${x.target} ${x.aspect}`);
    const venus = quietB.bodies.venus.lon;
    expect(hit(venus + 180 - 1.5)).toEqual(["Venus opposition"]);
    expect(hit(venus + 90 - 1.5)).toEqual(["Venus square"]);
    expect(hit(venus + 180 - 2.5)).toEqual([]);
    expect(hit(venus + 120)).toEqual([]);
  });

  it("has no Vertex without a birth time, and says what could not be checked", () => {
    const a = move(quietA, {}, { vertex: 200 }), b = move(quietB, { venus: 201 });
    expect(fatedBetween(a, b, NAME).signatures.map((x) => x.kind)).toEqual(["vertex"]);
    const f = fatedBetween(untimed(a), b, NAME);
    expect(f.signatures).toEqual([]);
    expect(f.label).toBe("No Close Signature");
    expect(f.summary).toMatch(/Your birth time is not known, so the Vertex, the Ascendant and the Moon of that chart could not be checked\./);
    // Nor is the other person's Vertex or Ascendant used when theirs is unknown.
    const theirs = fatedBetween(move(quietA, { sun: 205 }), untimed(move(quietB, {}, { vertex: 205 })), NAME);
    expect(theirs.signatures).toEqual([]);
    expect(fatedBetween(move(quietA, { sun: 205 }), move(quietB, {}, { vertex: 205 }), NAME).signatures.map((x) => x.title)).toEqual(["Your Sun Conjunct Person B’s Vertex"]);
  });

  it("uses the true node, the one the chart wheel draws, and has no separate mean-node calculation", async () => {
    const real = chartFor({ date: "1990-06-15", time: "14:30", place: "London", lat: 51.5074, lon: -0.1278, tz: "Europe/London" });
    expect(nodeOf(real)).toBe(real.bodies.node.lon);
    // A chart with a real birth moment: put its true node exactly on the other chart's Sun and the signature follows that position.
    // Under a mean-node calculation the position would come from the birth moment instead and this contact would be missed.
    const onSun = move(real, { node: quietB.bodies.sun.lon });
    const found = fatedBetween(onSun, quietB, NAME).signatures.filter((x) => x.kind === "north-node");
    expect(found.map((x) => [x.owner, x.title, x.orb])).toEqual([["you", "Person B’s Sun Conjunct Your North Node", 0]]);
    // The mean and the true node of a real chart are different positions: the card follows the one on the chart.
    const away = move(real, { node: real.bodies.node.lon + 1.5 });
    const meanLike = move(quietB, { sun: real.bodies.node.lon });
    expect(fatedBetween(away, meanLike, NAME).signatures.filter((x) => x.kind !== "pluto").map((x) => x.orb.toFixed(1))).toEqual(["1.5"]);
    const scores = await import("@/lib/reading/scores");
    expect("meanNode" in scores).toBe(false);
    expect("node" in SETTINGS.fated).toBe(false);
  });

  it("stands outside the totals: its contacts change no score", () => {
    const plain = scoresBetween(quietA, quietB, NAME);
    const a = move(quietA, { node: 100 }, { vertex: 200 }), b = move(quietB, { node: 250 }, { vertex: 150 });
    expect(fatedBetween(a, quietB, NAME).signatures).toEqual([]);
    // Move only the Vertex and the nodes, so that each lands on a point of the other chart.
    const c = move(quietA, { node: quietB.bodies.mars.lon }, { vertex: quietB.bodies.venus.lon });
    const d = move(quietB, { node: quietA.bodies.sun.lon + 180 }, { vertex: quietA.bodies.mars.lon });
    expect(fatedBetween(c, d, NAME).label).toBe("Several Reinforcing Signatures");
    expect(fatedBetween(c, d, NAME).signatures.length).toBeGreaterThanOrEqual(4);
    const scored = scoresBetween(c, d, NAME);
    expect(scored.overall).toBe(plain.overall);
    expect(scored.areas.map((x) => [x.score, x.factors.length])).toEqual(plain.areas.map((x) => [x.score, x.factors.length]));
    expect(b).toBeDefined();
    // The same holds for the reference pair: its totals do not depend on the nodes or the Vertex.
    const ref = scoresBetween(personA, personB, NAME);
    const moved = scoresBetween(move(personA, { node: personB.bodies.venus.lon }, { vertex: personB.bodies.sun.lon }), move(personB, { node: personA.bodies.venus.lon }, { vertex: personA.bodies.sun.lon }), NAME);
    expect(moved.overall).toBe(ref.overall);
    expect(moved.areas.map((x) => x.score)).toEqual(ref.areas.map((x) => x.score));
  });
});

describe("the restored contacts", () => {
  const rule = (a: string, b: string) => SETTINGS.contacts.find((r) => r.a === a && r.b === b)!;
  const total = (r: { pts: readonly (readonly [number, number])[] }) => r.pts.reduce((t, [x, y]) => t + Math.abs(x) + Math.abs(y), 0);

  it("are primary, on the card where each belongs, and about half the size of the comparable entries", () => {
    expect(rule("moon", "jupiter").area).toBe("emotional");
    expect(rule("venus", "uranus").area).toBe("physical");
    expect(rule("venus", "neptune").area).toBe("love");
    expect(rule("moon", "jupiter").secondary).toBeUndefined();
    expect(total(rule("moon", "jupiter"))).toBeLessThanOrEqual(0.6 * total(rule("moon", "venus")));
    expect(total(rule("venus", "uranus"))).toBeLessThanOrEqual(0.6 * total(rule("venus", "mars")));
    expect(total(rule("venus", "neptune"))).toBeLessThanOrEqual(0.6 * Math.min(total(rule("venus", "venus")), total(rule("venus", "sun"))));
  });

  const pair = (a: Parameters<typeof move>[1], b: Parameters<typeof move>[1]) => scoresBetween(move(quietA, a), move(quietB, b), NAME);
  const only = (s: Scores, id: AreaId, x: [Factor["a"]["owner"], string], y: [Factor["a"]["owner"], string]) => between(s, id, x, y).filter((f) => f.layer === "synastry");

  it("Moon–Jupiter: reassurance by trine, orb-weighted, and overreach by square and opposition, with a note", () => {
    const trine = only(pair({ moon: 200 }, { jupiter: 320 }), "emotional", ["you", "moon"], ["them", "jupiter"]);
    expect(trine).toHaveLength(1);
    expect(trine[0]).toMatchObject({ role: "primary", aspect: "trine", orb: 0, support: 3, effort: 0, facet: [3, 0] });
    expect(trine[0]!.supports).toMatch(/reassurance/);
    expect(trine[0]!.note).toMatch(/Adds reassurance and generosity around feelings/);
    expect(trine[0]!.note).toMatch(/leans toward reassurance/);
    const square = only(pair({ moon: 200 }, { jupiter: 294 }), "emotional", ["you", "moon"], ["them", "jupiter"]);
    expect(square[0]).toMatchObject({ aspect: "square", orb: 4, support: 0, effort: r1(-2 * taper(4, 7)) });
    expect(square[0]!.note).toMatch(/Asks for effort: overreach/);
    expect(square[0]!.note).toMatch(/leans toward overreach/);
    expect(square[0]!.note).toMatch(/Weighted at 60% for its orb/);
    const opposition = only(pair({ moon: 200 }, { jupiter: 20 }), "emotional", ["you", "moon"], ["them", "jupiter"]);
    expect(opposition[0]).toMatchObject({ aspect: "opposition", support: 1, effort: -1 });
    // The other direction is its own contact, and nothing else on any card repeats it.
    const back = pair({ jupiter: 200 }, { moon: 320 });
    expect(only(back, "emotional", ["them", "moon"], ["you", "jupiter"])).toHaveLength(1);
    expect(everything(back).filter((f) => f.a.point !== f.b?.point && [f.a.point, f.b?.point].sort().join() === "jupiter,moon" && f.layer === "synastry")).toHaveLength(1);
  });

  it("Venus–Uranus: spark by conjunction, differences in pacing by square and opposition, counted once on Chemistry", () => {
    const conj = pair({ venus: 200 }, { uranus: 200 });
    const [c] = only(conj, "physical", ["you", "venus"], ["them", "uranus"]);
    expect(c).toMatchObject({ role: "primary", aspect: "conjunction", support: 4, effort: 0 });
    expect(c!.supports).toMatch(/^spark/);
    expect(everything(conj).filter((f) => f.layer === "synastry" && [f.a.point, f.b?.point].sort().join() === "uranus,venus")).toHaveLength(1);
    const [sq] = only(pair({ venus: 200 }, { uranus: 290 }), "physical", ["you", "venus"], ["them", "uranus"]);
    expect(sq).toMatchObject({ aspect: "square", support: 2, effort: -2 });
    expect(sq!.strains).toMatch(/^differences in pacing/);
    expect(sq!.note).toMatch(/leans toward differences in pacing/);
    const [op] = only(pair({ venus: 200 }, { uranus: 20 }), "physical", ["you", "venus"], ["them", "uranus"]);
    expect(op).toMatchObject({ aspect: "opposition", support: 3, effort: -1 });
  });

  it("Venus–Neptune: tenderness by sextile, idealization by square and opposition, counted once on Love Language", () => {
    const [sx] = only(pair({ venus: 200 }, { neptune: 260 }), "love", ["you", "venus"], ["them", "neptune"]);
    expect(sx).toMatchObject({ role: "primary", aspect: "sextile", support: 2, effort: 0 });
    expect(sx!.supports).toMatch(/^tenderness/);
    expect(sx!.note).toMatch(/leans toward tenderness/);
    const sq = pair({ venus: 200 }, { neptune: 290 });
    const [q] = only(sq, "love", ["you", "venus"], ["them", "neptune"]);
    expect(q).toMatchObject({ aspect: "square", support: 0, effort: -2 });
    expect(q!.strains).toMatch(/^idealization/);
    expect(q!.note).toMatch(/Asks for effort: idealization/);
    expect(q!.note).toMatch(/leans toward idealization/);
    expect(everything(sq).filter((f) => f.layer === "synastry" && [f.a.point, f.b?.point].sort().join() === "neptune,venus")).toHaveLength(1);
  });

  it("show up in the reference pair as one modest contact, and nowhere else", () => {
    const s = scoresBetween(personA, personB, NAME);
    const [v] = only(s, "love", ["you", "venus"], ["them", "neptune"]);
    expect(v).toMatchObject({ role: "primary", aspect: "sextile", orb: 0.2, support: 2, effort: 0 });
    for (const f of everything(s).filter((x) => x.layer === "composite")) expect([f.a.point, f.b!.point].sort().join()).not.toBe("neptune,venus");
  });
});

describe("a Moon without a birth time is read over the actual birth day", () => {
  // Person B's Moon was at 200° at noon and travelled from 196° to 209° that day (not 193.5° to 206.5°, which is noon plus and minus half a day).
  const day = (sun: number) => scoresBetween(move(quietA, { sun }), untimed(move(quietB, { moon: 197 }), [-1, 12]), NAME);
  const sunMoon = (s: Scores) => between(s, "identity", ["you", "sun"], ["them", "moon"]).filter((f) => f.role === "primary");

  it("scores a contact that holds across the whole interval, at its widest orb in it", () => {
    // Person A's Sun at 203°: 7.0° from the Moon at the start of the day and 6.0° at the end. Both are inside the 7° cutoff.
    const [c] = sunMoon(day(203));
    expect(c).toMatchObject({ aspect: "conjunction", orb: 7, support: r1(8 * taper(7, 7)) });
    expect(c!.label).toBe("Your Sun in Aries conjunct Person B’s Moon in Taurus, at most 7.0° from exact whatever the birth time that day".replace("Aries", "Libra").replace("Taurus", "Libra"));
    // The same orb would be 12.5° from noon plus half a day's travel, so a noon-based reading could not have found it.
    expect(Math.abs(203 - 197) + 6.5).toBeGreaterThan(7);
  });

  it("leaves out a contact that fails anywhere in the interval", () => {
    expect(sunMoon(day(204))).toEqual([]);
    expect(sunMoon(day(195))).toEqual([]);
  });

  it("reads exactly what the chart's own interval says, and leaves the Moon out when the chart carries none", () => {
    const b = untimed(move(quietB, { moon: 197 }), [-1, 12]);
    expect(moonAspectAcross(b, 203, SETTINGS.orbs)).toMatchObject({ name: "conjunction", maxOrb: 7, basis: "whole-day" });
    const bare = { ...b, moon: undefined };
    expect(scoresBetween(move(quietA, { sun: 203 }), bare, NAME).areas.flatMap((a) => a.factors).some((f) => f.b?.point === "moon" && f.b.owner === "them")).toBe(false);
  });

  it("is the same for a chart with the Moon exact: a known birth time still gives one orb", () => {
    const [c] = sunMoon(scoresBetween(move(quietA, { sun: 203 }), move(quietB, { moon: 197 }), NAME));
    expect(c).toMatchObject({ orb: 6, label: "Your Sun in Libra conjunct Person B’s Moon in Libra, 6.0° from exact" });
  });

  it("reads a selected Moon sign as a labelled, conditional reading and never in the comparable score", () => {
    const narrow = selectedMoon(personB, [-1, 3]);
    const plain = untimed(personB);
    expect(hasSelectedMoon(personA, narrow)).toBe(true);
    expect(hasSelectedMoon(personA, plain)).toBe(false);
    // The comparable score ignores the selection: its Moon is the whole day, as it was.
    expect(scoresBetween(personA, narrow, NAME)).toEqual(scoresBetween(personA, plain, NAME));
    expect(scoresBetween(personA, narrow, NAME, { evidence: "common" })).toEqual(scoresBetween(personA, plain, NAME, { evidence: "common" }));
    expect(between(scoresBetween(personA, narrow, NAME), "emotional", ["you", "moon"], ["them", "moon"])).toEqual([]);
    // The conditional reading uses the narrowed interval: the two Moons, 3°24′ apart, now hold across it.
    const comparable = scoresBetween(personA, narrow, NAME);
    const cond = conditionalReading(personA, narrow, NAME, comparable)!;
    expect(cond.label).toBe("Conditional On The Selected Moon Sign");
    expect(cond.scores.moonBasis).toBe("selected");
    expect(comparable.moonBasis).toBe("comparable");
    const [moons] = between(cond.scores, "emotional", ["you", "moon"], ["them", "moon"]).filter((f) => f.role === "primary");
    expect(moons!.label).toMatch(/at most 4\.4° from exact across the selected Moon sign’s part of the day$/);
    expect(cond.scores.notes[0]).toMatch(/^Conditional On The Selected Moon Sign\./);
    expect(cond.scores.coverage.summary).toMatch(/^Conditional On The Selected Moon Sign:/);
    expect(cond.line).toMatch(/^If the selected Moon sign is right, the overall band is /);
    expect(cond.line).toMatch(/Emotional Compatibility can be scored|comparable score/);
    // Only on the pair page's full evidence, and only for a selected sign.
    expect(conditionalReading(personA, plain, NAME, scoresBetween(personA, plain, NAME))).toBeNull();
    expect(conditionalReading(personA, narrow, NAME, scoresBetween(personA, narrow, NAME, { evidence: "common" }))).toBeNull();
  });
});

describe("band first, and what a free member sees", () => {
  const s = scoresBetween(personA, personB, NAME);

  it("leads with the band and keeps the raw number, with no multiplier, in the details", () => {
    expect(headline(s)).toBe(s.band);
    expect(overallDetails(s)).toBe(`${s.overall} out of 100 overall. ${benchmarkSentence("timed")}`);
    expect(cardDetails(s.areas[0]!)).toBe(`${s.areas[0]!.score} out of 100`);
    const weights = SETTINGS.areaWeights;
    expect(s.overall).toBe(Math.round(s.areas.reduce((t, a) => t + a.score * weights[a.id], 0) / s.areas.reduce((t, a) => t + weights[a.id], 0)));
    expect(toneOf("Very High").bar).toBe(toneOf("High").bar);
    expect(toneOf("Very Low").bar).not.toBe(toneOf("Mixed").bar);
    expect(s.coverage.id).toBe("timed");
    expect(scoresBetween(personA, untimed(personB), NAME).coverage.id).toBe("oneUntimed");
    expect(scoresBetween(untimed(personA), untimed(personB), NAME).coverage.id).toBe("bothUntimed");
    expect(scoresBetween(personA, untimed(personB), NAME, { evidence: "common" }).coverage.id).toBe("common");
  });

  it("gives a free member the band and one sentence about the single strongest primary contact, and no card", () => {
    const insight = freeInsight(s)!;
    const primaries = everything(s).filter((f) => f.layer === "synastry" && f.role === "primary");
    for (const f of primaries) expect(Math.abs(f.points)).toBeLessThanOrEqual(Math.abs(insight.factor.points));
    expect(insight.factor.role).toBe("primary");
    expect(insight.sentence.startsWith(insight.factor.label)).toBe(true);
    expect(insight.sentence).toMatch(/° from exact/);
    expect(insight.sentence.endsWith(".")).toBe(true);
    expect(insight.sentence.match(/\. /g)).toBeNull();
    const view = freeView(s);
    expect(view.band).toBe(s.band);
    expect(view.insight).toBe(insight.sentence);
    const shown = JSON.stringify(view);
    for (const title of Object.values(AREA_TITLES)) expect(shown).not.toContain(title);
    expect(shown).not.toMatch(/"areas"|"factors"|"facets"|"adjustments"/);
  });

  it("chooses by net signed points, leads with effort when the contact asks for more than it adds, and says nothing without a contact", () => {
    // An exact Mars on Venus (+8) beats a wide Sun square Sun.
    const strong = scoresBetween(move(quietA, { mars: quietB.bodies.venus.lon, sun: 200 }), move(quietB, { sun: 292 }), NAME);
    expect(freeInsight(strong)!.sentence).toMatch(/^Person B’s Venus in Taurus conjunct your Mars in Taurus, 0\.0° from exact, which adds direct attraction/);
    // Only a square between the Suns: it asks for effort and adds nothing.
    const hard = freeInsight(scoresBetween(move(quietA, { sun: 200 }), move(quietB, { sun: 290 }), NAME))!;
    expect(hard.sentence).toMatch(/, which asks for effort: two centres of gravity that pull in different directions\.$/);
    expect(freeInsight(scoresBetween(quietA, quietB, NAME))).toBeNull();
    expect(freeView(scoresBetween(quietA, quietB, NAME)).insight).toBeNull();
  });
});

describe("the benchmark", () => {
  const result = runBenchmark(seeded(BENCHMARK.seed), chartFor, BENCHMARK.pairs);

  it("scores at least 500 seeded random pairs for each birth-data coverage and matches the published distributions", () => {
    expect(BENCHMARK.pairs).toBeGreaterThanOrEqual(500);
    expect(BENCHMARK.version).toBe(SCORING_VERSION);
    for (const id of COVERAGE_ORDER) {
      expect({ overall: result[id].overall, ...result[id].areas }).toEqual(BENCHMARK[id]);
      expect(result[id].pooledAreas).toEqual(BENCHMARK.pooledBy[id]);
      expect(result[id].scored).toEqual(BENCHMARK.scored[id]);
    }
    // `pooled`, which the method page reads, is the six cards on pairs with both birth times.
    expect(BENCHMARK.pooled).toEqual(BENCHMARK.pooledBy.timed);
    // The share of pairs in each band, under the published and the proposed cut-offs, comes from the same run.
    for (const id of COVERAGE_ORDER)
      for (const cuts of [BANDS.overall, PROPOSED_BANDS.overall[id]]) {
        const shares = bandShares(result[id].raw.overall, cuts);
        expect(Object.values(shares).reduce((t, x) => t + x, 0)).toBeCloseTo(100, 0);
        expect(Object.keys(shares)).toEqual(["Very High", "High", "Mixed", "Low", "Very Low"]);
      }
    expect(bandShares([40, 50, 60, 70], { veryHigh: 70, high: 60, mixed: 50, low: 45 })).toEqual({ "Very High": 25, High: 25, Mixed: 25, Low: 0, "Very Low": 25 });
    // Without birth times the Moon seldom holds across the whole day: that card is scored on fewer pairs, and is never counted where it was not scored.
    expect(BENCHMARK.scored.timed.emotional).toBe(BENCHMARK.pairs);
    expect(BENCHMARK.scored.bothUntimed.emotional).toBeLessThan(BENCHMARK.scored.oneUntimed.emotional);
    expect(BENCHMARK.scored.oneUntimed.emotional).toBeLessThan(BENCHMARK.pairs);
  });

  it("publishes the bands it published, proposes new ones from the rerun without applying them, and states the sentence from the distribution", () => {
    // The published bands are the cut-offs of the 2.0.0 benchmark. A rerun of the benchmark does not move them.
    expect(BANDS).toEqual({ area: { veryHigh: 62, high: 58, mixed: 50, low: 46 }, overall: { veryHigh: 57, high: 55, mixed: 52, low: 50 } });
    // The proposal is the same rule applied to each coverage of the current benchmark.
    for (const id of COVERAGE_ORDER) {
      expect(PROPOSED_BANDS.area[id]).toEqual(cutoffsOf(BENCHMARK.pooledBy[id]));
      expect(PROPOSED_BANDS.overall[id]).toEqual(cutoffsOf(BENCHMARK[id].overall));
    }
    expect(BENCHMARK_SENTENCE).toBe(`Two charts picked at random score about ${BENCHMARK.timed.overall.median}, and eight in ten fall between ${BENCHMARK.timed.overall.p10} and ${BENCHMARK.timed.overall.p90}.`);
    expect(benchmarkSentence("bothUntimed")).toBe(`Two charts picked at random score about ${BENCHMARK.bothUntimed.overall.median} on this evidence, and eight in ten fall between ${BENCHMARK.bothUntimed.overall.p10} and ${BENCHMARK.bothUntimed.overall.p90}.`);
    expect(bandOf(BENCHMARK.pooled.median)).toBe("Mixed");
    expect(overallBandOf(BENCHMARK.timed.overall.median)).toBe("Mixed");
    expect([bandOf(BANDS.area.veryHigh), bandOf(BANDS.area.high), bandOf(BANDS.area.low), bandOf(BANDS.area.low - 1)]).toEqual(["Very High", "High", "Low", "Very Low"]);
    // The starting point of a card with no contacts is not a low score.
    expect(bandOf(SETTINGS.base)).toBe("Mixed");
    expect(Object.values(AREA_TITLES)).toHaveLength(6);
  });

  it("is symmetric, in range and clean across real random charts", () => {
    const random = seeded("symmetry");
    const birth = () => {
      const d = new Date(Date.UTC(1950, 0, 1) + Math.floor(random() * 55 * 365.25 * 86400000));
      return { date: d.toISOString().slice(0, 10), time: random() < 0.25 ? null : `${String(Math.floor(random() * 24)).padStart(2, "0")}:${String(Math.floor(random() * 60)).padStart(2, "0")}`, place: "Benchmark", lat: -50 + random() * 110, lon: -180 + random() * 360, tz: "UTC" };
    };
    for (let i = 0; i < 60; i++) {
      const a = chartFor(birth()), b = chartFor(birth());
      for (const evidence of ["full", "common"] as const) {
        const one = scoresBetween(a, b, "Sam", { evidence }), other = scoresBetween(b, a, "Alex", { evidence });
        expect(other.overall).toBe(one.overall);
        expect(other.areas.map((x) => [x.score, x.computed, x.factors.length])).toEqual(one.areas.map((x) => [x.score, x.computed, x.factors.length]));
        for (const area of one.areas) {
          expect(area.score).toBeGreaterThanOrEqual(0);
          expect(area.score).toBeLessThanOrEqual(100);
          for (const text of [area.synthesis, ...area.caps, ...area.context, ...area.highlights, ...area.factors.flatMap((f) => [f.label, f.note])]) expect(text).not.toMatch(/undefined|NaN|[{}]|dangerous|alarm|intimidat|\s{2,}|\.\./);
        }
        expect(one.synthesis).not.toMatch(/undefined|NaN|[{}]|\s{2,}/);
        const fated = fatedBetween(a, b, "Sam");
        expect(["No Close Signature", "One Close Signature", "Several Reinforcing Signatures"]).toContain(fated.label);
        for (const x of fated.signatures) expect(x.orb).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("the audit fixes", () => {
  it("rounds the overall once, from the unrounded cards", () => {
    const s = scoresBetween(personA, personB, NAME);
    const w = SETTINGS.areaWeights;
    const total = Object.values(w).reduce((t, x) => t + x, 0);
    const exact = s.areas.reduce((t, a) => t + (a as unknown as { raw: number }).raw * w[a.id], 0) / total;
    expect(s.overall).toBe(Math.round(exact));
  });

  it("scores a pair on its own evidence: an unrelated untimed person never changes it", () => {
    const own = comparableEvidence([personA, personB]);
    expect(own).toBe("full");
    const alone = scoresBetween(personA, personB, NAME, { evidence: own });
    const withOther = scoresBetween(personA, personB, NAME, { evidence: comparableEvidence([personA, personB]) });
    expect(withOther.overall).toBe(alone.overall);
    expect(comparableEvidence([personA, personB, untimed(personB)])).toBe("common");
  });

  it("charges no contact twice: one adjustment line per contact outside its own card", () => {
    const s = scoresBetween(personA, personB, NAME);
    const seen = new Map<string, Set<string>>();
    for (const f of everything(s)) {
      if (f.role !== "adjustment" || f.mitigates || !f.b || !f.aspect || (f.layer !== "synastry" && f.layer !== "natal-activation")) continue;
      const k = [`${f.a.owner}:${f.a.point}`, `${f.b.owner}:${f.b.point}`].sort().join("~") + f.aspect;
      seen.set(k, (seen.get(k) ?? new Set()).add(f.area));
    }
    for (const areas of seen.values()) expect(areas.size).toBe(1);
  });

  it("tells a pair with strong support and strong friction from a pair with little evidence either way", () => {
    const rich = scoresBetween(personA, personB, NAME);
    const quiet = scoresBetween(quietA, quietB, NAME);
    expect(rich.strongest).not.toBeNull();
    expect(rich.friction).not.toBeNull();
    expect(quiet.strongest).toBeNull();
    expect(quiet.friction).toBeNull();
  });
});

