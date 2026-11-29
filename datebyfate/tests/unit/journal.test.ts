import { describe, expect, it } from "vitest";
import { JOURNAL_KINDS, KIND_GROUPS, KIND_LABEL, coincidences, derivedId, factorOf, inForce, isPastDate, journalFromForm, journalSchema, mergeEntries, type DayEvent } from "@/lib/journal";
import { chartFor } from "@/lib/server/charts";
import { chartOnDates } from "@/lib/server/journal";
import { timelineFor } from "@/lib/server/timeline";

const ok = { date: "2020-02-29", kind: "met", title: "Met at Ana's party" };
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

describe("the entry schema", () => {
  it("accepts a plain entry and tidies the optional fields", () => {
    const r = journalSchema.parse({ ...ok, title: "  Met at Ana's party ", note: "   ", personId: "" });
    expect(r).toEqual({ ...ok, note: null, personId: null });
    expect(journalSchema.parse({ ...ok, note: " It rained. ", personId: "p_abc" })).toMatchObject({ note: "It rained.", personId: "p_abc" });
  });

  it("rejects dates that are not real dates", () => {
    for (const date of ["", "2020-02-30", "2021-02-29", "2020-13-01", "20-01-01", "2020-1-5", "01/02/2020", "2020-01-01T00:00", "1899-12-31"])
      expect(journalSchema.safeParse({ ...ok, date }).success, date).toBe(false);
  });

  it("rejects the future and allows today, wherever the member is", () => {
    const now = Date.parse("2026-06-10T10:30:00Z");
    expect(isPastDate("2026-06-10", now)).toBe(true);
    expect(isPastDate("2026-06-09", now)).toBe(true);
    // 10:30 UTC is already the 11th in Auckland and Kiritimati.
    expect(isPastDate("2026-06-11", now)).toBe(true);
    expect(isPastDate("2026-06-12", now)).toBe(false);
    // At 09:00 UTC nowhere has reached the next day but UTC+14 has not either: 23:00 there.
    expect(isPastDate("2026-06-11", Date.parse("2026-06-10T09:00:00Z"))).toBe(false);
    expect(journalSchema.safeParse({ ...ok, date: iso(Date.now() + 3 * 86_400_000) }).success).toBe(false);
    expect(journalSchema.safeParse({ ...ok, date: iso(Date.now() - 86_400_000) }).success).toBe(true);
  });

  it("holds the title to 80 characters and the note to 1000", () => {
    expect(journalSchema.safeParse({ ...ok, title: "x".repeat(80) }).success).toBe(true);
    expect(journalSchema.safeParse({ ...ok, title: "x".repeat(81) }).success).toBe(false);
    expect(journalSchema.safeParse({ ...ok, title: "   " }).success).toBe(false);
    expect(journalSchema.safeParse({ ...ok, note: "x".repeat(1000) }).success).toBe(true);
    expect(journalSchema.safeParse({ ...ok, note: "x".repeat(1001) }).success).toBe(false);
  });

  it("knows the thirteen kinds, each with a Title Case label, and no others", () => {
    expect(JOURNAL_KINDS).toHaveLength(13);
    for (const k of JOURNAL_KINDS) {
      expect(journalSchema.safeParse({ ...ok, kind: k }).success).toBe(true);
      expect(KIND_LABEL[k]).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)*$/);
    }
    expect(journalSchema.safeParse({ ...ok, kind: "divorced" }).success).toBe(false);
    for (const g of KIND_GROUPS) expect(g.title).not.toMatch(/(^|[\s\-/(])[a-z]/);
  });

  it("reads the form", () => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ date: "2019-05-04", kind: "moved-in", title: "Moved into the flat", note: "", personId: "p_1" })) form.set(k, v);
    const r = journalFromForm(form);
    expect(r.success && r.data).toEqual({ date: "2019-05-04", kind: "moved-in", title: "Moved into the flat", note: null, personId: "p_1" });
    expect(journalFromForm(new FormData()).success).toBe(false);
  });
});

