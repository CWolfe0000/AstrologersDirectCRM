import { describe, expect, it } from "vitest";
import type { BodyId, Chart } from "@/lib/astro/types";
import { TRANSIT_RANKING, closenessOf, contactScore, natalTheme, periodLines, leadLine, rankTransit, transitCondition, type TransitEvidence } from "@/lib/reading/transit-condition";
import { MOVERS, transitWindows } from "@/lib/server/timing";

/**
 * Major is a threshold on a period's rank: the contact on its own evidence (the point, the aspect,
 * how close it gets, the planet), then the boosts for a natal theme and for supporting evidence,
 * then the Year Ruler boost. These are the cases the starting numbers in `TRANSIT_RANKING` were
 * chosen to satisfy. Change a number and this file says which of them moved.
 */

const lon = (sign: number, deg: number) => sign * 30 + deg;
const body = (l: number) => ({ lon: l, speed: 1 });
const houses = (ascSign: number) => ({ cusps: Array.from({ length: 12 }, (_, i) => lon((ascSign + i) % 12, 10)), asc: lon(ascSign, 10), mc: lon((ascSign + 9) % 12, 10) });
/**
 * Aries rising, born 5 February 1990: Mars rules the chart and Venus the 7th house. Neptune is at
 * 29° Libra, Saturn at 15° Capricorn and Jupiter at 20° Libra. The Moon is at 10° Gemini, where neither aspects it, and
 * neither aspects the Sun, Venus or Mars: no natal theme until a test moves a planet.
 */
const plain: Chart = {
  utc: "1990-02-05T10:00:00.000Z",
  moonSignCertain: true,
  houses: houses(0),
  bodies: {
    sun: body(lon(10, 16)), moon: body(lon(2, 10)), mercury: body(lon(10, 2)), venus: body(lon(11, 28)), mars: body(lon(8, 1)),
    jupiter: body(lon(6, 20)), saturn: body(lon(9, 15)), uranus: body(lon(8, 29)), neptune: body(lon(6, 29)), pluto: body(lon(4, 0)), node: body(lon(2, 0)),
  },
};
const move = (chart: Chart, moves: Partial<Record<BodyId, number>>): Chart => ({ ...chart, bodies: { ...chart.bodies, ...Object.fromEntries(Object.entries(moves).map(([id, l]) => [id, body(l!)])) } });
const BORN = "1990-02-05";
/** Age 37, the Taurus year of an Aries rising chart: Venus rules it, so no slow planet is the year ruler. */
const ORDINARY = "2027-06-01";
/** Age 9, the Capricorn year: Saturn's. */
const SATURN_YEAR = "1999-06-01";
/** Age 8, the Sagittarius year: Jupiter's. */
const JUPITER_YEAR = "1998-06-01";
const orbOf = (planet: string) => MOVERS.find((m) => m.id === planet)!.orb;
const exact = (planet: string, target: string, aspect: TransitEvidence["aspect"], more: Partial<TransitEvidence> = {}): TransitEvidence => ({ planet, target, aspect, exact: true, closest: 0, orb: orbOf(planet), ...more });
const T = TRANSIT_RANKING.major;

describe("the ranking settings", () => {
  it("are one versioned object, with the points, aspects and planets in the order agreed", () => {
    const R = TRANSIT_RANKING;
    expect(R.version).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
    expect([R.point.sun, R.point.moon, R.point.axis]).toEqual([1, 1, 1]);
    for (const id of ["venus", "mars", "ruler", "ruler5"]) {
      expect(R.point[id]).toBeLessThan(1);
      expect(R.point[id]).toBeGreaterThanOrEqual(0.8);
    }
    expect(R.aspect.conjunction).toBeGreaterThan(R.aspect.square);
    expect(R.aspect.square).toBe(R.aspect.opposition);
    expect(R.aspect.square).toBeGreaterThan(R.aspect.trine);
    expect(R.aspect.trine).toBeGreaterThan(R.aspect.sextile);
    for (const p of ["saturn", "uranus", "neptune", "pluto"]) expect(R.planet[p]).toBe(1);
    expect(R.planet.jupiter).toBeLessThan(1);
    // Supporting evidence is the smaller boost, and the Year Ruler alone cannot make a period Major.
    expect(R.boosts.support).toBeLessThan(Math.min(R.boosts.natalRepeat, R.boosts.natalTheme));
    expect(R.boosts.yearRuler).toBeLessThan(T);
  });
});

