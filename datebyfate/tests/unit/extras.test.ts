import { describe, expect, it } from "vitest";
import type { Birth, Chart } from "@/lib/astro/types";
import { BODIES } from "@/lib/astro/types";
import { aspectsWithin, extraAspect, extraAspectsWithin, minorAspectsBetween, minorAspectsWithin } from "@/lib/astro/wheel";
import { MINOR_ASPECTS, NATAL_ORBS, aspectBetween, houseOf, minorAspectBetween, norm360, signName } from "@/lib/astro/zodiac";
import { aspectsToPoint } from "@/lib/reading/context";
import { coupleReport } from "@/lib/reading/couple";
import { CHIRON_HOUSE, CONTACT_TARGETS, EXTRA_CONTACTS, JUNO_HOUSE, JUNO_SIGN, VERTEX, extraContacts, ownExtras } from "@/lib/reading/extra-points";
import { readingProblem } from "@/lib/reading/library";
import { aspectsOf, ownPattern } from "@/lib/reading/own";
import { scoresBetween } from "@/lib/reading/scores";
import { DYNAMICS, contactText } from "@/lib/reading/text";
import { difficultAspects, gifts } from "@/lib/reading/triggers";
import { chartFor } from "@/lib/server/charts";

const london = { place: "London", lat: 51.5074, lon: -0.1278, tz: "Europe/London" };
const born = (date: string, time: string | null = null): Birth => ({ date, time, ...london });
const me = chartFor(born("1990-06-15", "14:30"));

