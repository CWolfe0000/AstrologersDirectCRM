"use client";

import * as React from "react";
import { ASPECTS, fmtDeg, fmtOrb, signOf, type BodyId, type TimelineDefaults } from "@/lib/astro";
import { api } from "@/lib/api";
import { fetchTimeline } from "@/lib/astro/timeline-client";
import type { BirthData, ChartPoints, ChartSettings } from "@/lib/astro/types";
import type { TimelineContact } from "@/lib/astro/timeline";
import { cycleAround, lifecycleOf } from "@/lib/astro/activation";
import { useStore } from "@/lib/store";
import { DEFAULT_BACKGROUND } from "./timeline-options";
import { DAY, fmt, pointName, sourceName } from "./labels";

/** Whose timeline is shown and with which orbs: what the source lines are calculated from. */
export const SourcingContext = React.createContext<{ personId: string; opts: TimelineDefaults } | null>(null);

const lifecycleCache = new Map<string, Promise<TimelineContact | null>>();

/** The whole life of one contact: recalculated for just that contact, 18 months either side of the As Of date. */
export function useFullContact(c: TimelineContact, personId: string, asOf: string, opts: TimelineDefaults) {
  const person = useStore((s) => s.people.find((p) => p.id === personId));
  const defaults = useStore((s) => s.defaults);
  const [full, setFull] = React.useState<TimelineContact | null | "loading">(c.events ? null : "loading");
  React.useEffect(() => {
    if (c.events || !person?.birth) return setFull(null);
    // Progressions and solar arcs already carry their whole passes (calculated well beyond the range).
    if (c.cycle?.length) return setFull({ ...c, windows: c.cycle });
    // Three years back and three years ahead (two calculations, each within the three-year limit, meeting at the As Of date).
    const at = Date.parse(`${asOf}T00:00:00Z`);
    const day = (n: number) => new Date(at + n * DAY).toISOString().slice(0, 10);
    const ranges: [string, string][] = [[day(-1090), day(-1)], [day(0), day(1090)]];
    const src = c.source as BodyId;
    const options = {
      transits: c.technique === "transit",
      progressions: c.technique === "progressed",
      solarArcs: c.technique === "solar-arc",
      lunations: false,
      transitBodies: c.technique === "transit" ? [src] : [],
      progressedBodies: c.technique === "progressed" ? [src] : [],
      aspects: [c.aspect],
      targets: [c.target],
      orbs: opts.orbs,
      transitOrbs: opts.transitOrbs,
      backgroundBodies: opts.backgroundBodies ?? DEFAULT_BACKGROUND,
    };
    const key = JSON.stringify([person.birth, defaults.zodiac, defaults.houseSystem, ranges, options]);
    let p = lifecycleCache.get(key);
    if (!p) {
      p = Promise.all(ranges.map(([from, to]) => fetchTimeline(person.birth, { ...defaults, timeline: undefined }, from, to, options))).then((rs) => {
        const parts = rs.map((r) => r.timeline.contacts.find((x) => x.id === c.id)).filter(Boolean) as TimelineContact[];
        if (!parts.length) return null;
        // Keep the cycle around the As Of date: passes less than a year apart.
        return { ...parts[0]!, windows: cycleAround(parts.flatMap((x) => x.windows), at + DAY / 2) };
      });
      lifecycleCache.set(key, p);
    }
    let live = true;
    setFull("loading");
    p.then((x) => live && setFull(x), () => { lifecycleCache.delete(key); if (live) setFull(null); });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id, asOf, person?.birth, c.cycle]);
  return full;
}


type Moving = Partial<Record<"transit" | "progressed" | "solar-arc", Map<string, { lon: number; speed: number }>>>;
const movingCache = new Map<string, Promise<Map<string, { lon: number; speed: number }>>>();
const OPS = { transit: "positions", progressed: "progressed", "solar-arc": "solar-arc" } as const;

/** Where the moving points are at noon UTC on a date (Swiss Ephemeris), for one technique. Cached. */
export function movingAt(tech: keyof typeof OPS, date: string, birth: BirthData, defaults: ChartSettings) {
  const settings = { ...defaults, timeline: undefined };
  const key = JSON.stringify([tech, date, birth, defaults.zodiac, defaults.houseSystem, (defaults as { node?: string }).node]);
  let p = movingCache.get(key);
  if (!p) {
    const body = tech === "transit" ? { utc: `${date}T12:00:00Z`, settings } : { birth, target: date, settings };
    p = api<{ points: ChartPoints }>(`/api/v1/astro/${OPS[tech]}`, { body }).then((r) => {
      const map = new Map<string, { lon: number; speed: number }>(r.points.bodies.map((b) => [b.id, { lon: b.lon, speed: b.speed }]));
      if (tech === "solar-arc") { map.set("asc", { lon: r.points.asc, speed: 0 }); map.set("mc", { lon: r.points.mc, speed: 0 }); }
      return map;
    });
    movingCache.set(key, p);
    p.catch(() => movingCache.delete(key));
  }
  return p;
}

