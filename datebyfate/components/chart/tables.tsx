import type { CSSProperties } from "react";
import { BODIES, type Chart } from "@/lib/astro/types";
import { titleCase } from "@/lib/format";
import { EXTRA_NAMES, MINOR_ASPECT_NAMES, POINT_NAMES, SIGNS, houseOf, type AspectName, type MinorAspectName } from "@/lib/astro/zodiac";
import {
  ASPECT_COLORS, ASPECT_GLYPHS, EXTRA_GLYPHS, GLYPH_FONT, MINOR_ASPECT_COLOR, MINOR_ASPECT_GLYPHS, PLANET_GLYPHS, SIGN_GLYPHS,
  aspectsBetween, aspectsWithin, extraAspectsWithin, extraLons, minorAspectsBetween, minorAspectsWithin, splitLon, type WheelAspect,
} from "@/lib/astro/wheel";
import { elementClass } from "./palette";

const glyph: CSSProperties = { fontFamily: GLYPH_FONT, fontVariantEmoji: "text" };
const TH = "px-1 py-1.5 text-left text-xs font-semibold text-muted sm:px-2";
const TD = "px-1 py-1.5 align-middle sm:px-2";

function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

const MAJOR: AspectName[] = ["conjunction", "opposition", "square", "trine", "sextile"];
const MINOR: MinorAspectName[] = ["quincunx", "semisquare", "sesquiquadrate"];
const MAJOR_CLASS = { conjunction: "conjunction", opposition: "hard", square: "hard", trine: "flowing", sextile: "flowing" } as const;

/** What each aspect symbol stands for. `minorOnly` lists just the three minor aspects. */
export function AspectLegend({ minorOnly = false, majorOnly = false }: { minorOnly?: boolean; majorOnly?: boolean }) {
  const items = [
    ...(minorOnly ? [] : MAJOR.map((n) => ({ key: n, glyph: ASPECT_GLYPHS[n], name: titleCase(n), color: ASPECT_COLORS[MAJOR_CLASS[n]] }))),
    ...(majorOnly ? [] : MINOR.map((n) => ({ key: n, glyph: MINOR_ASPECT_GLYPHS[n], name: MINOR_ASPECT_NAMES[n], color: MINOR_ASPECT_COLOR }))),
  ];
  return (
    <ul aria-label="Aspect Symbols" className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((i) => (
        <li key={i.key} className="whitespace-nowrap">
          <span aria-hidden="true" className="mr-1" style={{ ...glyph, color: i.color, fontSize: "0.95rem", lineHeight: 1 }}>
            {i.glyph}
          </span>
          {i.name}
        </li>
      ))}
    </ul>
  );
}

/** "17°42′ ♓ Pisces", the sign glyph in the colour of its element. */
function Position({ lon }: { lon: number }) {
  const { sign, deg, min } = splitLon(lon);
  return (
    <>
      {deg}°{String(min).padStart(2, "0")}′
      <span aria-hidden="true" className={`mx-1 inline-block w-4 text-center ${elementClass(sign, "text")}`} style={{ ...glyph, fontSize: "1rem", lineHeight: 1 }}>
        {SIGN_GLYPHS[sign]}
      </span>
      {SIGNS[sign]!.name}
    </>
  );
}

