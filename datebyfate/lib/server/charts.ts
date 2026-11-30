import "server-only";
import type { Birth, Chart, ChartMoon, MoonChoice } from "@/lib/astro/types";
import { chosenSpan, moonOfDay } from "@/lib/astro/moon-day";
import { signIndex } from "@/lib/astro/zodiac";
import { zonedToUtc } from "@/lib/timezones";
import { moonDayFor } from "./moon-day";
import { bodiesAt, extraBodiesAt, housesAt, vertexAt } from "./swiss";

/**
 * A birth → chart. Without a birth time the chart is cast for local noon and has no houses, angles
 * or Vertex. Chiron and Juno are always added (`extra`). Nothing of a chart is stored: it is worked
 * out from the birth data each time.
 *
 * The Moon without a birth time (`chart.moon`): its possible signs are found across the full local
 * birth day at the birthplace. One sign: it is used, and `moonSignCertain` is true. Two signs: the
 * Moon is uncertain unless the member's saved choice (`moonChoice`, kept apart from the birth
 * details) names one of them for this birth date and zone. A selected sign is for sign-level reading
 * only: `moonSignCertain` stays false, so nothing computes an orb from it, and no houses, angles or
 * Vertex appear. With a selected sign `bodies.moon` is the Moon at the middle of that sign's part of
 * the day, which puts it in the right sign for a wheel or a table; it is a place to draw it, not a
 * position to measure from (use `chart.moon.from`/`to` and `moonAspectAcross` for that).
 */
export function chartFor(birth: Birth, moonChoice?: MoonChoice | null): Chart {
  const ms = zonedToUtc(`${birth.date}T${birth.time ?? "12:00"}:00`, birth.tz || "UTC").getTime();
  const bodies = bodiesAt(ms);
  const utc = new Date(ms).toISOString();
  if (birth.time) {
    const lon = bodies.moon.lon;
    const moon: ChartMoon = { source: "calculated", sign: signIndex(lon), possible: [signIndex(lon)], from: lon, to: lon, fromUtc: utc, toUtc: utc };
    return { bodies, houses: housesAt(ms, birth.lat, birth.lon), moonSignCertain: true, moon, extra: { ...extraBodiesAt(ms), vertex: { lon: vertexAt(ms, birth.lat, birth.lon) } }, utc };
  }
  const day = moonDayFor(birth.date, birth.tz);
  const chosen = chosenSpan(day, moonChoice, birth);
  if (chosen) bodies.moon = bodiesAt(Math.round((chosen.fromMs + chosen.toMs) / 2), ["moon"]).moon;
  return { bodies, houses: null, moonSignCertain: day.spans.length === 1, moon: moonOfDay(day, chosen), extra: extraBodiesAt(ms), utc };
}
