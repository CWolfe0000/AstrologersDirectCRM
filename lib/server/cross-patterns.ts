import "server-only";
import type { BirthData, BodyId, ChartSettings } from "@/lib/astro/types";
import { patternsAt, type PatternLayer, type PatternWindow, type XPoint } from "@/lib/astro/cross-patterns";
import { TROPICAL_YEAR } from "@/lib/astro/techniques/directions";
import { birthUtc, natalChart } from "./astro";
import { bodiesAt } from "./swiss";

const DAY = 86_400_000;
const NATAL: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "node", "chiron"];
/** The progressed points that move enough to make new patterns. */
export const PROGRESSED_BODIES: BodyId[] = ["sun", "moon", "mercury", "venus", "mars"];
/** Transits: everything but the Moon, which crosses a pattern in hours. */
export const TRANSIT_BODIES: BodyId[] = ["sun", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "node", "chiron"];
const norm = (x: number) => ((x % 360) + 360) % 360;

export interface CrossPatternOptions { from: string; to: string; layers: PatternLayer[]; orb: number; crossOnly: boolean }

/**
 * Follow the chosen layers through a range of dates and report each stretch a
 * pattern holds. With transits the sky is checked twice a day; without, every
 * three days (the progressed Moon moves a quarter of a degree in that time).
 */
export function crossPatterns(birth: BirthData, s: ChartSettings, o: CrossPatternOptions) {
  const on = (l: PatternLayer) => o.layers.includes(l);
  const bUtc = birthUtc(birth), bMs = Date.parse(bUtc);
  const z = { zodiac: s.zodiac, node: s.node };
  const nb = bodiesAt(bUtc, { ...z, bodies: NATAL });
  const natal: { id: string; lon: number }[] = NATAL.filter((id) => nb[id]).map((id) => ({ id, lon: nb[id]!.lon }));
  if (birth.timeAccuracy !== "unknown") {
    const c = natalChart(birth, s);
    natal.push({ id: "asc", lon: c.asc }, { id: "mc", lon: c.mc });
  }
  const natalPts: XPoint[] = natal.map((p) => ({ key: `natal:${p.id}`, layer: "natal", id: p.id, lon: p.lon }));
  const from = Date.parse(`${o.from}T12:00:00Z`), to = Date.parse(`${o.to}T12:00:00Z`);
  const step = (on("transit") ? 0.5 : 3) * DAY;
  const n = Math.floor((to - from) / step) + 1;
  type Open = { w: PatternWindow; last: number };
  const open = new Map<string, Open>();
  const done: PatternWindow[] = [];
  const directed = on("progressed") || on("solar-arc");

  for (let i = 0; i < n; i++) {
    const t = from + i * step, iso = new Date(t).toISOString();
    const pts: XPoint[] = on("natal") ? [...natalPts] : [];
    if (directed) {
      const pUtc = new Date(bMs + ((t - bMs) / DAY / TROPICAL_YEAR) * DAY).toISOString();
      const pb = bodiesAt(pUtc, { ...z, bodies: PROGRESSED_BODIES });
      if (on("progressed")) for (const id of PROGRESSED_BODIES) if (pb[id]) pts.push({ key: `progressed:${id}`, layer: "progressed", id, lon: pb[id]!.lon });
      if (on("solar-arc")) {
        const arc = norm(pb.sun!.lon - nb.sun!.lon);
        // The solar arc Sun is the progressed Sun: listed once, as progressed, when both layers are on.
        for (const p of natal) if (!(p.id === "sun" && on("progressed"))) pts.push({ key: `solar-arc:${p.id}`, layer: "solar-arc", id: p.id, lon: norm(p.lon + arc) });
      }
    }
    if (on("transit")) {
      const tb = bodiesAt(iso, { ...z, bodies: TRANSIT_BODIES });
      for (const id of TRANSIT_BODIES) if (tb[id]) pts.push({ key: `transit:${id}`, layer: "transit", id, lon: tb[id]!.lon });
    }
    const byKey = new Map(pts.map((p) => [p.key, p]));
    const live = new Set<string>();
    for (const p of patternsAt(pts, o.orb)) {
      const layers = [...new Set(p.keys.map((k) => byKey.get(k)!.layer))];
      if (o.crossOnly && o.layers.length > 1 && layers.length < 2) continue;
      // Solar arc points all move together, so a pattern among them is the natal one again.
      if (layers.length === 1 && layers[0] === "solar-arc" && on("natal")) continue;
      const key = `${p.kind}|${[...p.keys].sort().join(",")}`;
      live.add(key);
      const snap = () => ({ peak: iso, maxOrb: p.maxOrb, points: p.keys.map((k) => ({ ...byKey.get(k)!, ...(p.apex === k ? { apex: true } : {}) })), aspects: p.aspects });
      const cur = open.get(key);
      if (!cur) open.set(key, { last: t, w: { kind: p.kind, layers, fixed: layers.every((l) => l === "natal") || layers.every((l) => l === "solar-arc"), start: iso, end: iso, startOpen: i === 0, endOpen: false, ...snap() } });
      else {
        cur.last = t;
        cur.w.end = iso;
        if (p.maxOrb < cur.w.maxOrb) Object.assign(cur.w, snap());
      }
    }
    for (const [key, cur] of open) if (!live.has(key)) { done.push(cur.w); open.delete(key); }
  }
  for (const cur of open.values()) done.push({ ...cur.w, endOpen: true });
  const all = done.sort((a, b) => Number(b.fixed) - Number(a.fixed) || a.start.localeCompare(b.start) || a.maxOrb - b.maxOrb);
  return { windows: all.slice(0, 500), total: all.length, stepDays: step / DAY, from: o.from, to: o.to };
}