/** Sun … Pluto, the North Node, Chiron and Juno and, with a birth time, the Vertex, Ascendant and Midheaven. */
export function PlacementsTable({ chart }: { chart: Chart }) {
  const houses = chart.houses;
  const rows: { key: string; glyph: string | null; short?: string; name: string; lon: number; house: number | null; retro: boolean }[] = BODIES.map((id) => ({
    key: id,
    glyph: PLANET_GLYPHS[id],
    name: POINT_NAMES[id],
    lon: chart.bodies[id].lon,
    house: houses ? houseOf(chart.bodies[id].lon, houses.cusps) : null,
    retro: chart.bodies[id].speed < 0,
  }));
  // Chiron, Juno and the Vertex (lib/astro/types.ts, `extra`): present on birth charts only.
  for (const [id, lon] of extraLons(chart)) {
    const p = chart.extra![id]!;
    rows.push({ key: id, glyph: id === "vertex" ? null : EXTRA_GLYPHS[id], short: id === "vertex" ? "VX" : undefined, name: EXTRA_NAMES[id], lon, house: houses ? houseOf(lon, houses.cusps) : null, retro: "speed" in p && p.speed < 0 });
  }
  if (houses) {
    rows.push({ key: "asc", glyph: null, short: "ASC", name: POINT_NAMES.asc, lon: houses.asc, house: null, retro: false });
    rows.push({ key: "mc", glyph: null, short: "MC", name: POINT_NAMES.mc, lon: houses.mc, house: null, retro: false });
  }
  return (
    // Scrolls inside its own box on the narrowest phones rather than pushing the card wider.
    <div className="relative max-w-full overflow-x-auto">
    <table className="w-full border-collapse text-[13px] text-ink sm:text-sm">
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className={TH}>
            Planet
          </th>
          <th scope="col" className={TH}>
            Position
          </th>
          {houses && (
            <th scope="col" className={`${TH} text-right`}>
              House
            </th>
          )}
          <th scope="col" className={`${TH} text-center`}>
            <abbr title="Retrograde" className="no-underline">
              Rx
            </abbr>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-b border-line last:border-b-0">
            <th scope="row" className={`${TD} whitespace-nowrap text-left font-medium`}>
              <span aria-hidden="true" className="mr-1 inline-block w-5 text-center text-muted sm:mr-2 sm:w-6" style={r.glyph ? { ...glyph, fontSize: "1.05rem", lineHeight: 1 } : { fontSize: "0.625rem", fontWeight: 600, letterSpacing: "0.02em" }}>
                {r.glyph ?? r.short}
              </span>
              {r.name}
            </th>
            <td className={`${TD} whitespace-nowrap tabular-nums`}><Position lon={r.lon} /></td>
            {houses && <td className={`${TD} text-right tabular-nums`}>{r.house ?? ""}</td>}
            <td className={`${TD} text-center`}>{r.retro ? <abbr title="Retrograde" className="no-underline">R</abbr> : null}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

interface AspectRow { key: string; color: string; left: string; mark: string; right: string; label: string; orb: number }

function AspectRows({ rows, caption }: { rows: AspectRow[]; caption?: string }) {
  return (
    <table className="w-full border-collapse text-sm text-ink">
      {caption && <caption className="mb-1 mt-5 text-left text-xs font-semibold uppercase tracking-wider text-muted">{caption}</caption>}
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className={TH}>
            Aspect
          </th>
          <th scope="col" className={`${TH} text-right`}>
            Orb
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-b border-line last:border-b-0">
            <th scope="row" className={`${TD} text-left font-normal`}>
              <span className="flex items-center gap-2">
                <Dot color={r.color} />
                <span aria-hidden="true" className="inline-block w-14 shrink-0 whitespace-nowrap text-muted" style={{ ...glyph, fontSize: "1rem", lineHeight: 1 }}>
                  {r.left} <span style={{ color: r.color }}>{r.mark}</span> {r.right}
                </span>
                <span>{r.label}</span>
              </span>
            </th>
            <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{r.orb.toFixed(1)}°</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const SHORT = { asc: "ASC", mc: "MC" } as const;

/**
 * The chart's own aspects, closest first: the major aspects between the planets, then those of
 * Chiron, Juno and the Vertex to the personal planets and angles (3° for Chiron and Juno; 2°, and
 * conjunction or opposition only, for the Vertex), then the minor aspects. The last two lists are
 * for reference: neither feeds the weighing of a placement or any score.
 */
export function AspectTable({ chart, extras = true }: { chart: Chart; extras?: boolean }) {
  const major: AspectRow[] = aspectsWithin(chart).map((a) => ({
    key: `${a.a}-${a.b}`, color: ASPECT_COLORS[a.cls], left: PLANET_GLYPHS[a.a], mark: ASPECT_GLYPHS[a.name], right: PLANET_GLYPHS[a.b],
    label: `${POINT_NAMES[a.a]} ${titleCase(a.name)} ${POINT_NAMES[a.b]}`, orb: a.orb,
  }));
  const points: AspectRow[] = !extras ? [] : extraAspectsWithin(chart).map((a) => ({
    key: `${a.point}-${a.target}`, color: ASPECT_COLORS[a.cls], left: EXTRA_GLYPHS[a.point], mark: ASPECT_GLYPHS[a.name],
    right: a.target === "asc" || a.target === "mc" ? SHORT[a.target] : PLANET_GLYPHS[a.target],
    label: `${EXTRA_NAMES[a.point]} ${titleCase(a.name)} ${POINT_NAMES[a.target]}`, orb: a.orb,
  }));
  const minor: AspectRow[] = !extras ? [] : minorAspectsWithin(chart).map((a) => ({
    key: `${a.a}-${a.b}`, color: MINOR_ASPECT_COLOR, left: PLANET_GLYPHS[a.a], mark: MINOR_ASPECT_GLYPHS[a.name], right: PLANET_GLYPHS[a.b],
    label: `${POINT_NAMES[a.a]} ${MINOR_ASPECT_NAMES[a.name]} ${POINT_NAMES[a.b]}`, orb: a.orb,
  }));
  return (
    <>
      {major.length ? <AspectRows rows={major} /> : <p className="text-sm text-muted">No major aspects within orb.</p>}
      {points.length > 0 && <AspectRows rows={points} caption="Chiron, Juno And The Vertex" />}
      {minor.length > 0 && (
        <>
          <AspectRows rows={minor} caption="Minor Aspects" />
          <AspectLegend minorOnly />
        </>
      )}
    </>
  );
}

/**
 * Cross table of the aspects between two charts: rows are the inner chart's bodies, columns the
 * outer chart's. The minor aspects are marked too, in their own colour, with a key underneath.
 */
const CELL_TINT: Record<string, string> = { hard: "#F6ECEE", flowing: "#EDF2EE", conjunction: "#F1EFEC" };

/**
 * Every pairing of one chart's planets with the other's. The major aspects only, by default: each
 * cell is tinted by kind (fusion, flowing, challenging) so the grid reads at a glance. The minor
 * aspects are listed in the aspect tables; pass `minor` to mark them here as well.
 */
export function AspectGrid({ inner, outer, innerLabel = "Inner chart", outerLabel = "Outer chart", minor: showMinor = false }: { inner: Chart; outer: Chart; innerLabel?: string; outerLabel?: string; minor?: boolean }) {
  const found = new Map(aspectsBetween(inner, outer).map((a) => [`${a.a}-${a.b}`, a]));
  const minor = new Map(showMinor ? minorAspectsBetween(inner, outer).map((a) => [`${a.a}-${a.b}`, a]) : []);
  const head = "h-9 text-center font-normal text-ink";
  return (
    <div className="relative w-full max-w-full overflow-x-auto">
      <table className="w-full table-fixed border-separate border-spacing-[2px] text-sm text-ink">
        <caption className="mb-2 whitespace-nowrap text-left text-xs text-muted">
          Rows: {innerLabel} · Columns: {outerLabel}
        </caption>
        <thead>
          <tr>
            <td className="w-7" />
            {BODIES.map((id) => (
              <th key={id} scope="col" title={`${outerLabel}: ${POINT_NAMES[id]}`} className={head}>
                <span aria-hidden="true" style={{ ...glyph, fontSize: "1.1rem", lineHeight: 1 }}>
                  {PLANET_GLYPHS[id]}
                </span>
                <span className="sr-only">{POINT_NAMES[id]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {BODIES.map((row) => (
            <tr key={row}>
              <th scope="row" title={`${innerLabel}: ${POINT_NAMES[row]}`} className={`${head} w-7`}>
                <span aria-hidden="true" style={{ ...glyph, fontSize: "1.1rem", lineHeight: 1 }}>
                  {PLANET_GLYPHS[row]}
                </span>
                <span className="sr-only">{POINT_NAMES[row]}</span>
              </th>
              {BODIES.map((col) => {
                const a = found.get(`${row}-${col}`);
                // The orbs never overlap, so a pair has a major aspect, a minor one, or neither.
                const m = a ? undefined : minor.get(`${row}-${col}`);
                const text = a ? `${POINT_NAMES[row]} ${titleCase(a.name)} ${POINT_NAMES[col]}, ${a.orb.toFixed(1)}° From Exact` : m ? `${POINT_NAMES[row]} ${MINOR_ASPECT_NAMES[m.name]} ${POINT_NAMES[col]}, ${m.orb.toFixed(1)}° From Exact` : undefined;
                return (
                  <td key={col} title={text} className="h-9 rounded-[5px] text-center" style={{ background: a ? CELL_TINT[a.cls] : "#FAF9F7" }}>
                    {a && (
                      <>
                        <span aria-hidden="true" style={{ ...glyph, color: ASPECT_COLORS[a.cls], fontSize: "1.05rem", lineHeight: 1, fontWeight: a.orb <= 2 ? 700 : 400 }}>
                          {ASPECT_GLYPHS[a.name]}
                        </span>
                        <span className="sr-only">{text}</span>
                      </>
                    )}
                    {m && (
                      <>
                        <span aria-hidden="true" style={{ ...glyph, color: MINOR_ASPECT_COLOR, fontSize: "0.9rem", lineHeight: 1 }}>
                          {MINOR_ASPECT_GLYPHS[m.name]}
                        </span>
                        <span className="sr-only">{text}</span>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <AspectLegend majorOnly={!showMinor} />
      <p className="mt-1 text-xs text-muted">A bold symbol is within 2° of exact.</p>
    </div>
  );
}
