import { describe, expect, it } from "vitest";
import type { Birth, MoonChoice } from "@/lib/astro/types";
import { CONDITIONAL_ASPECT_LABEL, SELECTED_MOON_LABEL, aspectAcross, chosenSpan, ingressOf, keptChoice, localClock, moonArc, moonAspectAcross, moonDay, moonSignKnown, moonSignOf, moonSourceLabel, utcOffsetLabel, viewMoonDay } from "@/lib/astro/moon-day";
import { type Orbs, norm360, signIndex } from "@/lib/astro/zodiac";
import { scoresBetween } from "@/lib/reading/scores";
import { chartFor } from "@/lib/server/charts";
import { moonDayFor, moonDayView, revalidateMoonChoice } from "@/lib/server/moon-day";
import { bodiesAt } from "@/lib/server/swiss";
import { localDate, localDayBounds } from "@/lib/timezones";

/**
 * Every person and place here is invented. The dates are picked for what the Moon and the clocks
 * did on them (an ingress, a daylight-saving change), which anyone can read from an ephemeris.
 */
const HOUR = 3_600_000;
const lakeside = { place: "Lakeside", lat: 41.9, lon: -87.6, tz: "America/Chicago" };
const born = (date: string, time: string | null = null, where = lakeside): Birth => ({ date, time, ...where });
const moonAt = (ms: number) => bodiesAt(ms, ["moon"]).moon.lon;

describe("the local birth day (lib/timezones.ts)", () => {
  it("is 24 hours on an ordinary day, 23 or 25 when the clocks change", () => {
    const hours = (date: string, zone: string) => {
      const { start, end } = localDayBounds(date, zone);
      return (end - start) / HOUR;
    };
    expect(hours("1990-06-15", "America/Chicago")).toBe(24);
    expect(hours("1990-04-01", "America/Chicago")).toBe(23);
    expect(hours("1990-10-28", "America/Chicago")).toBe(25);
    expect(hours("1990-10-28", "Etc/GMT+2")).toBe(24);
  });

  it("starts at the first second of the date on the birthplace's clocks, in that zone's own history", () => {
    for (const [date, zone] of [["1990-10-28", "America/Chicago"], ["1975-03-01", "Asia/Kolkata"], ["1942-07-04", "Europe/London"], ["1965-01-20", "Pacific/Auckland"]] as const) {
      const { start, end } = localDayBounds(date, zone);
      expect(localDate(zone, start)).toBe(date);
      expect(localDate(zone, start - 1000)).not.toBe(date);
      expect(localDate(zone, end - 1000)).toBe(date);
      expect(localDate(zone, end)).not.toBe(date);
    }
    // British double summer time in 1942: two hours ahead of UTC.
    expect(localDayBounds("1942-07-04", "Europe/London").start).toBe(Date.parse("1942-07-03T22:00:00Z"));
  });

  it("copes with a day whose midnight does not exist", () => {
    // In this zone the clocks went forward at midnight that year: the day starts at 1:00 AM and lasts 23 hours.
    const { start, end } = localDayBounds("2017-10-15", "America/Sao_Paulo");
    expect(localClock("America/Sao_Paulo", start)).toBe("1:00 AM");
    expect((end - start) / HOUR).toBe(23);
  });
});