/** Where the moving points are at noon UTC on a date (Swiss Ephemeris), per technique. */
function useMoving(date: string, technique: TimelineContact["technique"]) {
  const ctx = React.useContext(SourcingContext);
  const person = useStore((s) => s.people.find((p) => p.id === ctx?.personId));
  const defaults = useStore((s) => s.defaults);
  const [got, setGot] = React.useState<Moving[keyof Moving] | null | "loading">("loading");
  React.useEffect(() => {
    if (!person?.birth || !(technique in OPS)) return setGot(null);
    const tech = technique as keyof typeof OPS;
    const p = movingAt(tech, date, person.birth, defaults);
    let live = true;
    setGot("loading");
    p.then((x) => live && setGot(x), () => live && setGot(null));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, technique, person?.birth, defaults.zodiac, defaults.houseSystem]);
  return got;
}

const place = (lon: number) => `${fmtDeg(lon)} ${signOf(lon).name}`;

/**
 * The figures behind one contact on a date: both positions, the orb now against the orb allowed,
 * when it is in orb and when it is exact. So a score can always be checked against the chart.
 */
export function ContactSource({ c, date, targetLon, className }: { c: TimelineContact; date: string; targetLon: number | undefined; className?: string }) {
  const ctx = React.useContext(SourcingContext);
  const moving = useMoving(date, c.technique);
  const full = useFullContact(c, ctx?.personId ?? "", date, ctx?.opts ?? ({ orbs: {}, transitOrbs: {} } as never));
  const at = Date.parse(`${date}T12:00:00Z`);
  const cls = className ?? "mt-2 rounded-lg bg-canvas/70 px-3 py-2.5 text-[12px] text-ink-3";
  const Row = ({ k, children }: { k: string; children: React.ReactNode }) => (
    <>
      <dt className="text-[10.5px] font-medium uppercase tracking-wide text-muted">{k}</dt>
      <dd className="min-w-0 tabular-nums">{children}</dd>
    </>
  );
  const grid = "grid grid-cols-[72px_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5 leading-snug";

  if (c.events) {
    const limit = c.technique === "eclipse" ? ctx?.opts.orbs.eclipse : ctx?.opts.orbs.lunation;
    return (
      <dl className={`${cls} ${grid}`} data-source={c.id}>
        {targetLon !== undefined && <Row k="Natal">{pointName(c.target)} {place(targetLon)}</Row>}
        {c.events.map((e) => (
          <Row key={e.utc} k={fmt(e.utc, { month: "short", day: "numeric" })}>
            {e.eclipse ? e.eclipse.replace(/\b\w/g, (x) => x.toUpperCase()) : e.kind === "new" ? "New Moon" : "Full Moon"} at {place(e.lon)}
            <span className="block text-muted">Orb {fmtOrb(e.orb)}{limit ? ` of ${fmtOrb(limit)} Allowed` : ""} · {fmt(e.utc)}</span>
          </Row>
        ))}
      </dl>
    );
  }

  const src = moving && moving !== "loading" ? moving.get(c.source) : undefined;
  const limit = ctx ? (c.technique === "transit" ? ctx.opts.transitOrbs?.[c.source as BodyId] ?? ctx.opts.orbs.transit : ctx.opts.orbs.directed) : undefined;
  let orb: number | null = null;
  if (src && targetLon !== undefined) {
    const sep = Math.abs(((src.lon - targetLon + 540) % 360) - 180);
    orb = Math.abs(sep - ASPECTS[c.aspect].angle);
  }
  const L = lifecycleOf(full && full !== "loading" ? full : c, at);
  const cur = L?.windows.find((w) => Date.parse(w.start) <= at && at <= Date.parse(w.end)) ?? L?.windows[0];
  const exacts = L ? L.exacts.map((x) => `${fmt(new Date(x.t).toISOString())}${x.retrograde ? " ℞" : ""}`) : [];
  const edge = (iso: string, open: boolean, word: string) => (open ? `${word} ${fmt(iso)}` : fmt(iso));
  return (
    <dl className={`${cls} ${grid}`} data-source={c.id}>
      <Row k="Moving">{moving === "loading" ? <span className="text-muted">Calculating…</span> : src ? <>{sourceName(c)} {place(src.lon)}{src.speed < 0 ? " ℞" : ""}</> : <span className="text-muted">Not Available</span>}</Row>
      {targetLon !== undefined && <Row k="Natal">{pointName(c.target)} {place(targetLon)}</Row>}
      {orb !== null && (
        <Row k="Orb">
          <b className="font-semibold text-ink">{fmtOrb(orb)}</b>{limit ? ` of ${fmtOrb(limit)} Allowed` : ""} · {ASPECTS[c.aspect].name} ({ASPECTS[c.aspect].angle}°)
          <span className="block text-muted">On {fmt(date)}</span>
        </Row>
      )}
      {cur && <Row k="In Orb">{edge(cur.start, cur.startOpen, "Since Before")} – {edge(cur.end, cur.endOpen, "Past")}</Row>}
      {cur && <Row k="Exact">{exacts.length ? exacts.map((x) => <span key={x} className="block">{x}</span>) : "Not Exact In This Pass"}</Row>}
    </dl>
  );
}
