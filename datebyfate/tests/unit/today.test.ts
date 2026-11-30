import { describe, expect, it } from "vitest";
import { MOON_PHASES, moonPhase } from "@/lib/astro/moon";
import type { Scores } from "@/lib/reading/scores";
import { bodiesAt } from "@/lib/server/swiss";
import type { Window } from "@/lib/server/timing";
import { addDays, averages, choosePartner, compareNotes, extremes, nextRomance, nextShared, scoreRow, sortRows, thisWeek, type ScoreRow } from "@/lib/server/today";

describe("moon phase", () => {
  it("names the four turning points from constructed longitudes", () => {
    expect(moonPhase(100, 100).name).toBe("New Moon");
    expect(moonPhase(100, 190).name).toBe("First Quarter");
    expect(moonPhase(100, 280).name).toBe("Full Moon");
    expect(moonPhase(100, 10).name).toBe("Last Quarter");
  });

  it("measures the Moon's lead over the Sun across 0° Aries", () => {
    expect(moonPhase(350, 20).elongation).toBeCloseTo(30);
    expect(moonPhase(20, 350).elongation).toBeCloseTo(330);
    expect(moonPhase(-10, 380).elongation).toBeCloseTo(30);
  });

  it("gives the lit share of the disc", () => {
    expect(moonPhase(0, 0).percent).toBe(0);
    expect(moonPhase(0, 90).percent).toBe(50);
    expect(moonPhase(0, 180).percent).toBe(100);
    expect(moonPhase(0, 270).percent).toBe(50);
    expect(moonPhase(0, 60).fraction).toBeCloseTo(0.25);
    expect(moonPhase(0, 120).fraction).toBeCloseTo(0.75);
    // The same distance either side of full is lit the same.
    expect(moonPhase(0, 135).fraction).toBeCloseTo(moonPhase(0, 225).fraction);
  });

  it("is waxing before full and waning after", () => {
    expect(moonPhase(0, 1).waxing).toBe(true);
    expect(moonPhase(0, 179).waxing).toBe(true);
    expect(moonPhase(0, 181).waxing).toBe(false);
    expect(moonPhase(0, 359).waxing).toBe(false);
  });

  it("gives each of the eight phases 45°, centred on its moment", () => {
    expect(Array.from({ length: 8 }, (_, i) => moonPhase(0, i * 45).name)).toEqual(MOON_PHASES);
    expect(moonPhase(0, 22).name).toBe("New Moon");
    expect(moonPhase(0, 23).name).toBe("Waxing Crescent");
    expect(moonPhase(0, 338).name).toBe("New Moon");
    expect(moonPhase(0, 337).name).toBe("Waning Crescent");
    expect(moonPhase(0, 157).name).toBe("Waxing Gibbous");
    expect(moonPhase(0, 203).name).toBe("Waning Gibbous");
  });

  it("agrees with the sky on known dates", () => {
    const at = (iso: string) => {
      const sky = bodiesAt(Date.parse(iso), ["sun", "moon"]);
      return moonPhase(sky.sun.lon, sky.moon.lon);
    };
    // Total lunar eclipse of 14 March 2025 (full); total solar eclipse of 8 April 2024 (new).
    expect(at("2025-03-14T06:55:00Z").name).toBe("Full Moon");
    expect(at("2025-03-14T06:55:00Z").percent).toBe(100);
    expect(at("2024-04-08T18:21:00Z").name).toBe("New Moon");
    expect(at("2024-04-08T18:21:00Z").percent).toBe(0);
    expect(at("2024-04-15T19:13:00Z").name).toBe("First Quarter");
    expect(at("2024-04-12T12:00:00Z").waxing).toBe(true);
    expect(at("2024-04-28T12:00:00Z").waxing).toBe(false);
  });
});

describe("choosing the partner", () => {
  const p = (id: string, status: "current" | "new" | null, startDate: string | null = null, kind: "match" | "ex" = "match") => ({ id, kind, status, startDate });

  it("takes the current partner over anyone new", () => {
    expect(choosePartner([p("a", "new"), p("b", "current"), p("c", "new")])).toEqual({ person: p("b", "current"), status: "current" });
  });

  it("with several current partners takes the one that started most recently", () => {
    expect(choosePartner([p("a", "current", "2024-05-01"), p("b", "current", "2019-01-01")])!.person.id).toBe("a");
    expect(choosePartner([p("a", "current", "2019-01-01"), p("b", "current", "2024-05-01")])!.person.id).toBe("b");
    // No dates: the one added last.
    expect(choosePartner([p("a", "current"), p("b", "current")])!.person.id).toBe("b");
    // The day you met and the year stand in for a missing start date.
    expect(choosePartner([{ ...p("a", "current"), metDate: "2025-02-02" }, { ...p("b", "current"), startYear: 2023 }])!.person.id).toBe("a");
  });

  it("falls back to the newest person saved as someone new", () => {
    expect(choosePartner([p("a", "new"), p("b", null), p("x", "current", null, "ex")])).toEqual({ person: p("b", null), status: "new" });
  });

  it("finds nobody among past partners", () => {
    expect(choosePartner([p("x", "current", "2020-01-01", "ex"), p("y", null, null, "ex")])).toBeNull();
    expect(choosePartner([])).toBeNull();
  });
});