describe("Major: a period ranked on its own evidence", () => {
  it("Saturn square the Moon with an exact pass is Major", () => {
    const r = rankTransit(exact("saturn", "moon", "square"));
    expect(r.score).toBe(90);
    expect(r.major).toBe(true);
    expect(r.parts).toEqual([expect.objectContaining({ label: "Contact", value: 90 })]);
    expect(r.why).toBe("Major: an exact square to your Moon.");
  });

  it("Saturn square the Moon that only approaches to a wide orb, with nothing else, is not Major and still ranks", () => {
    const wide = { planet: "saturn", target: "moon", aspect: "square", exact: false, closest: 3, orb: 3.5 } as const;
    expect(closenessOf(wide)).toBeCloseTo(1 / 7);
    const r = rankTransit(wide);
    expect(r.score).toBeCloseTo(12.86, 2);
    expect(r.major).toBe(false);
    expect(r.why).toBe("");
    // Still a period with a rank of its own: nothing is dropped for ranking low.
    expect(r.score).toBeGreaterThan(0);
    expect(r.parts).toHaveLength(1);
    // The boosts are added, not multiplied: every one of them together cannot make a wide contact Major.
    expect(rankTransit({ ...wide, natal: "repeat", support: ["Jupiter is in your 7th house"], yearRuler: true }).major).toBe(false);
    // The closer it gets, the higher it ranks; an exact pass counts in full.
    expect(contactScore({ ...wide, closest: 1 })).toBeGreaterThan(contactScore(wide));
    expect(contactScore({ ...wide, closest: 0.2 })).toBeLessThan(contactScore({ ...wide, exact: true }));
  });

  it("Neptune square Venus, exact, is Major in a chart with natal Moon opposite Neptune, and says so", () => {
    // Moon at 26.5° Aries, Neptune at 29° Libra: an opposition, 2.5° from exact.
    const themed = move(plain, { moon: lon(0, 26.5) });
    const venus = { id: "venus", lon: themed.bodies.venus.lon };
    expect(natalTheme(themed, "neptune", venus)).toEqual({ point: "moon", aspect: "opposition", orb: 2.5 });
    const c = transitCondition(themed, "neptune", venus, { at: [{ date: ORDINARY, lon: venus.lon + 90 }], birthDate: BORN });
    expect(c.familiar).toBe("");
    expect(c.yearLord).toBe("");
    expect(c.natalLink).toBe("theme");
    // Which point it reaches, and why that point matters in this chart: Venus rules the 7th house of an Aries rising chart.
    expect(c.theme).toBe("Neptune already opposes your Moon in your birth chart (2.5° from exact), so this period brings that theme forward through Venus, the ruler of your 7th house.");
    expect(c.natalLabel).toBe("Activates Your Natal Moon–Neptune Theme");
    expect(c.natalOrb).toBe(2.5);
    // In a chart where Venus has no such role, what Venus stands for is said instead.
    const taurus = { ...themed, houses: houses(1) };
    expect(transitCondition(taurus, "neptune", venus, { at: [{ date: ORDINARY, lon: venus.lon + 90 }], birthDate: BORN }).theme)
      .toBe("Neptune already opposes your Moon in your birth chart (2.5° from exact), so this period brings that theme forward through Venus, the ruler of your chart.");
    expect(transitCondition({ ...themed, houses: houses(2) }, "neptune", venus, { at: [{ date: ORDINARY, lon: venus.lon + 90 }], birthDate: BORN }).theme)
      .toBe("Neptune already opposes your Moon in your birth chart (2.5° from exact), so this period brings that theme forward through Venus, how you love and what attracts you.");
    expect(periodLines(c)).toEqual([c.theme]);
    expect(leadLine(c)).toBe(c.theme);
    const r = rankTransit(exact("neptune", "venus", "square", { natal: c.natalLink, natalLabel: c.natalLabel, natalOrb: c.natalOrb, yearRuler: !!c.yearLord }));
    expect(r.score).toBe(86.5);
    expect(r.major).toBe(true);
    expect(r.parts.map((p) => p.label)).toEqual(["Contact", "Activates Your Natal Moon–Neptune Theme"]);
    // The natal orb and the transit's own orb are kept apart in the evidence.
    expect(r.orbs).toEqual({ transit: 0, natal: 2.5 });
    expect(r.parts[1]!.note).toBe("natal orb 2.5°; transit orb 0.0° at its closest");
    expect(r.why).toBe("Major: an exact square to your Venus, and it brings a theme from your birth chart forward.");
  });

  it("the same Neptune square Venus is not Major in a chart with no natal Neptune contact to a personal point", () => {
    const venus = { id: "venus", lon: plain.bodies.venus.lon };
    expect(natalTheme(plain, "neptune", venus)).toBeNull();
    const c = transitCondition(plain, "neptune", venus, { at: [{ date: ORDINARY, lon: venus.lon + 90 }], birthDate: BORN });
    expect([c.natalLink, c.theme, c.familiar]).toEqual([null, "", ""]);
    const r = rankTransit(exact("neptune", "venus", "square", { natal: c.natalLink, yearRuler: !!c.yearLord }));
    expect(r.score).toBe(76.5);
    expect(r.major).toBe(false);
    // A controlled comparison: the same contact at the same orb, and only the natal context differs.
    for (const closest of [0, 0.3, 1]) {
      const contact = { planet: "neptune", target: "venus", aspect: "square", exact: closest === 0, closest, orb: 2 } as const;
      const themed = rankTransit({ ...contact, natal: "theme", natalOrb: 2.5 }), control = rankTransit(contact);
      expect(themed.contact).toBe(control.contact);
      expect(themed.score - control.score).toBe(TRANSIT_RANKING.boosts.natalTheme);
      expect(themed.score).toBeGreaterThan(control.score);
    }
    // And in a chart with no Neptune theme, a tight Neptune–Venus contact can still be Major on other, independent evidence.
    const backed = rankTransit(exact("neptune", "venus", "square", { natal: c.natalLink, support: ["Saturn is in your 7th house"] }));
    expect(backed.score).toBe(84.5);
    expect(backed.major).toBe(true);
    expect(backed.why).toBe("Major: an exact square to your Venus, and other relationship timing supports it.");
    // A natal trine or sextile, or a wide natal square, does not set up a theme.
    expect(natalTheme(move(plain, { moon: lon(2, 29) }), "neptune", venus)).toBeNull(); // trine
    expect(natalTheme(move(plain, { moon: lon(3, 22) }), "neptune", venus)).toBeNull(); // square, 7° from exact
    // A natal aspect to the point being touched is a repeat, not a theme through another point.
    const repeat = move(plain, { venus: lon(3, 28) });
    expect(natalTheme(repeat, "neptune", { id: "venus", lon: repeat.bodies.venus.lon })).toBeNull();
    expect(transitCondition(repeat, "neptune", { id: "venus", lon: repeat.bodies.venus.lon }, { at: [{ date: ORDINARY, lon: 0 }], birthDate: BORN, aspect: "square" }).natalLink).toBe("repeat");
  });

  it("Jupiter conjunct the Descendant, exact, outside Jupiter's year: Major with supporting evidence, not without", () => {
    const axis = { id: "axis", lon: plain.houses!.asc };
    const c = transitCondition(plain, "jupiter", axis, { at: [{ date: ORDINARY, lon: axis.lon + 180 }], birthDate: BORN });
    expect(c.yearLord).toBe("");
    const dsc = exact("jupiter", "axis", "conjunction", { natal: c.natalLink, yearRuler: !!c.yearLord, touches: "your Descendant" });
    const alone = rankTransit(dsc);
    expect(alone.score).toBe(75);
    expect(alone.major).toBe(false);
    const backed = rankTransit({ ...dsc, support: ["Saturn square your Venus is in range"] });
    expect(backed.score).toBe(83);
    expect(backed.major).toBe(true);
    expect(backed.parts.map((p) => [p.label, p.value])).toEqual([["Contact", 75], ["Supporting Evidence", 8]]);
    expect(backed.parts[1]!.note).toBe("Saturn square your Venus is in range");
    expect(backed.why).toBe("Major: an exact conjunction with your Descendant, and other relationship timing supports it.");
    // Supporting evidence counts once, however much of it there is.
    expect(rankTransit({ ...dsc, support: ["a", "b", "c"] }).score).toBe(83);
  });

  it("Jupiter conjunct the Descendant inside Jupiter's year is Major and Year Ruler", () => {
    const axis = { id: "axis", lon: plain.houses!.asc };
    const c = transitCondition(plain, "jupiter", axis, { at: [{ date: JUPITER_YEAR, lon: axis.lon + 180 }], birthDate: BORN });
    expect(c.yearLord).toMatch(/^From Feb 5, 1998 to Feb 5, 1999 is Jupiter’s year for you by annual profection/);
    const r = rankTransit(exact("jupiter", "axis", "conjunction", { natal: c.natalLink, yearRuler: !!c.yearLord, touches: "your Descendant" }));
    expect(r.score).toBe(90);
    expect(r.major).toBe(true);
    expect(r.parts.map((p) => p.label)).toEqual(["Contact", "Year Ruler"]);
    expect(r.why).toBe("Major: an exact conjunction with your Descendant, and Jupiter rules your year.");
  });

  it("Jupiter sextile Mars, exact, with nothing else is not Major", () => {
    const r = rankTransit(exact("jupiter", "mars", "sextile"));
    expect(r.score).toBeCloseTo(35.06, 2);
    expect(r.major).toBe(false);
  });

  it("a supportive period can be Major: Saturn trine Venus, exact, as year ruler and repeating a natal Saturn–Venus aspect", () => {
    // Venus at 15° Taurus, Saturn at 15° Capricorn: a natal trine.
    const trined = move(plain, { venus: lon(1, 15) });
    const venus = { id: "venus", lon: trined.bodies.venus.lon };
    const c = transitCondition(trined, "saturn", venus, { at: [{ date: SATURN_YEAR, lon: lon(5, 15) }], birthDate: BORN, aspect: "trine" });
    expect(c.natalLink).toBe("repeat");
    expect(c.natalLabel).toBe("Repeats Your Natal Aspect");
    expect(c.profectionEvidence).toEqual(["Annual Profection · Whole Sign · Capricorn · 10th House · Year Ruler Saturn"]);
    expect(c.familiar).toMatch(/^You were born with Saturn trine your Venus \(0\.0° from exact\), an easy aspect/);
    expect(c.yearLord).not.toBe("");
    const r = rankTransit(exact("saturn", "venus", "trine", { natal: c.natalLink, natalLabel: c.natalLabel, natalOrb: c.natalOrb, yearRuler: !!c.yearLord, yearNote: c.profectionEvidence.join("; ") }));
    expect(r.score).toBe(90.75);
    expect(r.major).toBe(true);
    expect(r.parts.map((p) => [p.label, p.value])).toEqual([["Contact", 63.75], ["Year Ruler", 15], ["Repeats Your Natal Aspect", 12]]);
    expect(r.parts[1]!.note).toBe("Annual Profection · Whole Sign · Capricorn · 10th House · Year Ruler Saturn");
    expect(r.why).toBe("Major: an exact trine to your Venus, Saturn rules your year, and it repeats an aspect you were born with.");
    // The trine alone is not Major, and nor is it with either boost alone.
    expect(rankTransit(exact("saturn", "venus", "trine")).major).toBe(false);
    expect(rankTransit(exact("saturn", "venus", "trine", { yearRuler: true })).major).toBe(false);
    expect(rankTransit(exact("saturn", "venus", "trine", { natal: "repeat" })).major).toBe(false);
  });

  it("Year Ruler is its own label, Major or not", () => {
    // Saturn's year, a square to the Moon that only comes within 3°: the year ruler, and not Major.
    const moon = { id: "moon", lon: plain.bodies.moon.lon };
    const c = transitCondition(plain, "saturn", moon, { at: [{ date: SATURN_YEAR, lon: moon.lon + 87 }], birthDate: BORN });
    expect(c.yearLord).not.toBe("");
    const r = rankTransit({ planet: "saturn", target: "moon", aspect: "square", exact: false, closest: 3, orb: 3.5, natal: c.natalLink, yearRuler: !!c.yearLord });
    expect(r.major).toBe(false);
    expect(r.parts.find((p) => p.label === "Year Ruler")?.value).toBe(TRANSIT_RANKING.boosts.yearRuler);
    // And the boost comes on top of the contact's own evidence.
    expect(r.score).toBeCloseTo(r.contact + TRANSIT_RANKING.boosts.yearRuler, 2);
  });

  it("every rank shows its working: parts that sum to the score, labels in Title Case, one sentence of reason", () => {
    const all = [
      rankTransit(exact("pluto", "sun", "opposition", { natal: "theme", support: ["Jupiter is in your 5th house"], yearRuler: false })),
      rankTransit(exact("saturn", "ruler", "conjunction", { natal: "repeat", support: ["x"], yearRuler: true })),
      rankTransit({ planet: "uranus", target: "moon", aspect: "square", exact: false, closest: 0.4, orb: 3, natal: "pattern", natalLabel: "Activates Your Natal Moon–Uranus Pattern", natalOrb: 3.2 }),
    ];
    for (const r of all) {
      expect(r.parts.reduce((t, p) => t + p.value, 0)).toBeCloseTo(r.score, 2);
      expect(r.contact).toBeCloseTo(100 * r.factors.point * r.factors.aspect * r.factors.closeness * r.factors.planet, 1);
      expect(r.version).toBe(TRANSIT_RANKING.version);
      for (const p of r.parts) for (const word of p.label.split(/[ –]/)) expect(word).toMatch(/^[A-Z]/);
      expect(r.major).toBe(r.score >= T);
      if (r.major) expect(r.why).toMatch(/^Major: [^.]+(\.\d°[^.]*)?\.$/);
      // The reason names the three largest parts at most.
      expect(r.why.split(", ").length).toBeLessThanOrEqual(3);
    }
    expect(all[1]!.why).toBe("Major: an exact conjunction with the ruler of your 7th house, Saturn rules your year, and it repeats an aspect you were born with.");
    expect(all[2]!.why).toBe("Major: a square to your Moon that comes within 0.4° of exact, and it activates a pattern you were born with.");
    expect(all[2]!.orbs).toEqual({ transit: 0.4, natal: 3.2 });
    expect(rankTransit({ planet: "saturn", target: "sun", aspect: "opposition", exact: false, closest: 0.2, orb: 3.5 }).why).toBe("Major: an opposition to your Sun that comes within 0.2° of exact.");
  });
});

