/**
 * Sensitive points: degrees of the zodiac where one moving planet would aspect
 * several natal points at once, the pattern it would complete there, and the
 * times a transit, progression or solar arc actually arrives.
 */
import { ASPECTS } from "./meta";
import { allMidpoints, type MidPointId } from "./midpoints";
import type { AspectId } from "./types";
import type { SourceId, TargetId, TimelineContact, TimelineTechnique } from "./timeline";

const n360 = (x: number) => ((x % 360) + 360) % 360;
/** Signed shortest distance from a to b, in (-180, 180]. */
const delta = (a: number, b: number) => { const d = n360(b - a); return d > 180 ? d - 360 : d; };

export interface SensitiveHit {
  /** A natal point, or a midpoint written "sun/moon". */
  id: string;
  point?: TargetId;
  mid?: [MidPointId, MidPointId];
  /** The aspect a planet at the degree makes to it. */
  aspect: AspectId;
  /** Where the natal point (or midpoint) is. */
  lon: number;
  /** The degree where that aspect is exact. */
  exactAt: number;
  /** How far the sensitive degree is from that exact degree. */
  orb: number;
  /** Which way round the zodiac the point lies from the degree: its angle, signed. */
  side: number;
}

export interface SensitiveDegree {
  key: string;
  lon: number;
  hits: SensitiveHit[];
  /** How many natal points (not midpoints) it reaches. */
  points: number;
  pattern: string | null;
  /**
   * Every natal point is squared, so the opposite degree squares the same
   * points: the contacts alone can't tell the two apart.
   */
  twoSided: boolean;
}

export interface SensitiveOptions {
  aspects: AspectId[];
  orb: number;
  midpoints?: boolean;
  midpointOrb?: number;
}
export const HARD_ASPECTS: AspectId[] = ["conjunction", "square", "opposition"];
export const MAJOR_ASPECTS: AspectId[] = ["conjunction", "sextile", "square", "trine", "opposition"];

type Interval = { hit: Omit<SensitiveHit, "orb">; centre: number; half: number };

function namePattern(hits: SensitiveHit[]): string | null {
  const nat = hits.filter((h) => h.point);
  const by = (a: AspectId) => nat.filter((h) => h.aspect === a);
  const conj = by("conjunction").length, opp = by("opposition").length;
  const sq = by("square"), tr = by("trine");
  const bothSides = (xs: SensitiveHit[]) => xs.some((h) => h.side > 0) && xs.some((h) => h.side < 0);
  if (bothSides(sq)) {
    if (conj && opp) return "Sets Off a Natal Grand Cross";
    if (opp) return "Completes a Grand Cross";
    if (conj) return "Sets Off a Natal T-Square";
    return "Completes a T-Square";
  }
  if (sq.length && opp) return conj ? "Sets Off a Natal T-Square" : "Completes a T-Square";
  if (bothSides(tr)) return conj ? "Sets Off a Natal Grand Trine" : "Completes a Grand Trine";
  if (conj && opp) return "On a Natal Opposition";
  if (conj && sq.length) return "On a Natal Square";
  if (conj >= 3) return "On a Natal Stellium";
  if (conj === 2) return "On a Natal Conjunction";
  if (sq.length >= 2) return "Squares a Natal Conjunction";
  if (opp >= 2) return "Opposes a Natal Conjunction";
  return null;
}