describe("the Moon across a day, with a made-up Moon (lib/astro/moon-day.ts)", () => {
  const start = Date.parse("2001-01-01T00:00:00Z"), end = start + 24 * HOUR;
  /** A Moon moving 13° a day that enters the next sign `ingressMs` after the start of the day. */
  const linear = (ingressMs: number) => (ms: number) => norm360(120 + ((ms - start - ingressMs) / (24 * HOUR)) * 13);

  it("gives one sign when the Moon stays in it all day", () => {
    const day = moonDay(linear(-2 * HOUR), start, end);
    expect(day.spans.map((s) => s.sign)).toEqual([4]);
    expect(ingressOf(day)).toBeNull();
    expect(viewMoonDay(day, "UTC")).toMatchObject({ status: "one", changeTime: null, options: [{ sign: 4, name: "Leo Moon", when: null, label: "Leo Moon · Birth Time Unknown" }] });
  });

  it("gives both signs in order of occurrence, with the change found to the second", () => {
    const at = 14 * HOUR + 18 * 60_000 + 37_000;
    const day = moonDay(linear(at), start, end);
    expect(day.spans.map((s) => s.sign)).toEqual([3, 4]);
    expect(ingressOf(day)).toBe(start + at); // full precision is kept for calculation
    expect(day.spans[0]).toMatchObject({ fromMs: start, toMs: start + at });
    expect(day.spans[1]).toMatchObject({ fromMs: start + at, toMs: end });
    const view = viewMoonDay(day, "UTC");
    expect(view.status).toBe("two");
    expect(view.options.map((o) => o.label)).toEqual(["Cancer Moon · Before 2:18 PM", "Leo Moon · From 2:18 PM"]); // rounded to the minute for reading
    expect(view.changeAt).toBe(new Date(start + at).toISOString());
    expect(view.zone).toBe("UTC");
    for (const o of view.options) expect(o.about.length).toBeGreaterThan(40);
  });

  it("catches a change in the last and in the first minute of the day", () => {
    const late = moonDay(linear(24 * HOUR - 30_000), start, end); // 23:59:30
    expect(late.spans.map((s) => s.sign)).toEqual([3, 4]);
    expect(viewMoonDay(late, "UTC").options.map((o) => o.when)).toEqual(["Before 11:59 PM", "From 11:59 PM"]);
    const early = moonDay(linear(20_000), start, end); // 00:00:20
    expect(early.spans.map((s) => s.sign)).toEqual([3, 4]);
    expect(viewMoonDay(early, "UTC").options.map((o) => o.when)).toEqual(["Before 12:00 AM", "From 12:00 AM"]);
    // A change exactly at the next local midnight belongs to the next day.
    expect(moonDay(linear(24 * HOUR), start, end).spans.map((s) => s.sign)).toEqual([3]);
    expect(moonDay(linear(0), start, end).spans.map((s) => s.sign)).toEqual([4]);
  });

  it("offers nothing definitive when the local day is not known", () => {
    const day = moonDay(linear(10 * HOUR), start - 14 * HOUR, end + 12 * HOUR, false);
    expect(viewMoonDay(day, "UTC")).toEqual({ status: "needs-place", options: [], changeTime: null, changeAt: null, zone: null });
    expect(chosenSpan(day, { sign: 3, date: "2001-01-01", tz: "" }, { date: "2001-01-01", tz: "" })).toBeNull();
  });

  it("writes offsets the way they are read", () => {
    expect(utcOffsetLabel("Asia/Kolkata", Date.parse("1990-01-01T00:00:00Z"))).toBe("UTC+5:30");
    expect(utcOffsetLabel("America/Chicago", Date.parse("1990-07-01T00:00:00Z"))).toBe("UTC−5");
    expect(utcOffsetLabel("UTC", 0)).toBe("UTC");
  });
});

