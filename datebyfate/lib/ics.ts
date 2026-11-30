/**
 * iCalendar text (RFC 5545) for all-day events: what `/api/calendar` hands to Apple Calendar,
 * Google Calendar and Outlook. Lines end in CRLF and are folded at 75 octets; commas, semicolons,
 * backslashes and line breaks in text are escaped.
 */

export interface IcsEvent {
  /** Stable for the same event from one download to the next, so that importing again updates it. */
  uid: string;
  /** The first day (its UTC calendar date is used). */
  start: Date;
  /** The last day, inclusive. Left out for a single day. */
  end?: Date;
  summary: string;
  description?: string;
}

const DAY = 86_400_000;
const utf8 = new TextEncoder();

/** Text values: backslash, semicolon and comma are escaped, and a line break is written as \n. */
export const escapeText = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");

/**
 * One content line folded so that no line is longer than 75 octets: a continuation starts with a
 * single space, which counts toward its 75. A character of several bytes is never split.
 */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let part = "";
  let size = 0;
  for (const ch of line) {
    const bytes = utf8.encode(ch).length;
    if (size + bytes > 75) {
      parts.push(part);
      part = " ";
      size = 1;
    }
    part += ch;
    size += bytes;
  }
  parts.push(part);
  return parts.join("\r\n");
}

/** 20270312 */
const dateValue = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
/** 20270312T081500Z */
const stampValue = (d: Date) => d.toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z";
const dayStart = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/** A whole calendar, ready to serve as `text/calendar`. `now` becomes the DTSTAMP of every event. */
export function buildCalendar(opts: { name: string; events: IcsEvent[]; now?: Date }): string {
  const stamp = stampValue(opts.now ?? new Date());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DateByFate//Calendar Export//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${escapeText(opts.name)}`];
  for (const e of opts.events) {
    const first = dayStart(e.start);
    const last = Math.max(first, dayStart(e.end ?? e.start));
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeText(e.uid)}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dateValue(new Date(first))}`,
      // The end of an all-day event is the day after its last day.
      `DTEND;VALUE=DATE:${dateValue(new Date(last + DAY))}`,
      `SUMMARY:${escapeText(e.summary)}`,
    );
    if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`);
    // Shown in the calendar without marking the day as busy.
    lines.push("TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
