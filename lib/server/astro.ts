import "server-only";
import type { BirthData, BodyId, ChartPoints, ChartSettings, HouseSystem } from "@/lib/astro/types";
import { houseOf } from "@/lib/astro/techniques/aspects";
import { secondaryProgressions, solarArcDirections, solarReturn } from "@/lib/astro/techniques/directions";
import { zonedToUtc } from "@/lib/timezones";
import { davisonMoment, findReturn } from "@/lib/astro/techniques/returns";
import { SWISS_BODIES, bodiesAt, equatorialAt, housesAt, swissEphemeris } from "./swiss";

/** Birth data (local wall time + IANA zone) → UTC instant. */
export function birthUtc(b: BirthData) {
  const time = b.timeAccuracy === "unknown" ? "12:00" : b.time;
  return zonedToUtc(`${b.date}T${time}:00`, b.tz || "UTC").toISOString();
}

function toPoints(bodies: Partial<Record<BodyId, { lon: number; speed: number }>>, cusps: number[], want: BodyId[]) {
  return want
    .filter((id) => bodies[id])
    .map((id) => ({ id, lon: bodies[id]!.lon, speed: bodies[id]!.speed, house: houseOf(bodies[id]!.lon, cusps) }));
}

/** The bodies to calculate: the usual planets plus any optional points the settings ask for. */
const wanted = (s: ChartSettings) => [...new Set([...SWISS_BODIES, ...s.bodies])];

/** Vertex and Part of Fortune: points that need the chart's houses. Fortune reverses by night (Sun below the horizon). */
function withChartPoints(bodies: Partial<Record<BodyId, { lon: number; speed: number }>>, h: { cusps: number[]; asc: number; vertex: number }, s: ChartSettings) {
  const out = { ...bodies };
  if (s.bodies.includes("vertex")) out.vertex = { lon: h.vertex, speed: 0 };
  if (s.bodies.includes("fortune") && bodies.sun && bodies.moon) {
    const day = houseOf(bodies.sun.lon, h.cusps) >= 7;
    const lon = day ? h.asc + bodies.moon.lon - bodies.sun.lon : h.asc + bodies.sun.lon - bodies.moon.lon;
    out.fortune = { lon: ((lon % 360) + 360) % 360, speed: 0 };
  }
  return out;
}

/** A full chart (houses, bodies and chart points) for a moment and place. */
function chartAt(utc: string, lat: number, lon: number, s: ChartSettings): ChartPoints & { houseFallback: boolean } {
  const h = housesAt(utc, lat, lon, s.houseSystem, s.zodiac);
  const bodies = withChartPoints(bodiesAt(utc, { zodiac: s.zodiac, node: s.node, bodies: wanted(s) }), h, s);
  return { bodies: toPoints(bodies, h.cusps, s.bodies), cusps: h.cusps, asc: h.asc, mc: h.mc, houseFallback: h.fallback };
}

export function natalChart(birth: BirthData, s: ChartSettings): ChartPoints & { houseFallback: boolean } {
  return chartAt(birthUtc(birth), birth.lat, birth.lon, s);
}

/** A planet's return to its natal longitude, on or after a date, cast for the birthplace or a chosen place. */
export async function returnChart(birth: BirthData, body: BodyId, from: string, s: ChartSettings, place?: { lat: number; lon: number }) {
  const natal = bodiesAt(birthUtc(birth), { zodiac: s.zodiac, node: s.node, bodies: [body] })[body];
  if (!natal) throw new RangeError("That body can’t be used for a return.");
  const utc = await findReturn(swissEphemeris(s.zodiac, s.node), body, natal.lon, Date.parse(`${from}T00:00:00Z`));
  const where = place ?? birth;
  return { ...chartAt(utc, where.lat, where.lon, s), utc };
}

