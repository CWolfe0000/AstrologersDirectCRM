/** Pure helpers for drawing a chart wheel and its tables: glyphs, formatting, aspect lists and label spreading. */
import { BODIES, EXTRA_IDS, type AspectClass, type BodyId, type Chart, type ExtraId } from "./types";
import { COUPLE_ORBS, EXTRA_ORBS, LUMINARY_ORBS, NATAL_ORBS, SIGNS, VERTEX_ORB, aspectBetween, minorAspectBetween, norm360, type AspectName, type MinorAspectName } from "./zodiac";
import { separation } from "./spherical";

/** U+FE0E asks for the text (not emoji) presentation of a glyph. */
const T = "︎";

export const PLANET_GLYPHS: Record<BodyId, string> = {
  sun: "☉" + T,
  moon: "☽" + T,
  mercury: "☿" + T,
  venus: "♀" + T,
  mars: "♂" + T,
  jupiter: "♃" + T,
  saturn: "♄" + T,
  uranus: "♅" + T,
  neptune: "♆" + T,
  pluto: "♇" + T,
  node: "☊" + T,
};

/** Chiron and Juno have glyphs; the Vertex is written "Vx", as the Ascendant is written "ASC". */
export const EXTRA_GLYPHS: Record<ExtraId, string> = { chiron: "⚷" + T, juno: "⚵" + T, vertex: "Vx" };

/** Aries … Pisces, in the order of SIGNS. */
export const SIGN_GLYPHS: readonly string[] = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((g) => g + T);

export const ASPECT_GLYPHS: Record<AspectName, string> = {
  conjunction: "☌" + T,
  opposition: "☍" + T,
  square: "□" + T,
  trine: "△" + T,
  sextile: "⚹" + T,
};

export const MINOR_ASPECT_GLYPHS: Record<MinorAspectName, string> = {
  quincunx: "⚻" + T,
  semisquare: "∠" + T,
  sesquiquadrate: "⚼" + T,
};
/** The minor aspects are drawn and listed in a neutral tone: they are not sorted into hard and flowing. */
export const MINOR_ASPECT_COLOR = "#8F6420";

export const RETROGRADE_GLYPH = "℞";

/** Fonts that carry the astrological symbols as plain text glyphs. */
export const GLYPH_FONT = '"Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols", "Noto Sans Symbols 2", "DejaVu Sans", sans-serif';

/** Hard aspects maroon, flowing ones sage, conjunctions neutral. */
export const ASPECT_COLORS: Record<AspectClass, string> = { hard: "#824B59", flowing: "#5E7266", conjunction: "#68645F" };

/** Degrees within the sign, 0–30. */
export const degInSign = (lon: number) => norm360(lon) % 30;

/** Degree and minute within the sign, rounded to the minute: { sign: 11, deg: 17, min: 42 }. */
export function splitLon(lon: number) {
  const total = Math.round(norm360(lon) * 60) % 21600;
  const sign = Math.floor(total / 1800);
  const rest = total - sign * 1800;
  return { sign, deg: Math.floor(rest / 60), min: rest % 60 };
}

/** "17°42′ Pisces" */
export function formatLon(lon: number) {
  const { sign, deg, min } = splitLon(lon);
  return `${deg}°${String(min).padStart(2, "0")}′ ${SIGNS[sign]!.name}`;
}

export interface WheelAspect {
  a: BodyId;
  b: BodyId;
  name: AspectName;
  orb: number;
  cls: AspectClass;
}

const isLuminary = (id: BodyId) => id === "sun" || id === "moon";

/**
 * Aspects between a chart's own bodies (the node included), closest first.
 * 2° wider when the Sun or Moon is involved. Without a birth time the Moon's
 * position is not known well enough, so its aspects are left out.
 */
export function aspectsWithin(chart: Chart): WheelAspect[] {
  const out: WheelAspect[] = [];
  const ids = chart.houses ? BODIES : BODIES.filter((id) => id !== "moon");
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i]!;
      const b = ids[j]!;
      const hit = aspectBetween(chart.bodies[a].lon, chart.bodies[b].lon, isLuminary(a) || isLuminary(b) ? LUMINARY_ORBS : NATAL_ORBS);
      if (hit) out.push({ a, b, ...hit });
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}

