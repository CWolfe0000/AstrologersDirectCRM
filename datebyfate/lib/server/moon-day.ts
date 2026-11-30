import "server-only";
import type { Birth, MoonChoice } from "@/lib/astro/types";
import { type MoonDay, type MoonDayView, keptChoice, moonDay, viewMoonDay } from "@/lib/astro/moon-day";
import { isZone, localDayBounds } from "@/lib/timezones";
import { bodiesAt } from "./swiss";

/**
 * The Moon across the local birth day at the birthplace, from the same Swiss Ephemeris settings as
 * every other chart calculation. The day runs from the local start of the birth date to the next
 * local start of day in the birthplace's historical zone (daylight saving included).
 *
 * Without a usable zone the local day cannot be determined. The search then covers that calendar
 * date everywhere on Earth (from 14 hours before UTC midnight to 12 hours after the next), and the
 * result is marked `zoneKnown: false` so that nothing definitive is offered from it.
 */
const moonLon = (ms: number) => bodiesAt(ms, ["moon"]).moon.lon;

export function moonDayFor(date: string, tz: string | null | undefined): MoonDay {
  if (isZone(tz)) {
    const { start, end } = localDayBounds(date, tz);
    return moonDay(moonLon, start, end, true);
  }
  const utc = Date.parse(date + "T00:00:00Z");
  return moonDay(moonLon, utc - 14 * 3_600_000, utc + 36 * 3_600_000, false);
}

/** What the birth form shows for a date and birthplace zone. */
export const moonDayView = (date: string, tz: string | null | undefined): MoonDayView => viewMoonDay(moonDayFor(date, tz), isZone(tz) ? tz : "UTC");

/**
 * A Moon choice checked against the birth details it is being saved with: dropped when a birth time
 * is known, when the Moon spent that local day in one sign, or when the chosen sign was not one of
 * that day's two; otherwise stamped with the birth date and zone it now belongs to.
 */
export function revalidateMoonChoice(birth: Pick<Birth, "date" | "time" | "tz">, choice: MoonChoice | null | undefined): MoonChoice | null {
  if (!choice || birth.time) return null;
  return keptChoice(moonDayFor(birth.date, birth.tz), choice, birth);
}