/** The Davison relationship chart: the midpoint in time and place between two births. */
export function davisonChart(a: BirthData, b: BirthData, s: ChartSettings) {
  const m = davisonMoment({ utc: birthUtc(a), lat: a.lat, lon: a.lon }, { utc: birthUtc(b), lat: b.lat, lon: b.lon });
  return { ...chartAt(m.utc, m.lat, m.lon, s), utc: m.utc, place: { lat: m.lat, lon: m.lon } };
}

/** Astrocartography inputs for a birth: each body's RA/declination and the sidereal time. */
export function acgChart(birth: BirthData, bodies: BodyId[]) {
  return equatorialAt(birthUtc(birth), bodies.filter((b) => b !== "asc" && b !== "mc"));
}

/** Moving bodies at a moment, placed in a reference chart's houses (transit bi-wheels). */
export function positionsAt(utc: string, s: ChartSettings, reference?: Pick<ChartPoints, "cusps" | "asc" | "mc">): ChartPoints {
  const bodies = bodiesAt(utc, { zodiac: s.zodiac, node: s.node, bodies: wanted(s).filter((b) => b !== "vertex" && b !== "fortune") });
  const cusps = reference?.cusps ?? Array.from({ length: 12 }, (_, i) => i * 30);
  return { bodies: toPoints(bodies, cusps, s.bodies), cusps, asc: reference?.asc ?? 0, mc: reference?.mc ?? 0 };
}

const natalInput = (birth: BirthData, s: ChartSettings) => ({ utc: birthUtc(birth), place: { lat: birth.lat, lon: birth.lon }, houseSystem: s.houseSystem as HouseSystem });

export async function progressedChart(birth: BirthData, target: string, s: ChartSettings): Promise<ChartPoints> {
  const natal = natalChart(birth, s);
  const p = await secondaryProgressions(natalInput(birth, s), `${target}T12:00:00Z`, swissEphemeris(s.zodiac, s.node));
  const bodies = Object.fromEntries(p.points.map((x) => [x.id, { lon: x.lon, speed: x.speed }]));
  return { bodies: toPoints(bodies, natal.cusps, s.bodies), cusps: p.cusps, asc: p.asc, mc: p.mc };
}

export async function solarArcChart(birth: BirthData, target: string, s: ChartSettings): Promise<ChartPoints> {
  const natal = natalChart(birth, s);
  const d = await solarArcDirections(natalInput(birth, s), `${target}T12:00:00Z`, swissEphemeris(s.zodiac, s.node));
  const bodies = Object.fromEntries(d.points.map((x) => [x.id, { lon: x.lon, speed: x.speed }]));
  return { bodies: toPoints(bodies, natal.cusps, s.bodies), cusps: d.cusps, asc: d.asc, mc: d.mc };
}

export async function solarReturnChart(birth: BirthData, year: number, s: ChartSettings, place?: { lat: number; lon: number }): Promise<ChartPoints & { utc: string }> {
  const r = await solarReturn(natalInput(birth, s), year, swissEphemeris(s.zodiac, s.node), { place });
  const bodies = Object.fromEntries(r.points.map((x) => [x.id, { lon: x.lon, speed: x.speed }]));
  return { bodies: toPoints(bodies, r.cusps, s.bodies), cusps: r.cusps, asc: r.asc, mc: r.mc, utc: r.utc };
}

/**
 * Horary: the seven traditional planets' motion from a moment, every 6 hours
 * for 30 days then daily to 400 days, for perfection, stations and timing.
 */
export function motionFrom(utc: string, s: Pick<ChartSettings, "zodiac" | "node">) {
  const start = Date.parse(utc);
  const ids: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"];
  const t: number[] = [];
  const lon = Object.fromEntries(ids.map((id) => [id, [] as number[]])) as Record<string, number[]>;
  const speed = Object.fromEntries(ids.map((id) => [id, [] as number[]])) as Record<string, number[]>;
  const H = 3_600_000;
  for (let ms = 0; ms <= 400 * 24 * H; ms += ms < 30 * 24 * H ? 6 * H : 24 * H) {
    const b = bodiesAt(new Date(start + ms).toISOString(), { zodiac: s.zodiac, node: s.node, bodies: ids });
    t.push(start + ms);
    for (const id of ids) {
      lon[id]!.push(Math.round(b[id]!.lon * 1e4) / 1e4);
      speed[id]!.push(Math.round(b[id]!.speed * 1e5) / 1e5);
    }
  }
  return { t, lon, speed };
}

