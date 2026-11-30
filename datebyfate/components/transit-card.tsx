import type { BodyId } from "@/lib/astro/types";
import { POINT_NAMES } from "@/lib/astro/zodiac";
import { PLANET_GLYPHS } from "@/lib/astro/wheel";
import { GlyphMark } from "@/components/chart/glyphs";
import { formatDate } from "@/lib/format";
import { periodLines } from "@/lib/reading/transit-condition";
import type { Window } from "@/lib/server/timing";

const span = (w: Window) => `${w.active ? "Under Way" : formatDate(w.start)} – ${w.ongoing ? "Beyond A Year" : formatDate(w.end)}`;

/**
 * The calendar, one card per planet: what that planet brings and its trap are said once, and each
 * period it makes is listed underneath with what it touches, how it arrives and its dates.
 *
 * When the periods have been read through the birth chart (`Window.condition`), the planet's natal
 * condition is said once under the card's heading, and each period gets an "In Your Chart" block of
 * one-sentence lines: the profection year, a natal aspect the transit repeats or a natal theme it
 * brings forward (with its label as a chip), the planet's dignity in the sign it is passing
 * through, and for the year ruler the profection evidence. A Major period says why in one sentence
 * (`Window.rank.why`). Jupiter or Saturn passing through the 5th or 7th house at the peak is said as
 * a "Background" line and does not change the rank. When the Ascendant is too close to a sign
 * boundary for the annual profection to be used, the evidence line says so. The planet with the
 * highest-ranked period comes first.
 */
export function TransitGroups({ windows }: { windows: Window[] }) {
  const heaviest = (planet: string) => Math.max(...windows.filter((w) => w.planet === planet).map((w) => w.rank?.score ?? 0));
  // A stable sort: planets of equal rank stay in the order their first period starts.
  const planets = [...new Set(windows.map((w) => w.planet))].sort((a, b) => heaviest(b) - heaviest(a));
  return (
    <div className="grid gap-4">
      {planets.map((planet) => {
        const mine = windows.filter((w) => w.planet === planet);
        const first = mine[0]!;
        return (
          <article key={planet} className="card">
            <div className="flex items-center gap-3">
              {planet in PLANET_GLYPHS && <GlyphMark glyph={{ planet: planet as BodyId }} />}
              <h3 className="min-w-0 text-[18px] leading-snug">{POINT_NAMES[planet as keyof typeof POINT_NAMES]}: {first.title}</h3>
            </div>
            <p className="mt-2.5 text-ink-2">{first.theme}</p>
            <p className="mt-2 text-ink-2"><span className="font-semibold">The trap.</span> {first.trap}</p>
            {first.condition && <p className="mt-2 text-ink-2"><span className="font-semibold">In your chart.</span> {first.condition.natal}</p>}
            <ul className="mt-4 divide-y divide-line border-t border-line">
              {mine.map((w) => (
                <li key={w.basis + w.start} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[15rem_1fr]">
                  <div>
                    <p className="heading font-semibold">{w.touches}</p>
                    <p className="text-[12.5px] font-medium text-warn">{span(w)}</p>
                    {w.major && <p className="mt-1 inline-block chip bg-accent-50 text-accent">Major</p>}
                    {w.yearRuler && <p className="ml-1 mt-1 inline-block chip bg-sage-50 text-sage-dark">Year Ruler</p>}
                    {w.condition?.natalLabel && <p className="mt-1"><span className="chip bg-canvas text-ink-2">{w.condition.natalLabel}</span></p>}
                  </div>
                  <div>
                    <p className="text-ink-2">{w.body}</p>
                    <p className="mt-1 text-sm text-muted">
                      {w.passes.length ? `Exact ${w.passes.map((p) => `${formatDate(p.date)}${p.retrograde ? " (retrograde, an inward pass)" : ""}`).join(", ")}.` : `Closest ${formatDate(w.peak)}${w.closest === undefined ? "" : `, ${w.closest.toFixed(1)}° from exact`}, not exact within the year.`}
                    </p>
                    {w.major && w.rank?.why && <p className="mt-1 text-sm text-ink-2">{w.rank.why}</p>}
                    {w.background?.map((line) => <p key={line} className="mt-1 text-[13.5px] text-ink-2">Background: {line}</p>)}
                    {w.condition && (periodLines(w.condition).length > 0 || w.condition.ascendant === "uncertain") && (
                      <div className="mt-2 rounded-lg bg-canvas px-3 py-2">
                        <p className="heading text-[12px] font-semibold text-ink">In Your Chart</p>
                        {periodLines(w.condition).map((line) => <p key={line} className="mt-1 text-[13.5px] text-ink-2">{line}</p>)}
                        {(w.yearRuler || w.condition.ascendant === "uncertain") && w.condition.profectionEvidence.map((line) => <p key={line} className="heading mt-1 text-[12px] font-medium text-muted">{line}</p>)}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </div>
  );
}
