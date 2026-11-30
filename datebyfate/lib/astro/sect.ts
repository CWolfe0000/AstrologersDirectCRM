import type { BodyId, Chart } from "./types";
import { delta, norm } from "./spherical";

/**
 * Sect: whether a chart is a day chart or a night chart, and which planets belong to each.
 *
 * A chart is a day chart when the Sun is above the horizon at birth, which is the same as the Sun
 * being in houses 7 to 12, and a night chart when it is below. The test here is made on the
 * Ascendant directly (the Sun is above the horizon when it lies in the half of the zodiac that runs
 * from the Descendant, through the Midheaven, to the Ascendant), so it does not depend on the house
 * system. It needs a birth time.
 *
 * The Sun, Jupiter and Saturn belong to the day; the Moon, Venus and Mars to the night. Mercury
 * goes with the day when it rises before the Sun (it is behind the Sun in the zodiac) and with the
 * night when it rises after. A planet in a chart of its own sect works more constructively; out of
 * sect it is harder to work with. Uranus, Neptune, Pluto and the node have no sect.
 *
 * Pure: a chart in, no dates and no ephemeris.
 */

export type Sect = "day" | "night";

export interface ChartSect {
  sect: Sect;
  /** The sect light: the Sun by day, the Moon by night. */
  light: "sun" | "moon";
  /** The planets of the chart's own sect, Mercury included when it belongs to it. */
  planets: BodyId[];
}

const DAY_PLANETS: BodyId[] = ["sun", "jupiter", "saturn"];
const NIGHT_PLANETS: BodyId[] = ["moon", "venus", "mars"];

/** The sect a planet belongs to in this chart, or null for a planet that has none. Mercury's depends on the chart. */
export function planetSect(chart: Chart, planet: BodyId): Sect | null {
  if (DAY_PLANETS.includes(planet)) return "day";
  if (NIGHT_PLANETS.includes(planet)) return "night";
  // Behind the Sun in the zodiac, Mercury rises before it: a morning star, of the day.
  if (planet === "mercury") return delta(chart.bodies.sun.lon, chart.bodies.mercury.lon) < 0 ? "day" : "night";
  return null;
}

/** Day or night, with the sect light and the planets of that sect. Null without a birth time. */
export function sectOf(chart: Chart): ChartSect | null {
  if (!chart.houses) return null;
  const sect: Sect = norm(chart.bodies.sun.lon - chart.houses.asc) >= 180 ? "day" : "night";
  const planets = [...(sect === "day" ? DAY_PLANETS : NIGHT_PLANETS)];
  if (planetSect(chart, "mercury") === sect) planets.push("mercury");
  return { sect, light: sect === "day" ? "sun" : "moon", planets };
}

/** Whether a planet is in a chart of its own sect. Null without a birth time, and for a planet that has no sect. */
export function inSect(chart: Chart, planet: BodyId): boolean | null {
  const chartSect = sectOf(chart);
  const own = planetSect(chart, planet);
  return chartSect && own ? chartSect.sect === own : null;
}