describe("stored entries with the dates on People records", () => {
  const people = [
    { id: "p_me", kind: "self", name: "Me", metDate: "2001-01-01" },
    { id: "p_sam", kind: "ex", name: "Sam", metDate: "2015-03-01", startDate: "2015-04-10", endDate: "2018-09-30" },
    { id: "p_kit", kind: "match", name: "Kit", metDate: "2024-06-02", startDate: null },
  ];
  const stored = [
    { id: "j_1", date: "2015-04-10", kind: "began" as const, title: "First proper date", personId: "p_sam" },
    { id: "j_2", date: "2018-09-30", kind: "fight" as const, title: "The argument" },
    { id: "j_3", date: "2026-01-05", kind: "good" as const, title: "A good winter" },
  ];
  const merged = mergeEntries(stored, people);

  it("adds each People date once, as a read-only entry about that person", () => {
    const derived = merged.filter((e) => e.derived);
    expect(derived.map((e) => [e.id, e.date, e.kind, e.title, e.personId])).toEqual([
      [derivedId("p_kit", "met"), "2024-06-02", "met", "Met Kit", "p_kit"],
      [derivedId("p_sam", "ended"), "2018-09-30", "ended", "Ended With Sam", "p_sam"],
      [derivedId("p_sam", "met"), "2015-03-01", "met", "Met Sam", "p_sam"],
    ]);
    expect(merged.filter((e) => !e.derived).map((e) => e.id).sort()).toEqual(["j_1", "j_2", "j_3"]);
  });

  it("does not repeat a stored entry of the same kind on the same date", () => {
    // Sam's start date is already written up as j_1; the fight on the day it ended is a different kind, so both show.
    expect(merged.filter((e) => e.date === "2015-04-10").map((e) => e.id)).toEqual(["j_1"]);
    expect(merged.filter((e) => e.date === "2018-09-30").map((e) => e.id)).toEqual(["j_2", derivedId("p_sam", "ended")]);
  });

  it("leaves out the member's own record and sorts newest first", () => {
    expect(merged.some((e) => e.personId === "p_me")).toBe(false);
    expect(merged.map((e) => e.date)).toEqual([...merged.map((e) => e.date)].sort().reverse());
    expect(mergeEntries([], [])).toEqual([]);
  });

  it("gives two people who share a date and kind one entry", () => {
    const twins = mergeEntries([], [{ id: "a", kind: "ex", name: "A", metDate: "2010-01-01" }, { id: "b", kind: "ex", name: "B", metDate: "2010-01-01" }]);
    expect(twins).toHaveLength(1);
  });
});