describe("the Moon across a real local birth day (Swiss Ephemeris)", () => {
  it("shows the one sign automatically on a one-sign local day", () => {
    const view = moonDayView("1992-04-05", lakeside.tz);
    expect(view.status).toBe("one");
    expect(view.options).toHaveLength(1);
    expect(view.options[0]!.label).toBe("Taurus Moon · Birth Time Unknown");
    const chart = chartFor(born("1992-04-05"));
    expect(chart.moonSignCertain).toBe(true);
    expect(chart.moon).toMatchObject({ source: "calculated", sign: 1, possible: [1] });
    expect(chart.moon!.ingress).toBeUndefined();
    expect(moonSourceLabel(chart)).toBe("Birth Time Unknown");
    expect(chart.houses).toBeNull();
  });

  it("offers both signs on a two-sign local day, the change time beside each, on the birthplace's clocks", () => {
    const view = moonDayView("1987-08-14", lakeside.tz);
    expect(view.status).toBe("two");
    expect(view.options.map((o) => o.label)).toEqual(["Aries Moon · Before 8:38 AM", "Taurus Moon · From 8:38 AM"]);
    expect(view.changeTime).toBe("8:38 AM");
    expect(view.zone).toBe("CDT, UTC−5");
    // The instant behind the label really is the ingress, to the second.
    const at = Date.parse(view.changeAt!);
    expect(signIndex(moonAt(at - 1000))).toBe(0);
    expect(signIndex(moonAt(at))).toBe(1);
    expect(localClock(lakeside.tz, at)).toBe("8:38 AM");
  });

  it("keeps the change time in the birthplace's zone whatever zone the viewer or the server is in", () => {
    const before = process.env.TZ;
    const seen: string[] = [];
    try {
      for (const tz of ["Asia/Tokyo", "Europe/Lisbon", "Pacific/Honolulu"]) {
        process.env.TZ = tz;
        seen.push(JSON.stringify(moonDayView("1987-08-14", lakeside.tz)));
      }
    } finally {
      if (before === undefined) delete process.env.TZ;
      else process.env.TZ = before;
    }
    expect(new Set(seen).size).toBe(1);
    expect(seen[0]).toContain("Before 8:38 AM");
    // The same instant is a different clock time elsewhere: the label is not the viewer's time.
    const at = Date.parse(moonDayView("1987-08-14", lakeside.tz).changeAt!);
    expect(localClock("Asia/Tokyo", at)).not.toBe("8:38 AM");
  });

  it("finds an ingress in the last minute before local midnight, and gives it to the right day", () => {
    // The Moon changed sign at 23:59:02 on the clocks of a place two hours behind UTC.
    const zone = "Etc/GMT+2";
    const day = moonDayFor("1985-10-05", zone);
    expect(day.spans).toHaveLength(2);
    expect(new Date(ingressOf(day)!).toISOString()).toBe("1985-10-06T01:59:02.000Z");
    expect(moonDayView("1985-10-05", zone).options.map((o) => o.when)).toEqual(["Before 11:59 PM", "From 11:59 PM"]);
    expect(chartFor(born("1985-10-05", null, { place: "Midocean", lat: 0, lon: -30, tz: zone })).moonSignCertain).toBe(false);
    // The next local day starts 58 seconds later and holds one sign only.
    expect(moonDayFor("1985-10-06", zone).spans).toHaveLength(1);
    // Seen from UTC the same ingress is at 01:59 on the 6th: the local day decides, not the UTC date.
    expect(moonDayFor("1985-10-05", "UTC").spans).toHaveLength(1);
    expect(moonDayFor("1985-10-06", "UTC").spans).toHaveLength(2);
  });

  it("finds an ingress in the first minute after local midnight", () => {
    const day = moonDayFor("1985-05-20", "UTC");
    expect(new Date(ingressOf(day)!).toISOString()).toBe("1985-05-20T00:00:54.000Z");
    expect(moonDayFor("1985-05-19", "UTC").spans).toHaveLength(1);
  });

  it("uses the historical zone on a day the clocks changed, and says which clock the time is on", () => {
    // Clocks went back that day (25 hours): each option names the zone at the moment of the change.
    const back = moonDayView("1990-10-28", lakeside.tz);
    expect(back.options.map((o) => o.label)).toEqual(["Aquarius Moon · Before 5:21 PM CST", "Pisces Moon · From 5:21 PM CST"]);
    expect(back.zone).toBe("CST, UTC−6");
    const day = moonDayFor("1990-10-28", lakeside.tz);
    expect((day.endMs - day.startMs) / HOUR).toBe(25);
    expect(new Date(day.startMs).toISOString()).toBe("1990-10-28T05:00:00.000Z"); // midnight while still on summer time
    expect(new Date(day.endMs).toISOString()).toBe("1990-10-29T06:00:00.000Z");
    // Clocks went forward that day (23 hours).
    const forward = moonDayView("1990-04-01", lakeside.tz);
    expect(forward.options.map((o) => o.label)).toEqual(["Gemini Moon · Before 7:49 AM CDT", "Cancer Moon · From 7:49 AM CDT"]);
    // An ordinary day in the same zone carries the zone once, beside the choices, not in each option.
    expect(moonDayView("1987-08-14", lakeside.tz).options[0]!.when).toBe("Before 8:38 AM");
  });

  it("flags a missing birth location instead of offering definitive choices", () => {
    for (const tz of ["", null, undefined, "Not/AZone"]) expect(moonDayView("1987-08-14", tz)).toMatchObject({ status: "needs-place", options: [] });
    const nowhere = born("1987-08-14", null, { place: "", lat: 0, lon: 0, tz: "" });
    const chart = chartFor(nowhere, { sign: 0, date: "1987-08-14", tz: "" });
    expect(chart.moon).toMatchObject({ source: "uncertain", sign: null });
    expect(chart.moonSignCertain).toBe(false);
    expect(revalidateMoonChoice(nowhere, { sign: 0, date: "1987-08-14", tz: "" })).toBeNull();
  });
});

