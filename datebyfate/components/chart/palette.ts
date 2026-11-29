/**
 * Colour by element. One colour each for fire, earth, air and water, with tints, chosen to sit
 * beside the house palette (ink, canvas, maroon accent, sage). The same values feed Tailwind
 * (tailwind.config.ts imports ELEMENT_COLORS, so `text-fire`, `bg-water-50` … exist) and SVG fills.
 *
 * Contrast: DEFAULT is at least 5.3:1 on white and 4.9:1 on canvas; `dark` on the 100 tint is
 * at least 6.5:1; `light` on the night background is at least 7:1.
 *
 * This file has no imports on purpose: the Tailwind config loads it.
 */

export type ElementName = "fire" | "earth" | "air" | "water";

export const ELEMENT_NAMES: readonly ElementName[] = ["fire", "earth", "air", "water"];

export const ELEMENT_COLORS = {
  fire: { DEFAULT: "#A5512F", dark: "#7E3A1E", light: "#E9A583", 50: "#FBF1EC", 100: "#F5E0D6", 200: "#E8C2B0" },
  earth: { DEFAULT: "#62703A", dark: "#48542A", light: "#B9C78C", 50: "#F3F5EB", 100: "#E5EAD5", 200: "#CBD5AE" },
  air: { DEFAULT: "#5F6699", dark: "#454B78", light: "#B3B9E2", 50: "#F1F2F9", 100: "#E1E3F1", 200: "#C4C8E3" },
  water: { DEFAULT: "#2C6F7B", dark: "#1F525C", light: "#8CC6D0", 50: "#EBF4F5", 100: "#D5E8EB", 200: "#AED2D8" },
} as const satisfies Record<ElementName, Record<"DEFAULT" | "dark" | "light" | 50 | 100 | 200, string>>;

/** Title Case names, for labels and legends. */
export const ELEMENT_LABEL: Record<ElementName, string> = { fire: "Fire", earth: "Earth", air: "Air", water: "Water" };

const SIGN_NAMES = ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"];

/**
 * The element of a sign index (0 Aries … 11 Pisces), a sign name ("Pisces", also "Pisces?" as the
 * placement strip writes an uncertain Moon) or an element name. Null when it is none of those.
 */
export function elementFor(of: number | string | null | undefined): ElementName | null {
  if (of === null || of === undefined) return null;
  if (typeof of === "number") return Number.isFinite(of) ? ELEMENT_NAMES[(((Math.floor(of) % 12) + 12) % 12) % 4]! : null;
  const key = of.trim().toLowerCase().replace(/[^a-z]/g, "");
  if ((ELEMENT_NAMES as readonly string[]).includes(key)) return key as ElementName;
  const i = SIGN_NAMES.indexOf(key);
  return i < 0 ? null : ELEMENT_NAMES[i % 4]!;
}

export type ElementPart = "text" | "textDark" | "textLight" | "bg" | "tint" | "border" | "dot" | "chip" | "chipDark";

/* Written out in full so Tailwind finds every class. */
const CLASSES: Record<ElementName, Record<ElementPart, string>> = {
  fire: { text: "text-fire", textDark: "text-fire-dark", textLight: "text-fire-light", bg: "bg-fire", tint: "bg-fire-50", border: "border-fire-200", dot: "bg-fire", chip: "border border-fire-200 bg-fire-50 text-fire-dark", chipDark: "border border-fire-light/40 bg-fire-light/10 text-fire-light" },
  earth: { text: "text-earth", textDark: "text-earth-dark", textLight: "text-earth-light", bg: "bg-earth", tint: "bg-earth-50", border: "border-earth-200", dot: "bg-earth", chip: "border border-earth-200 bg-earth-50 text-earth-dark", chipDark: "border border-earth-light/40 bg-earth-light/10 text-earth-light" },
  air: { text: "text-air", textDark: "text-air-dark", textLight: "text-air-light", bg: "bg-air", tint: "bg-air-50", border: "border-air-200", dot: "bg-air", chip: "border border-air-200 bg-air-50 text-air-dark", chipDark: "border border-air-light/40 bg-air-light/10 text-air-light" },
  water: { text: "text-water", textDark: "text-water-dark", textLight: "text-water-light", bg: "bg-water", tint: "bg-water-50", border: "border-water-200", dot: "bg-water", chip: "border border-water-200 bg-water-50 text-water-dark", chipDark: "border border-water-light/40 bg-water-light/10 text-water-light" },
};
const NEUTRAL: Record<ElementPart, string> = { text: "text-ink-2", textDark: "text-ink", textLight: "text-cream", bg: "bg-ink-3", tint: "bg-canvas-2", border: "border-line-strong", dot: "bg-muted", chip: "border border-line bg-white text-ink", chipDark: "border border-cream/25 bg-cream/5 text-cream" };

/**
 * Tailwind classes for an element, given a sign index (0–11), a sign name or an element name.
 *
 *   elementClass(11)              → "border border-water-200 bg-water-50 text-water-dark"  (a chip)
 *   elementClass("Leo", "text")   → "text-fire"
 *   elementClass("air", "dot")    → "bg-air"
 *
 * Parts: "chip" (default: border, tint and text together), "chipDark" (the same on a dark band),
 * "text", "textDark", "textLight" (on dark), "bg" (solid), "tint" (pale background), "border", "dot".
 * Anything that is not a sign or an element gets the neutral equivalent.
 */
export function elementClass(of: number | string | null | undefined, part: ElementPart = "chip"): string {
  const el = elementFor(of);
  return el ? CLASSES[el][part] : NEUTRAL[part];
}

/** The raw colour of an element, for SVG and inline styles. */
export function elementColor(of: number | string | null | undefined, shade: keyof (typeof ELEMENT_COLORS)["fire"] = "DEFAULT"): string {
  const el = elementFor(of);
  return el ? ELEMENT_COLORS[el][shade] : "#68645F";
}
