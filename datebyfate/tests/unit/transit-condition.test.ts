import { describe, expect, it } from "vitest";
import type { BodyId, Chart } from "@/lib/astro/types";
import { profectionAt } from "@/lib/astro/profection";
import { inSect, planetSect, sectOf } from "@/lib/astro/sect";
import { SECT_WEIGHT, DIGNITY_WEIGHT, NOTABLE, conditionOf } from "@/lib/reading/context";
import { AS_RESOURCE, FAMILIAR_WEIGHT, MAJOR_WEIGHT, SKY, UNDER_STRAIN, YEAR_LORD_WEIGHT, leadLine, natalAspect, periodLines, transitCondition } from "@/lib/reading/transit-condition";

const lon = (sign: number, deg: number) => sign * 30 + deg;
const body = (l: number) => ({ lon: l, speed: 1 });
const houses = (ascSign: number) => ({ cusps: Array.from({ length: 12 }, (_, i) => lon((ascSign + i) % 12, 10)), asc: lon(ascSign, 10), mc: lon((ascSign + 9) % 12, 10) });
/**
 * Aries rising with the Sun in Aquarius (the 11th house: above the horizon, a day chart). Saturn is
 * at 15° Capricorn, the sign it rules, and nothing aspects it or the Moon until a test moves a planet.
 */
const day: Chart = {
  utc: "1990-02-05T10:00:00.000Z",
  moonSignCertain: true,
  houses: houses(0),
  bodies: {
    sun: body(lon(10, 16)), moon: body(lon(7, 0)), mercury: body(lon(10, 2)), venus: body(lon(11, 28)), mars: body(lon(8, 1)),
    jupiter: body(lon(5, 28)), saturn: body(lon(9, 15)), uranus: body(lon(8, 29)), neptune: body(lon(6, 29)), pluto: body(lon(4, 0)), node: body(lon(2, 0)),
  },
};
const move = (chart: Chart, moves: Partial<Record<BodyId, number>>): Chart => ({ ...chart, bodies: { ...chart.bodies, ...Object.fromEntries(Object.entries(moves).map(([id, l]) => [id, body(l!)])) } });
/** The same planets with Libra rising: the Sun is now in the 5th house, below the horizon. */
const night: Chart = { ...day, houses: houses(6) };
const BORN = "1990-02-05";
const LOADED = /dangerous|alarm|intimidat|malefic|always|never|will /i;