describe("the calendar's periods, ranked", () => {
  // A fixed moment so the test does not drift: 1 January 2026, read through the chart above.
  const from = Date.UTC(2026, 0, 1);
  const targets = [
    { id: "sun", lon: plain.bodies.sun.lon }, { id: "venus", lon: plain.bodies.venus.lon }, { id: "axis", lon: plain.houses!.asc },
    { id: "moon", lon: plain.bodies.moon.lon }, { id: "mars", lon: plain.bodies.mars.lon },
  ];
  const windows = transitWindows(targets, from, 365, { chart: plain, birthDate: BORN });

  it("gives every period a rank, and marks Major from the rank alone", () => {
    expect(windows.length).toBeGreaterThan(5);
    for (const w of windows) {
      expect(w.rank).toBeDefined();
      expect(w.major).toBe(w.rank!.score >= T);
      expect(w.closest).toBeLessThanOrEqual(orbOf(w.planet));
      // An exact pass counts in full; a period that only approaches is scaled by how close it gets.
      expect(w.rank!.factors.closeness).toBeCloseTo(w.passes.length ? 1 : 1 - w.closest! / orbOf(w.planet));
      expect(w.rank!.why === "").toBe(!w.major);
    }
    // Wide background contacts stay on the list, low in rank.
    const background = windows.filter((w) => !w.passes.length && w.rank!.factors.closeness < 0.5);
    expect(background.length).toBeGreaterThan(0);
    for (const w of background) expect(w.major).toBe(false);
  });

  it("orders periods that start on the same day by rank", () => {
    let pairs = 0;
    for (let i = 1; i < windows.length; i++) {
      const a = windows[i - 1]!, b = windows[i]!;
      expect(a.start <= b.start).toBe(true);
      if (a.start !== b.start) continue;
      pairs++;
      expect(a.rank!.score).toBeGreaterThanOrEqual(b.rank!.score);
    }
    expect(pairs).toBeGreaterThan(0);
  });

  it("labels the year ruler's periods whether or not they are Major", () => {
    for (const w of windows) expect(!!w.yearRuler).toBe(!!w.condition!.yearLord);
    for (const w of windows) expect(w.rank!.parts.some((p) => p.label === "Year Ruler")).toBe(!!w.yearRuler);
    // 2026 for this chart: the Aries year (Mars) until 5 February, then the Taurus year (Venus). No slow planet rules either.
    expect(windows.some((w) => w.yearRuler)).toBe(false);
    // Born in 1982 with the same chart: age 43 (Scorpio, Mars's year) until 5 February 2026, then age 44 (Sagittarius, Jupiter's).
    const older = transitWindows(targets, from, 365, { chart: plain, birthDate: "1982-02-05" });
    const ruled = older.filter((w) => w.yearRuler);
    expect(ruled.length).toBeGreaterThan(0);
    for (const w of ruled) {
      // The ruler is the one in force on the date read: each exact pass has its own year.
      expect(w.condition!.profections.some((y) => y.rules && y.lord === w.planet)).toBe(true);
      expect(w.rank!.parts.find((p) => p.label === "Year Ruler")!.note).toMatch(/^(.+ · )?Annual Profection · Whole Sign · /);
    }
    // A minor period made by the year ruler keeps its label and its lower rank.
    expect(ruled.some((w) => !w.major)).toBe(true);
  });
});

