"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, Loader2, Map as MapIcon } from "lucide-react";
import { api } from "@/lib/api";
import { ASPECTS, BODIES, fmtDeg, fmtOrb, signOf, type AspectId, type BodyId } from "@/lib/astro";
import type { Person } from "@/lib/data/types";
import { useStore } from "@/lib/store";
import { cn, TODAY } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { usePremium } from "@/components/plan/premium";
import { wheelHref } from "@/components/timeline/labels";

/**
 * A whole life on one card, youngest to oldest: Saturn to Pluto crossing the
 * natal angles, progressed and solar arc planets reaching them, and progressed
 * stations, birth to 100, one line each, with today marked.
 */
type Ev = { kind: "transit" | "progressed" | "solar-arc" | "station"; body: BodyId; angle?: string; turns?: string; dates: string[]; age: number };
type Filter = "all" | Ev["kind"];
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" }, { id: "transit", label: "Transits" }, { id: "progressed", label: "Progressed" }, { id: "solar-arc", label: "Solar Arc" }, { id: "station", label: "Stations" },
];
const ADJ: Record<Ev["kind"], string> = { transit: "Transiting", progressed: "Progressed", "solar-arc": "Solar Arc", station: "Progressed" };
const SHORT: Record<Ev["kind"], string> = { transit: "Tr", progressed: "Pr", "solar-arc": "SA", station: "Pr" };
const ANG: Record<string, string> = { Ascendant: "Asc", Descendant: "Dsc", Midheaven: "MC", IC: "IC" };
const YEAR = 365.2422 * 86_400_000;
const month = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", year: "numeric" });
const cache = new Map<string, Promise<Ev[]>>();

