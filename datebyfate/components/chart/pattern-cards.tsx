import type { Pattern, PatternKind } from "@/lib/astro/patterns";
import { POINT_NAMES, SIGNS } from "@/lib/astro/zodiac";
import { PLANET_GLYPHS, SIGN_GLYPHS } from "@/lib/astro/wheel";
import { elementClass } from "./palette";

const KIND_LABEL: Record<PatternKind, string> = { "t-square": "T-Square", "grand-trine": "Grand Trine", "grand-cross": "Grand Cross", yod: "Yod", stellium: "Stellium" };

/** The figure in miniature: the same outline and tint the wheel draws it with. */
function Figure({ kind, className }: { kind: PatternKind; className: string }) {
  const shape = {
    "t-square": <polygon points="4,9 36,9 20,33" />,
    "grand-trine": <polygon points="20,4 36,32 4,32" />,
    "grand-cross": <><polygon points="20,4 36,20 20,36 4,20" /><path d="M20,4 V36 M4,20 H36" fill="none" /></>,
    yod: <polygon points="12,5 28,5 20,36" />,
    stellium: <><path d="M6,30 A22,22 0 0 1 34,30 L28,36 A14,14 0 0 0 12,36 Z" /><circle cx="12" cy="20" r="2" stroke="none" fillOpacity="1" /><circle cx="20" cy="16.5" r="2" stroke="none" fillOpacity="1" /><circle cx="28" cy="20" r="2" stroke="none" fillOpacity="1" /></>,
  }[kind];
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={`h-11 w-11 shrink-0 ${className}`} fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round">
      {shape}
    </svg>
  );
}

const tone = (p: Pattern) => (p.kind === "stellium" || (p.kind === "grand-trine" && p.element) ? elementClass(p.element, "text") : p.kind === "grand-trine" ? "text-sage-dark" : p.kind === "yod" ? "text-warn" : "text-accent");

/**
 * One card per aspect pattern (lib/astro/patterns.ts): the figure drawn small, its name, the planets
 * in it and what it means in love. Renders nothing when there are no patterns.
 */
export function PatternCards({ patterns, className = "" }: { patterns: Pattern[]; className?: string }) {
  if (!patterns.length) return null;
  return (
    <div className={`grid gap-4 lg:grid-cols-2 ${className}`}>
      {patterns.map((p) => (
        <article key={`${p.kind}-${p.bodies.join("-")}`} className="card">
          <div className="flex items-center gap-3">
            <Figure kind={p.kind} className={tone(p)} />
            <div className="min-w-0">
              <p className="eyebrow">{KIND_LABEL[p.kind]}</p>
              <h3 className="text-[18px] leading-snug">{p.title}</h3>
            </div>
          </div>
          <p className="mt-2.5 text-ink-2">{p.body}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2.5 text-[12.5px] text-muted">
            {p.sign !== undefined && (
              <span className={`whitespace-nowrap font-medium ${elementClass(p.sign, "text")}`}>
                <span aria-hidden="true" className="glyph mr-1 text-[15px] leading-none">{SIGN_GLYPHS[p.sign]}</span>
                {SIGNS[p.sign]!.name}
              </span>
            )}
            {p.bodies.map((id) => (
              <span key={id} className={`whitespace-nowrap ${id === p.apex ? "font-semibold text-ink" : ""}`}>
                <span aria-hidden="true" className="glyph mr-1 text-[15px] leading-none text-ink-2">{PLANET_GLYPHS[id]}</span>
                {POINT_NAMES[id]}
                {id === p.apex ? " (Apex)" : ""}
              </span>
            ))}
          </p>
        </article>
      ))}
    </div>
  );
}
