/**
 * Aspect patterns across layers: T-squares, grand crosses, grand trines, kites,
 * yods and mystic rectangles made from any mix of natal, progressed, solar arc
 * and transiting points at one moment.
 */
export type PatternLayer = "natal" | "progressed" | "solar-arc" | "transit";
export const PATTERN_LAYERS: PatternLayer[] = ["natal", "progressed", "solar-arc", "transit"];
export type CrossKind = "T-Square" | "Grand Cross" | "Grand Trine" | "Kite" | "Yod" | "Mystic Rectangle";
export type CrossAspect = "opposition" | "square" | "trine" | "sextile" | "quincunx";

export interface XPoint { key: string; layer: PatternLayer; id: string; lon: number }
export interface XAspect { a: string; b: string; type: CrossAspect; orb: number }
export interface XPattern {
  kind: CrossKind;
  /** Point keys; for a T-square and yod the apex is last, for a kite the tail is last. */
  keys: string[];
  apex?: string;
  aspects: XAspect[];
  /** The widest of its aspects. */
  maxOrb: number;
}

const ANGLES: [CrossAspect, number][] = [["opposition", 180], ["square", 90], ["trine", 120], ["sextile", 60], ["quincunx", 150]];
const sep = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/** Every pattern among the points at one moment, each aspect within the orb. Smaller patterns inside a larger one are left out. */
export function patternsAt(points: XPoint[], orb: number): XPattern[] {
  const n = points.length;
  const rel: ({ type: CrossAspect; orb: number } | null)[][] = Array.from({ length: n }, () => Array<{ type: CrossAspect; orb: number } | null>(n).fill(null));
  const by: Record<CrossAspect, number[][]> = { opposition: [], square: [], trine: [], sextile: [], quincunx: [] };
  for (const t of Object.keys(by) as CrossAspect[]) by[t] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const s = sep(points[i]!.lon, points[j]!.lon);
      for (const [type, angle] of ANGLES) {
        const o = Math.abs(s - angle);
        if (o <= orb) { rel[i]![j] = rel[j]![i] = { type, orb: o }; by[type][i]!.push(j); by[type][j]!.push(i); break; }
      }
    }
  const is = (i: number, j: number, t: CrossAspect) => rel[i]![j]?.type === t;
  const out: XPattern[] = [];
  const seen = new Set<string>();
  const add = (kind: CrossKind, idx: number[], pairs: [number, number][], apex?: number) => {
    const k = kind + ":" + [...idx].sort((a, b) => a - b).join(",");
    if (seen.has(k)) return;
    seen.add(k);
    const aspects = pairs.map(([a, b]) => ({ a: points[a]!.key, b: points[b]!.key, type: rel[a]![b]!.type, orb: rel[a]![b]!.orb }));
    out.push({ kind, keys: idx.map((i) => points[i]!.key), apex: apex === undefined ? undefined : points[apex]!.key, aspects, maxOrb: Math.max(...aspects.map((a) => a.orb)) });
  };
  for (let a = 0; a < n; a++) {
    for (const b of by.opposition[a]!) {
      if (b < a) continue;
      // T-squares on this opposition, and a grand cross when two of them face each other.
      const apexes = by.square[a]!.filter((c) => is(c, b, "square"));
      for (const c of apexes) add("T-Square", [a, b, c], [[a, b], [a, c], [b, c]], c);
      for (const c of apexes) for (const d of apexes) if (c < d && is(c, d, "opposition")) add("Grand Cross", [a, b, c, d], [[a, b], [c, d], [a, c], [a, d], [b, c], [b, d]]);
      // Mystic rectangle: two oppositions joined by trines and sextiles.
      for (const c of by.trine[a]!) for (const d of by.opposition[c]!) if (is(a, d, "sextile") && is(b, d, "trine") && is(b, c, "sextile")) add("Mystic Rectangle", [a, b, c, d], [[a, b], [c, d], [a, c], [b, d], [a, d], [b, c]]);
    }
    for (const b of by.trine[a]!) {
      if (b < a) continue;
      for (const c of by.trine[b]!) {
        if (c < b || !is(a, c, "trine")) continue;
        add("Grand Trine", [a, b, c], [[a, b], [b, c], [a, c]]);
        for (const [x, y, z] of [[a, b, c], [b, a, c], [c, a, b]] as const) for (const d of by.opposition[x]!) if (is(d, y, "sextile") && is(d, z, "sextile")) add("Kite", [x, y, z, d], [[a, b], [b, c], [a, c], [x, d], [y, d], [z, d]], d);
      }
    }
    for (const b of by.sextile[a]!) {
      if (b < a) continue;
      for (const c of by.quincunx[a]!) if (is(c, b, "quincunx")) add("Yod", [a, b, c], [[a, b], [a, c], [b, c]], c);
    }
  }
  // A grand cross already says its four T-squares, a kite its grand trine.
  const big = out.filter((p) => p.kind === "Grand Cross" || p.kind === "Kite").map((p) => ({ kind: p.kind, set: new Set(p.keys) }));
  return out.filter((p) => !((p.kind === "T-Square" && big.some((g) => g.kind === "Grand Cross" && p.keys.every((k) => g.set.has(k)))) || (p.kind === "Grand Trine" && big.some((g) => g.kind === "Kite" && p.keys.every((k) => g.set.has(k))))));
}

/** One stretch of time a pattern holds. */
export interface PatternWindow {
  kind: CrossKind;
  layers: PatternLayer[];
  /** The pattern never changes in the range (all its points are natal, or all solar arc). */
  fixed: boolean;
  start: string;
  end: string;
  startOpen: boolean;
  endOpen: boolean;
  /** When its widest aspect is tightest, with the positions and orbs then. */
  peak: string;
  maxOrb: number;
  points: (XPoint & { apex?: boolean })[];
  aspects: XAspect[];
}