/** House style: no word of a heading starts with a lowercase letter. */
const lowercaseWords = (s: string) => s.split(/[\s/:(),.“”"–-]+/).filter((w) => /^\p{Ll}/u.test(w));
/** A copy of a chart with some longitudes moved, for building exact contacts. */
const withLons = (c: Chart, bodies: Partial<Record<(typeof BODIES)[number], number>>, extra: Partial<Record<"chiron" | "juno" | "vertex", number>> = {}): Chart => ({
  ...c,
  bodies: Object.fromEntries(BODIES.map((id) => [id, { ...c.bodies[id], lon: bodies[id] ?? c.bodies[id].lon }])) as Chart["bodies"],
  extra: c.extra && {
    chiron: { ...c.extra.chiron, lon: extra.chiron ?? c.extra.chiron.lon },
    juno: { ...c.extra.juno, lon: extra.juno ?? c.extra.juno.lon },
    ...(c.extra.vertex ? { vertex: { lon: extra.vertex ?? c.extra.vertex.lon } } : {}),
  },
});

describe("Chiron, Juno and the Vertex: positions", () => {
  it("puts Chiron in the sign it was in for known years", () => {
    // Chiron: Taurus at its discovery in November 1977, Cancer in mid-1990, Sagittarius at the start of 2000, Aries at the start of 2020.
    expect(signName(chartFor(born("1977-11-01")).extra!.chiron.lon)).toBe("Taurus");
    expect(signName(me.extra!.chiron.lon)).toBe("Cancer");
    expect(signName(chartFor(born("2000-01-01")).extra!.chiron.lon)).toBe("Sagittarius");
    expect(signName(chartFor(born("2020-01-01")).extra!.chiron.lon)).toBe("Aries");
  });

  it("gives sane longitudes and speeds", () => {
    const { chiron, juno, vertex } = me.extra!;
    for (const p of [chiron, juno]) {
      expect(p.lon).toBeGreaterThanOrEqual(0);
      expect(p.lon).toBeLessThan(360);
      expect(Math.abs(p.speed)).toBeLessThan(1); // Neither comes near a degree a day.
    }
    expect(Math.abs(chiron.speed)).toBeLessThan(0.2);
    expect(vertex!.lon).toBeGreaterThanOrEqual(0);
    expect(vertex!.lon).toBeLessThan(360);
    // The Vertex is always in the western half of the chart: houses 5 to 8.
    for (const b of [born("1990-06-15", "14:30"), born("1988-11-02", "08:10"), born("1979-08-23", "23:40"), born("2001-02-11", "03:05")]) {
      const c = chartFor(b);
      expect([5, 6, 7, 8]).toContain(houseOf(c.extra!.vertex!.lon, c.houses!.cusps));
    }
  });

  it("leaves the Vertex out without a birth time, and keeps Chiron and Juno", () => {
    const c = chartFor(born("1990-06-15"));
    expect(c.extra!.vertex).toBeUndefined();
    expect(signName(c.extra!.chiron.lon)).toBe("Cancer");
    expect(c.extra!.juno.lon).toBeGreaterThanOrEqual(0);
    // Chiron by house and the Vertex need houses: only Juno by sign is read.
    expect(ownExtras(c).map((i) => i.title)).toEqual([`Juno In ${signName(c.extra!.juno.lon)}`]);
  });

  it("does not disturb the ten planets and the node", () => {
    expect(Object.keys(me.bodies).sort()).toEqual([...BODIES].sort());
    expect(BODIES).toHaveLength(11);
  });
});

describe("minor aspects", () => {
  it("finds the quincunx, semi-square and sesquiquadrate within their orbs", () => {
    expect(minorAspectBetween(0, 150)).toEqual({ name: "quincunx", orb: 0 });
    expect(minorAspectBetween(10, 162.9)?.name).toBe("quincunx");
    expect(minorAspectBetween(0, 153.5)).toBeNull();
    expect(minorAspectBetween(10, 55)).toEqual({ name: "semisquare", orb: 0 });
    expect(minorAspectBetween(350, 36.5)?.name).toBe("semisquare"); // across 0° Aries
    expect(minorAspectBetween(0, 47.5)).toBeNull();
    expect(minorAspectBetween(0, 135)?.name).toBe("sesquiquadrate");
    expect(minorAspectBetween(200, 63.5)?.name).toBe("sesquiquadrate");
    expect(minorAspectBetween(0, 137.5)).toBeNull();
    expect(minorAspectBetween(0, 90)).toBeNull();
    expect(MINOR_ASPECTS.map((a) => [a.name, a.angle, a.orb])).toEqual([["quincunx", 150, 3], ["sesquiquadrate", 135, 2], ["semisquare", 45, 2]]);
  });

  it("keeps them apart from the major aspects, which are what is weighed", () => {
    for (const angle of [45, 135, 150]) expect(aspectBetween(0, angle, NATAL_ORBS)).toBeNull();
    const minors = minorAspectsWithin(me);
    expect(minors.length).toBeGreaterThan(0);
    expect(minors.map((m) => `${m.a}-${m.b} ${m.name}`)).toContain("sun-saturn quincunx");
    const major = new Set(aspectsWithin(me).map((a) => `${a.a}-${a.b}`));
    for (const m of minors) {
      expect(major.has(`${m.a}-${m.b}`)).toBe(false);
      expect(m.orb).toBeLessThanOrEqual(MINOR_ASPECTS.find((a) => a.name === m.name)!.orb);
    }
    // A quincunx is not a dynamic: Sun–Saturn stays out of the named aspects of this chart.
    expect(aspectsOf(me).map((a) => a.key)).not.toContain("sun-saturn");
    // Between two charts, too.
    const other = withLons(me, { venus: norm360(me.bodies.mars.lon + 150) });
    expect(minorAspectsBetween(me, other).some((m) => m.a === "mars" && m.b === "venus" && m.name === "quincunx" && m.orb < 0.001)).toBe(true);
  });
});

describe("aspects of the extra points", () => {
  it("uses 3° for Chiron and Juno, and conjunction or opposition within 2° for the Vertex", () => {
    expect(extraAspect("chiron", 10, 12.9)?.name).toBe("conjunction");
    expect(extraAspect("chiron", 10, 13.1)).toBeNull();
    expect(extraAspect("juno", 10, 132.5)?.name).toBe("trine");
    expect(extraAspect("juno", 10, 72.9)?.name).toBe("sextile");
    expect(extraAspect("vertex", 10, 11.9)?.name).toBe("conjunction");
    expect(extraAspect("vertex", 10, 12.1)).toBeNull();
    expect(extraAspect("vertex", 10, 191)?.name).toBe("opposition");
    expect(extraAspect("vertex", 10, 100)).toBeNull(); // no square
    expect(extraAspect("vertex", 10, 130)).toBeNull(); // no trine
  });

  it("lists them for a chart, closest first, to the personal planets and the angles only", () => {
    const list = extraAspectsWithin(me);
    expect(list[0]).toMatchObject({ point: "chiron", target: "moon", name: "trine" });
    expect(list.map((a) => a.orb)).toEqual([...list.map((a) => a.orb)].sort((a, b) => a - b));
    for (const a of list) expect(["sun", "moon", "mercury", "venus", "mars", "asc", "mc"]).toContain(a.target);
    expect(list.some((a) => a.point === "vertex" && (a.target === "asc" || a.target === "mc"))).toBe(false);
  });

  it("weighs each card by the point’s own aspects, and says so when it has none", () => {
    const cards = ownExtras(me);
    expect(cards.map((c) => c.title)).toEqual(["Chiron In Your 10th House", "Juno In Scorpio", "Juno In Your 2nd House", "The Vertex In Aries, Your 7th House"]);
    expect(cards[0]!.lean).toMatch(/^In your chart this is well supported by the Moon \(trine, 0\.1° from exact\)/);
    expect(cards[0]!.basis).toBe("Chiron in Cancer, 10th house; supported by trine Moon, sextile Venus");
    expect(cards[3]!.lean).toBe("Nothing in your chart aspects this closely, so no expression is favoured.");

    // Saturn exactly on Juno presses on it; Venus exactly on Juno supports it.
    const pressed = withLons(me, { saturn: me.extra!.juno.lon });
    expect(aspectsToPoint(pressed, "juno").hard).toContain("conjunction Saturn");
    expect(ownExtras(pressed)[1]!.lean).toMatch(/pressed hard by Saturn \(conjunction, 0\.0° from exact\)/);
    const helped = withLons(me, { venus: me.extra!.juno.lon });
    expect(aspectsToPoint(helped, "juno").flowing).toContain("conjunction Venus");
    // Chiron's aspects to the slow planets belong to a generation and are left out.
    expect(aspectsToPoint(withLons(me, { pluto: me.extra!.chiron.lon }), "chiron").hard).toEqual([]);
    // A chart without the extra points has no such cards.
    expect(ownExtras({ ...me, extra: undefined })).toEqual([]);
    expect(ownPattern({ ...me, extra: undefined }).extras).toBeUndefined();
    expect(ownPattern(me).extras).toHaveLength(4);
  });
});

describe("readings of the extra points", () => {
  const tables: [string, readonly { core: string; expressions: string[] }[]][] = [["Chiron by house", CHIRON_HOUSE], ["Juno by sign", JUNO_SIGN], ["Juno by house", JUNO_HOUSE], ["Vertex", [VERTEX]]];

  it("has twelve readings per table, each with three or four expressions that pass the library checks", () => {
    expect(CHIRON_HOUSE).toHaveLength(12);
    expect(JUNO_SIGN).toHaveLength(12);
    expect(JUNO_HOUSE).toHaveLength(12);
    for (const [name, table] of tables)
      table.forEach((r, i) => {
        expect(r.expressions.length, `${name} ${i}`).toBeGreaterThanOrEqual(3);
        expect(r.expressions.length, `${name} ${i}`).toBeLessThanOrEqual(4);
        expect(readingProblem(r), `${name} ${i}`).toBeNull();
      });
  });

  it("names the right house or sign in each core, and states no biography or loaded label", () => {
    const ord = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"];
    const signs = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
    CHIRON_HOUSE.forEach((r, i) => expect(r.core.startsWith(`With Chiron in your ${ord[i]} house, the tender place is `)).toBe(true));
    JUNO_HOUSE.forEach((r, i) => expect(r.core.startsWith(`With Juno in your ${ord[i]} house, commitment `)).toBe(true));
    JUNO_SIGN.forEach((r, i) => expect(r.core.startsWith(`With Juno in ${signs[i]}, commitment `)).toBe(true));
    const all = [...tables.flatMap(([, t]) => t.flatMap((r) => [r.core, ...r.expressions])), ...Object.values(EXTRA_CONTACTS).flat()].join(" ");
    expect(all).not.toMatch(/\b(childhood|as a child|wound|wounds|wounded|your (mother|father|parents)|dangerous|alarming|intimidating)\b/i);
  });

  it("writes every title in Title Case", () => {
    const dates: [string, string][] = [["1990-06-15", "14:30"], ["1988-11-02", "08:10"], ["1979-08-23", "23:40"], ["2001-02-11", "03:05"], ["1964-12-30", "11:11"]];
    for (const [d, t] of dates)
      for (const c of [chartFor(born(d, t)), chartFor(born(d))])
        for (const card of ownExtras(c)) {
          expect(lowercaseWords(card.title), card.title).toEqual([]);
          expect(card.expressions!.length).toBeGreaterThanOrEqual(3);
          expect(card.lean).toBeTruthy();
        }
    for (const d of Object.values(DYNAMICS)) for (const n of [d.name, d.easyName, d.conjName ?? ""]) expect(lowercaseWords(n), n).toEqual([]);
  });
});

describe("the extra points between two charts", () => {
  const sam = chartFor(born("1988-11-02", "08:10"));

  it("has a text for every point and target", () => {
    for (const point of ["chiron", "juno", "vertex"])
      for (const target of CONTACT_TARGETS) {
        const texts = EXTRA_CONTACTS[`${point}-${target}`];
        expect(texts, `${point}-${target}`).toBeDefined();
        expect(texts!.length).toBe(point === "vertex" ? 1 : 2);
        for (const t of texts!) expect(t).toMatch(/\{[Aa]\}/);
      }
    expect(Object.keys(EXTRA_CONTACTS)).toHaveLength(15);
  });

  it("reads both directions, with the right owner in the title and the text", () => {
    // Sam's Sun exactly on your Chiron; your Venus square Sam's Juno; Sam's Mars on your Vertex.
    const them = withLons(sam, { sun: me.extra!.chiron.lon, mars: me.extra!.vertex!.lon }, { juno: norm360(me.bodies.venus.lon + 90) });
    const list = extraContacts(me, them, "Sam");
    const by = (title: string) => list.find((i) => i.title === title);
    const sun = by("Sam’s Sun Conjunct Your Chiron")!;
    expect(sun.body).toMatch(/^Sam’s Sun shines straight onto the place where your Chiron is most tender/);
    expect(sun.body).toMatch(/As a conjunction this is the strongest form of the contact/);
    expect(sun.glyph).toEqual({ planet: "sun", second: "chiron", aspect: "conjunction" });
    const juno = by("Sam’s Juno Square Your Venus")!;
    expect(juno.body).toMatch(/^Your Venus attracts Sam’s Juno and also unsettles it/);
    expect(juno.glyph).toEqual({ extra: "juno", second: "venus", aspect: "square" });
    expect(by("Sam’s Mars Conjunct Your Vertex")!.body).toMatch(/^Sam’s Mars falls on your Vertex/);
    for (const i of list) {
      expect(lowercaseWords(i.title), i.title).toEqual([]);
      expect(i.body).not.toMatch(/[{}]/);
      expect(i.basis).toMatch(/^(conjunction|opposition|square|trine|sextile), \d\.\d° from exact$/);
    }
    expect(list.map((i) => parseFloat(i.basis.split(", ")[1]!))).toEqual([...list.map((i) => parseFloat(i.basis.split(", ")[1]!))].sort((a, b) => a - b));
  });

  it("reads the Vertex by conjunction only, and nothing beyond 3°", () => {
    const opposite = withLons(sam, { sun: norm360(me.extra!.vertex!.lon + 180), venus: norm360(me.extra!.chiron.lon + 3.4) });
    const titles = extraContacts(me, opposite, "Sam").map((i) => i.title);
    expect(titles.some((t) => t.includes("Your Vertex") && t.startsWith("Sam’s Sun"))).toBe(false);
    expect(titles).not.toContain("Sam’s Venus Conjunct Your Chiron");
  });

  it("is a separate list: the contacts, the bedrock and the scores are the same with and without it", () => {
    const report = coupleReport(me, sam, "Sam");
    expect(report.extras).toEqual(extraContacts(me, sam, "Sam"));
    expect(report.extras.map((i) => i.title)).toContain("Sam’s Sun Conjunct Your Juno");
    const bare = (c: Chart): Chart => ({ ...c, extra: undefined });
    const plain = coupleReport(bare(me), bare(sam), "Sam");
    expect(plain.extras).toEqual([]);
    expect({ ...report, extras: [] }).toEqual(plain);
    // Chiron and the Vertex never reach the scores. Juno alone can add up to 2 points to Commitment & Stability
    // (tests/unit/scores.test.ts); between these two charts it makes no qualifying contact, so every card is unchanged.
    const scored = scoresBetween(me, sam, "Sam"), unscored = scoresBetween(bare(me), bare(sam), "Sam");
    expect(scored.areas).toEqual(unscored.areas);
    expect(scored.overall).toBe(unscored.overall);
  });
});

describe("Mercury pairs", () => {
  const pairs = ["sun-mercury", "moon-mercury", "mercury-venus", "mercury-mars", "mercury-jupiter", "mercury-saturn", "mercury-uranus", "mercury-neptune", "mercury-pluto"];

  it("are all in the table, with every field filled", () => {
    for (const key of pairs) {
      const d = DYNAMICS[key]!;
      expect(d, key).toBeDefined();
      for (const text of [d.name, d.easyName, d.them, d.themEasy, d.hard, d.flowing]) expect(text.length, key).toBeGreaterThan(8);
      expect(/^(You|Your|What you) /.test(d.hard), key).toBe(true);
      expect(/^You /.test(d.flowing), key).toBe(true);
      expect(/^The(y|ir) |^What they /.test(d.them)).toBe(true);
      expect(/^The(y|ir) /.test(d.themEasy)).toBe(true);
    }
    const names = Object.values(DYNAMICS).flatMap((d) => (d.name === d.easyName ? [d.name] : [d.name, d.easyName]));
    expect(new Set(names).size).toBe(names.length);
  });

  it("appear among the dynamics of a chart that has them, in both forms", () => {
    // 9 March 1985: Mercury square Neptune, trine Saturn and sextile Jupiter.
    const c = chartFor(born("1985-03-09", "08:10"));
    const found = aspectsOf(c).filter((a) => a.key.includes("mercury"));
    expect(found.map((a) => `${a.key} ${a.aspect}`).sort()).toEqual(["mercury-jupiter sextile", "mercury-neptune square", "mercury-saturn trine"]);
    const neptune = found.find((a) => a.key === "mercury-neptune")!;
    expect(neptune.hard).toBe(true);
    expect(neptune.name).toBe("Lost In Translation");
    expect(neptune.you).toMatch(/^You speak in impressions more than in facts\..*As a square it comes with self-doubt/);
    expect(neptune.them).toMatch(/^They speak in impressions more than in facts/);
    expect(found.find((a) => a.key === "mercury-saturn")!.name).toBe("Means What They Say");

    const p = ownPattern(c);
    const titles = p.dynamics.map((d) => d.title);
    expect(titles).toContain("Lost In Translation");
    expect(titles).toContain("Means What You Say");
    expect(titles).toContain("Good Conversation");
    expect(p.dynamics.find((d) => d.title === "Lost In Translation")!.glyph).toEqual({ planet: "mercury", second: "neptune", aspect: "square" });
    // The headline is still chosen from the pairs it was always chosen from.
    expect(p.headline.name).not.toBe("Lost In Translation");

    // A conjunction: 20 January 1992 has Mercury on Mars, Uranus and Neptune.
    const conj = aspectsOf(chartFor(born("1992-01-20", "08:10"))).filter((a) => a.key.includes("mercury") && a.aspect === "conjunction");
    expect(conj.map((a) => a.key).sort()).toEqual(["mercury-mars", "mercury-neptune", "mercury-uranus"]);
    expect(conj.every((a) => a.hard)).toBe(true);
  });

  it("flow into triggers and gifts between two charts", () => {
    const c = chartFor(born("1985-03-09", "08:10"));
    // Someone whose Mars sits exactly on this person's Neptune, and whose Venus is on their Saturn.
    const other = withLons(me, { mars: c.bodies.neptune.lon, venus: c.bodies.saturn.lon });
    const hard = difficultAspects(c, other, null, "Sam").find((a) => a.key === "mercury-neptune")!;
    expect(hard.name).toBe("Lost In Translation");
    expect(hard.triggers.map((t) => t.title)).toContain("Sam’s Mars On Your Neptune");
    const gift = gifts(c, other, null, "Sam").find((g) => g.key === "mercury-saturn")!;
    expect(gift.name).toBe("Means What You Say");
    expect(gift.broughtOut.map((t) => t.title)).toContain("Sam’s Venus On Your Saturn");
  });

  it("have a hand-written contact note between two charts", () => {
    const hard = contactText("mercury", "saturn", "hard", "Sam");
    expect(hard.curated).toBe(true);
    expect(hard.title).toBe("Sam’s Saturn In Tension With Your Mercury");
    expect(hard.body).toMatch(/The Saturn person corrects or dampens what the Mercury person says/);
    expect(contactText("mars", "mercury", "conjunction").tone).toBe("hard");
    expect(contactText("mercury", "mercury", "flowing").body).toMatch(/You think along similar lines/);
    for (const other of ["sun", "moon", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "mercury"] as const) {
      expect(contactText("mercury", other, "hard").curated, other).toBe(true);
      expect(contactText(other, "mercury", "flowing").curated, other).toBe(true);
    }
  });
});
