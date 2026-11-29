import type { ReactNode } from "react";
import { BODIES, type AspectClass, type BodyId, type Chart, type ExtraId } from "@/lib/astro/types";
import { EXTRA_NAMES, MINOR_ASPECT_NAMES, POINT_NAMES, SIGNS, houseOf, norm360, ordinal } from "@/lib/astro/zodiac";
import { EXTRA_GLYPHS, GLYPH_FONT, PLANET_GLYPHS, RETROGRADE_GLYPH, SIGN_GLYPHS, aspectsBetween, aspectsWithin, degInSign, extraLons, formatLon, minorAspectsBetween, minorAspectsWithin, spreadLabels, type WheelAspect } from "@/lib/astro/wheel";
import type { Pattern } from "@/lib/astro/patterns";
import { ELEMENT_COLORS } from "./palette";

const C = 300; // centre of the 600 × 600 viewBox
const TEXT_FONT = 'Inter, "Inter Variable", system-ui, sans-serif';
const glyphStyle = { fontFamily: GLYPH_FONT, fontVariantEmoji: "text" } as const;

/** Everything that changes between the wheel on a white card and the wheel on a dark band. */
interface Theme {
  ink: string;
  outer: string;
  muted: string;
  /** The zodiac and planet ring. */
  ring: string;
  ringLine: string;
  segmentLine: string;
  tick: string;
  houseFill: string;
  aspectFill: string;
  aspectLine: string;
  cusp: string;
  houseNumber: string;
  aspects: Record<AspectClass, string>;
  /** The dotted lines of the minor aspects, and the glyphs of Chiron, Juno and the Vertex. */
  minor: string;
  extra: string;
  /** The sign band: fill (with its opacity) and glyph colour per element. */
  sign: (element: keyof typeof ELEMENT_COLORS) => { fill: string; fillOpacity: number; glyph: string };
  focus: string;
  tip: { fill: string; text: string; sub: string };
  /** Tints of the drawn aspect patterns. */
  pattern: { hard: string; flowing: string; yod: string; fill: number; line: number };
}

const LIGHT: Theme = {
  ink: "#29272B",
  outer: "#824B59",
  muted: "#68645F",
  ring: "#FFFFFF",
  ringLine: "#D6CFC6",
  segmentLine: "#FFFFFF",
  tick: "#C9C1B7",
  houseFill: "#FDFCFA",
  aspectFill: "#FFFFFF",
  aspectLine: "#E7E2DC",
  cusp: "#CFC7BD",
  houseNumber: "#8F8982",
  aspects: { hard: "#824B59", flowing: "#5E7266", conjunction: "#68645F" },
  minor: "#8F6420",
  extra: "#6B5A7A",
  sign: (e) => ({ fill: ELEMENT_COLORS[e][100], fillOpacity: 1, glyph: ELEMENT_COLORS[e].dark }),
  focus: "#824B59",
  tip: { fill: "#29272B", text: "#FFFFFF", sub: "#D6CFC6" },
  pattern: { hard: "#824B59", flowing: "#5E7266", yod: "#8F6420", fill: 0.09, line: 0.45 },
};

const DARK: Theme = {
  ink: "#F7F5F1",
  outer: "#E6B9C4",
  muted: "#BDB6AE",
  ring: "#322F35",
  ringLine: "#5A555E",
  segmentLine: "#29272B",
  tick: "#6E6872",
  houseFill: "#2D2A30",
  aspectFill: "#232125",
  aspectLine: "#4A464E",
  cusp: "#5A555E",
  houseNumber: "#A19A93",
  aspects: { hard: "#DC93A5", flowing: "#A3C2B1", conjunction: "#C9C3BB" },
  minor: "#E2C27A",
  extra: "#CDBFE0",
  sign: (e) => ({ fill: ELEMENT_COLORS[e].DEFAULT, fillOpacity: 0.42, glyph: ELEMENT_COLORS[e].light }),
  focus: "#F7F5F1",
  tip: { fill: "#F7F5F1", text: "#29272B", sub: "#4A464E" },
  pattern: { hard: "#DC93A5", flowing: "#A3C2B1", yod: "#E2C27A", fill: 0.13, line: 0.6 },
};