/**
 * Progressed stations: when each planet turns retrograde or direct by secondary
 * progression (a day after birth for each year of life), over the first
 * `years` of life. A progressed station is a turning point that lasts years
 * for the slow planets.
 */
export function progressedStations(birth: BirthData, s: Pick<ChartSettings, "zodiac" | "node">, years = 100) {
  const PLANETS: BodyId[] = ["mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "chiron"];
  const DAY = 86_400_000, YEAR = 365.2422 * DAY;
  const born = Date.parse(birthUtc(birth));
  const at = (days: number) => bodiesAt(new Date(born + days * DAY).toISOString(), { zodiac: s.zodiac, node: s.node, bodies: PLANETS });
  const out: { body: BodyId; turns: "retrograde" | "direct"; date: string; lon: number }[] = [];
  let prev = at(0);
  for (let d = 0.5; d <= years; d += 0.5) {
    const cur = at(d);
    for (const b of PLANETS) {
      const s0 = prev[b]!.speed, s1 = cur[b]!.speed;
      if (Math.sign(s0) === Math.sign(s1) || s0 === 0) continue;
      // Refine the moment the speed crosses zero.
      let lo = d - 0.5, hi = d;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (Math.sign(at(mid)[b]!.speed) === Math.sign(s0)) lo = mid;
        else hi = mid;
      }
      const t = (lo + hi) / 2;
      out.push({ body: b, turns: s0 > 0 ? "retrograde" : "direct", date: new Date(born + t * YEAR).toISOString().slice(0, 10), lon: Math.round(at(t)[b]!.lon * 100) / 100 });
    }
    prev = cur;
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export type LifeEvent = {
  kind: "transit" | "progressed" | "solar-arc" | "station";
  body: BodyId;
  /** The natal angle touched (conjunction); a station has none. */
  angle?: "Ascendant" | "Descendant" | "Midheaven" | "IC";
  turns?: "retrograde" | "direct";
  /** Exact dates: one, or each pass of a slow transit's retrograde loop. */
  dates: string[];
  /** Age at the first exact date, in years. */
  age: number;
};

/**
 * A whole life, birth to `years`: every conjunction to the four natal angles by
 * slow transit (Saturn to Pluto, passes of one retrograde loop grouped), by
 * secondary progression (not the Moon, which circles the chart every 27 years)
 * and by solar arc; and every progressed station. Jupiter and the progressed
 * Moon reach an angle every few years, so they're left out to keep the list
 * to the rarer turning points.
 */
export function lifeAngleEvents(birth: BirthData, s: Pick<ChartSettings, "zodiac" | "houseSystem" | "node">, years = 100): LifeEvent[] {
  const DAY = 86_400_000, YEAR = 365.2422 * DAY;
  const PLANETS: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
  const SLOW: BodyId[] = ["saturn", "uranus", "neptune", "pluto"];
  const utc = birthUtc(birth);
  const born = Date.parse(utc);
  const h = housesAt(utc, birth.lat, birth.lon, s.houseSystem as HouseSystem, s.zodiac);
  const angles = [["Ascendant", h.asc], ["Descendant", (h.asc + 180) % 360], ["Midheaven", h.mc], ["IC", (h.mc + 180) % 360]] as const;
  const n180 = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;
  const sky = (t: number, bodies: BodyId[]) => bodiesAt(new Date(t).toISOString(), { zodiac: s.zodiac, node: s.node, bodies });
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const out: LifeEvent[] = [];

  // Find each moment f(t) crosses zero (as a wrapped angle difference), by scanning then halving.
  const crossings = (f: (t: number) => number, from: number, to: number, step: number) => {
    const hits: number[] = [];
    let t0 = from, v0 = f(t0);
    for (let t1 = from + step; t1 <= to; t1 += step) {
      const v1 = f(t1);
      if (Math.sign(v0) !== Math.sign(v1) && Math.abs(v1 - v0) < 90) {
        let lo = t0, hi = t1, vlo = v0;
        for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2, vm = f(mid); if (Math.sign(vm) === Math.sign(vlo)) { lo = mid; vlo = vm; } else hi = mid; }
        hits.push((lo + hi) / 2);
      }
      t0 = t1; v0 = v1;
    }
    return hits;
  };

  // Secondary progressions: the sky a day after birth for each year of life.
  const progAt = new Map<number, ReturnType<typeof sky>>();
  const prog = (days: number) => { let p = progAt.get(days); if (!p) { p = sky(born + days * DAY, PLANETS); progAt.set(days, p); } return p; };
  for (const b of PLANETS.filter((x) => x !== "moon"))
    for (const [name, lon] of angles)
      for (const d of crossings((x) => n180(prog(x)[b]!.lon - lon), 0, years, 0.25)) {
        if (d < 0.02) continue; // a natal planet on the angle isn't a progression
        out.push({ kind: "progressed", body: b, angle: name, dates: [iso(born + d * YEAR)], age: d });
      }

  // Solar arc: every planet moves by the progressed Sun's distance from the natal Sun.
  const natal = sky(born, PLANETS);
  const arc = (d: number) => (((prog(d).sun!.lon - natal.sun!.lon) % 360) + 360) % 360;
  const maxArc = arc(years);
  for (const b of PLANETS) {
    if (b === "sun") continue; // the solar-arc Sun is the progressed Sun
    for (const [name, lon] of angles) {
      const need = (((lon - natal[b]!.lon) % 360) + 360) % 360;
      if (need < 0.05 || need > maxArc) continue;
      let lo = 0, hi = years;
      for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (arc(mid) < need) lo = mid; else hi = mid; }
      out.push({ kind: "solar-arc", body: b, angle: name, dates: [iso(born + lo * YEAR)], age: lo });
    }
  }

  // Slow transits, in real time, every two days; the passes of one retrograde loop are one event.
  const end = born + years * YEAR;
  const step = 2 * DAY;
  const samples: { t: number; p: ReturnType<typeof sky> }[] = [];
  for (let t = born; t <= end; t += step) samples.push({ t, p: sky(t, SLOW) });
  for (const b of SLOW)
    for (const [name, lon] of angles) {
      const hits: number[] = [];
      for (let i = 1; i < samples.length; i++) {
        const v0 = n180(samples[i - 1]!.p[b]!.lon - lon), v1 = n180(samples[i]!.p[b]!.lon - lon);
        if (Math.sign(v0) === Math.sign(v1) || Math.abs(v1 - v0) > 90) continue;
        let lo = samples[i - 1]!.t, hi = samples[i]!.t, vlo = v0;
        for (let k = 0; k < 20; k++) { const mid = (lo + hi) / 2, vm = n180(sky(mid, [b])[b]!.lon - lon); if (Math.sign(vm) === Math.sign(vlo)) { lo = mid; vlo = vm; } else hi = mid; }
        hits.push((lo + hi) / 2);
      }
      let group: number[] = [];
      const flush = () => { if (group.length) out.push({ kind: "transit", body: b, angle: name, dates: group.map(iso), age: (group[0]! - born) / YEAR }); group = []; };
      for (const t of hits) { if (group.length && t - group[group.length - 1]! > 400 * DAY) flush(); group.push(t); }
      flush();
    }

  for (const st of progressedStations(birth, s, years)) out.push({ kind: "station", body: st.body, turns: st.turns, dates: [st.date], age: (Date.parse(`${st.date}T12:00:00Z`) - born) / YEAR });
  return out.filter((e) => e.age >= 0).sort((a, b) => a.dates[0]!.localeCompare(b.dates[0]!));
}
