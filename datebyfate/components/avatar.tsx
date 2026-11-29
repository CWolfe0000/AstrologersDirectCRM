import { SIGN_GLYPHS } from "@/lib/astro/wheel";
import { elementClass, elementFor } from "@/components/chart/palette";

const SIGN_NAMES = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];

export interface AvatarProps {
  name: string;
  /** The Sun sign, as an index (0 Aries … 11 Pisces) or a name ("Pisces"). Without it the badge is neutral. */
  sunSign?: number | string | null;
  /** Diameter in pixels. Default 36. */
  size?: number;
  /** Adds the Sun sign's glyph as a small mark at the lower right. Default false. */
  showSign?: boolean;
  className?: string;
}

/** A face for a person: a round badge with their initial, tinted by the element of their Sun sign. */
export function Avatar({ name, sunSign, size = 36, showSign = false, className = "" }: AvatarProps) {
  const initial = (name.trim().match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  const element = elementFor(sunSign);
  const index = typeof sunSign === "number" ? ((Math.floor(sunSign) % 12) + 12) % 12 : typeof sunSign === "string" ? SIGN_NAMES.findIndex((s) => s.toLowerCase() === sunSign.trim().toLowerCase()) : -1;
  const label = element && index >= 0 ? `${name}, Sun In ${SIGN_NAMES[index]}` : name;
  return (
    <span role="img" aria-label={label} title={label} className={`relative inline-flex shrink-0 select-none items-center justify-center rounded-full border ${elementClass(sunSign, "border")} ${elementClass(sunSign, "tint")} ${elementClass(sunSign, "textDark")} ${className}`} style={{ width: size, height: size }}>
      <span aria-hidden="true" className="font-display leading-none" style={{ fontSize: Math.round(size * 0.46) }}>{initial}</span>
      {showSign && index >= 0 && (
        <span aria-hidden="true" className={`glyph absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border border-white leading-none text-white ${elementClass(sunSign, "bg")}`} style={{ width: Math.round(size * 0.44), height: Math.round(size * 0.44), fontSize: Math.round(size * 0.27) }}>
          {SIGN_GLYPHS[index]}
        </span>
      )}
    </span>
  );
}
