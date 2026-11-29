/** The Moon's phase, from the ecliptic longitudes of the Sun and the Moon. */

export type MoonPhaseName = "New Moon" | "Waxing Crescent" | "First Quarter" | "Waxing Gibbous" | "Full Moon" | "Waning Gibbous" | "Last Quarter" | "Waning Crescent";

export const MOON_PHASES: MoonPhaseName[] = ["New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous", "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"];

export interface MoonPhase {
  /** How far the Moon is ahead of the Sun, 0–360: 0 new, 90 first quarter, 180 full, 270 last quarter. */
  elongation: number;
  name: MoonPhaseName;
  /** Share of the disc that is lit, 0–1. */
  fraction: number;
  /** The same, as a whole percentage. */
  percent: number;
  /** Growing toward full (elongation under 180). */
  waxing: boolean;
}

/**
 * The eight phases are 45° wide and centred on their moment: the New Moon runs from 22.5° before
 * the conjunction to 22.5° after it, the First Quarter from 67.5° to 112.5°, and so on.
 * The lit share of the disc is (1 − cos elongation) / 2.
 */
export function moonPhase(sunLon: number, moonLon: number): MoonPhase {
  const elongation = (((moonLon - sunLon) % 360) + 360) % 360;
  const fraction = (1 - Math.cos((elongation * Math.PI) / 180)) / 2;
  return {
    elongation,
    name: MOON_PHASES[Math.floor(((elongation + 22.5) % 360) / 45)]!,
    fraction,
    percent: Math.round(fraction * 100),
    waxing: elongation < 180,
  };
}
