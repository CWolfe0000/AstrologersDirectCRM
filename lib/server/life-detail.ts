import "server-only";
import type { BirthData, BodyId, ChartSettings, HouseSystem } from "@/lib/astro/types";
import { birthUtc } from "./astro";
import { bodiesAt, housesAt, jdToUtc, lunationsBetween } from "./swiss";

const DAY = 86_400_000, YEAR = 365.2422 * DAY;
const PLANETS: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const NATAL: BodyId[] = [...PLANETS, "node", "chiron"];
const PROGRESSED: BodyId[] = ["sun", "moon", "mercury", "venus", "mars"];
const TRANSITS: BodyId[] = ["jupiter", "saturn", "uranus", "neptune", "pluto", "node", "chiron"];
const ASPECTS = [["conjunction", 0], ["opposition", 180], ["square", 90], ["trine", 120], ["sextile", 60]] as const;
const ANGLE_OF = { Ascendant: ["asc", 0], Descendant: ["asc", 180], Midheaven: ["mc", 0], IC: ["mc", 180] } as const;
const norm = (x: number) => ((x % 360) + 360) % 360;
const n180 = (x: number) => norm(x + 180) - 180;

export type LifeLayer = "natal" | "progressed" | "solar-arc" | "transit";
export interface LifeDetail {
  orb: number;
  /** Where the planet is at the first exact date (the angle's degree; for a station, where it turns). */
  lon: number;
  window: { start: string; end: string; startOpen: boolean; endOpen: boolean };
  aspects: { layer: LifeLayer; id: string; aspect: string; exact: string[]; closestOrb: number; closest: string }[];
  eclipses: { date: string; kind: string; lon: number; aspect: string; orb: number }[];
}
export interface LifeDetailInput { kind: "transit" | "progressed" | "solar-arc" | "station"; body: BodyId; angle?: keyof typeof ANGLE_OF; dates: string[] }

/**
 * Everything around one line of the Life Map: how long the planet stays within
 * orb of the angle, each aspect it makes meanwhile to natal, progressed, solar
 * arc and slow transiting points, and the eclipses that fall on the angle then.
 * A station has no angle: it is followed for a year either side.
 */