/** Point at radius r and screen angle a (degrees, counter-clockwise from 3 o'clock). */
function pt(r: number, a: number) {
  const rad = (a * Math.PI) / 180;
  return [Math.round((C + r * Math.cos(rad)) * 100) / 100, Math.round((C - r * Math.sin(rad)) * 100) / 100] as const;
}

export interface ChartWheelProps {
  /** The chart in the middle of the wheel. */
  chart: Chart;
  /** A second chart drawn as an outer ring (bi-wheel); aspect lines then run between the two charts. */
  outer?: Chart;
  /** Names the charts, for the accessible description and the caption of a bi-wheel. */
  label?: string;
  outerLabel?: string;
  className?: string;
  /** "dark" is drawn for a dark band (the night background): pale glyphs and lines, no white disc. Default "light". */
  tone?: "light" | "dark";
  /**
   * Where a planet links to. When it returns a string the planet is an ordinary link (an in-page
   * anchor such as "#venus" works without any script). `ring` says which chart of a bi-wheel it is in.
   */
  hrefFor?: (id: BodyId, ring: "inner" | "outer") => string | undefined;
  /** Where an aspect line links to: `aspect.a` is the inner chart's planet, `aspect.b` the other end. */
  lineHrefFor?: (aspect: WheelAspect) => string | undefined;
  /** Aspect patterns of `chart` (lib/astro/patterns.ts), drawn as lightly tinted shapes behind the aspect lines. */
  patterns?: Pattern[];
  /** False draws a still picture: nothing focusable, no tooltips. For print. Default true. */
  interactive?: boolean;
  /**
   * Chiron, Juno and (with a birth time) the Vertex, drawn smaller than the planets on each chart
   * that has them, and the minor aspects (quincunx, semi-square, sesquiquadrate) as thin dotted
   * lines. Default true.
   */
  extras?: boolean;
}

/**
 * The chart wheel. Server-rendered SVG with no script: hovering, focusing or tapping a planet
 * brightens its aspect lines, dims the rest and shows a small tooltip, all through the `.wheel`
 * rules in app/globals.css (which need `:has()`; without it the wheel is simply still).
 */
