import type { BodyId, Chart } from "./types";
import { SIGNS, signIndex } from "./zodiac";

/**
 * Annual profections: the Ascendant moves on one whole sign for each year of life, changing on the
 * birthday. The year from birth to the first birthday belongs to the rising sign (the 1st house),
 * the next to the sign after it (the 2nd), and so on, back to the rising sign at 12, 24, 36. The
 * traditional ruler of the sign the year has reached is the lord of the year.
 *
 * Houses are counted by whole sign from the Ascendant, which is how profections are reckoned; in a
 * chart drawn with unequal houses the cusps can fall differently. Needs a birth time and a rising
 * degree that is not within a degree of a sign boundary (`ascendantStatus`).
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

/**
 * How far the rising sign must be from a sign boundary, in degrees, before the Ascendant is trusted
 * for the profection year. A birth time a few minutes out can move the Ascendant a degree or more,
 * and a different rising sign changes every year's ruler, so a rising degree within this distance of
 * 0° or 30° of a sign is treated as uncertain.
 */
export const ASCENDANT_MARGIN = 1;

/**
 * "none": no birth time, so no Ascendant. "uncertain": the Ascendant is within `ASCENDANT_MARGIN`
 * of a sign boundary, so the rising sign (and with it every profection year) cannot be relied on.
 * "reliable": a birth time, and a rising degree well inside its sign.
 */
export type AscendantStatus = "none" | "uncertain" | "reliable";

export function ascendantStatus(chart: Chart): AscendantStatus {
  if (!chart.houses) return "none";
  const deg = ((chart.houses.asc % 30) + 30) % 30;
  return deg < ASCENDANT_MARGIN || deg > 30 - ASCENDANT_MARGIN ? "uncertain" : "reliable";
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
 * @returns null without a birth time, with an uncertain Ascendant (see `ascendantStatus`), or for a date before the birth.
 */
export function profectionAt(chart: Chart, birthDate: string | Date, at: string | Date): Profection | null {
  if (ascendantStatus(chart) !== "reliable" || !chart.houses) return null;
  const born = iso(birthDate), on = iso(at);
  if (on < born) return null;
  const [y, m, d] = born.split("-").map(Number) as [number, number, number];
  const year = Number(on.slice(0, 4));
  const age = on >= birthdayIn(year, m, d) ? year - y : year - y - 1;
  const sign = (signIndex(chart.houses.asc) + age) % 12;
  return { age, house: (age % 12) + 1, sign: SIGNS[sign]!.name, lord: SIGNS[sign]!.ruler, from: birthdayIn(y + age, m, d), to: birthdayIn(y + age + 1, m, d) };
}
