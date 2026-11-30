import { describe, expect, it } from "vitest";
import { buildCalendar, escapeText, foldLine } from "@/lib/ics";
import { alertEmail, alertsFor, calendarEvents } from "@/lib/server/alerts";
import type { RomanceWindow, Timeline, TimelineEvent } from "@/lib/server/timeline";

const utc = (y: number, m: number, d: number, h = 0) => new Date(Date.UTC(y, m - 1, d, h));

const event = (over: Partial<TimelineEvent>): TimelineEvent => ({
  id: "transit:jupiter:trine:venus:2027-02-20",
  technique: "transit",
  title: "Jupiter Trine Your Venus",
  from: utc(2027, 2, 20),
  to: utc(2027, 4, 10),
  exact: [],
  mover: "jupiter",
  target: "venus",
  aspect: "trine",
  romance: 2,
  body: "Jupiter opens a door in love.",
  weak: false,
  openStart: false,
  openEnd: false,
  ...over,
});
const window = (from: Date, to: Date, strength: 2 | 3, factors: TimelineEvent[] = []): RomanceWindow => ({ from, to, strength, techniques: ["transit", "progression"], factors, summary: strength === 3 ? "An ideal period." : "A good period." });
const timeline = (windows: RomanceWindow[], events: TimelineEvent[]): Pick<Timeline, "windows" | "events" | "from"> => ({ from: utc(2027, 1, 1), windows, events });

// The week looked at: from 25 February up to, but not including, 4 March 2027.
const span = { from: utc(2027, 2, 25), to: utc(2027, 3, 4) };

describe("alertsFor", () => {
  it("announces a window whose first month starts in the span, and no other", () => {
    const opening = window(utc(2027, 3, 1), new Date(Date.UTC(2027, 5, 1) - 1), 3);
    const underWay = window(utc(2027, 2, 1), new Date(Date.UTC(2027, 2, 1) - 1), 2);
    const later = window(utc(2027, 7, 1), new Date(Date.UTC(2027, 7, 1) - 1), 2);
    const alerts = alertsFor(timeline([underWay, opening, later], []), span);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ kind: "window", title: "Romance Window Opens (Ideal)", when: utc(2027, 3, 1) });
    expect(alerts[0]!.body).toBe("Mar 1, 2027 to May 31, 2027. An ideal period.");
    expect(alertsFor(timeline([window(utc(2027, 3, 1), utc(2027, 3, 31), 2)], []), span)[0]!.title).toBe("Romance Window Opens (Good)");
  });

  it("does not call a window in the first month of the timeline an opening", () => {
    const w = window(utc(2027, 3, 1), utc(2027, 3, 31), 2);
    expect(alertsFor({ from: utc(2027, 3, 1), windows: [w], events: [] }, span)).toEqual([]);
    expect(alertsFor({ from: utc(2027, 2, 1), windows: [w], events: [] }, span)).toHaveLength(1);
    expect(alertsFor({ windows: [w], events: [] }, span)).toHaveLength(1);
  });

  it("includes the start of the span and leaves out its end", () => {
    const at = (when: Date) => alertsFor(timeline([], [event({ exact: [when] })]), span);
    expect(at(span.from)).toHaveLength(1);
    expect(at(new Date(span.from.getTime() - 1))).toHaveLength(0);
    expect(at(new Date(span.to.getTime() - 1))).toHaveLength(1);
    expect(at(span.to)).toHaveLength(0);
    // A window opening exactly at either edge follows the same rule.
    const w = window(utc(2027, 3, 1), utc(2027, 3, 31), 2);
    expect(alertsFor(timeline([w], []), { from: utc(2027, 3, 1), to: utc(2027, 3, 8) })).toHaveLength(1);
    expect(alertsFor(timeline([w], []), { from: utc(2027, 2, 22), to: utc(2027, 3, 1) })).toHaveLength(0);
  });

  it("covers consecutive spans without sending anything twice or dropping anything", () => {
    const t = timeline([window(utc(2027, 3, 1), utc(2027, 3, 31), 2)], [event({ exact: [utc(2027, 2, 26), utc(2027, 3, 4), utc(2027, 3, 9, 12)] })]);
    const first = alertsFor(t, span);
    const second = alertsFor(t, { from: span.to, to: utc(2027, 3, 11) });
    expect(first.map((a) => a.when)).toEqual([utc(2027, 2, 26), utc(2027, 3, 1)]);
    expect(second.map((a) => a.when)).toEqual([utc(2027, 3, 4), utc(2027, 3, 9, 12)]);
  });

  it("announces transits that count toward romance or touch the Sun, Moon or Ascendant axis", () => {
    const exact = [utc(2027, 2, 27)];
    const events = [
      event({ exact }),
      event({ title: "Saturn Square Your Sun", mover: "saturn", target: "sun", aspect: "square", romance: 0, exact, body: "Saturn tests." }),
      event({ title: "Pluto Opposite Your Moon", mover: "pluto", target: "moon", aspect: "opposition", romance: 0, exact }),
      event({ title: "Uranus Conjunct Your Descendant", mover: "uranus", target: "dsc", aspect: "conjunction", romance: 1, exact }),
      event({ title: "Neptune Square Your Ascendant", mover: "neptune", target: "asc", aspect: "square", romance: 0, exact }),
      // Left out: not a romance factor and not to the Sun, Moon or axis; not a transit; not exact in the span.
      event({ title: "Saturn Square Your Mars", mover: "saturn", target: "mars", aspect: "square", romance: 0, exact }),
      event({ title: "Progressed Venus Trine Your Sun", technique: "progression", mover: "venus", target: "sun", exact }),
      event({ title: "Solar Arc Venus Conjunct Your Sun", technique: "solar-arc", mover: "venus", target: "sun", aspect: "conjunction", exact }),
      event({ title: "Jupiter In Your 7th House", target: "house-7", aspect: "house", exact: [] }),
      event({ title: "Jupiter Sextile Your Venus", aspect: "sextile", exact: [utc(2027, 4, 2)] }),
    ];
    const alerts = alertsFor(timeline([], events), span);
    expect(alerts.map((a) => a.title)).toEqual(["Jupiter Trine Your Venus Is Exact", "Neptune Square Your Ascendant Is Exact", "Pluto Opposite Your Moon Is Exact", "Saturn Square Your Sun Is Exact", "Uranus Conjunct Your Descendant Is Exact"]);
    expect(alerts.every((a) => a.kind === "transit" && a.when.getTime() === exact[0]!.getTime())).toBe(true);
    expect(alerts.find((a) => a.title.startsWith("Saturn"))!.body).toBe("Saturn tests.");
  });

  it("returns alerts in date order, a window first on its day", () => {
    const t = timeline([window(utc(2027, 3, 1), utc(2027, 3, 31), 3)], [event({ exact: [utc(2027, 3, 1)] }), event({ title: "Saturn Square Your Sun", target: "sun", romance: 0, exact: [utc(2027, 2, 25, 6)] })]);
    expect(alertsFor(t, span).map((a) => a.kind)).toEqual(["transit", "window", "transit"]);
  });
});

