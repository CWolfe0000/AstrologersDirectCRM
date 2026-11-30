import type { Scores } from "@/lib/reading/scores";

/** What the radar needs of a set of scores: the overall number and the six areas. */
export type RadarScores = Pick<Scores, "overall"> & { band?: string; areas: (Pick<Scores["areas"][number], "id" | "title" | "score"> & { computed?: boolean; band?: string })[] };

export interface ScoreRadarProps {
  scores: RadarScores;
  /** Names the main outline, in the legend and for screen readers: "You And Sam". */
  label?: string;
  /** A second couple, drawn as a dashed outline over the first. Its areas are matched to the first's by `id`. */
  compare?: { scores: RadarScores; label: string };
  className?: string;
}

const CX = 220;
const CY = 186;
const R = 104;
const ACCENT = "#824B59";
const OTHER = "#5E7266";
const INK = "#29272B";
const MUTED = "#68645F";
const TEXT_FONT = 'Inter, "Inter Variable", system-ui, sans-serif';
const DISPLAY_FONT = '"DM Serif Display", Georgia, serif';

const round = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number) => Math.min(100, Math.max(0, n));

/**
 * The compatibility areas as a radar: one axis per area from 0 at the centre to 100 at the rim, the
 * overall number in the middle, and optionally a second couple as a dashed outline. Server-rendered
 * SVG; the numbers are repeated as a visually hidden list for screen readers.
 */
export function ScoreRadar({ scores, label = "Your Scores", compare, className = "" }: ScoreRadarProps) {
  // A card that could not be scored (the Moon without a birth time) has no axis.
  const areas = scores.areas.filter((a) => a.computed !== false);
  const n = areas.length;
  if (n < 3) return null;
  const at = (i: number, value: number, extra = 0) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = (R * value) / 100 + extra;
    return [round(CX + r * Math.cos(a)), round(CY + r * Math.sin(a))] as const;
  };
  const ring = (value: number) => areas.map((_, i) => at(i, value).join(",")).join(" ");
  const outline = (values: number[]) => values.map((v, i) => at(i, clamp(v)).join(",")).join(" ");
  const other = compare ? areas.map((a) => compare.scores.areas.find((x) => x.id === a.id)?.score ?? null) : null;
  const said = `${label}: ${scores.band ? `${scores.band}, ` : ""}${scores.overall} out of 100 overall${compare ? `, against ${compare.label}: ${compare.scores.overall}` : ""}`;

  return (
    <figure className={`mx-auto w-full max-w-[30rem] ${className}`}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 24 440 326" role="img" aria-label={said} style={{ display: "block", width: "100%", height: "auto" }}>
        <title>{said}</title>

        {/* the scale: 25, 50, 75 and 100 */}
        <polygon points={ring(100)} fill="#FBFAF8" stroke="#D6CFC6" strokeWidth={1} />
        {[75, 50, 25].map((v) => <polygon key={v} points={ring(v)} fill="none" stroke="#E7E2DC" strokeWidth={1} strokeDasharray={v === 50 ? undefined : "2 3"} />)}
        {areas.map((a, i) => {
          const [x, y] = at(i, 100);
          return <line key={a.id} x1={CX} y1={CY} x2={x} y2={y} stroke="#E7E2DC" strokeWidth={1} />;
        })}

        {/* the second couple, behind */}
        {other && other.every((v) => v !== null) && (
          <polygon points={outline(other as number[])} fill={OTHER} fillOpacity={0.06} stroke={OTHER} strokeWidth={1.5} strokeDasharray="5 4" strokeLinejoin="round" />
        )}

        {/* this couple */}
        <polygon points={outline(areas.map((a) => a.score))} fill={ACCENT} fillOpacity={0.16} stroke={ACCENT} strokeWidth={1.8} strokeLinejoin="round" />
        {areas.map((a, i) => {
          const [x, y] = at(i, clamp(a.score));
          return <circle key={a.id} cx={x} cy={y} r={3} fill="#FFFFFF" stroke={ACCENT} strokeWidth={1.6} />;
        })}

        {/* the overall number */}
        <circle cx={CX} cy={CY} r={scores.band ? 33 : 27} fill="#FFFFFF" stroke="#E7E2DC" strokeWidth={1} />
        {scores.band ? (
          <>
            <text x={CX} y={CY - 5} textAnchor="middle" dominantBaseline="central" fontSize={13} fill={INK} fontFamily={DISPLAY_FONT}>{scores.band}</text>
            <text x={CX} y={CY + 12} textAnchor="middle" dominantBaseline="central" fontSize={12} fill={MUTED} fontFamily={TEXT_FONT}>{scores.overall}</text>
          </>
        ) : (
          <text x={CX} y={CY + 1} textAnchor="middle" dominantBaseline="central" fontSize={28} fill={INK} fontFamily={DISPLAY_FONT}>{scores.overall}</text>
        )}

        {/* axis labels: the number, then the area's name on one or two lines */}
        {areas.map((a, i) => {
          const [x, y] = at(i, 100, 14);
          const cos = Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / n);
          const sin = Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / n);
          const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
          const words = a.title.split(" ");
          // Side labels stack their words so they stay inside the picture; top and bottom run on one line.
          const lines = anchor === "middle" || words.length < 2 ? [a.title] : [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")];
          const height = 19 + lines.length * 15;
          const top = Math.abs(cos) < 0.2 ? (sin < 0 ? y - height + 4 : y + 4) : y - height / 2;
          const theirs = other?.[i];
          return (
            <text key={a.id} textAnchor={anchor} fontFamily={TEXT_FONT}>
              <tspan x={x} y={round(top + 14)} fontSize={a.band ? 15 : 17} fontWeight={600} fill={INK}>
                {a.band ?? a.score}
              </tspan>
              {a.band && (
                <tspan fontSize={12.5} fontWeight={500} fill={MUTED}>
                  {"  "}
                  {a.score}
                </tspan>
              )}
              {theirs !== null && theirs !== undefined && (
                <tspan fontSize={13.5} fontWeight={500} fill={OTHER}>
                  {"  "}
                  {theirs}
                </tspan>
              )}
              {lines.map((l, k) => (
                <tspan key={k} x={x} y={round(top + 14 + 17 + k * 15)} fontSize={13} fill={MUTED}>
                  {l}
                </tspan>
              ))}
            </text>
          );
        })}
      </svg>

      {compare && (
        <figcaption aria-hidden="true" className="mt-1 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[12.5px] text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-accent" />
            {label} <span className="font-semibold text-ink">{scores.band ?? scores.overall}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-sage-dark" />
            {compare.label} <span className="font-semibold text-ink">{compare.scores.overall}</span>
          </span>
        </figcaption>
      )}

      <ul className="sr-only">
        <li>{label}, Overall: {scores.band ? `${scores.band}, ` : ""}{scores.overall} out of 100</li>
        {areas.map((a) => <li key={a.id}>{a.title}: {a.band ? `${a.band}, ` : ""}{a.score} out of 100</li>)}
        {compare && <li>{compare.label}, Overall: {compare.scores.overall} out of 100</li>}
        {compare && areas.map((a, i) => (other?.[i] !== null && other?.[i] !== undefined ? <li key={a.id}>{compare.label}, {a.title}: {other[i]} out of 100</li> : null))}
      </ul>
    </figure>
  );
}
