"use client";

import * as React from "react";
import { ChevronDown, Shapes } from "lucide-react";
import { ASPECTS, BODIES, fmtDeg, fmtOrb, signOf, type BodyId } from "@/lib/astro";
import { api } from "@/lib/api";
import type { PatternLayer, PatternWindow, XPoint } from "@/lib/astro/cross-patterns";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Checkbox, Select } from "@/components/ui/input";
import { SourcingContext } from "./contact-source";
import Link from "next/link";
import { DAY, TECH, fmt, fmtRange, wheelHref } from "./labels";

const LAYERS: { id: PatternLayer; label: string; word: string; color: string; soft: string }[] = [
  { id: "natal", label: "Natal", word: "Natal", color: "#29272B", soft: "#E9E6E4" },
  { id: "progressed", label: "Progressed", word: "Progressed", color: TECH.progressed.color, soft: TECH.progressed.soft },
  { id: "solar-arc", label: "Solar Arc", word: "Solar Arc", color: TECH["solar-arc"].color, soft: TECH["solar-arc"].soft },
  { id: "transit", label: "Transits", word: "Transiting", color: TECH.transit.color, soft: TECH.transit.soft },
];
const layerOf = (id: PatternLayer) => LAYERS.find((l) => l.id === id)!;
const place = (lon: number) => `${fmtDeg(lon)} ${signOf(lon).name}`;
const pointLabel = (p: Pick<XPoint, "layer" | "id">) => `${layerOf(p.layer).word} ${BODIES[p.id as BodyId].name}`;
type Result = { windows: PatternWindow[]; total: number; stepDays: number; from: string; to: string };
const cache = new Map<string, Promise<Result>>();

function PointChip({ p }: { p: PatternWindow["points"][number] }) {
  const l = layerOf(p.layer);
  return (
    <span className="inline-flex items-baseline gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[12px]" style={{ background: l.soft, color: l.color }}>
      <span className="glyph text-[13px]" aria-hidden>{BODIES[p.id as BodyId].glyph}</span>{pointLabel(p)}{p.apex ? <span className="text-[10.5px] font-semibold uppercase tracking-wide"> · Apex</span> : null}
    </span>
  );
}

