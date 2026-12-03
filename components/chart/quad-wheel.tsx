"use client";

import * as React from "react";
import { ASPECTS, BODIES, SIGNS, degInSign, norm, type BodyId, type ChartPoints } from "@/lib/astro";
import { pointKey, type Contact, type Ring } from "@/lib/astro/quad";
import { useStore } from "@/lib/store";
import { resolvePalette } from "./wheel-palette";

/**
 * One to four charts in one wheel: the first in the middle (with its houses
 * and angles), the others as rings around it. Points with a tight contact are
 * ringed; a fast planet's trigger is ringed in gold. Lines in the centre join
 * the two ends of each contact.
 */
const C = 300;
const pt = (r: number, a: number) => {
  const rad = (a * Math.PI) / 180;
  return [Math.round((C + r * Math.cos(rad)) * 100) / 100, Math.round((C - r * Math.sin(rad)) * 100) / 100] as const;
};
function spread(items: { key: string; lon: number }[], minSep: number) {
  const sorted = [...items].sort((a, b) => a.lon - b.lon).map((i) => ({ ...i, pos: i.lon }));
  const n = sorted.length;
  for (let pass = 0; pass < 80 && n > 1; pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      const a = sorted[i]!, b = sorted[(i + 1) % n]!;
      const d = i === n - 1 ? b.pos + 360 - a.pos : b.pos - a.pos;
      if (d < minSep) { a.pos -= (minSep - d) / 2; b.pos += (minSep - d) / 2; moved = true; }
    }
    if (!moved) break;
  }
  return Object.fromEntries(sorted.map((s) => [s.key, norm(s.pos)])) as Record<string, number>;
}
const R_OUT = 292, R_ZOD = 256;
/** Mean daily motion: a progressed planet moving under a tenth of it is stationary (S). */
const MEAN: Partial<Record<string, number>> = { mercury: 1.38, venus: 1.2, mars: 0.524, jupiter: 0.083, saturn: 0.033, uranus: 0.0117, neptune: 0.006, pluto: 0.004, chiron: 0.02 };
const GOLD = "#C9A04A";