export function lifeAngleDetail(birth: BirthData, s: Pick<ChartSettings, "zodiac" | "houseSystem" | "node">, ev: LifeDetailInput, orb = 1): LifeDetail {
  const utc = birthUtc(birth), born = Date.parse(utc);
  const z = { zodiac: s.zodiac, node: s.node };
  const sky = (t: number, bodies: BodyId[]) => bodiesAt(new Date(t).toISOString(), { ...z, bodies });
  const h = housesAt(utc, birth.lat, birth.lon, s.houseSystem as HouseSystem, s.zodiac);
  const natal = sky(born, NATAL);
  const natalPts: { id: string; lon: number }[] = NATAL.filter((b) => natal[b]).map((b) => ({ id: b, lon: natal[b]!.lon }));
  if (birth.timeAccuracy !== "unknown") natalPts.push({ id: "asc", lon: h.asc }, { id: "mc", lon: h.mc });
  // Secondary progressions: a day after birth for each year of life.
  const progT = (t: number) => born + ((t - born) / YEAR) * DAY;
  const arcAt = (t: number) => norm(sky(progT(t), ["sun"]).sun!.lon - natal.sun!.lon);
  const mover = (t: number) =>
    ev.kind === "transit" ? sky(t, [ev.body])[ev.body]!.lon : ev.kind === "solar-arc" ? norm(natal[ev.body]!.lon + arcAt(t)) : sky(progT(t), [ev.body])[ev.body]!.lon;

  const first = Date.parse(`${ev.dates[0]}T12:00:00Z`), last = Date.parse(`${ev.dates[ev.dates.length - 1]}T12:00:00Z`);
  const step = (ev.kind === "transit" ? 1 : 5) * DAY;
  const target = ev.angle ? norm(h[ANGLE_OF[ev.angle][0]] + ANGLE_OF[ev.angle][1]) : mover(first);
  // Walk out from the exact dates until it leaves the orb (ten years at most).
  let start = first, end = last, startOpen = false, endOpen = false;
  if (ev.kind === "station") { start = first - YEAR; end = last + YEAR; }
  else {
    const limit = 10 * YEAR;
    while (Math.abs(n180(mover(start - step) - target)) <= orb) { start -= step; if (first - start > limit) { startOpen = true; break; } }
    while (Math.abs(n180(mover(end + step) - target)) <= orb) { end += step; if (end - last > limit) { endOpen = true; break; } }
  }
  if (start < born) { start = born; startOpen = false; }

  // Follow the planet and everything else through the window.
  type Track = { layer: LifeLayer; id: string; f: number[] };
  const times: number[] = [];
  for (let t = start; t <= end + 1; t += step) times.push(t);
  const tracks = new Map<string, Track>();
  const put = (layer: LifeLayer, id: string, i: number, lon: number, m: number) => {
    const k = `${layer}:${id}`;
    let tr = tracks.get(k);
    if (!tr) { tr = { layer, id, f: [] }; tracks.set(k, tr); }
    tr.f[i] = n180(m - lon);
  };
  const own = ev.angle ? ANGLE_OF[ev.angle][0] : null;
  times.forEach((t, i) => {
    const m = mover(t);
    for (const p of natalPts) if (p.id !== own) put("natal", p.id, i, p.lon, m);
    const pg = sky(progT(t), PROGRESSED);
    for (const b of PROGRESSED) if (!((ev.kind === "progressed" || ev.kind === "station") && b === ev.body)) put("progressed", b, i, pg[b]!.lon, m);
    // Solar arc points keep their distance from a solar arc planet, and the solar arc Sun is the progressed Sun.
    if (ev.kind !== "solar-arc") {
      const arc = norm(pg.sun!.lon - natal.sun!.lon);
      for (const p of natalPts) if (p.id !== "sun") put("solar-arc", p.id, i, norm(p.lon + arc), m);
    }
    const tr = sky(t, TRANSITS);
    for (const b of TRANSITS) if (!(ev.kind === "transit" && b === ev.body)) put("transit", b, i, tr[b]!.lon, m);
  });
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const aspects: LifeDetail["aspects"] = [];
  for (const tr of tracks.values())
    for (const [name, angle] of ASPECTS) {
      // Signed distance from exact, taking whichever side of the aspect is nearer.
      const g = tr.f.map((d) => (angle === 0 || angle === 180 ? n180(d - angle) : Math.abs(d) - angle));
      const exact: string[] = [];
      let best = Infinity, bestAt = 0;
      g.forEach((v, i) => {
        if (Math.abs(v) < best) { best = Math.abs(v); bestAt = i; }
        if (i && Math.sign(g[i - 1]!) !== Math.sign(v) && Math.abs(v - g[i - 1]!) < 20) exact.push(iso(times[i - 1]! + (step * Math.abs(g[i - 1]!)) / (Math.abs(g[i - 1]!) + Math.abs(v) || 1)));
      });
      if (exact.length || best <= orb) aspects.push({ layer: tr.layer, id: tr.id, aspect: name, exact, closestOrb: exact.length ? 0 : best, closest: exact[0] ?? iso(times[bestAt]!) });
    }
  const order: LifeLayer[] = ["natal", "progressed", "solar-arc", "transit"];
  aspects.sort((a, b) => order.indexOf(a.layer) - order.indexOf(b.layer) || a.closest.localeCompare(b.closest));

  // Eclipses on the angle (or the station degree) while it is in orb: conjunct, opposite or square, within 5°.
  const eclipses: LifeDetail["eclipses"] = [];
  if (end - start <= 12 * YEAR)
    for (const l of lunationsBetween(new Date(start).toISOString(), new Date(end).toISOString())) {
      if (!l.eclipse) continue;
      const lon = l.lon; // the Moon's degree (the Sun's too, at a solar eclipse)
      const d = Math.abs(n180(lon - target));
      const hit = d <= 5 ? ["conjunction", d] as const : 180 - d <= 5 ? ["opposition", 180 - d] as const : Math.abs(d - 90) <= 5 ? ["square", Math.abs(d - 90)] as const : null;
      if (hit) eclipses.push({ date: jdToUtc(l.jd).slice(0, 10), kind: l.eclipse, lon, aspect: hit[0], orb: hit[1] });
    }
  return { orb, lon: target, window: { start: iso(start), end: iso(end), startOpen, endOpen }, aspects, eclipses };
}
