import type { AspectClass, BodyId, ExtraId, PointId } from "./types";
import { separation } from "./spherical";

export type Element = "fire" | "earth" | "air" | "water";

export const SIGNS = [
  { name: "Aries", element: "fire", ruler: "mars" },
  { name: "Taurus", element: "earth", ruler: "venus" },
  { name: "Gemini", element: "air", ruler: "mercury" },
  { name: "Cancer", element: "water", ruler: "moon" },
  { name: "Leo", element: "fire", ruler: "sun" },
  { name: "Virgo", element: "earth", ruler: "mercury" },
  { name: "Libra", element: "air", ruler: "venus" },
  { name: "Scorpio", element: "water", ruler: "mars" },
  { name: "Sagittarius", element: "fire", ruler: "jupiter" },
  { name: "Capricorn", element: "earth", ruler: "saturn" },
  { name: "Aquarius", element: "air", ruler: "saturn" },
  { name: "Pisces", element: "water", ruler: "jupiter" },
] as const satisfies readonly { name: string; element: Element; ruler: BodyId }[];

export const POINT_NAMES: Record<PointId, string> = {
  sun: "Sun", moon: "Moon", mercury: "Mercury", venus: "Venus", mars: "Mars", jupiter: "Jupiter", saturn: "Saturn",
  uranus: "Uranus", neptune: "Neptune", pluto: "Pluto", node: "North Node", asc: "Ascendant", dsc: "Descendant", mc: "Midheaven",
};

export const EXTRA_NAMES: Record<ExtraId, string> = { chiron: "Chiron", juno: "Juno", vertex: "Vertex" };

export const norm360 = (x: number) => ((x % 360) + 360) % 360;
export const signIndex = (lon: number) => Math.floor(norm360(lon) / 30);
export const signName = (lon: number) => SIGNS[signIndex(lon)]!.name;
export const elementOf = (lon: number): Element => SIGNS[signIndex(lon)]!.element;

/** Which house (1–12) a longitude falls in. */
export function houseOf(lon: number, cusps: number[]) {
  for (let i = 0; i < 12; i++) {
    const start = cusps[i]!;
    const span = norm360(cusps[(i + 1) % 12]! - start);
    if (norm360(lon - start) < span) return i + 1;
  }
  return 1;
}

export const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4]}`;

export type AspectName = "conjunction" | "opposition" | "square" | "trine" | "sextile";
const ASPECTS: { name: AspectName; angle: number; cls: AspectClass }[] = [
  { name: "conjunction", angle: 0, cls: "conjunction" },
  { name: "opposition", angle: 180, cls: "hard" },
  { name: "square", angle: 90, cls: "hard" },
  { name: "trine", angle: 120, cls: "flowing" },
  { name: "sextile", angle: 60, cls: "flowing" },
];

export type Orbs = Record<AspectName, number>;
/**
 * Within one chart: the working model Sue Tompkins gives in "Aspects in Astrology", ch. 4.
 * 8° for the conjunction, opposition, square and trine and 4° for the sextile, with 2° more
 * when the Sun or Moon is involved.
 */
export const NATAL_ORBS: Orbs = { conjunction: 8, opposition: 8, square: 8, trine: 8, sextile: 4 };
export const LUMINARY_ORBS: Orbs = { conjunction: 10, opposition: 10, square: 10, trine: 10, sextile: 6 };
/** Her "tight" aspects, the ones central to a life; wider ones confirm. */
export const TIGHT_ORBS: Orbs = { conjunction: 4, opposition: 4, square: 4, trine: 3, sextile: 2 };
/** Between two people, for the couple report: the Forrests’ table in "Skymates" (7° for the major aspects, 5° for the sextile). */
export const COUPLE_ORBS: Orbs = { conjunction: 7, opposition: 7, square: 7, trine: 7, sextile: 5 };
/** Between two charts, for finding repeats across partners: tighter, so that a contact means something. */
export const SYNASTRY_ORBS: Orbs = { conjunction: 6, opposition: 5, square: 5, trine: 5, sextile: 3 };

/** The aspect between two longitudes, if any is within orb. */
export function aspectBetween(a: number, b: number, orbs: Orbs): { name: AspectName; cls: AspectClass; orb: number } | null {
  const sep = separation(a, b);
  for (const asp of ASPECTS) {
    const orb = Math.abs(sep - asp.angle);
    if (orb <= orbs[asp.name]) return { name: asp.name, cls: asp.cls, orb };
  }
  return null;
}

/**
 * The minor aspects the charts list: the quincunx (150°), and the semi-square (45°) and
 * sesquiquadrate (135°), the two made by dividing the circle by eight. They are listed in the
 * tables and drawn on the wheel as dotted lines, and that is all: they are a separate type from
 * `AspectName` on purpose, so they never reach the hard/flowing weighing in reading/context.ts,
 * the named dynamics, the couple report or the compatibility scores.
 */
export type MinorAspectName = "quincunx" | "semisquare" | "sesquiquadrate";
export const MINOR_ASPECTS: { name: MinorAspectName; angle: number; orb: number }[] = [
  { name: "quincunx", angle: 150, orb: 3 },
  { name: "sesquiquadrate", angle: 135, orb: 2 },
  { name: "semisquare", angle: 45, orb: 2 },
];
export const MINOR_ASPECT_NAMES: Record<MinorAspectName, string> = { quincunx: "Quincunx", semisquare: "Semi-Square", sesquiquadrate: "Sesquiquadrate" };
export type AnyAspectName = AspectName | MinorAspectName;

/** The minor aspect between two longitudes, if one is within its orb. */
export function minorAspectBetween(a: number, b: number): { name: MinorAspectName; orb: number } | null {
  const sep = separation(a, b);
  for (const asp of MINOR_ASPECTS) {
    const orb = Math.abs(sep - asp.angle);
    if (orb <= asp.orb) return { name: asp.name, orb };
  }
  return null;
}

/** Chiron and Juno are read only by close aspect: 3° for every kind. */
export const EXTRA_ORBS: Orbs = { conjunction: 3, opposition: 3, square: 3, trine: 3, sextile: 3 };
/** The Vertex counts by conjunction and opposition only, within 2°. */
export const VERTEX_ORB = 2;
