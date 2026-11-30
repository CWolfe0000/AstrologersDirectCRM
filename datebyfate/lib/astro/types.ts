/** Chart types shared by the engine and the readings. Longitudes are ecliptic degrees, 0–360. */

export type BodyId = "sun" | "moon" | "mercury" | "venus" | "mars" | "jupiter" | "saturn" | "uranus" | "neptune" | "pluto" | "node";
/** A body or a chart angle. */
export type PointId = BodyId | "asc" | "dsc" | "mc";

export const BODIES: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "node"];

export interface Birth {
  date: string; // YYYY-MM-DD
  /** HH:mm local time, or null when unknown. */
  time: string | null;
  place: string;
  lat: number;
  lon: number; // east positive
  tz: string; // IANA zone
}

/** Chiron, Juno and the Vertex: shown and read beside the chart, never part of `BODIES`. */
export type ExtraId = "chiron" | "juno" | "vertex";
export const EXTRA_IDS: ExtraId[] = ["chiron", "juno", "vertex"];

export interface ExtraPoints {
  chiron: { lon: number; speed: number };
  juno: { lon: number; speed: number };
  /** The Vertex is an angle, so it needs a birth time (and has no speed). */
  vertex?: { lon: number };
}

/**
 * A Moon sign the member chose for someone whose birth time is unknown, on a day the Moon changed
 * sign. Kept apart from the recorded birth details. `date` and `tz` are the birth date and zone the
 * choice was made for: when either changes, the choice no longer applies until it is made again.
 */
export interface MoonChoice {
  /** 0 Aries … 11 Pisces, or null for "I’m Not Sure". */
  sign: number | null;
  date: string;
  tz: string;
}

/**
 * What is known about the Moon in a birth chart.
 * - "calculated": the sign follows from the birth data (a known time, or a day the Moon spent in one sign).
 * - "selected": no birth time, the Moon changed sign that day, and the member chose one of the two signs.
 * - "uncertain": no birth time, the Moon changed sign that day, and nothing is chosen.
 */
export interface ChartMoon {
  source: "calculated" | "selected" | "uncertain";
  /** The sign to read at sign level (0 Aries … 11 Pisces); null when uncertain. */
  sign: number | null;
  /** Every sign the Moon was in during the local birth day, in order of occurrence. */
  possible: number[];
  /**
   * The Moon's longitude at the start and the end of the time compatible with what is known: one
   * point with a birth time, the whole local day without one, the chosen sign's part of the day
   * with a selected sign. The Moon only moves forward, so the interval runs from `from` to `to`
   * (and may pass 360°). Anything that depends on the Moon's degree has to hold across all of it.
   */
  from: number;
  to: number;
  /**
   * The Moon across the WHOLE local birth day, whatever the member selected: the basis of every
   * comparable score. Equal to `from`/`to` unless a sign was selected (which narrows them). Absent
   * with a birth time.
   */
  day?: { from: number; to: number };
  /** The instants (ISO) that bound that time. */
  fromUtc: string;
  toUtc: string;
  /** The instant (ISO, to the second) the Moon changed sign during the local birth day, when it did. */
  ingress?: string;
}

export interface Chart {
  /** Longitude and daily speed of each body. */
  bodies: Record<BodyId, { lon: number; speed: number }>;
  /** Houses and angles — only when the birth time is known. */
  houses: { cusps: number[]; asc: number; mc: number } | null;
  /** Set by the common evidence set, which puts the houses aside: the birth time is still known, so the Moon is exact. */
  moonExact?: boolean;
  /** True when the Moon stays in one sign for the whole birth day (always true with a known time). */
  moonSignCertain: boolean;
  /**
   * The Moon's sign, where it comes from and the interval of degrees it may occupy. Present on birth
   * charts (lib/server/charts.ts); absent on the composite and the sky today. A selected sign does
   * NOT make `moonSignCertain` true: that flag keeps gating everything that reads the Moon's degree
   * (aspects, orbs, scores). For sign-level reading use `moonSignKnown` / `moonSignOf` (lib/astro/moon-day.ts).
   */
  moon?: ChartMoon;
  /**
   * Chiron, Juno and (with a birth time) the Vertex. Kept apart from `bodies` so that everything
   * that walks the ten planets and the node is unchanged. Absent on charts that are not a birth
   * chart (the composite, the sky today).
   */
  extra?: ExtraPoints;
  utc: string;
}

export type AspectClass = "conjunction" | "hard" | "flowing";