describe("sect", () => {
  it("is a day chart with the Sun above the horizon and a night chart with it below", () => {
    expect(sectOf(day)).toMatchObject({ sect: "day", light: "sun" });
    expect(sectOf(night)).toMatchObject({ sect: "night", light: "moon" });
    // On the horizon itself: just above the Descendant is day, just below the Ascendant (in the 1st house) is night.
    expect(sectOf(move(day, { sun: lon(6, 11) }))!.sect).toBe("day");
    expect(sectOf(move(day, { sun: lon(0, 11) }))!.sect).toBe("night");
    expect(sectOf(move(day, { sun: lon(0, 9) }))!.sect).toBe("day");
  });

  it("needs a birth time", () => {
    const untimed = { ...day, houses: null };
    expect(sectOf(untimed)).toBeNull();
    expect(inSect(untimed, "saturn")).toBeNull();
  });

  it("gives the Sun, Jupiter and Saturn to the day, the Moon, Venus and Mars to the night, and Mercury by whether it rises before the Sun", () => {
    for (const p of ["sun", "jupiter", "saturn"] as const) expect([inSect(day, p), inSect(night, p)]).toEqual([true, false]);
    for (const p of ["moon", "venus", "mars"] as const) expect([inSect(day, p), inSect(night, p)]).toEqual([false, true]);
    // Mercury at 2° Aquarius is behind the Sun at 16°: it rises first, and belongs to the day.
    expect(planetSect(day, "mercury")).toBe("day");
    expect(planetSect(move(day, { mercury: lon(10, 28) }), "mercury")).toBe("night");
    expect(sectOf(day)!.planets).toEqual(["sun", "jupiter", "saturn", "mercury"]);
    expect(sectOf(night)!.planets).toEqual(["moon", "venus", "mars"]);
    for (const p of ["uranus", "neptune", "pluto", "node"] as const) expect(inSect(day, p)).toBeNull();
  });

  it("counts for less than a dignity in a planet's condition, and is said in plain words", () => {
    expect(SECT_WEIGHT).toBeLessThan(Math.min(DIGNITY_WEIGHT.domicile, DIGNITY_WEIGHT.exaltation, DIGNITY_WEIGHT.detriment, DIGNITY_WEIGHT.fall));
    expect(SECT_WEIGHT).toBeLessThan(NOTABLE);
    const byDay = conditionOf(day, "saturn"), byNight = conditionOf(night, "saturn");
    expect(byDay.inSect).toBe(true);
    expect(byDay.sentence).toBe("Your Saturn is in Capricorn, the sign it rules, with no close aspect in your own chart, and Saturn works more constructively in a day chart such as yours, so it works well.");
    expect(byNight.inSect).toBe(false);
    // Out of sect the sign it rules still outweighs the sect: it works well, and the sentence says what pulls against that.
    expect(byNight.sentence).toBe("Your Saturn is in Capricorn, the sign it rules, with no close aspect in your own chart, and although Saturn is harder to work with in a night chart such as yours, it works well.");
    expect(byNight.strong).toBe(true);
    expect(conditionOf(night, "saturn", { name: "Sam" }).sentence).toContain("in a night chart such as Sam’s");
    // Sect alone never makes a planet strong or strained: a peregrine Saturn with no aspects.
    const plain = conditionOf(move(day, { saturn: lon(11, 16) }), "saturn");
    expect([plain.strong, plain.strained]).toEqual([false, false]);
    expect(plain.sentence).toBe("Your Saturn makes no close aspect in your own chart, and Saturn works more constructively in a day chart such as yours, so it works with slight support.");
    // The Sun, the Moon and the outer planets are not given a sect clause.
    expect(conditionOf(day, "moon").inSect).toBeNull();
    expect(conditionOf(day, "pluto").sentence).not.toMatch(/chart such as/);
    expect(byNight.sentence).not.toMatch(LOADED);
  });
});

describe("annual profections", () => {
  it("starts at the Ascendant sign, moves on a sign a year and comes round at twelve", () => {
    // Aries rising, born 5 February 1990.
    expect(profectionAt(day, BORN, "1990-06-01")).toEqual({ age: 0, house: 1, sign: "Aries", lord: "mars", from: "1990-02-05", to: "1991-02-05" });
    expect(profectionAt(day, BORN, "1991-06-01")).toMatchObject({ age: 1, house: 2, sign: "Taurus", lord: "venus" });
    expect(profectionAt(day, BORN, "1999-06-01")).toMatchObject({ age: 9, house: 10, sign: "Capricorn", lord: "saturn" });
    expect(profectionAt(day, BORN, "2002-06-01")).toMatchObject({ age: 12, house: 1, sign: "Aries", lord: "mars" });
    expect(profectionAt(day, BORN, "2027-06-01")).toMatchObject({ age: 37, house: 2, sign: "Taurus", lord: "venus", from: "2027-02-05", to: "2028-02-05" });
    // Libra rising: the 4th year is Capricorn's, and the count wraps past Pisces.
    expect(profectionAt(night, BORN, "1993-06-01")).toMatchObject({ age: 3, house: 4, sign: "Capricorn", lord: "saturn" });
    expect(profectionAt(night, BORN, "1997-06-01")).toMatchObject({ age: 7, house: 8, sign: "Taurus" });
  });

  it("changes on the birthday", () => {
    expect(profectionAt(day, BORN, "1999-02-04")).toMatchObject({ age: 8, lord: "jupiter" });
    expect(profectionAt(day, BORN, "1999-02-05")).toMatchObject({ age: 9, lord: "saturn" });
    expect(profectionAt(day, BORN, new Date("2000-02-04T23:00:00Z"))).toMatchObject({ age: 9 });
    expect(profectionAt(day, "1992-02-29", "1993-02-28")).toMatchObject({ age: 0, to: "1993-03-01" });
    expect(profectionAt(day, "1992-02-29", "1993-03-01")).toMatchObject({ age: 1 });
  });

  it("needs a birth time, and a date after the birth", () => {
    expect(profectionAt({ ...day, houses: null }, BORN, "2027-06-01")).toBeNull();
    expect(profectionAt(day, BORN, "1989-06-01")).toBeNull();
  });
});