export function sensitiveDegrees(natal: { id: TargetId; lon: number }[], o: SensitiveOptions): SensitiveDegree[] {
  const iv: Interval[] = [];
  const push = (base: Omit<SensitiveHit, "orb" | "aspect" | "exactAt" | "side">, half: number, aspects: AspectId[]) => {
    for (const a of aspects) {
      const angle = ASPECTS[a].angle;
      for (const side of angle === 0 ? [0] : angle === 180 ? [180] : [angle, -angle]) {
        // The point lies `side` degrees on from the degree, so the degree is that far back.
        const centre = n360(base.lon - side);
        iv.push({ hit: { ...base, aspect: a, exactAt: centre, side }, centre, half });
      }
    }
  };
  for (const p of natal) push({ id: p.id, point: p.id, lon: p.lon }, o.orb, o.aspects);
  if (o.midpoints) {
    const pts = Object.fromEntries(natal.map((p) => [p.id, p.lon])) as Partial<Record<MidPointId, number>>;
    for (const m of allMidpoints(pts)) push({ id: `${m.a}/${m.b}`, mid: [m.a, m.b], lon: m.lon }, o.midpointOrb ?? 1, HARD_ASPECTS);
  }
  // The largest groups of overlapping ranges each begin where some range begins.
  const groups = new Map<string, Interval[]>();
  for (const s of iv) {
    const at = n360(s.centre - s.half);
    const active = iv.filter((x) => { const d = delta(x.centre, at); return d >= -x.half - 1e-9 && d <= x.half + 1e-9; });
    if (active.length < 2) continue;
    const key = active.map((x) => `${x.hit.id}:${x.hit.aspect}:${x.hit.side}`).sort().join("|");
    groups.set(key, active);
  }
  const sets = [...groups.entries()].map(([key, xs]) => ({ key, ids: new Set(key.split("|")), xs }));
  const out: SensitiveDegree[] = [];
  for (const g of sets) {
    if (sets.some((h) => h !== g && h.ids.size > g.ids.size && [...g.ids].every((k) => h.ids.has(k)))) continue;
    const points = new Set(g.xs.filter((x) => x.hit.point).map((x) => x.hit.id)).size;
    if (!(points >= 2 || (points >= 1 && g.xs.length >= 3) || g.xs.length >= 4)) continue;
    // The middle of the stretch they all share, measured from the first range's centre.
    const ref = g.xs[0]!.centre;
    const lo = Math.max(...g.xs.map((x) => delta(ref, x.centre) - x.half));
    const hi = Math.min(...g.xs.map((x) => delta(ref, x.centre) + x.half));
    const lon = n360(ref + (lo + hi) / 2);
    const hits = g.xs.map((x) => ({ ...x.hit, orb: Math.abs(delta(x.centre, lon)) })).sort((a, b) => Number(!!a.mid) - Number(!!b.mid) || a.orb - b.orb);
    const nat = hits.filter((h) => h.point);
    out.push({ key: g.key, lon, hits, points, pattern: namePattern(hits), twoSided: nat.length > 0 && nat.every((h) => h.aspect === "square") });
  }
  return out.sort((a, b) => b.points - a.points || b.hits.length - a.hits.length || a.lon - b.lon);
}

export interface SensitiveEvent {
  key: string;
  technique: TimelineTechnique;
  source: SourceId;
  start: string;
  end: string;
  startOpen: boolean;
  endOpen: boolean;
  /** When it is closest to the tightest of its contacts. */
  closest: string;
  parts: { hit: SensitiveHit; contact: TimelineContact; start: string; end: string; exacts: string[]; minOrb: number }[];
}

/**
 * The times one moving planet is in orb of two or more of a degree's natal
 * points on the same pass, from the timeline's own contacts (and so its orbs).
 */
export function sensitiveEvents(deg: SensitiveDegree, contacts: TimelineContact[]): SensitiveEvent[] {
  const want = new Map(deg.hits.filter((h) => h.point).map((h) => [`${h.point}|${h.aspect}`, h]));
  const byMover = new Map<string, SensitiveEvent["parts"]>();
  for (const c of contacts) {
    if (c.technique !== "transit" && c.technique !== "progressed" && c.technique !== "solar-arc") continue;
    const hit = want.get(`${c.target}|${c.aspect}`);
    if (!hit) continue;
    const k = `${c.technique}|${c.source}`;
    const list = byMover.get(k) ?? [];
    for (const w of c.windows) list.push({ hit, contact: c, start: w.start, end: w.end, exacts: w.exacts.map((e) => e.utc), minOrb: w.minOrb });
    byMover.set(k, list);
  }
  const out: SensitiveEvent[] = [];
  const open = (p: SensitiveEvent["parts"][number], which: "startOpen" | "endOpen") => !!p.contact.windows.find((w) => w.start === p.start && w.end === p.end)?.[which];
  for (const [k, list] of byMover) {
    list.sort((a, b) => a.start.localeCompare(b.start));
    let cur: SensitiveEvent["parts"] = [], end = 0, allow = 0;
    const flush = () => {
      if (new Set(cur.map((p) => p.hit.id)).size >= 2) {
        const [technique, source] = k.split("|") as [TimelineTechnique, SourceId];
        const tight = [...cur].sort((a, b) => a.minOrb - b.minOrb)[0]!;
        const first = cur[0]!, last = [...cur].sort((a, b) => b.end.localeCompare(a.end))[0]!;
        out.push({ key: `${deg.key}~${k}~${first.start}`, technique, source, start: first.start, end: last.end, startOpen: open(first, "startOpen"), endOpen: open(last, "endOpen"), closest: tight.exacts[0] ?? tight.contact.windows.find((w) => w.start === tight.start)?.closest ?? tight.start, parts: cur });
      }
      cur = [];
    };
    for (const p of list) {
      const s = Date.parse(p.start), e = Date.parse(p.end);
      // Points a degree or two apart are reached one after the other: bridge a gap no longer than the orb windows themselves.
      if (cur.length && s > end + allow) flush();
      if (!cur.length) { end = e; allow = e - s; } else { end = Math.max(end, e); allow = Math.max(allow, e - s); }
      cur.push(p);
    }
    flush();
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** Other techniques (or planets) on the same degree at the same time. */
export const overlapping = (e: SensitiveEvent, all: SensitiveEvent[]) => all.filter((x) => x !== e && x.start <= e.end && x.end >= e.start);
