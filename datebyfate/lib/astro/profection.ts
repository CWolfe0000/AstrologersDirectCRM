import type { BodyId, Chart } from "./types";
import { SIGNS, signIndex } from "./zodiac";

/**
 * Annual profections: the Ascendant moves on one whole sign for each year of life, changing on the
 * birthday. The year from birth to the first birthday belongs to the rising sign (the 1st house),
 * the next to the sign after it (the 2nd), and so on, back to the rising sign at 12, 24, 36. The
 * traditional ruler of the sign the year has reached is the lord of the year.
 *
 * Houses are counted by whole sign from the Ascendant, which is how profections are reckoned; in a
 * chart drawn with unequal houses the cusps can fall differently. Needs a birth time.
 *
 * Pure: a chart and two calendar dates in, no ephemeris.
 */

export interface Profection {
  /** Completed years of life at the date. */
  age: number;
  /** 1–12, counted by whole sign from the Ascendant. */
  house: number;
  /** The profected sign, by name. */
  sign: string;
  /** Its traditional ruler: the lord of the year. */
  lord: BodyId;
  /** YYYY-MM-DD: the birthday the year starts on, and the next birthday, when it ends. */
  from: string;
  to: string;
}

const iso = (d: Date | string) => (typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10));
/** The birthday in a given year. Someone born on 29 February has it on 1 March in a common year. */
function birthdayIn(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toISOString().slice(0, 10);
}

/**
 * The profection year in force on a date.
 *
 * @param birthDate the calendar date of birth, YYYY-MM-DD (or a Date, read in UTC).
 * @param at        the date asked about, YYYY-MM-DD (or a Date, read in UTC).
 * @returns null without a birth time, or for a date before the birth.
 */
export function profectionAt(chart: Chart, birthDate: string | Date, at: string | Date): Profection | null {
  if (!chart.houses) return null;
  const born = iso(birthDate), on = iso(at);
  if (on < born) return null;
  const [y, m, d] = born.split("-").map(Number) as [number, number, number];
  const year = Number(on.slice(0, 4));
  const age = on >= birthdayIn(year, m, d) ? year - y : year - y - 1;
  const sign = (signIndex(chart.houses.asc) + age) % 12;
  return { age, house: (age % 12) + 1, sign: SIGNS[sign]!.name, lord: SIGNS[sign]!.ruler, from: birthdayIn(y + age, m, d), to: birthdayIn(y + age + 1, m, d) };
}