describe("this week in your chart", () => {
  const today = "2026-11-29";
  const w = (basis: string, over: Partial<Window>): Window => ({ planet: "saturn", title: "A Reality Check", theme: "", body: "", touches: "square your Mars", trap: "", basis, start: "2026-11-01", end: "2027-01-15", peak: "2026-12-20", passes: [], active: true, ongoing: false, major: false, ...over });

  it("adds days across a month end", () => {
    expect(addDays(today, 10)).toBe("2026-12-09");
    expect(addDays(today, -3)).toBe("2026-11-26");
  });

  it("keeps what is exact or at its closest in these days, soonest first", () => {
    const items = thisWeek(
      [
        w("far", { passes: [{ date: "2026-12-20", retrograde: false }] }),
        w("exact-soon", { passes: [{ date: "2026-12-05", retrograde: true }], peak: "2026-12-05" }),
        w("closest", { peak: "2026-12-01" }),
        w("fading", { start: "2026-11-19", peak: "2026-11-19" }),
        w("not-yet", { start: "2026-12-03", peak: "2026-12-06" }),
        w("just-exact", { passes: [{ date: "2026-11-27", retrograde: false }], peak: "2026-11-27" }),
        w("over", { start: "2026-11-19", end: "2026-11-28", peak: "2026-11-27" }),
      ],
      today,
    );
    expect(items.map((i) => [i.window.basis, i.kind, i.date])).toEqual([["just-exact", "exact", "2026-11-27"], ["closest", "peak", "2026-12-01"], ["exact-soon", "exact", "2026-12-05"]]);
    expect(items[2]!.retrograde).toBe(true);
  });

  it("shows at most four, an exact pass and a major period first on the same day", () => {
    const same = [w("a", { peak: today }), w("b", { peak: today, major: true }), w("c", { passes: [{ date: today, retrograde: false }] }), w("d", { peak: "2026-12-02" }), w("e", { peak: "2026-12-03" })];
    expect(thisWeek(same, today).map((i) => i.window.basis)).toEqual(["c", "b", "a", "d"]);
    expect(thisWeek(same, today, 10, 2)).toHaveLength(2);
  });
});

describe("romance windows", () => {
  const months = (strengths: (0 | 2 | 3)[]) => strengths.map((strength, i) => ({ start: new Date(Date.UTC(2026, 10 + i, 1)), strength }));
  const key = (d: Date) => d.toISOString().slice(0, 7);

  it("finds the next run of window months and whether it is ideal", () => {
    const next = nextRomance(months([0, 0, 2, 3, 2, 0, 3]))!;
    expect([next.open, key(next.from), key(next.to), next.strength, next.beyond]).toEqual([false, "2027-01", "2027-03", 3, false]);
    expect(nextRomance(months([0, 2, 0]))!.strength).toBe(2);
  });

  it("says when one is open now, and when it runs past the range", () => {
    const open = nextRomance(months([2, 2, 0, 3]))!;
    expect([open.open, key(open.from), key(open.to), open.strength]).toEqual([true, "2026-11", "2026-12", 2]);
    expect(nextRomance(months([0, 2, 2]))!.beyond).toBe(true);
    expect(nextRomance(months([0, 0, 0]))).toBeNull();
    expect(nextRomance([])).toBeNull();
  });

  it("finds the next months two people both have a window", () => {
    const a = months([2, 0, 2, 2, 2, 0]), b = months([0, 2, 0, 3, 2, 2]);
    const s = nextShared(a, b)!;
    expect([s.open, key(s.from), key(s.to)]).toEqual([false, "2027-02", "2027-03"]);
    expect(nextShared(months([2, 0]), months([3, 0]))!.open).toBe(true);
    expect(nextShared(months([2, 0]), months([0, 2]))).toBeNull();
  });
});