describe("a selected Moon sign", () => {
  const birth = born("1987-08-14");
  const choose = (sign: number | null, of: Birth = birth): MoonChoice => ({ sign, date: of.date, tz: of.tz });
  const plain = chartFor(birth);

  it("is uncertain, with both signs kept, until one is chosen", () => {
    expect(plain.moon).toMatchObject({ source: "uncertain", sign: null, possible: [0, 1] });
    expect(plain.moonSignCertain).toBe(false);
    expect(moonSignKnown(plain)).toBe(false);
    expect(moonSignOf(plain)).toBeNull();
    expect(moonSourceLabel(plain)).toBe("Moon Sign Uncertain · Birth Time Unknown");
    // "I’m Not Sure" is the same as no choice for the chart.
    expect(chartFor(birth, choose(null)).moon).toEqual(plain.moon);
    expect(chartFor(birth, null).moon).toEqual(plain.moon);
  });

  it("is used for the Moon's sign only", () => {
    for (const sign of [0, 1]) {
      const chart = chartFor(birth, choose(sign));
      expect(chart.moon).toMatchObject({ source: "selected", sign, possible: [0, 1] });
      expect(moonSignKnown(chart)).toBe(true);
      expect(moonSignOf(chart)).toBe(sign);
      expect(moonSourceLabel(chart)).toBe(SELECTED_MOON_LABEL);
      expect(SELECTED_MOON_LABEL).toBe("Selected Moon Sign · Birth Time Unknown");
      // The sign narrows the time of birth to one part of the day, and that still leaves an interval of degrees.
      expect(signIndex(chart.moon!.from)).toBe(sign);
      expect(norm360(chart.moon!.to - chart.moon!.from)).toBeGreaterThan(1);
      expect(norm360(chart.moon!.to - chart.moon!.from)).toBeLessThan(norm360(plain.moon!.to - plain.moon!.from));
      expect(sign === 0 ? chart.moon!.toUtc : chart.moon!.fromUtc).toBe(plain.moon!.ingress);
      // Wherever the Moon is drawn, it is drawn in the chosen sign.
      expect(signIndex(chart.bodies.moon.lon)).toBe(sign);
    }
  });

  it("creates no time-dependent chart points and leaves every other input as it was", () => {
    const chart = chartFor(birth, choose(1));
    expect(chart.houses).toBeNull();
    expect(chart.extra?.vertex).toBeUndefined();
    expect(Object.keys(chart.extra ?? {}).sort()).toEqual(["chiron", "juno"]);
    // Degree-level readers stay gated exactly as they were without a choice.
    expect(chart.moonSignCertain).toBe(false);
    expect(chart.utc).toBe(plain.utc);
    const { moon: _a, ...others } = chart.bodies;
    const { moon: _b, ...before } = plain.bodies;
    void _a, void _b;
    expect(others).toEqual(before);
    expect(chart.extra).toEqual(plain.extra);
  });

  it("does not change a comparison score: Everyone Compared stays on the full-day evidence", () => {
    const you = chartFor(born("1990-06-15", "09:40"));
    for (const sign of [0, 1]) {
      expect(scoresBetween(you, chartFor(birth, choose(sign)), "Robin")).toEqual(scoresBetween(you, plain, "Robin"));
      expect(scoresBetween(chartFor(birth, choose(sign)), you, "Sam")).toEqual(scoresBetween(plain, you, "Sam"));
    }
  });

  it("can be changed and cleared", () => {
    expect(chartFor(birth, choose(0)).moon!.sign).toBe(0);
    expect(chartFor(birth, choose(1)).moon!.sign).toBe(1);
    expect(chartFor(birth, undefined).moon).toEqual(plain.moon);
    expect(revalidateMoonChoice(birth, choose(1))).toEqual({ sign: 1, date: birth.date, tz: birth.tz });
    expect(revalidateMoonChoice(birth, choose(null))).toEqual({ sign: null, date: birth.date, tz: birth.tz });
    expect(revalidateMoonChoice(birth, null)).toBeNull();
  });

  it("is rejected when it is not one of that day's two signs", () => {
    expect(chartFor(birth, choose(5)).moon).toEqual(plain.moon);
    expect(revalidateMoonChoice(birth, choose(5))).toBeNull();
  });

  it("is revalidated when the birth date or place changes", () => {
    const saved = choose(1);
    // A new date on which the Moon was in one sign: the choice no longer applies and is dropped on save.
    const oneSign = born("1992-04-05");
    expect(chartFor(oneSign, saved).moon).toMatchObject({ source: "calculated", sign: 1 });
    expect(revalidateMoonChoice(oneSign, { ...saved, date: oneSign.date })).toBeNull();
    // A new date with two other signs: a stale record is ignored by the chart, and a sign that is not on offer is dropped.
    const other = born("1990-04-01");
    expect(chartFor(other, saved).moon).toMatchObject({ source: "uncertain", sign: null, possible: [2, 3] });
    expect(revalidateMoonChoice(other, { ...saved, date: other.date })).toBeNull();
    // Even a sign that happens to be possible again is not carried over silently from other birth details.
    expect(chartFor(other, { sign: 3, date: birth.date, tz: birth.tz }).moon!.source).toBe("uncertain");
    // A new birthplace in another zone moves the local day: the same calendar date there has its own answer.
    const far = born("1987-08-14", null, { place: "Farshore", lat: -36.8, lon: 174.8, tz: "Pacific/Auckland" });
    expect(chartFor(far, saved).moon!.source).not.toBe("selected");
    const there = moonDayFor(far.date, far.tz);
    expect(there.spans.map((s) => s.sign)).toEqual([0]); // one sign for the whole of that date there
    expect(keptChoice(there, { ...saved, tz: far.tz }, far)).toBeNull();
    // The same zone under another place name keeps the choice: the local day is the same.
    const nearby = { ...birth, place: "Lakeside North", lat: 42.1 };
    expect(chartFor(nearby, saved).moon).toMatchObject({ source: "selected", sign: 1 });
  });

  it("gives way to a Moon calculated from a known birth time", () => {
    // 09:00 is after the change that day, so the calculated Moon is the later sign, whatever was selected.
    const timed = born("1987-08-14", "09:00");
    const chart = chartFor(timed, choose(0));
    expect(chart.moon).toMatchObject({ source: "calculated", sign: 1, possible: [1] });
    expect(chart.moon!.from).toBe(chart.moon!.to);
    expect(chart.moon!.from).toBe(chart.bodies.moon.lon);
    expect(chart.moonSignCertain).toBe(true);
    expect(chart.houses).not.toBeNull();
    expect(chart.extra?.vertex).toBeDefined();
    expect(moonSourceLabel(chart)).toBeNull();
    expect(revalidateMoonChoice(timed, choose(0))).toBeNull();
    expect(chart).toEqual(chartFor(timed));
  });
});