describe("the chart of a day", () => {
  const ev = (id: string, from: string, to: string, more: Partial<DayEvent> = {}): DayEvent => ({ id, technique: "transit", title: id, from: new Date(from), to: new Date(to), mover: "jupiter", target: "venus", aspect: "trine", romance: 0, ...more });

  it("keeps the events running at any time that day", () => {
    const events = [
      ev("before", "2020-01-01T00:00:00Z", "2020-03-09T23:59:59Z"),
      ev("ends-that-day", "2020-01-01T00:00:00Z", "2020-03-10T00:00:00Z"),
      ev("across", "2020-02-01T00:00:00Z", "2020-04-01T00:00:00Z"),
      ev("starts-that-day", "2020-03-10T23:00:00Z", "2020-05-01T00:00:00Z"),
      ev("after", "2020-03-11T00:00:00Z", "2020-05-01T00:00:00Z"),
      ev("moment", "2020-03-10T12:00:00Z", "2020-03-10T12:00:00Z"),
    ];
    expect(inForce(events, "2020-03-10").map((e) => e.id).sort()).toEqual(["across", "ends-that-day", "moment", "starts-that-day"]);
  });

  it("puts romance factors first", () => {
    const span = ["2020-01-01T00:00:00Z", "2020-12-31T00:00:00Z"] as const;
    const events = [ev("plain", ...span), ev("strong", ...span, { romance: 2, technique: "solar-arc" }), ev("some", ...span, { romance: 1 })];
    expect(inForce(events, "2020-06-01").map((e) => e.id)).toEqual(["strong", "some", "plain"]);
  });

  it("names a factor by moving planet and technique, with the house for a planet in a house", () => {
    expect(factorOf({ technique: "transit", mover: "jupiter", target: "venus", aspect: "trine" })).toBe("Transit Jupiter");
    expect(factorOf({ technique: "solar-arc", mover: "venus", target: "sun", aspect: "square" })).toBe("Solar Arc Venus");
    expect(factorOf({ technique: "solar-arc", mover: "dsc", target: "venus", aspect: "conjunction" })).toBe("Solar Arc Descendant");
    expect(factorOf({ technique: "progression", mover: "moon", target: "house-7", aspect: "house" })).toBe("Progressed Moon In The 7th House");
    expect(factorOf({ technique: "transit", mover: "saturn", target: "house-5", aspect: "house" })).toBe("Transit Saturn In The 5th House");
    expect(factorOf({ technique: "progression", mover: "venus", target: "Leo", aspect: "ingress" })).toBe("Progressed Venus");
  });

  it("reads each date from the timeline of its year", () => {
    const chart = chartFor({ date: "1990-06-15", time: "14:30", place: "London", lat: 51.5074, lon: -0.1278, tz: "Europe/London" });
    const dates = ["2019-03-14", "2019-11-02", "2022-07-01", "1985-01-01"];
    const days = chartOnDates(chart, dates);
    // Before the birth: no reading.
    expect([...days.keys()].sort()).toEqual(["2019-03-14", "2019-11-02", "2022-07-01"]);
    for (const year of [2019, 2022]) {
      const { events } = timelineFor(chart, Date.parse(chart.utc), { from: new Date(Date.UTC(year, 0, 1)), months: 12 });
      for (const d of dates.filter((x) => x.startsWith(String(year)))) {
        const day = days.get(d)!;
        expect(day.map((e) => e.id)).toEqual(inForce(events, d).map((e) => e.id));
        expect(day.length).toBeGreaterThan(0);
        const at = Date.parse(d + "T12:00:00Z");
        for (const e of day) expect(e.from.getTime() <= at + 43_200_000 && e.to.getTime() >= at - 43_200_000).toBe(true);
        expect(new Set(day.map((e) => e.technique)).size).toBeGreaterThan(1);
      }
    }
  });
});

describe("what coincided", () => {
  const J = "Transit Jupiter", V = "Solar Arc Venus", M = "Progressed Moon In The 7th House", S = "Transit Saturn";

  it("counts, for each kind of event, the dates each factor was in force on", () => {
    const out = coincidences([
      { kind: "met", factors: [J, V, M] },
      { kind: "began", factors: [J, M] },
      { kind: "met", factors: [J, S] },
      { kind: "reunion", factors: [V, M] },
      { kind: "ended", factors: [S, J] },
      { kind: "fight", factors: [S] },
      { kind: "break", factors: [S, V] },
      { kind: "other", factors: [J, S] },
    ]);
    expect(out.map((c) => [c.group.id, c.total])).toEqual([["beginnings", 4], ["endings", 3]]);
    // Most frequent first, ties by name; Saturn was there once, so it is not listed.
    expect(out[0]!.factors).toEqual([{ factor: M, count: 3 }, { factor: J, count: 3 }, { factor: V, count: 2 }]);
    expect(out[1]!.factors).toEqual([{ factor: S, count: 3 }]);
    expect(`${out[0]!.factors[0]!.count} of ${out[0]!.total} ${out[0]!.group.noun}`).toBe("3 of 4 beginnings");
  });

  it("counts a factor once for an entry, however many of its events were running", () => {
    const [c] = coincidences([{ kind: "good", factors: [J, J, J] }, { kind: "good", factors: [J] }]);
    expect(c!.factors).toEqual([{ factor: J, count: 2 }]);
  });

  it("says nothing about a kind with one entry, and lists nothing that did not repeat", () => {
    expect(coincidences([{ kind: "met", factors: [J] }, { kind: "ended", factors: [J] }, { kind: "hard", factors: [J] }])).toEqual([]);
    const [c] = coincidences([{ kind: "married", factors: [J] }, { kind: "engaged", factors: [S] }]);
    expect(c).toMatchObject({ total: 2, factors: [] });
    expect(coincidences([])).toEqual([]);
  });

  it("puts every kind but Other in exactly one group", () => {
    for (const k of JOURNAL_KINDS) expect(KIND_GROUPS.filter((g) => g.kinds.includes(k)).length, k).toBe(k === "other" ? 0 : 1);
  });
});