function Row({ w, asOf, open, onToggle, id, personId }: { w: PatternWindow; asOf: string; open: boolean; onToggle: () => void; id: string; personId?: string }) {
  const focus = w.points.find((p) => p.apex && p.layer !== "natal") ?? w.points.find((p) => p.layer !== "natal") ?? w.points[0]!;
  const moving = w.layers.filter((l) => l !== "natal") as ("transit" | "progressed" | "solar-arc")[];
  const now = w.fixed || (w.start.slice(0, 10) <= asOf && w.end.slice(0, 10) >= asOf);
  const when = w.fixed ? "Throughout" : `${w.startOpen ? "Before " : ""}${fmtRange(w.start, w.end)}${w.endOpen ? " +" : ""}`;
  const name = new Map(w.points.map((p) => [p.key, pointLabel(p)]));
  return (
    <li className="border-b border-line/70 last:border-0">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className="grid w-full grid-cols-[1fr_auto] items-start gap-x-4 gap-y-2 px-5 py-3 text-left hover:bg-canvas-2 md:grid-cols-[150px_1fr_250px_auto]">
        <span>
          <span className="block font-serif text-[18px] leading-6 text-ink">{w.kind}</span>
          <span className={cn("block text-[12px]", now ? "font-medium text-accent" : "text-muted")}>{w.fixed ? "Always in Place" : now ? "In Orb Now" : w.end.slice(0, 10) < asOf ? "Past" : "Coming"}</span>
        </span>
        <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted transition-transform md:order-last", open && "rotate-180")} aria-hidden />
        <span className="col-span-2 flex flex-wrap gap-1.5 md:col-span-1">{w.points.map((p) => <PointChip key={p.key} p={p} />)}</span>
        <span className="col-span-2 text-[12.5px] md:col-span-1">
          <span className="block font-medium text-ink">{when}</span>
          <span className="block text-muted">{w.fixed ? `Widest Aspect ${fmtOrb(w.maxOrb)}` : `Tightest ${fmt(w.peak)} · Widest Aspect ${fmtOrb(w.maxOrb)}`}</span>
        </span>
      </button>
      {open && (
        <div id={id} className="grid gap-5 border-t border-line/70 bg-canvas/60 px-5 py-4 lg:grid-cols-2">
          {personId && moving.length > 0 && <p className="text-[12.5px] lg:col-span-2"><Link href={wheelHref(personId, moving, w.fixed ? asOf : w.peak, { technique: focus.layer === "natal" ? "natal" : focus.layer, id: focus.id }, Math.max(1, Math.ceil(w.maxOrb)))} className="font-medium text-accent hover:underline">View Chart</Link> <span className="text-muted">Opens the Multi-Wheel on {fmt(w.fixed ? asOf : w.peak)} with {pointLabel(focus)} selected.</span></p>}
          <div>
            <h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">Positions{w.fixed ? "" : ` on ${fmt(w.peak)}`}</h4>
            <table className="w-full text-[12.5px]">
              <tbody>
                {w.points.map((p) => (
                  <tr key={p.key} className="border-b border-line/60 last:border-0"><td className="py-1.5 text-ink">{pointLabel(p)}{p.apex ? " (Apex)" : ""}</td><td className="py-1.5 text-right tabular-nums text-ink-3">{place(p.lon)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">Aspects and Orbs</h4>
            <table className="w-full text-[12.5px]">
              <tbody>
                {w.aspects.map((a) => (
                  <tr key={a.a + a.b} className="border-b border-line/60 last:border-0"><td className="py-1.5 text-ink-3">{name.get(a.a)} <span className="glyph mx-0.5" aria-hidden>{ASPECTS[a.type].glyph}</span><span className="sr-only">{ASPECTS[a.type].name}</span> {name.get(a.b)}</td><td className="py-1.5 text-ink-3">{ASPECTS[a.type].name}</td><td className="py-1.5 text-right tabular-nums text-ink-3">{fmtOrb(a.orb)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </li>
  );
}

/** T-squares and other patterns made across natal, progressed, solar arc and transiting points, and when each holds. */
export function PatternsForming({ asOf, range }: { asOf: string; range: { from: string; to: string } }) {
  const ctx = React.useContext(SourcingContext);
  const person = useStore((s) => s.people.find((p) => p.id === ctx?.personId));
  const defaults = useStore((s) => s.defaults);
  const [layers, setLayers] = React.useState<PatternLayer[]>(["natal", "progressed", "solar-arc"]);
  const [orb, setOrb] = React.useState(1.5);
  const [crossOnly, setCrossOnly] = React.useState(true);
  const [kind, setKind] = React.useState("all");
  const [open, setOpen] = React.useState<string | null>(null);
  const [all, setAll] = React.useState(false);
  const [showPast, setShowPast] = React.useState(false);
  const [got, setGot] = React.useState<Result | "loading" | { error: string }>("loading");
  const transits = layers.includes("transit");
  // Slow layers are followed two years back and five ahead; with transits, the range on screen (up to three years).
  const span = React.useMemo(() => {
    const day = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
    if (!transits) return { from: day(asOf, -730), to: day(asOf, 1826) };
    const to = range.to.slice(0, 10), cap = day(range.from.slice(0, 10), 1095);
    return { from: range.from.slice(0, 10), to: to > cap ? cap : to };
  }, [asOf, transits, range.from, range.to]);
  const toggle = (id: PatternLayer) => setLayers((ls) => (ls.includes(id) ? (ls.length > 1 ? ls.filter((x) => x !== id) : ls) : LAYERS.map((l) => l.id).filter((x) => x === id || ls.includes(x))));

  React.useEffect(() => {
    if (!person?.birth?.date) return;
    const body = { birth: person.birth, settings: { ...defaults, timeline: undefined }, from: span.from, to: span.to, layers, orb, crossOnly: crossOnly && layers.length > 1 };
    const key = JSON.stringify(body);
    let p = cache.get(key);
    if (!p) {
      p = api<{ patterns: Result }>("/api/v1/astro/patterns", { body }).then((r) => r.patterns);
      cache.set(key, p);
      if (cache.size > 40) cache.delete(cache.keys().next().value!);
      p.catch(() => cache.delete(key));
    }
    let live = true;
    setGot("loading");
    p.then((r) => live && setGot(r), (e: Error) => live && setGot({ error: e.message || "The patterns couldn’t be calculated." }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person?.birth, defaults.zodiac, defaults.houseSystem, span.from, span.to, layers, orb, crossOnly]);

  const windows = typeof got === "object" && "windows" in got ? got.windows : [];
  const kinds = [...new Set(windows.map((w) => w.kind))].sort();
  const list = React.useMemo(() => {
    const rank = (w: PatternWindow) => (w.fixed ? 0 : w.start.slice(0, 10) <= asOf && w.end.slice(0, 10) >= asOf ? 1 : w.start.slice(0, 10) > asOf ? 2 : 3);
    return windows.filter((w) => kind === "all" || w.kind === kind).sort((a, b) => rank(a) - rank(b) || (rank(a) === 3 ? b.end.localeCompare(a.end) : a.start.localeCompare(b.start)));
  }, [windows, kind, asOf]);
  const isPast = (w: PatternWindow) => !w.fixed && w.end.slice(0, 10) < asOf;
  const current = list.filter((w) => !isPast(w));
  const past = list.filter(isPast);
  const shown = all ? current : current.slice(0, 10);
  const keyOf = (w: PatternWindow) => `${w.kind}|${w.points.map((p) => p.key).join(",")}|${w.start}`;

  return (
    <Card>
      <CardHeader icon={<Shapes />} title="Patterns Forming" description="T-squares, grand crosses, grand trines, kites, yods and mystic rectangles made between the layers you switch on, with the dates each one holds." />
      <CardBody className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-line">
        <div>
          <p className="mb-1.5 text-[12.5px] font-medium text-ink">Layers</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Layers">
            {LAYERS.map((l) => {
              const onNow = layers.includes(l.id);
              return (
                <button key={l.id} type="button" aria-pressed={onNow} onClick={() => toggle(l.id)} className={cn("inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-colors", onNow ? "border-transparent" : "border-line bg-surface text-muted hover:text-ink")} style={onNow ? { background: l.soft, color: l.color } : undefined}>
                  <span className="size-2 rounded-full" style={{ background: onNow ? l.color : "#C9C4C0" }} aria-hidden />{l.label}
                </button>
              );
            })}
          </div>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-medium text-ink">Orb</span>
          <Select aria-label="Pattern Orb" value={String(orb)} onChange={(e) => setOrb(Number(e.target.value))} className="w-[90px]">
            {[1, 1.5, 2, 3].map((o) => <option key={o} value={o}>{o}°</option>)}
          </Select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-medium text-ink">Pattern</span>
          <Select aria-label="Pattern Type" value={kinds.includes(kind as never) ? kind : "all"} onChange={(e) => setKind(e.target.value)} className="w-[190px]">
            <option value="all">All Patterns</option>
            {kinds.map((k) => <option key={k} value={k}>{k}</option>)}
          </Select>
        </label>
        {layers.length > 1 && <div className="pb-1.5"><Checkbox label={<span className="text-[13px]">Only Patterns That Cross Layers</span>} checked={crossOnly} onChange={(e) => setCrossOnly(e.target.checked)} /></div>}
        <p className="ml-auto pb-2 text-[12.5px] text-muted" aria-live="polite">{got === "loading" ? "Calculating…" : "error" in got ? "" : `${current.length} Found${past.length ? ` · ${past.length} Past` : ""}`}</p>
      </CardBody>
      {typeof got === "object" && "error" in got ? (
        <CardBody className="text-[13px] text-danger" role="alert">{got.error}</CardBody>
      ) : got === "loading" ? (
        <CardBody className="text-[13px] text-muted">Following the layers through {fmt(span.from)} – {fmt(span.to)}…</CardBody>
      ) : list.length === 0 ? (
        <CardBody className="text-[13px] text-muted">No patterns between these layers within {orb}° from {fmt(span.from)} to {fmt(span.to)}. Try a wider orb or another layer.</CardBody>
      ) : current.length === 0 ? (
        <CardBody className="text-[13px] text-muted">Nothing in orb now or coming up before {fmt(span.to)}. Earlier patterns are under Past Patterns.</CardBody>
      ) : (
        <ul aria-label="Patterns Forming">
          {shown.map((w, i) => <Row key={keyOf(w)} id={`pf-${i}`} w={w} asOf={asOf} open={open === keyOf(w)} onToggle={() => setOpen(open === keyOf(w) ? null : keyOf(w))} personId={ctx?.personId} />)}
        </ul>
      )}
      {current.length > 10 && <div className="border-t border-line px-5 py-2.5"><button type="button" onClick={() => setAll(!all)} className="text-[13px] font-medium text-accent hover:underline">{all ? "Show Fewer" : `Show All ${current.length}`}</button></div>}
      {past.length > 0 && typeof got === "object" && !("error" in got) && (
        <div className="border-t border-line">
          <button type="button" aria-expanded={showPast} aria-controls="pf-past" onClick={() => setShowPast(!showPast)} className="flex w-full items-center justify-between gap-2 px-5 py-3 text-left hover:bg-canvas-2">
            <span className="text-[13px] font-medium text-ink">Past Patterns <span className="font-normal text-muted">· {past.length}, Most Recent First</span></span>
            <ChevronDown className={cn("size-4 text-muted transition", showPast && "rotate-180")} />
          </button>
          {showPast && (
            <ul id="pf-past" aria-label="Past Patterns" className="border-t border-line">
              {past.map((w, i) => <Row key={keyOf(w)} id={`pfp-${i}`} w={w} asOf={asOf} open={open === keyOf(w)} onToggle={() => setOpen(open === keyOf(w) ? null : keyOf(w))} personId={ctx?.personId} />)}
            </ul>
          )}
        </div>
      )}
      <CardBody className="border-t border-line text-[12px] leading-relaxed text-muted">
        <div className="text-left">
          Every aspect in a pattern is within the orb you choose. Checked from {fmt(span.from)} to {fmt(span.to)}{typeof got === "object" && "stepDays" in got ? `, ${got.stepDays < 1 ? "twice a day" : `every ${got.stepDays} days`}, so dates are good to about ${got.stepDays < 1 ? "a day" : `${got.stepDays} days`}` : ""}. Progressed points are the Sun, Moon, Mercury, Venus and Mars. Transits leave out the Moon, and with transits on the search covers the range on screen (up to three years). Solar arc points all move together, so a pattern made only of solar arc points is the natal pattern again and is left out when Natal is on; the solar arc Sun is the progressed Sun, and is listed once.
        </div>
      </CardBody>
    </Card>
  );
}