describe("a transit read through the birth chart", () => {
  /** Transiting Saturn at 0° Aries, exact on a date in a year that Saturn does not rule (age 37: Taurus, Venus). */
  const inAries = [{ date: "2027-06-01", lon: lon(0, 0.5) }];
  const moonTarget = (chart: Chart) => ({ id: "moon", lon: chart.bodies.moon.lon });

  it("a natal Saturn in Capricorn by day is a resource, and transiting Saturn in Aries is named as in its fall", () => {
    const c = transitCondition(day, "saturn", moonTarget(day), { at: inAries, birthDate: BORN });
    expect(c.condition.strong).toBe(true);
    expect(c.natal).toBe("Your Saturn is in Capricorn, the sign it rules, with no close aspect in your own chart, and Saturn works more constructively in a day chart such as yours, so it works well: it is a resource here, and you can turn the pressure of this transit into a workable limit or a commitment that lasts.");
    expect(c.sky).toBe("Saturn makes this transit in Aries, the sign of its fall: the pressure is real, and circumstances push for quick action where patience and restraint are called for.");
    // The two are separate: the sky's condition does not change the natal line.
    const home = transitCondition(day, "saturn", moonTarget(day), { at: [{ date: "2027-06-01", lon: lon(9, 5) }], birthDate: BORN });
    expect(home.natal).toBe(c.natal);
    expect(home.sky).toBe("Saturn makes this transit in Capricorn, the sign it rules: clear limits are available, what is asked is plain and steady work counts.");
    // Peregrine by transit: nothing to add.
    expect(transitCondition(day, "saturn", moonTarget(day), { at: [{ date: "2027-06-01", lon: lon(2, 5) }], birthDate: BORN }).sky).toBe("");
    expect(c.familiar).toBe("");
    expect(c.yearLord).toBe("");
    expect(c.weight).toBe(1);
    expect(periodLines(c)).toEqual([c.sky]);
    expect(leadLine(c)).toBe(c.natal);
  });

  it("a strained natal Saturn brings its familiar difficulty, and a mixed one is given both ways", () => {
    // Saturn in Cancer, its detriment, by night, squared by Mars: strained on every count.
    const hard = move(night, { saturn: lon(3, 15), mars: lon(0, 15) });
    const c = transitCondition(hard, "saturn", moonTarget(hard), { at: inAries, birthDate: BORN });
    expect(c.condition.strained).toBe(true);
    expect(c.natal).toMatch(/so it works under strain: this transit can bring its familiar difficulty, carrying too much, expecting criticism, or waiting until overwhelmed before setting a limit\.$/);
    // A peregrine Saturn with no aspects, by night: tipped too slightly to call either way.
    const plain = move(night, { saturn: lon(11, 16) });
    const mixed = transitCondition(plain, "saturn", moonTarget(plain), { at: inAries, birthDate: BORN, name: "Sam" });
    expect([mixed.condition.strong, mixed.condition.strained]).toEqual([false, false]);
    expect(mixed.natal).toMatch(/^Sam’s Saturn makes no close aspect in Sam’s own chart, and Saturn is harder to work with in a night chart such as Sam’s, so it works under slight strain: at its best Sam can turn the pressure of this transit into a workable limit or a commitment that lasts; under strain it shows as carrying too much, expecting criticism, or waiting until overwhelmed before setting a limit\.$/);
  });

  it("the outer planets are read by their natal aspects alone", () => {
    const c = transitCondition(day, "pluto", moonTarget(day), { at: [{ date: "2027-06-01", lon: lon(10, 5) }], birthDate: BORN });
    expect(c.condition.dignity).toBeNull();
    expect(c.condition.inSect).toBeNull();
    expect(c.sky).toBe("");
    expect(c.yearLord).toBe("");
    expect(c.natal).toContain(AS_RESOURCE.pluto!);
  });

  it("a transit of Saturn to a Moon that is natally square Saturn is a familiar pattern", () => {
    // Moon at 13° Aries, Saturn at 15° Capricorn: a square, 2° from exact.
    const squared = move(day, { moon: lon(0, 13) });
    expect(natalAspect(squared, "saturn", moonTarget(squared))).toEqual({ point: "moon", aspect: "square", orb: 2, kind: "hard" });
    const c = transitCondition(squared, "saturn", moonTarget(squared), { at: inAries, birthDate: BORN });
    expect(c.familiar).toBe("You were born with Saturn square your Moon (2.0° from exact), a hard aspect: this transit brings that familiar pattern back into focus.");
    expect(c.weight).toBe(FAMILIAR_WEIGHT);
    expect(leadLine(c)).toBe(c.familiar);
    expect(periodLines(c)).toEqual([c.familiar, c.sky]);
    // An easy natal aspect is said as one: Moon at 13° Taurus, trine Saturn.
    const trined = move(day, { moon: lon(1, 13) });
    expect(transitCondition(trined, "saturn", moonTarget(trined), { at: inAries, birthDate: BORN, name: "Sam" }).familiar)
      .toBe("Sam was born with Saturn trine Sam’s Moon (2.0° from exact), an easy aspect: this transit brings that familiar pattern back into focus, and it is one that already works for Sam.");
    // The partnership axis: Saturn opposite the Ascendant is on the Descendant.
    const setting = move(day, { saturn: lon(6, 12) });
    expect(natalAspect(setting, "saturn", { id: "axis", lon: setting.houses!.asc })).toMatchObject({ point: "dsc", aspect: "conjunction", kind: "joined" });
    // A planet makes no aspect to itself, and an untimed Moon is too uncertain.
    expect(natalAspect(squared, "saturn", { id: "saturn", lon: squared.bodies.saturn.lon })).toBeNull();
    expect(natalAspect({ ...squared, houses: null }, "saturn", moonTarget(squared))).toBeNull();
  });

  it("weights the transits of the lord of the year", () => {
    // Age 9 (5 February 1999 to 2000) is the Capricorn year of an Aries rising chart: Saturn's.
    const at = [{ date: "1999-06-01", lon: lon(1, 5) }];
    const c = transitCondition(day, "saturn", moonTarget(day), { at, birthDate: BORN });
    expect(c.yearLord).toBe("From Feb 5, 1999 to Feb 5, 2000 is Saturn’s year for you by annual profection, the year of your 10th house counted by sign from the Ascendant, so Saturn’s transits carry extra weight.");
    expect(c.weight).toBe(YEAR_LORD_WEIGHT);
    expect(c.weight).toBeGreaterThanOrEqual(MAJOR_WEIGHT);
    expect(leadLine(c)).toBe(c.yearLord);
    // Jupiter's transit in the same year is not weighted, and neither is Saturn's the year before.
    expect(transitCondition(day, "jupiter", moonTarget(day), { at, birthDate: BORN }).weight).toBe(1);
    expect(transitCondition(day, "saturn", moonTarget(day), { at: [{ date: "1999-01-20", lon: lon(0, 28) }], birthDate: BORN }).yearLord).toBe("");
    // With a natal aspect repeated as well, the two multiply; a repeated aspect alone stays below Major.
    const squared = move(day, { moon: lon(0, 13) });
    const both = transitCondition(squared, "saturn", moonTarget(squared), { at, birthDate: BORN });
    expect(both.weight).toBe(YEAR_LORD_WEIGHT * FAMILIAR_WEIGHT);
    expect(periodLines(both)).toEqual([both.yearLord, both.familiar]);
    expect(FAMILIAR_WEIGHT).toBeLessThan(MAJOR_WEIGHT);
    // Without a birth time there is no profection.
    expect(transitCondition({ ...day, houses: null }, "saturn", { id: "sun", lon: day.bodies.sun.lon }, { at, birthDate: BORN }).yearLord).toBe("");
  });

  it("every phrase is plain, about the planet, and free of loaded labels", () => {
    const lines = [...Object.values(AS_RESOURCE), ...Object.values(UNDER_STRAIN), ...Object.values(SKY).flatMap((s) => Object.values(s))];
    expect(lines).toHaveLength(18);
    for (const line of lines) {
      expect(line.length).toBeGreaterThan(30);
      expect(line).not.toMatch(LOADED);
      expect(line).not.toMatch(/\byou\b|\byour\b/);
    }
  });
});