describe("alertEmail", () => {
  const alerts = alertsFor(timeline([window(utc(2027, 3, 1), utc(2027, 3, 31), 3)], [event({ exact: [utc(2027, 2, 27)] })]), span);
  const titleCased = (text: string) => !/(^|[\s(:])[a-z]/.test(text);

  it("writes the subject and each item heading in Title Case", () => {
    const { subject, body } = alertEmail("Sam", alerts);
    expect(subject).toBe("Your Week Ahead: A Romance Window Opens");
    expect(body).toContain("Feb 27, 2027: Jupiter Trine Your Venus Is Exact\nJupiter opens a door in love.");
    expect(body).toContain("Mar 1, 2027: Romance Window Opens (Ideal)\n");
    for (const a of alerts) expect(titleCased(a.title)).toBe(true);
    const one = alertEmail("Sam", alerts.filter((a) => a.kind === "transit")).subject;
    expect(one).toBe("Your Week Ahead: Jupiter Trine Your Venus Is Exact");
    const two = alertEmail("Sam", [...alerts, ...alerts].filter((a) => a.kind === "transit")).subject;
    expect(two).toBe("Your Week Ahead: 2 Transits Go Exact");
    for (const s of [subject, one, two]) expect(titleCased(s)).toBe(true);
  });

  it("says that nothing is predicted, and how to turn the emails off", () => {
    const { body } = alertEmail("Sam", alerts);
    expect(body).toContain("Nothing here predicts an event.");
    expect(body).toMatch(/turn off Email Alerts on your account page: https?:\/\/\S+\/app\/account$/);
  });
});

describe("iCalendar text", () => {
  it("escapes backslashes, semicolons, commas and line breaks", () => {
    expect(escapeText("a\\b; c, d\ne\r\nf")).toBe("a\\\\b\\; c\\, d\\ne\\nf");
  });

  it("folds at 75 octets without splitting a character", () => {
    expect(foldLine("x".repeat(75))).toBe("x".repeat(75));
    const folded = foldLine("DESCRIPTION:" + "é’ab".repeat(60));
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(3);
    for (const [i, line] of lines.entries()) {
      expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
      if (i) expect(line.startsWith(" ")).toBe(true);
      expect(line).not.toContain("�");
    }
    // Unfolding gives the line back.
    expect(folded.replace(/\r\n /g, "")).toBe("DESCRIPTION:" + "é’ab".repeat(60));
  });

  const text = buildCalendar({
    name: "DateByFate",
    now: utc(2027, 2, 25, 8),
    events: [
      { uid: "window:2027-03:p_1@datebyfate", start: utc(2027, 3, 1), end: new Date(Date.UTC(2027, 5, 1) - 1), summary: "Romance Window (Ideal)", description: "An ideal period: one, two; three.\n\nJupiter Trine Your Venus. " + "It opens a door. ".repeat(12) },
      { uid: "transit:jupiter:trine:venus:2027-12-31:p_1@datebyfate", start: utc(2027, 12, 31, 23), summary: "Jupiter Trine Your Venus (Exact)" },
    ],
  });
  const unfolded = text.replace(/\r\n /g, "").split("\r\n");

  it("ends every line with CRLF and keeps every line within 75 octets", () => {
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    for (const line of text.split("\r\n")) expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
  });

  it("has the required calendar and event properties", () => {
    expect(unfolded.slice(0, 3)).toEqual(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DateByFate//Calendar Export//EN"]);
    expect(unfolded.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(2);
    expect(unfolded.filter((l) => l === "END:VEVENT")).toHaveLength(2);
    expect(unfolded.filter((l) => l === "DTSTAMP:20270225T080000Z")).toHaveLength(2);
    expect(unfolded).toContain("UID:window:2027-03:p_1@datebyfate");
    expect(unfolded).toContain("SUMMARY:Romance Window (Ideal)");
    expect(unfolded.find((l) => l.startsWith("DESCRIPTION:"))).toMatch(/^DESCRIPTION:An ideal period: one\\, two\\; three\.\\n\\nJupiter Trine Your Venus\. It opens/);
  });

  it("writes all-day events, the end being the day after the last day", () => {
    expect(unfolded).toContain("DTSTART;VALUE=DATE:20270301");
    expect(unfolded).toContain("DTEND;VALUE=DATE:20270601");
    // A single day, across the end of a year.
    expect(unfolded).toContain("DTSTART;VALUE=DATE:20271231");
    expect(unfolded).toContain("DTEND;VALUE=DATE:20280101");
  });
});

describe("calendarEvents", () => {
  const factor = event({ exact: [utc(2027, 2, 10), utc(2027, 3, 12, 15)] });
  const t = timeline(
    [window(utc(2027, 1, 1), new Date(Date.UTC(2027, 1, 1) - 1), 2), window(utc(2027, 2, 1), new Date(Date.UTC(2027, 4, 1) - 1), 3, [factor])],
    [factor, event({ title: "Saturn Square Your Sun", target: "sun", romance: 0, exact: [utc(2027, 3, 3)] }), event({ title: "Progressed Venus Trine Your Sun", technique: "progression", exact: [utc(2027, 3, 5)] })],
  );

  it("gives each window and each coming exact date of a romance transit, with stable ids", () => {
    const events = calendarEvents(t, { key: "p_1", from: utc(2027, 2, 25, 9) });
    expect(events.map((e) => e.summary)).toEqual(["Romance Window (Ideal)", "Jupiter Trine Your Venus (Exact)"]);
    expect(events[0]).toMatchObject({ uid: "window:2027-02:p_1@datebyfate", start: utc(2027, 2, 1) });
    expect(events[0]!.description).toBe("An ideal period.\n\nJupiter Trine Your Venus. Jupiter opens a door in love.");
    expect(events[1]).toMatchObject({ uid: "transit:jupiter:trine:venus:2027-03-12:p_1@datebyfate", start: utc(2027, 3, 12, 15), description: "Jupiter opens a door in love." });
    expect(calendarEvents(t, { key: "p_1", from: utc(2027, 2, 26) }).map((e) => e.uid)).toEqual(events.map((e) => e.uid));
  });

  it("names the person when the calendar is someone else’s", () => {
    expect(calendarEvents(t, { key: "p_2", from: utc(2027, 2, 25), name: "Alex" }).map((e) => e.summary)).toEqual(["Alex: Romance Window (Ideal)", "Alex: Jupiter Trine Your Venus (Exact)"]);
  });
});