describe("a Moon aspect that depends on the degree", () => {
  const birth = born("1987-08-14");
  const plain = chartFor(birth);
  const selected = chartFor(birth, { sign: 1, date: birth.date, tz: birth.tz });
  const arc = moonArc(selected);
  const length = norm360(arc.to - arc.from);
  const middle = norm360(arc.from + length / 2);
  const orbs = (o: number): Orbs => ({ conjunction: o, opposition: o, square: o, trine: o, sextile: o });

  it("enters only when it holds throughout the narrowed interval", () => {
    // A point in the middle of the chosen sign's stretch, with an orb that just covers that stretch.
    const wide = orbs(length / 2 + 0.25);
    const held = moonAspectAcross(selected, middle, wide);
    expect(held).toMatchObject({ name: "conjunction", basis: "selected" });
    expect(held!.minOrb).toBe(0); // it is exact somewhere in the interval: no single orb is claimed
    expect(held!.maxOrb).toBeCloseTo(length / 2, 5);
    expect(CONDITIONAL_ASPECT_LABEL).toBe("Conditional On The Selected Moon Sign");
    // Without the choice the Moon could be anywhere in the whole day, and the same aspect does not hold throughout.
    expect(moonAspectAcross(plain, middle, wide)).toBeNull();
    // The same test through a square.
    expect(moonAspectAcross(selected, norm360(middle + 90), wide)).toMatchObject({ name: "square", basis: "selected" });
    expect(moonAspectAcross(plain, norm360(middle + 90), wide)).toBeNull();
  });

  it("is left out when it only holds for part of the interval, however close it is at the midpoint", () => {
    // Exact at the midpoint of the interval, within 1°: true for some possible birth times, not for all.
    expect(moonAspectAcross(selected, middle, orbs(1))).toBeNull();
    expect(moonAspectAcross(selected, norm360(middle + 180), orbs(length / 2 - 0.25))).toBeNull();
    // Within orb at both ends but through different aspects is not one aspect either.
    expect(aspectAcross({ from: 0, to: 30 }, 60, { conjunction: 0, opposition: 0, square: 2, trine: 0, sextile: 2 })).toBeNull();
  });

  it("is exact with a birth time and whole-day on a one-sign day", () => {
    const timed = chartFor(born("1987-08-14", "09:00"));
    const lon = timed.bodies.moon.lon;
    expect(moonAspectAcross(timed, norm360(lon + 121), orbs(3))).toMatchObject({ name: "trine", basis: "exact" });
    const oneSign = chartFor(born("1992-04-05"));
    const day = moonArc(oneSign);
    const span = norm360(day.to - day.from);
    expect(moonAspectAcross(oneSign, norm360(day.from + span / 2), orbs(span / 2 + 0.25))).toMatchObject({ name: "conjunction", basis: "whole-day" });
    expect(moonAspectAcross(oneSign, norm360(day.from + span / 2), orbs(3))).toBeNull();
  });

  it("holds between two uncertain Moons only across both intervals", () => {
    const a = { from: 100, to: 106 }, b = { from: 190, to: 194 };
    expect(aspectAcross(a, b, orbs(10))).toMatchObject({ name: "square" });
    expect(aspectAcross(a, b, orbs(5))).toBeNull(); // 100 against 194 is 4° past a square, 106 against 190 is 6° short
  });
});
