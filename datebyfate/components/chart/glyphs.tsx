import type { BodyId, ExtraId } from "@/lib/astro/types";
import { EXTRA_NAMES, POINT_NAMES, SIGNS, type AspectName } from "@/lib/astro/zodiac";
import { ASPECT_COLORS, ASPECT_GLYPHS, EXTRA_GLYPHS, PLANET_GLYPHS, SIGN_GLYPHS } from "@/lib/astro/wheel";
import type { InsightGlyph } from "@/lib/reading/own";
import { elementClass } from "./palette";

const ASPECT_CLASS: Record<AspectName, keyof typeof ASPECT_COLORS> = { conjunction: "conjunction", opposition: "hard", square: "hard", trine: "flowing", sextile: "flowing" };
const ASPECT_WORD: Record<AspectName, string> = { conjunction: "Conjunct", opposition: "Opposite", square: "Square", trine: "Trine", sextile: "Sextile" };
type MarkId = BodyId | "asc" | ExtraId;
const isExtra = (id: MarkId): id is ExtraId => id === "chiron" || id === "juno" || id === "vertex";
const pointName = (id: MarkId) => (isExtra(id) ? EXTRA_NAMES[id] : POINT_NAMES[id]);

/** "Venus In Pisces", "Venus Square Saturn": what the symbols say, in words. */
export function glyphLabel(glyph: InsightGlyph): string {
  const sign = glyph.sign !== undefined ? SIGNS[((glyph.sign % 12) + 12) % 12]!.name : null;
  const first: MarkId | undefined = glyph.planet ?? glyph.extra;
  return labelOf(first, glyph, sign);
}

function labelOf(planet: MarkId | undefined, glyph: InsightGlyph, sign: string | null): string {
  if (planet && glyph.second) return `${pointName(planet)} ${glyph.aspect ? ASPECT_WORD[glyph.aspect] : "And"} ${pointName(glyph.second)}`;
  if (planet && sign) return `${pointName(planet)} In ${sign}`;
  return planet ? pointName(planet) : (sign ?? "");
}

function Point({ id, small }: { id: MarkId; small: boolean }) {
  // The Ascendant and the Vertex have no glyph of their own: their usual short forms, set small.
  if (id === "asc" || id === "vertex") return <span className={`font-sans font-semibold tracking-wide ${small ? "text-[9.5px]" : "text-[11.5px]"}`}>{id === "asc" ? "ASC" : "VX"}</span>;
  return <span className="glyph">{isExtra(id) ? EXTRA_GLYPHS[id] : PLANET_GLYPHS[id]}</span>;
}

/**
 * The symbols for an insight, in a small tinted tile: a planet with its sign (the sign in the
 * colour of its element), or planet, aspect, planet for a contact. Decorative: the title beside it
 * says the same thing in words, so it is hidden from screen readers and carries a hover title.
 */
export function GlyphMark({ glyph, size = "md", tone = "light", className = "" }: { glyph: InsightGlyph; size?: "sm" | "md" | "lg"; tone?: "light" | "dark"; className?: string }) {
  const { second, aspect } = glyph;
  const planet: MarkId | undefined = glyph.planet ?? glyph.extra;
  const sign = glyph.sign !== undefined ? ((glyph.sign % 12) + 12) % 12 : undefined;
  if (!planet && sign === undefined) return null;
  const small = size === "sm";
  const dark = tone === "dark";
  const contact = !!planet && !!second;
  const box = small ? "h-8 min-w-8 gap-1 rounded-md px-1.5 text-[17px]" : size === "lg" ? "h-14 min-w-14 gap-2 rounded-xl px-3 text-[32px]" : "h-11 min-w-11 gap-1.5 rounded-lg px-2 text-[25px]";
  const surface = dark ? "bg-cream/10 text-cream" : contact || sign === undefined ? "bg-canvas-2 text-ink" : `${elementClass(sign, "tint")} text-ink`;
  return (
    <span aria-hidden="true" title={glyphLabel(glyph)} className={`inline-flex shrink-0 items-center justify-center leading-none ${box} ${surface} ${className}`}>
      {planet && <Point id={planet} small={small} />}
      {contact ? (
        <>
          <span className="glyph text-[0.72em]" style={{ color: aspect ? (dark ? "#D9B9C2" : ASPECT_COLORS[ASPECT_CLASS[aspect]]) : undefined }}>
            {aspect ? ASPECT_GLYPHS[aspect] : "·"}
          </span>
          <Point id={second!} small={small} />
        </>
      ) : (
        sign !== undefined && <span className={`glyph ${planet ? "text-[0.8em]" : ""} ${elementClass(sign, dark ? "textLight" : "text")}`}>{SIGN_GLYPHS[sign]}</span>
      )}
    </span>
  );
}