describe("what a transit activates in the birth chart", () => {
  // Moon at 13° Aries, Saturn at 15° Capricorn: a natal square, 2° from exact.
  const squared = move(plain, { moon: lon(0, 13) });
  const moon = { id: "moon", lon: squared.bodies.moon.lon };
  const at = [{ date: ORDINARY, lon: lon(0, 13) }];

  it("is a repeat only when the same two points meet in the same kind of aspect, and a pattern through a different one", () => {
    const same = transitCondition(squared, "saturn", moon, { at, birthDate: BORN, aspect: "square" });
    expect([same.natalLink, same.natalLabel, same.natalOrb]).toEqual(["repeat", "Repeats Your Natal Aspect", 2]);
    const other = transitCondition(squared, "saturn", moon, { at, birthDate: BORN, aspect: "opposition" });
    expect([other.natalLink, other.natalLabel, other.natalOrb]).toEqual(["pattern", "Activates Your Natal Moon–Saturn Pattern", 2]);
    // The sentence is the same either way; only the label differs.
    expect(other.familiar).toBe(same.familiar);
    expect(transitCondition(squared, "saturn", moon, { at, birthDate: BORN, aspect: "conjunction", name: "Sam" }).natalLabel).toBe("Activates Sam’s Natal Moon–Saturn Pattern");
    // Without the transit's aspect the weaker claim is made.
    expect(transitCondition(squared, "saturn", moon, { at, birthDate: BORN }).natalLink).toBe("pattern");
    // Natal Saturn on the Descendant: a transit opposite the Ascendant repeats it, a transit on the Ascendant does not.
    const setting = move(plain, { saturn: lon(6, 12) });
    const axis = { id: "axis", lon: setting.houses!.asc };
    expect(transitCondition(setting, "saturn", axis, { at, birthDate: BORN, aspect: "opposition" }).natalLink).toBe("repeat");
    expect(transitCondition(setting, "saturn", axis, { at, birthDate: BORN, aspect: "conjunction" }).natalLabel).toBe("Activates Your Natal Descendant–Saturn Pattern");
    // One natal boost at most: a repeat and a pattern rank the same, and neither stacks with a theme.
    expect(rankTransit(exact("saturn", "moon", "square", { natal: "repeat" })).score).toBe(102);
    expect(rankTransit(exact("saturn", "moon", "opposition", { natal: "pattern" })).score).toBe(102);
    expect(same.themeAspect).toBeNull();
  });

  it("gives the profection year for each date read, so a period that crosses a birthday has the ruler of each pass", () => {
    // Exact on 20 January 1999 (age 8, Sagittarius: Jupiter's year) and on 1 June 1999 (age 9, Capricorn: Saturn's).
    const passes = [{ date: "1999-01-20", lon: lon(0, 13) }, { date: "1999-06-01", lon: lon(0, 13) }];
    const c = transitCondition(squared, "saturn", moon, { at: passes, birthDate: BORN, aspect: "square" });
    expect(c.profections.map((y) => [y.date, y.sign, y.house, y.lord, y.rules])).toEqual([["1999-01-20", "Sagittarius", 9, "jupiter", false], ["1999-06-01", "Capricorn", 10, "saturn", true]]);
    expect(c.profectionEvidence).toEqual([
      "Feb 5, 1998 To Feb 5, 1999 · Annual Profection · Whole Sign · Sagittarius · 9th House · Year Ruler Jupiter",
      "Feb 5, 1999 To Feb 5, 2000 · Annual Profection · Whole Sign · Capricorn · 10th House · Year Ruler Saturn",
    ]);
    expect(c.yearLord).toMatch(/^From Feb 5, 1999 to Feb 5, 2000 is Saturn’s year/);
    // A date in the past is read by the year in force then; without a birth time there is no rising sign, so no year ruler and no boost.
    expect(transitCondition(squared, "saturn", moon, { at: [passes[0]!], birthDate: BORN }).yearLord).toBe("");
    const untimed = transitCondition({ ...squared, houses: null }, "saturn", { id: "sun", lon: squared.bodies.sun.lon }, { at: passes, birthDate: BORN });
    expect([untimed.profections, untimed.profectionEvidence, untimed.yearLord]).toEqual([[], [], ""]);
  });

  it("says the natal context in one line of 12 to 20 words, specific to the planet and what the transit reaches", () => {
    const words = (t: string) => t.split(/\s+/).length;
    // Saturn in Capricorn by day, natally square the Ascendant: strong, and the transit to the axis is a familiar pressure.
    const strong = transitCondition(plain, "saturn", { id: "axis", lon: plain.houses!.asc }, { at, birthDate: BORN, aspect: "square" });
    expect(strong.condition.strong).toBe(true);
    // The same Saturn squared by the Moon works unevenly, and is said both ways.
    expect(transitCondition(squared, "saturn", moon, { at, birthDate: BORN, aspect: "square" }).brief).toBe("Your Capricorn Saturn can help you set clearer limits, or tip into carrying too much, in this familiar pattern.");
    expect(strong.brief).toBe("Your Capricorn Saturn can help you set clearer limits as this transit brings a familiar pressure into focus.");
    const charts = [plain, squared, move(plain, { moon: lon(0, 26.5) }), move({ ...plain, houses: houses(6) }, { saturn: lon(3, 15), mars: lon(0, 15) }), move({ ...plain, houses: houses(6) }, { saturn: lon(11, 16) })];
    const seen = new Set<string>();
    for (const chart of charts)
      for (const planet of ["jupiter", "saturn", "uranus", "neptune", "pluto"] as const)
        for (const target of [{ id: "moon", lon: chart.bodies.moon.lon }, { id: "venus", lon: chart.bodies.venus.lon }, { id: "axis", lon: chart.houses!.asc }, { id: "ruler", lon: chart.bodies.venus.lon }])
          for (const name of [null, "Sam"]) {
            const { brief } = transitCondition(chart, planet, target, { at, birthDate: BORN, name });
            seen.add(brief);
            expect(words(brief), brief).toBeGreaterThanOrEqual(12);
            expect(words(brief), brief).toBeLessThanOrEqual(20);
            expect(brief).not.toMatch(/dangerous|alarm|intimidat|malefic|always|never|will /i);
          }
    // All three conditions are covered, and the line changes with the point or pattern.
    expect([...seen].some((b) => /works under strain: watch for/.test(b))).toBe(true);
    expect([...seen].some((b) => /, or tip into /.test(b))).toBe(true);
    expect([...seen]).toContain("Your Libra Neptune works under strain: watch for wishful seeing as this transit brings your Moon–Neptune theme forward.");
    expect([...seen]).toContain("Sam’s Leo Pluto can help Sam face what surfaces honestly as this transit brings Sam’s Moon–Pluto theme forward.");
  });
});
