import { moonPhase } from "@/lib/astro/moon";

/**
 * The Moon as it looks tonight: a dark disc with the lit part drawn over it. The lit edge is half
 * of the disc's rim; the terminator is half an ellipse whose width follows the phase. Seen from
 * the northern hemisphere a waxing Moon is lit on the right; `southern` mirrors it.
 */
export function MoonPhaseIcon({ elongation, southern = false, size = 72, className }: { elongation: number; southern?: boolean; size?: number; className?: string }) {
  const phase = moonPhase(0, elongation);
  const r = 46, c = 50;
  // Work with a waxing Moon (lit on the right) and mirror it for a waning one.
  const e = phase.waxing ? phase.elongation : 360 - phase.elongation;
  const rx = Math.abs(Math.cos((e * Math.PI) / 180)) * r;
  // Crescent: the terminator bows toward the lit edge. Gibbous: it bows away from it.
  const lit = `M ${c} ${c - r} A ${r} ${r} 0 0 1 ${c} ${c + r} A ${rx.toFixed(2)} ${r} 0 0 ${e < 90 ? 0 : 1} ${c} ${c - r} Z`;
  const mirrored = phase.waxing === southern;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${phase.name}, ${phase.percent}% Lit, ${phase.waxing ? "Waxing" : "Waning"}`} className={className}>
      <circle cx={c} cy={c} r={r} fill="#3A373D" />
      {phase.fraction > 0.002 && <path d={lit} fill="#F3EBDA" transform={mirrored ? "translate(100 0) scale(-1 1)" : undefined} />}
      <circle cx={c} cy={c} r={r} fill="none" stroke="#29272B" strokeWidth="1.5" />
    </svg>
  );
}