export function ChartWheel({ chart, outer, label = "Birth chart", outerLabel = "Second chart", className, tone = "light", hrefFor, lineHrefFor, patterns, interactive = true, extras = true }: ChartWheelProps) {
  const T = tone === "dark" ? DARK : LIGHT;
  const INK = T.ink;
  const ACCENT = T.outer;
  const MUTED = T.muted;
  /** An edge in the background colour behind text, so cusp lines passing under a label do not cut through it. */
  const halo = { stroke: T.ring, strokeWidth: 4, strokeLinejoin: "round", paintOrder: "stroke" } as const;
  const houses = chart.houses;
  const bi = !!outer;
  // The Ascendant sits at 9 o'clock; without a birth time 0° Aries does.
  const base = houses ? houses.asc : 0;
  const ang = (lon: number) => 180 + norm360(lon - base);

  const R_OUT = 270;
  const R_ZOD = 236;
  const R_SPLIT = 187;
  const R_HOUSE = bi ? 134 : 158;
  const R_ASP = houses ? (bi ? 117 : 138) : R_HOUSE;
  const inR = bi ? { glyph: 168, deg: 148, edge: R_SPLIT, font: 18, degFont: 9.5 } : { glyph: 207, deg: 181, edge: R_ZOD, font: 22, degFont: 11.5 };
  const outR = { glyph: 218, deg: 198, edge: R_ZOD, font: 18, degFont: 9.5 };

  // Chiron, Juno and the Vertex take their place among the planets' labels, so nothing overlaps.
  const innerExtras = extras ? extraLons(chart) : [];
  const outerExtras = extras && outer ? extraLons(outer) : [];
  const slots = (c: Chart, ex: [ExtraId, number][]) => [...BODIES.map((id) => ({ key: id as BodyId | ExtraId, lon: c.bodies[id].lon })), ...ex.map(([id, lon]) => ({ key: id as BodyId | ExtraId, lon }))];
  const innerPos = spreadLabels(slots(chart, innerExtras), bi ? 9.5 : 9);
  const outerPos = outer ? spreadLabels(slots(outer, outerExtras), 7.5) : null;
  const aspects = outer ? aspectsBetween(chart, outer) : aspectsWithin(chart);
  // Listed and drawn only: the minor aspects take no part in any weighing or score.
  const minors = !extras ? [] : outer ? minorAspectsBetween(chart, outer) : minorAspectsWithin(chart);

  const name = outer ? `${label} (inner wheel) with ${outerLabel} (outer wheel)` : label;
  const title = `Chart wheel: ${name}`;

  // Which bodies each body is joined to, so the stylesheet can keep those bright when one is pointed at.
  const keyA = (id: BodyId) => `i-${id}`;
  const keyB = (id: BodyId) => `${outer ? "o" : "i"}-${id}`;
  const links = new Map<string, string[]>();
  for (const asp of aspects) {
    links.set(keyA(asp.a), [...(links.get(keyA(asp.a)) ?? []), keyB(asp.b)]);
    links.set(keyB(asp.b), [...(links.get(keyB(asp.b)) ?? []), keyA(asp.a)]);
  }
  for (const m of minors) {
    links.set(keyA(m.a), [...(links.get(keyA(m.a)) ?? []), keyB(m.b)]);
    links.set(keyB(m.b), [...(links.get(keyB(m.b)) ?? []), keyA(m.a)]);
  }
  const aspectWord = (asp: WheelAspect) => `${POINT_NAMES[asp.a]} ${asp.name} ${outer ? `${outerLabel}: ` : ""}${POINT_NAMES[asp.b]}, ${asp.orb.toFixed(1)}° from exact`;
  const tips: ReactNode[] = [];

  /** The tick at a body's true position and the hairline leading to its (possibly moved) label. */
  const renderLeader = (id: string, lon: number, display: number, r: typeof inR, color: string, who: string) => {
    const trueA = ang(lon);
    const [t1x, t1y] = pt(r.edge, trueA);
    const [t2x, t2y] = pt(r.edge - 5, trueA);
    const [lx, ly] = pt(r.glyph + r.font * 0.5, ang(display));
    return (
      <g key={`${who}-${id}`}>
        <line x1={t1x} y1={t1y} x2={t2x} y2={t2y} stroke={color} strokeWidth={1.3} />
        <line x1={t2x} y1={t2y} x2={lx} y2={ly} stroke={color} strokeOpacity={0.35} strokeWidth={0.8} />
      </g>
    );
  };

  const renderBody = (id: BodyId, c: Chart, display: number, r: typeof inR, color: string, who: string | null, ring: "inner" | "outer") => {
    const b = c.bodies[id];
    const a = ang(display);
    const [gx, gy] = pt(r.glyph, a);
    const [dx, dy] = pt(r.deg, a);
    const retro = b.speed < 0;
    const key = `${ring === "inner" ? "i" : "o"}-${id}`;
    const house = houses ? houseOf(b.lon, houses.cusps) : null;
    const said = `${who ? `${who}: ` : ""}${POINT_NAMES[id]} ${formatLon(b.lon)}${retro ? " retrograde" : ""}${house ? `, ${ordinal(house)} house` : ""}`;
    const marks = (
      <>
        {interactive ? (
          <>
            <circle cx={gx} cy={gy} r={r.font * 0.78} fill="transparent" />
            <circle className="wheel-ring" cx={gx} cy={gy} r={r.font * 0.74} fill="none" stroke={T.focus} strokeWidth={1.6} />
          </>
        ) : (
          <title>{said}</title>
        )}
        <text x={gx} y={gy} textAnchor="middle" dominantBaseline="central" fontSize={r.font} fill={color} style={glyphStyle} {...halo}>
          {PLANET_GLYPHS[id]}
        </text>
        <text x={dx} y={dy} textAnchor="middle" dominantBaseline="central" fontSize={r.degFont} fill={MUTED} fontFamily={TEXT_FONT} {...halo}>
          {Math.floor(degInSign(b.lon))}°
          {retro && (
            <tspan fontSize={r.degFont - 1} style={glyphStyle}>
              {RETROGRADE_GLYPH}
            </tspan>
          )}
        </text>
      </>
    );
    if (!interactive) return <g key={key}>{marks}</g>;

    // The tooltip: name, position and house, set just inside the glyph and kept within the picture.
    const lines = [POINT_NAMES[id], `${formatLon(b.lon)}${retro ? " · Retrograde" : ""}`, ...(house ? [`${ordinal(house)} House`] : [])];
    const w = Math.max(...lines.map((l) => l.length)) * 6.3 + 22;
    const h = lines.length * 16 + 12;
    // Far enough toward the centre that the box clears the glyph, whichever side of the wheel it is on.
    const rad = (a * Math.PI) / 180;
    const [cx, cy] = pt(r.glyph - r.font * 0.8 - 6 - (Math.abs(Math.cos(rad)) * w) / 2 - (Math.abs(Math.sin(rad)) * h) / 2, a);
    const x = Math.round(Math.min(596 - w, Math.max(4, cx - w / 2)));
    const y = Math.round(Math.min(596 - h, Math.max(4, cy - h / 2)));
    tips.push(
      <g key={key} className="wheel-tip" data-k={key} aria-hidden="true" fontFamily={TEXT_FONT}>
        <rect x={x} y={y} width={Math.round(w)} height={h} rx={7} fill={T.tip.fill} />
        {lines.map((l, i) => (
          <text key={i} x={x + 11} y={y + 18 + i * 16} fontSize={i === 0 ? 12.5 : 11.5} fontWeight={i === 0 ? 600 : 400} fill={i === 0 ? T.tip.text : T.tip.sub}>
            {l}
          </text>
        ))}
      </g>,
    );
    const shared = { className: "wheel-body", "data-k": key, "data-links": (links.get(key) ?? []).join(" ") || undefined, "aria-label": said } as const;
    const href = hrefFor?.(id, ring);
    return href ? (
      <a key={key} href={href} {...shared}>
        {marks}
      </a>
    ) : (
      <g key={key} tabIndex={0} {...shared}>
        {marks}
      </g>
    );
  };

  /** Chiron, Juno or the Vertex: a smaller glyph with its degree, described by a title (not focusable). */
  const renderExtra = (id: ExtraId, c: Chart, display: number, r: typeof inR, who: string | null, ring: "inner" | "outer") => {
    const p = c.extra![id]!;
    const a = ang(display);
    const [gx, gy] = pt(r.glyph, a);
    const [dx, dy] = pt(r.deg, a);
    const retro = "speed" in p && p.speed < 0;
    // Houses are the inner chart's, as for the planets.
    const house = houses ? houseOf(p.lon, houses.cusps) : null;
    const said = `${who ? `${who}: ` : ""}${EXTRA_NAMES[id]} ${formatLon(p.lon)}${retro ? " retrograde" : ""}${house ? `, ${ordinal(house)} house` : ""}`;
    const word = id === "vertex";
    return (
      <g key={`${ring}-${id}`} className="wheel-extra">
        <title>{said}</title>
        <text x={gx} y={gy} textAnchor="middle" dominantBaseline="central" fontSize={word ? r.font * 0.52 : r.font * 0.82} fontWeight={word ? 600 : undefined} fill={T.extra} fontFamily={word ? TEXT_FONT : undefined} style={word ? undefined : glyphStyle} {...halo}>
          {EXTRA_GLYPHS[id]}
        </text>
        <text x={dx} y={dy} textAnchor="middle" dominantBaseline="central" fontSize={r.degFont - 1} fill={MUTED} fontFamily={TEXT_FONT} {...halo}>
          {Math.floor(degInSign(p.lon))}°
          {retro && (
            <tspan fontSize={r.degFont - 2} style={glyphStyle}>
              {RETROGRADE_GLYPH}
            </tspan>
          )}
        </text>
      </g>
    );
  };

  /** A pattern as a shape on the aspect circle; a stellium as a band across its sign. */
  const renderPattern = (p: Pattern, i: number) => {
    const edge = bi ? R_SPLIT : R_ZOD;
    if (p.kind === "stellium") {
      if (p.sign === undefined) return null;
      const color = tone === "dark" ? ELEMENT_COLORS[SIGNS[p.sign]!.element].light : ELEMENT_COLORS[SIGNS[p.sign]!.element].DEFAULT;
      const a0 = ang(p.sign * 30), a1 = ang(p.sign * 30 + 30);
      const [x0, y0] = pt(edge, a0);
      const [x1, y1] = pt(edge, a1);
      const [x2, y2] = pt(R_ASP, a1);
      const [x3, y3] = pt(R_ASP, a0);
      return (
        <path key={i} d={`M${x0},${y0} A${edge},${edge} 0 0 0 ${x1},${y1} L${x2},${y2} A${R_ASP},${R_ASP} 0 0 1 ${x3},${y3} Z`} fill={color} fillOpacity={T.pattern.fill + 0.03} stroke={color} strokeOpacity={T.pattern.line} strokeWidth={0.8}>
          <title>{p.title}</title>
        </path>
      );
    }
    const color = p.kind === "grand-trine" ? T.pattern.flowing : p.kind === "yod" ? T.pattern.yod : T.pattern.hard;
    const points = p.bodies.map((id) => pt(R_ASP - 3, ang(chart.bodies[id].lon)).join(",")).join(" ");
    return (
      <polygon key={i} points={points} fill={color} fillOpacity={T.pattern.fill} stroke={color} strokeOpacity={T.pattern.line} strokeWidth={1.2} strokeLinejoin="round">
        <title>{p.title}</title>
      </polygon>
    );
  };

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" role="img" aria-label={title} className={`wheel${className ? ` ${className}` : ""}`} data-tone={tone} style={{ display: "block", width: "100%", height: "auto" }}>
      <title>{title}</title>

      {/* zodiac ring */}
      <circle cx={C} cy={C} r={R_OUT} fill={T.ring} stroke={T.ringLine} strokeWidth={1.2} />
      {SIGNS.map((s, i) => {
        const a0 = ang(i * 30);
        const a1 = ang(i * 30 + 30);
        const [x0, y0] = pt(R_OUT, a0);
        const [x1, y1] = pt(R_OUT, a1);
        const [x2, y2] = pt(R_ZOD, a1);
        const [x3, y3] = pt(R_ZOD, a0);
        const [gx, gy] = pt((R_OUT + R_ZOD) / 2, ang(i * 30 + 15));
        const band = T.sign(s.element);
        return (
          <g key={s.name}>
            <title>{s.name}</title>
            <path d={`M${x0},${y0} A${R_OUT},${R_OUT} 0 0 0 ${x1},${y1} L${x2},${y2} A${R_ZOD},${R_ZOD} 0 0 1 ${x3},${y3} Z`} fill={band.fill} fillOpacity={band.fillOpacity} stroke={T.segmentLine} strokeWidth={1.2} />
            <text x={gx} y={gy} textAnchor="middle" dominantBaseline="central" fontSize={20} fill={band.glyph} style={glyphStyle}>
              {SIGN_GLYPHS[i]}
            </text>
          </g>
        );
      })}

      {/* degree ticks: every degree, longer at 5° and 10° */}
      {Array.from({ length: 360 }, (_, i) => {
        if (i % 30 === 0) return null;
        const a = ang(i);
        const len = i % 10 === 0 ? 7 : i % 5 === 0 ? 5 : 2.5;
        const [x1, y1] = pt(R_ZOD, a);
        const [x2, y2] = pt(R_ZOD - len, a);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={T.tick} strokeWidth={i % 5 === 0 ? 0.8 : 0.5} />;
      })}
      <circle cx={C} cy={C} r={R_ZOD} fill="none" stroke={T.ringLine} strokeWidth={1} />
      {bi && <circle cx={C} cy={C} r={R_SPLIT} fill="none" stroke={T.ringLine} strokeWidth={0.9} strokeDasharray="2 3" />}
      {houses && <circle cx={C} cy={C} r={R_HOUSE} fill={T.houseFill} stroke={T.ringLine} strokeWidth={1} />}
      <circle cx={C} cy={C} r={R_ASP} fill={T.aspectFill} stroke={houses ? T.aspectLine : T.ringLine} strokeWidth={1} />

      {/* house cusps and numbers */}
      {houses &&
        houses.cusps.map((cusp, i) => {
          const angular = i % 3 === 0;
          const a = ang(cusp);
          const [x1, y1] = pt(R_ASP, a);
          const [x2, y2] = pt(angular ? R_OUT + 5 : R_ZOD, a);
          const next = houses.cusps[(i + 1) % 12]!;
          const mid = norm360(cusp + norm360(next - cusp) / 2);
          const [hx, hy] = pt((R_HOUSE + R_ASP) / 2, ang(mid));
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={angular ? INK : T.cusp} strokeWidth={angular ? 1.4 : 0.8} />
              <text x={hx} y={hy} textAnchor="middle" dominantBaseline="central" fontSize={10.5} fill={T.houseNumber} fontFamily={TEXT_FONT}>
                {i + 1}
              </text>
            </g>
          );
        })}

      {/* the angles */}
      {houses &&
        [
          { lon: houses.asc, short: "ASC", name: "Ascendant" },
          { lon: houses.asc + 180, short: "DSC", name: "Descendant" },
          { lon: houses.mc, short: "MC", name: "Midheaven" },
          { lon: houses.mc + 180, short: "IC", name: "Imum Coeli" },
        ].map((x) => {
          const [lx, ly] = pt(R_OUT + 16, ang(x.lon));
          return (
            <text key={x.short} x={lx} y={ly} textAnchor="middle" dominantBaseline="central" fontSize={10.5} fontWeight={600} letterSpacing={0.3} fill={INK} fontFamily={TEXT_FONT}>
              <title>{`${x.name} ${formatLon(x.lon)}`}</title>
              {x.short}
            </text>
          );
        })}

      {/* aspect patterns, behind the lines */}
      {patterns && patterns.length > 0 && <g className="wheel-patterns">{patterns.map(renderPattern)}</g>}

      {/* aspect lines: between the two charts in a bi-wheel, otherwise within the chart */}
      {aspects.map((asp) => {
        const lonA = chart.bodies[asp.a].lon;
        const lonB = (outer ?? chart).bodies[asp.b].lon;
        const [x1, y1] = pt(R_ASP - 3, ang(lonA));
        const [x2, y2] = pt(R_ASP - 3, ang(lonB));
        const opacity = Math.round(Math.max(tone === "dark" ? 0.3 : 0.2, 0.95 - 0.75 * (asp.orb / 10)) * 100) / 100;
        const key = `${asp.a}-${asp.b}`;
        const shared = { className: "wheel-line", "data-a": keyA(asp.a), "data-b": keyB(asp.b), opacity } as const;
        const drawn = (
          <>
            <title>{aspectWord(asp)}</title>
            {/* a wide invisible stroke, so a thin line can be pointed at */}
            {interactive && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={9} />}
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={T.aspects[asp.cls]} strokeWidth={asp.orb < 2 ? 1.5 : 1} strokeLinecap="round" />
          </>
        );
        const href = interactive ? lineHrefFor?.(asp) : undefined;
        return href ? (
          <a key={key} href={href} aria-label={aspectWord(asp)} {...shared}>
            {drawn}
          </a>
        ) : (
          <g key={key} {...shared}>
            {drawn}
          </g>
        );
      })}
      {/* minor aspects: thin dotted lines, drawn and listed only */}
      {minors.map((m) => {
        const [x1, y1] = pt(R_ASP - 3, ang(chart.bodies[m.a].lon));
        const [x2, y2] = pt(R_ASP - 3, ang((outer ?? chart).bodies[m.b].lon));
        return (
          <g key={`minor-${m.a}-${m.b}`} className="wheel-line" data-a={keyA(m.a)} data-b={keyB(m.b)} opacity={tone === "dark" ? 0.75 : 0.65}>
            <title>{`${POINT_NAMES[m.a]} ${MINOR_ASPECT_NAMES[m.name].toLowerCase()} ${outer ? `${outerLabel}: ` : ""}${POINT_NAMES[m.b]}, ${m.orb.toFixed(1)}° from exact`}</title>
            {interactive && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={9} />}
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={T.minor} strokeWidth={0.9} strokeDasharray="0.1 3.6" strokeLinecap="round" />
          </g>
        );
      })}
      {/* where each body meets the aspect circle */}
      {BODIES.map((id) => {
        const [x, y] = pt(R_ASP - 3, ang(chart.bodies[id].lon));
        return <circle key={id} cx={x} cy={y} r={1.8} fill={INK} />;
      })}
      {outer &&
        BODIES.map((id) => {
          const [x, y] = pt(R_ASP - 3, ang(outer.bodies[id].lon));
          return <circle key={id} cx={x} cy={y} r={1.8} fill={T.aspectFill} stroke={ACCENT} strokeWidth={1} />;
        })}

      {/* bodies: every tick and leader first, so no leader crosses a glyph */}
      {BODIES.map((id) => renderLeader(id, chart.bodies[id].lon, innerPos[id], inR, INK, "inner"))}
      {outer && outerPos && BODIES.map((id) => renderLeader(id, outer.bodies[id].lon, outerPos[id], outR, ACCENT, "outer"))}
      {innerExtras.map(([id, lon]) => renderLeader(id, lon, innerPos[id], inR, T.extra, "inner"))}
      {outer && outerPos && outerExtras.map(([id, lon]) => renderLeader(id, lon, outerPos[id], outR, T.extra, "outer"))}
      {BODIES.map((id) => renderBody(id, chart, innerPos[id], inR, INK, outer ? label : null, "inner"))}
      {outer && outerPos && BODIES.map((id) => renderBody(id, outer, outerPos[id], outR, ACCENT, outerLabel, "outer"))}
      {innerExtras.map(([id]) => renderExtra(id, chart, innerPos[id], inR, outer ? label : null, "inner"))}
      {outer && outerPos && outerExtras.map(([id]) => renderExtra(id, outer, outerPos[id], outR, outerLabel, "outer"))}

      {/* which ring is whose */}
      {outer && (
        <g fontFamily={TEXT_FONT} fontSize={11.5}>
          <circle cx={10} cy={13} r={3.5} fill={INK} />
          <text x={19} y={13} dominantBaseline="central" fill={INK}>
            Inner: {label}
          </text>
          <circle cx={10} cy={30} r={3.5} fill={ACCENT} />
          <text x={19} y={30} dominantBaseline="central" fill={ACCENT}>
            Outer: {outerLabel}
          </text>
        </g>
      )}

      {/* tooltips last, so they sit above everything; shown by the stylesheet */}
      {tips}
    </svg>
  );
}