type DetailData = {
  orb: number;
  lon: number;
  window: { start: string; end: string; startOpen: boolean; endOpen: boolean };
  aspects: { layer: "natal" | "progressed" | "solar-arc" | "transit"; id: string; aspect: AspectId; exact: string[]; closestOrb: number; closest: string }[];
  eclipses: { date: string; kind: string; lon: number; aspect: AspectId; orb: number }[];
};
const detailCache = new Map<string, Promise<DetailData>>();
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
const LAYER: Record<DetailData["aspects"][number]["layer"], string> = { natal: "Natal", progressed: "Progressed", "solar-arc": "Solar Arc", transit: "Transiting" };
const title = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** One line of the Life Map opened up: how long it is in orb, what the planet aspects meanwhile, and eclipses on the angle. */
function Detail({ e, person, what }: { e: Ev; person: Person; what: string }) {
  const tech = e.kind === "station" ? "progressed" : e.kind;
  const defaults = useStore((s) => s.defaults);
  const [d, setD] = React.useState<DetailData | null | "error">(null);
  React.useEffect(() => {
    const body = { birth: person.birth, settings: { zodiac: defaults.zodiac, houseSystem: defaults.houseSystem, node: (defaults as { node?: string }).node }, event: { kind: e.kind, body: e.body, angle: e.angle, dates: e.dates } };
    const key = JSON.stringify(body);
    let p = detailCache.get(key);
    if (!p) { p = api<{ detail: DetailData }>("/api/v1/astro/life-detail", { body }).then((r) => r.detail); detailCache.set(key, p); p.catch(() => detailCache.delete(key)); }
    let live = true;
    p.then((x) => live && setD(x), () => live && setD("error"));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.kind, e.body, e.angle, e.dates[0]]);
  const box = "mb-2 mt-1 rounded-lg border border-line bg-canvas/70 px-3 py-2.5 text-[12px] text-ink-3";
  if (d === null) return <div className={box}><span className="flex items-center gap-2 text-muted"><Loader2 className="size-3.5 animate-spin" /> Working it out…</span></div>;
  if (d === "error") return <div className={box}>This couldn’t be calculated just now.</div>;
  const station = e.kind === "station";
  const groups = (["natal", "progressed", "solar-arc", "transit"] as const).map((l) => ({ l, list: d.aspects.filter((a) => a.layer === l) })).filter((g) => g.list.length);
  return (
    <div className={box} role="region" aria-label={`${what}: Details`}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-muted">{station ? "Turns At" : "Angle"}</dt><dd className="tabular-nums">{fmtDeg(d.lon)} {signOf(d.lon).name}</dd>
        <dt className="text-muted">Exact</dt><dd>{e.dates.map(day).join(", ")}</dd>
        {station
          ? <><dt className="text-muted">Followed</dt><dd>{day(d.window.start)} – {day(d.window.end)} (a Year Either Side)</dd></>
          : <><dt className="text-muted">In Orb ({d.orb}°)</dt><dd>{d.window.startOpen ? "Before " : ""}{day(d.window.start)} – {day(d.window.end)}{d.window.endOpen ? " +" : ""}</dd></>}
      </dl>
      <p className="mt-2"><Link href={wheelHref(person.id, [tech], e.dates[0]!, { technique: tech, id: e.body }, 1)} className="font-medium text-accent hover:underline">View Chart</Link> <span className="text-muted">on {day(e.dates[0]!)}</span></p>
      <p className="mb-1 mt-3 text-[10.5px] font-semibold uppercase tracking-wide text-muted">Aspects It Makes {station ? "Around the Station" : "While in Orb"}</p>
      {groups.length === 0 ? <p className="text-muted">None to natal, progressed, solar arc or slow transiting points.</p> : groups.map((g) => (
        <div key={g.l} className="mt-1.5">
          <p className="font-medium text-ink">{LAYER[g.l]}</p>
          <ul>
            {g.list.map((a) => (
              <li key={a.id + a.aspect} className="border-b border-line/60 py-1 last:border-0">
                <span className="block text-ink"><span className="glyph mr-1" aria-hidden>{ASPECTS[a.aspect].glyph}</span>{title(ASPECTS[a.aspect].name)} {LAYER[g.l]} {BODIES[a.id as BodyId].name}</span>
                <span className="block tabular-nums text-muted">{a.exact.length ? `Exact ${a.exact.map(day).join(", ")}` : `Within ${fmtOrb(a.closestOrb)}, ${day(a.closest)}`}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="mb-1 mt-3 text-[10.5px] font-semibold uppercase tracking-wide text-muted">Eclipses on {station ? "This Degree" : "the Angle"} Meanwhile</p>
      {d.eclipses.length === 0 ? <p className="text-muted">None within 5° (conjunct, opposite or square).</p> : (
        <ul>
          {d.eclipses.map((x) => (
            <li key={x.date} className="border-b border-line/60 py-1 last:border-0">
              <span className="block text-ink">{title(x.kind)} at {fmtDeg(x.lon)} {signOf(x.lon).name}, {title(ASPECTS[x.aspect].name)} ({fmtOrb(x.orb)})</span>
              <span className="block tabular-nums text-muted">{day(x.date)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-muted">Aspects are the five major ones, to natal points, the progressed Sun to Mars, solar arc points and transiting Jupiter to Pluto, the Node and Chiron. Dates are good to about {e.kind === "transit" ? "a day" : "five days"}.</p>
    </div>
  );
}

export function LifeAnglesCard({ clientId, person }: { clientId: string; person: Person }) {
  const premium = usePremium();
  const defaults = useStore((s) => s.defaults);
  const [events, setEvents] = React.useState<Ev[] | null | "error">(null);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [open, setOpen] = React.useState<string | null>(null);
  const key = person.birth?.date ? JSON.stringify([person.birth, defaults.zodiac, defaults.houseSystem]) : null;
  React.useEffect(() => {
    if (!premium || !key) return;
    let p = cache.get(key);
    if (!p) {
      p = api<{ events: Ev[] }>("/api/v1/astro/life-angles", { body: { birth: person.birth, settings: { zodiac: defaults.zodiac, houseSystem: defaults.houseSystem } } }).then((r) => r.events);
      cache.set(key, p);
    }
    let live = true;
    p.then((x) => live && setEvents(x), () => { cache.delete(key); if (live) setEvents("error"); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, premium]);
  if (!premium || !key) return null;

  const now = Date.parse(`${TODAY}T12:00:00Z`);
  const list = events && events !== "error" ? events.filter((e) => filter === "all" || e.kind === filter) : [];
  const nextUp = list.find((e) => Date.parse(`${e.dates[0]}T12:00:00Z`) >= now);
  const wheel = `/app/timeline/wheel?rings=${encodeURIComponent(`natal.${clientId}~progressed.${clientId}~solar-arc.${clientId}~transits`)}`;

  return (
    <Card>
      <CardHeader title="Life Map: Planets on the Angles" icon={<MapIcon />} action={<Link href={wheel} className="text-[12.5px] font-medium text-accent hover:underline">Open Multi-Wheel</Link>} />
      <CardBody>
        <p className="mb-3 text-[12.5px] text-muted">Saturn, Uranus, Neptune and Pluto crossing the natal angles, progressed and solar arc planets reaching them, and progressed stations, by age. Tr transit, Pr progressed, SA solar arc. Select a line for its orb, the aspects the planet makes meanwhile, and eclipses.</p>
        <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Show">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className={cn("rounded-full border px-2.5 py-1 text-[12px]", filter === f.id ? "border-accent bg-accent text-white" : "border-line bg-surface text-ink-3 hover:bg-canvas-2")}>{f.label}</button>
          ))}
        </div>
        {events === null ? (
          <p className="flex items-center gap-2 text-[13px] text-muted"><Loader2 className="size-4 animate-spin" /> Working out a lifetime…</p>
        ) : events === "error" ? (
          <p className="text-[13px] text-muted">This couldn’t be calculated just now.</p>
        ) : (
          <>
            {list.length === 0 && <p className="text-[13px] text-muted">Nothing to show.</p>}
            <ol className="gap-x-6 md:columns-2" aria-label="Life Map">
              {list.map((e) => {
                const t = Date.parse(`${e.dates[0]}T12:00:00Z`);
                const near = Math.abs(t - now) < YEAR;
                const past = !near && t < now;
                const what = `${ADJ[e.kind]} ${BODIES[e.body].name} ${e.kind === "station" ? `turns ${e.turns}` : `conjunct ${e.angle}`}`;
                const k = `${e.kind}${e.body}${e.angle ?? e.turns}${e.dates[0]}`;
                return (
                  <React.Fragment key={k}>
                    {e === nextUp && e !== list[0] && <li aria-hidden className="flex break-inside-avoid items-center gap-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-accent"><span className="h-px flex-1 bg-accent/40" />Today<span className="h-px flex-1 bg-accent/40" /></li>}
                    <li aria-label={`Age ${Math.floor(e.age)}, ${month(e.dates[0]!)}: ${what}${e.dates.length > 1 ? `, exact ${e.dates.length} times` : ""}`} title={`${what}: ${e.dates.length > 1 ? `exact ${e.dates.length} times, ${e.dates.map(month).join(", ")}` : month(e.dates[0]!)}`} className="break-inside-avoid">
                      <button type="button" aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)} className={cn("flex w-full items-baseline gap-2 rounded-md px-2 py-[3px] text-left text-[12.5px] hover:bg-canvas-2", near ? "bg-[#FBF5E6] ring-1 ring-[#E9D6A6]" : "", open === k && "bg-canvas-2")}>
                      <span aria-hidden className={cn("w-[46px] shrink-0 tabular-nums", past ? "text-muted" : "font-semibold text-ink-3")}>Age {Math.floor(e.age)}</span>
                      <span aria-hidden className={cn("min-w-0 flex-1 truncate", past ? "text-muted" : "text-ink")}><span className="text-muted">{SHORT[e.kind]}</span> {BODIES[e.body].name} {e.kind === "station" ? (e.turns === "retrograde" ? "turns Rx" : "turns direct") : <>{"\u260C\uFE0E"} {ANG[e.angle!] ?? e.angle}</>}{e.dates.length > 1 && <span className="text-muted"> ×{e.dates.length}</span>}</span>
                      <span aria-hidden className="shrink-0 tabular-nums text-[11.5px] text-muted">{new Date(t).getUTCFullYear()}</span>
                      <ChevronDown aria-hidden className={cn("size-3 shrink-0 self-center text-muted transition-transform", open === k && "rotate-180")} />
                      </button>
                      {open === k && <Detail e={e} person={person} what={what} />}
                    </li>
                  </React.Fragment>
                );
              })}
            </ol>
          </>
        )}
      </CardBody>
    </Card>
  );
}
