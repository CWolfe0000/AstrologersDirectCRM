/** Practice time zones are stored as IANA names (older records may carry a label after the name). */
export function ianaZone(value: string | undefined | null): string {
  const m = String(value ?? "").match(/^[A-Za-z_]+(?:\/[A-Za-z0-9_+\-]+)+/);
  if (!m) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: m[0] });
    return m[0];
  } catch {
    return "UTC";
  }
}

/** Offset (ms) of `zone` from UTC at instant `at`. */
export function offsetMs(zone: string, at: number) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(at))
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, Number(p.value)]),
  ) as Record<string, number>;
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!) - Math.floor(at / 1000) * 1000;
}

/** A stored local wall time ("2026-11-14T10:00:00") in the practice's zone → the real instant. */
export function zonedToUtc(local: string, zone: string): Date {
  const [d, t = "00:00:00"] = local.split("T");
  const [y, mo, da] = d!.split("-").map(Number);
  const [h, mi, se = 0] = t.split(":").map(Number);
  const wall = Date.UTC(y!, mo! - 1, da!, h!, mi!, se!);
  let utc = wall - offsetMs(zone, wall);
  utc = wall - offsetMs(zone, utc); // second pass settles DST edges
  return new Date(utc);
}

/** Whether `zone` is an IANA name this runtime can compute with. */
export function isZone(zone: string | undefined | null): zone is string {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** The calendar date (YYYY-MM-DD) on the clocks of `zone` at instant `at`. */
export const localDate = (zone: string, at: number) => new Date(at + offsetMs(zone, at)).toISOString().slice(0, 10);

/**
 * The instants at which a calendar date begins and ends on the clocks of `zone`: the first second
 * whose local date is `date`, and the first second of the next local date. Found by searching the
 * zone's own history rather than by converting "00:00", so a day that is 23 or 25 hours long, or
 * one whose midnight does not exist because the clocks went forward then, still comes out right.
 */
export function localDayBounds(date: string, zone: string): { start: number; end: number } {
  const firstSecondOf = (d: string) => {
    // Local midnight is never more than 14 hours before, or 12 hours after, the same date's UTC midnight.
    let lo = Date.parse(d + "T00:00:00Z") / 1000 - 15 * 3600; // still the day before, everywhere
    let hi = lo + 28 * 3600; // already that date, everywhere
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (localDate(zone, mid * 1000) >= d) hi = mid;
      else lo = mid;
    }
    return hi * 1000;
  };
  const next = new Date(Date.parse(date + "T00:00:00Z") + 86_400_000).toISOString().slice(0, 10);
  return { start: firstSecondOf(date), end: firstSecondOf(next) };
}

/** All IANA zones this browser/runtime knows, for pickers. */
export function allZones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone");
  } catch {
    return ["UTC", "America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "Europe/London", "Europe/Lisbon", "Europe/Madrid", "Australia/Sydney"];
  }
}