describe("everyone compared", () => {
  const row = (id: string, status: ScoreRow["status"], overall: number, areas: (number | null)[]): ScoreRow => ({ id, name: id, status, overall, areas: { identity: areas[0]!, emotional: areas[1]!, love: areas[2]!, intellectual: areas[3]!, physical: areas[4]!, lasting: areas[5]! } });
  const rows = [
    row("Ana", "past", 50, [40, 50, 60, 70, 80, 30]),
    row("Ben", "past", 60, [50, 60, 60, 50, 90, 20]),
    row("Cy", "past", 55, [60, 55, 45, null, 85, 40]),
    row("Dee", "current", 70, [80, 75, 60, 65, 60, 75]),
    row("Eli", "new", 45, [30, 55, 60, 40, 50, 20]),
  ];
  const past = rows.filter((r) => r.status === "past");

  it("turns scores into a row, leaving out an area with nothing to weigh", () => {
    const area = (id: string, score: number, computed = true) => ({ id, title: id, about: "", score, band: "", computed, factors: [] });
    // A card with no contacts still has a score (its starting point); only a card that could not be computed is left out.
    const scores = { overall: 58, band: "Mixed", notes: [], areas: [area("identity", 61), area("emotional", 50, false), area("love", 70), area("intellectual", 44), area("physical", 66), area("lasting", 20)] } as unknown as Scores;
    expect(scoreRow({ id: "1", name: "Sam", kind: "ex", status: "current" }, scores)).toEqual({ id: "1", name: "Sam", status: "past", overall: 58, areas: { identity: 61, emotional: null, love: 70, intellectual: 44, physical: 66, lasting: 20 } });
  });

  it("averages each column, skipping what is missing", () => {
    expect(averages(past)).toEqual({ count: 3, overall: 55, areas: { identity: 50, emotional: 55, love: 55, intellectual: 60, physical: 85, lasting: 30 } });
    expect(averages([])).toBeNull();
  });

  it("marks the highest and lowest of a column, unless there is nothing to tell apart", () => {
    const marks = extremes(rows);
    expect(marks.overall).toEqual({ max: 70, min: 45 });
    expect(marks.intellectual).toEqual({ max: 70, min: 40 });
    expect(extremes([rows[0]!]).overall).toBeNull();
    expect(extremes([rows[0]!, { ...rows[1]!, overall: 50 }]).overall).toBeNull();
  });

  it("sorts by any column, numbers highest first and missing values last", () => {
    expect(sortRows(rows, "overall").map((r) => r.id)).toEqual(["Dee", "Ben", "Cy", "Ana", "Eli"]);
    expect(sortRows(rows, "overall", true).map((r) => r.id)).toEqual(["Eli", "Ana", "Cy", "Ben", "Dee"]);
    expect(sortRows(rows, "intellectual").map((r) => r.id)).toEqual(["Ana", "Dee", "Ben", "Eli", "Cy"]);
    expect(sortRows(rows, "intellectual", true).map((r) => r.id)).toEqual(["Eli", "Ben", "Dee", "Ana", "Cy"]);
    expect(sortRows(rows, "name", false).map((r) => r.id)).toEqual(["Eli", "Dee", "Cy", "Ben", "Ana"]);
    expect(sortRows(rows, "status").map((r) => r.id)).toEqual(["Dee", "Eli", "Ben", "Cy", "Ana"]);
    expect(rows[0]!.id).toBe("Ana"); // the input is left as it was
  });

  it("says what repeats across past partners and where the current partner differs", () => {
    expect(compareNotes(rows, { partnerId: "Dee", areas: true })).toEqual([
      "Across your 3 past partners, Chemistry is highest on average (85) and Commitment & Stability is lowest (30).",
      "Chemistry was the highest of the six areas with 3 of the 3, and Commitment & Stability was the lowest of the six areas with 3 of the 3.",
      "Dee’s overall score is 70, 15 points above the average of your 3 past partners (55).",
      "The widest gap is in Commitment & Stability: 75 with Dee against 30, 45 higher.",
    ]);
  });

  it("speaks only of the overall score to members who cannot see the areas", () => {
    expect(compareNotes(rows, { partnerId: "Dee", areas: false })).toEqual(["Dee’s overall score is 70, 15 points above the average of your 3 past partners (55)."]);
  });

  it("says so when there is too little to compare", () => {
    expect(compareNotes([rows[3]!], { partnerId: "Dee", areas: true })).toEqual(["No past partners are saved yet, so there is nothing to read the others against."]);
    const one = compareNotes([rows[0]!, rows[3]!], { partnerId: "Dee", areas: true });
    expect(one[0]).toMatch(/^With one past partner/);
    expect(one[1]).toBe("Dee’s overall score is 70, 20 points above Ana (50).");
    expect(one).toHaveLength(3);
    const nobody = compareNotes(past, { partnerId: null, areas: true });
    expect(nobody).toHaveLength(3);
    expect(nobody[2]).toBe("Nobody current or new is saved, so the table shows your past only. Add someone to read them against these 3.");
  });
});