export function QuadWheel({ rings, contacts, triggers, selected, onSelect }: {
  rings: Ring[];
  contacts: Contact[];
  /** Indexes into contacts that are fast-planet triggers. */
  triggers: Set<number>;
  selected: string | null;
  onSelect: (k: string | null) => void;
}) {
  const [hover, setHover] = React.useState<string | null>(null);
  const defaults = useStore((s) => s.defaults);
  const pal = resolvePalette(defaults.wheelColors ?? "color", defaults.wheelPalette);
  const base = rings[0]!;
  const outer = rings.slice(1);
  const BAND = outer.length >= 3 ? 40 : 46;
  const focus = hover ?? selected;
  const ang = (lon: number) => 180 + norm(lon - base.points.asc);
  const baseOuter = R_ZOD - 4 - outer.length * BAND;
  const R_HOUSE = baseOuter - 40;
  const R_ASP = R_HOUSE - 12;
  const keyOf = (p: Contact["from"]) => pointKey(p.ring, p.id);
  const related = (c: Contact) => !focus || focus === keyOf(c.from) || focus === keyOf(c.to);
  const lit = new Set(contacts.flatMap((c) => [keyOf(c.from), keyOf(c.to)]));
  const gold = new Set([...triggers].flatMap((i) => (contacts[i] ? [keyOf(contacts[i]!.from), keyOf(contacts[i]!.to)] : [])));
  const involved = (k: string) => !focus || focus === k || contacts.some((c) => related(c) && (keyOf(c.from) === k || keyOf(c.to) === k));
  const lonOf = (pts: ChartPoints, id: BodyId) => (id === "asc" ? pts.asc : id === "mc" ? pts.mc : pts.bodies.find((b) => b.id === id)?.lon ?? 0);
  const sel = (k: string) => (e: React.MouseEvent) => { e.stopPropagation(); onSelect(selected === k ? null : k); };

  const glyphs = (ri: number, r: Ring, glyphR: number, tickR: number, color: string | null, small: boolean) => {
    // Outer rings with real angles show them as points too (a partner's Ascendant, a return's Midheaven).
    const items = [...r.points.bodies.map((b) => ({ id: b.id, lon: b.lon, speed: b.speed })), ...(ri > 0 && r.kind !== "transits" ? ([{ id: "asc", lon: r.points.asc, speed: 0 }, { id: "mc", lon: r.points.mc, speed: 0 }] as const) : [])];
    const pos = spread(items.map((b) => ({ key: b.id, lon: b.lon })), small ? 8.6 : 9.5);
    return items.map((b) => {
      const k = pointKey(ri, b.id as BodyId);
      const a = ang(pos[b.id]!);
      const [gx, gy] = pt(glyphR, a);
      const [t1x, t1y] = pt(tickR, ang(b.lon));
      const [t2x, t2y] = pt(tickR - 6, ang(b.lon));
      const [dx, dy] = pt(glyphR - (small ? 16 : 19), a);
      const fill = color ?? pal.planet(b.id as BodyId, "inner");
      const d = degInSign(b.lon);
      const angle = b.id === "asc" || b.id === "mc";
      const mean = MEAN[b.id];
      const stationary = r.kind === "progressed" && !!mean && Math.abs(b.speed) < mean * 0.1;
      return (
        <g key={k} className="cursor-pointer" opacity={involved(k) ? 1 : 0.25} onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)} onClick={sel(k)} data-point={k} data-lit={lit.has(k) ? (gold.has(k) ? "trigger" : "contact") : undefined}>
          <title>{`${r.label}: ${BODIES[b.id as BodyId].name} ${Math.floor(d)}°${String(Math.floor((d % 1) * 60)).padStart(2, "0")}′ ${SIGNS[Math.floor(norm(b.lon) / 30)]!.name}${stationary ? " (stationary)" : b.speed < 0 ? " ℞" : ""}`}</title>
          <line x1={t1x} y1={t1y} x2={t2x} y2={t2y} stroke={fill} strokeWidth={1.6} />
          {lit.has(k) && <circle cx={gx} cy={gy} r={small ? 13.5 : 15} fill={gold.has(k) ? "#F7EBCF" : "#F3E4E8"} stroke={gold.has(k) ? GOLD : "#B98A97"} strokeWidth={focus === k ? 2.2 : 1.3} />}
          {!lit.has(k) && focus === k && <circle cx={gx} cy={gy} r={15} fill="#FFFFFF" stroke={fill} strokeWidth={1.5} />}
          <text x={gx} y={gy} textAnchor="middle" dominantBaseline="central" className={angle || b.id === "vertex" ? undefined : "glyph"} fontSize={angle ? 11 : small ? 19 : 23} fontWeight={angle ? 700 : undefined} fill={fill} fontFamily={angle ? "Inter Variable, Inter, sans-serif" : undefined}>{BODIES[b.id as BodyId].glyph}</text>
          <text x={dx} y={dy} textAnchor="middle" dominantBaseline="central" fontSize={10.5} fontWeight={600} fill="#3B3740" fontFamily="Inter Variable, Inter, sans-serif">{Math.floor(d)}°{stationary ? "S" : b.speed < 0 ? "℞" : ""}</text>
        </g>
      );
    });
  };

  return (
    <svg viewBox="-68 -48 736 696" className="h-auto w-full select-none" onClick={() => onSelect(null)} role="img" aria-label={`Multi-wheel: ${rings.map((r) => r.label).join(", ")}`}>
      <circle cx={C} cy={C} r={R_OUT} fill="#FFFFFF" stroke="#D6CFC6" strokeWidth={1.2} />
      {SIGNS.map((s, i) => {
        const a0 = ang(i * 30), a1 = ang(i * 30 + 30);
        const [x0, y0] = pt(R_OUT, a0), [x1, y1] = pt(R_OUT, a1), [x2, y2] = pt(R_ZOD, a1), [x3, y3] = pt(R_ZOD, a0);
        const [gx, gy] = pt((R_OUT + R_ZOD) / 2, ang(i * 30 + 15));
        return (
          <g key={s.id}>
            <path d={`M${x0},${y0} A${R_OUT},${R_OUT} 0 0 0 ${x1},${y1} L${x2},${y2} A${R_ZOD},${R_ZOD} 0 0 1 ${x3},${y3} Z`} fill={pal.light[s.element]} stroke="#E7E2DC" strokeWidth={0.8} />
            <text x={gx} y={gy} textAnchor="middle" dominantBaseline="central" className="glyph" fontSize={21} fill={pal.strong[s.element]}>{s.glyph}</text>
          </g>
        );
      })}
      {outer.map((r, i) => {
        const o = R_ZOD - 4 - i * BAND;
        return (
          <g key={r.key}>
            <circle cx={C} cy={C} r={o} fill={i % 2 ? "#FBFAF8" : "#FFFFFF"} stroke="#D6CFC6" strokeWidth={1} />
            {glyphs(i + 1, r, o - 15, o, r.color, true)}
          </g>
        );
      })}
      <circle cx={C} cy={C} r={baseOuter} fill="#FDFCFA" stroke="#BDB5AC" strokeWidth={1.2} />
      {base.points.cusps.map((c, i) => {
        const angular = i % 3 === 0;
        const [x1, y1] = pt(R_ASP, ang(c));
        const [x2, y2] = pt(angular ? R_OUT + 6 : baseOuter, ang(c));
        const next = base.points.cusps[(i + 1) % 12]!;
        const [hx, hy] = pt((R_HOUSE + R_ASP) / 2, ang(norm(c + norm(next - c) / 2)));
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={angular ? "#29272B" : "#D6CFC6"} strokeWidth={angular ? 1.3 : 0.7} />
            <text x={hx} y={hy} textAnchor="middle" dominantBaseline="central" fontSize={10.5} fill="#8A847D" fontFamily="Inter Variable, Inter, sans-serif">{i + 1}</text>
          </g>
        );
      })}
      {([["AC", base.points.asc, "asc"], ["DC", norm(base.points.asc + 180), "asc"], ["MC", base.points.mc, "mc"], ["IC", norm(base.points.mc + 180), "mc"]] as [string, number, BodyId][]).map(([l, lon, id]) => {
        const [x, y] = pt(R_OUT + 24 + 22 * Math.abs(Math.cos((ang(lon) * Math.PI) / 180)), ang(lon));
        const d = degInSign(lon);
        const sign = SIGNS[Math.floor(norm(lon) / 30)]!;
        const k = pointKey(0, id);
        const on = (l === "AC" || l === "MC") && lit.has(k);
        return (
          <text key={l} x={x} y={y - 8} textAnchor="middle" fontFamily="Inter Variable, Inter, sans-serif" fill={on ? (gold.has(k) ? "#8A6A1E" : "#824B59") : "#29272B"} className="cursor-pointer" onClick={sel(k)} data-point={l === "AC" || l === "MC" ? k : undefined}>
            <title>{`${l} ${Math.floor(d)}°${String(Math.floor((d % 1) * 60)).padStart(2, "0")}′ ${sign.name}`}</title>
            <tspan x={x} dy="0" fontSize={13} fontWeight={700}>{l}</tspan>
            <tspan x={x} dy="15" fontSize={12} fontWeight={600}>{Math.floor(d)}°</tspan>
            <tspan className="glyph" fontSize={13} fill={pal.strong[sign.element]}>{sign.glyph}</tspan>
            <tspan fontSize={11} fontWeight={600}>{String(Math.floor((d % 1) * 60)).padStart(2, "0")}′</tspan>
          </text>
        );
      })}
      <circle cx={C} cy={C} r={R_HOUSE} fill="none" stroke="#E7E2DC" strokeWidth={1} />
      <circle cx={C} cy={C} r={R_ASP} fill="#FFFFFF" stroke="#E7E2DC" strokeWidth={1} />
      {glyphs(0, base, baseOuter - 20, baseOuter, null, false)}
      {contacts.map((c, i) => {
        const a = rings[c.from.ring], b = rings[c.to.ring];
        if (!a || !b) return null;
        const [x1, y1] = pt(R_ASP - 2, ang(lonOf(a.points, c.from.id)));
        const [x2, y2] = pt(R_ASP - 2, ang(lonOf(b.points, c.to.id)));
        const on = related(c);
        const trig = triggers.has(i);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={trig ? GOLD : pal.aspect(ASPECTS[c.type].nature)} strokeWidth={trig ? 2.6 : on && focus ? 2.4 : 1.6} strokeOpacity={on ? (focus ? 1 : 0.8) : 0.08} strokeDasharray={ASPECTS[c.type].nature === "soft" ? "5 3" : undefined} />;
      })}
    </svg>
  );
}