/** Aspects from the inner chart's bodies (a) to the outer chart's bodies (b), closest first. */
export function aspectsBetween(inner: Chart, outer: Chart): WheelAspect[] {
  const out: WheelAspect[] = [];
  for (const a of BODIES) {
    for (const b of BODIES) {
      const hit = aspectBetween(inner.bodies[a].lon, outer.bodies[b].lon, COUPLE_ORBS);
      if (hit) out.push({ a, b, ...hit });
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}

/** A minor aspect between two bodies: listed and drawn, never weighed (see MINOR_ASPECTS in zodiac.ts). */
export interface MinorAspect {
  a: BodyId;
  b: BodyId;
  name: MinorAspectName;
  orb: number;
}

/** Quincunxes, semi-squares and sesquiquadrates between a chart's own bodies, closest first. The Moon needs a birth time, as above. */
export function minorAspectsWithin(chart: Chart): MinorAspect[] {
  const out: MinorAspect[] = [];
  const ids = chart.houses ? BODIES : BODIES.filter((id) => id !== "moon");
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const hit = minorAspectBetween(chart.bodies[ids[i]!].lon, chart.bodies[ids[j]!].lon);
      if (hit) out.push({ a: ids[i]!, b: ids[j]!, ...hit });
    }
  return out.sort((x, y) => x.orb - y.orb);
}

/** Minor aspects from the inner chart's bodies (a) to the outer chart's bodies (b), closest first. */
export function minorAspectsBetween(inner: Chart, outer: Chart): MinorAspect[] {
  const out: MinorAspect[] = [];
  for (const a of BODIES)
    for (const b of BODIES) {
      const hit = minorAspectBetween(inner.bodies[a].lon, outer.bodies[b].lon);
      if (hit) out.push({ a, b, ...hit });
    }
  return out.sort((x, y) => x.orb - y.orb);
}

/** What Chiron, Juno and the Vertex are measured against: the personal planets and the two angles. */
export type ExtraTarget = "sun" | "moon" | "mercury" | "venus" | "mars" | "asc" | "mc";
export const EXTRA_TARGETS: ExtraTarget[] = ["sun", "moon", "mercury", "venus", "mars", "asc", "mc"];

export interface ExtraAspect {
  point: ExtraId;
  target: ExtraTarget;
  name: AspectName;
  orb: number;
  cls: AspectClass;
}

/** The longitudes of a chart's extra points that are present (the Vertex needs a birth time). */
export function extraLons(chart: Chart): [ExtraId, number][] {
  const e = chart.extra;
  if (!e) return [];
  return EXTRA_IDS.flatMap((id) => (e[id] ? [[id, e[id]!.lon] as [ExtraId, number]] : []));
}

/** The longitude of a target in a chart, or undefined when it needs a birth time the chart lacks. */
export function targetLon(chart: Chart, target: ExtraTarget): number | undefined {
  if (target === "asc") return chart.houses?.asc;
  if (target === "mc") return chart.houses?.mc;
  if (target === "moon" && !chart.houses) return undefined;
  return chart.bodies[target].lon;
}

/** One extra point against one longitude: Chiron and Juno by the five major aspects within 3°, the Vertex by conjunction or opposition within 2°. */
export function extraAspect(point: ExtraId, pointLon: number, lon: number): { name: AspectName; cls: AspectClass; orb: number } | null {
  if (point !== "vertex") return aspectBetween(pointLon, lon, EXTRA_ORBS);
  const sep = separation(pointLon, lon);
  if (sep <= VERTEX_ORB) return { name: "conjunction", cls: "conjunction", orb: sep };
  if (180 - sep <= VERTEX_ORB) return { name: "opposition", cls: "hard", orb: 180 - sep };
  return null;
}

/**
 * Aspects from Chiron, Juno and the Vertex to the personal planets and the angles of the same
 * chart, closest first. The Vertex is not measured against the Ascendant or Midheaven: all three
 * turn with the same sky, so an aspect between them says nothing about the person.
 */
export function extraAspectsWithin(chart: Chart): ExtraAspect[] {
  const out: ExtraAspect[] = [];
  for (const [point, lon] of extraLons(chart))
    for (const target of EXTRA_TARGETS) {
      if (point === "vertex" && (target === "asc" || target === "mc")) continue;
      const tlon = targetLon(chart, target);
      if (tlon === undefined) continue;
      const hit = extraAspect(point, lon, tlon);
      if (hit) out.push({ point, target, ...hit });
    }
  return out.sort((x, y) => x.orb - y.orb);
}

/**
 * Moves labels apart around the circle until neighbours are at least `minSep` degrees
 * from each other, keeping their order. Returns the display longitude for each key.
 */
export function spreadLabels<K extends string>(items: { key: K; lon: number }[], minSep: number): Record<K, number> {
  const n = items.length;
  const sep = n > 1 ? Math.min(minSep, 360 / n) : minSep;
  // Positions stay unnormalised while relaxing so neighbours keep their order.
  const sorted = [...items].sort((a, b) => norm360(a.lon) - norm360(b.lon)).map((i) => ({ key: i.key, pos: norm360(i.lon) }));
  for (let pass = 0; pass < 400 && n > 1; pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      const a = sorted[i]!;
      const b = sorted[(i + 1) % n]!;
      const d = i === n - 1 ? b.pos + 360 - a.pos : b.pos - a.pos;
      if (d < sep - 0.01) {
        const push = (sep - d) / 2;
        a.pos -= push;
        b.pos += push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  const out = {} as Record<K, number>;
  for (const s of sorted) out[s.key] = norm360(s.pos);
  return out;
}
