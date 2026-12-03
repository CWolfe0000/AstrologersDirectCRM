"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Map as MapIcon } from "lucide-react";
import { api } from "@/lib/api";
import { BODIES, type BodyId } from "@/lib/astro";
import type { Person } from "@/lib/data/types";
import { useStore } from "@/lib/store";
import { cn, TODAY } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { usePremium } from "@/components/plan/premium";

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

export function LifeAnglesCard({ clientId, person }: { clientId: string; person: Person }) {
  const premium = usePremium();
  const defaults = useStore((s) => s.defaults);
  const [events, setEvents] = React.useState<Ev[] | null | "error">(null);
  const [filter, setFilter] = React.useState<Filter>("all");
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
      <CardBody className="pt-0">
        <p className="mb-3 text-[12.5px] text-muted">Saturn, Uranus, Neptune and Pluto crossing the natal angles, progressed and solar arc planets reaching them, and progressed stations, by age. Tr transit, Pr progressed, SA solar arc; hover for dates.</p>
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
            <ol className="gap-x-6 md:columns-2" aria-label="Life map">
              {list.map((e) => {
                const t = Date.parse(`${e.dates[0]}T12:00:00Z`);
                const near = Math.abs(t - now) < YEAR;
                const past = !near && t < now;
                const what = `${ADJ[e.kind]} ${BODIES[e.body].name} ${e.kind === "station" ? `turns ${e.turns}` : `conjunct ${e.angle}`}`;
                return (
                  <React.Fragment key={`${e.kind}${e.body}${e.angle ?? e.turns}${e.dates[0]}`}>
                    {e === nextUp && e !== list[0] && <li aria-hidden className="flex break-inside-avoid items-center gap-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-accent"><span className="h-px flex-1 bg-accent/40" />Today<span className="h-px flex-1 bg-accent/40" /></li>}
                    <li aria-label={`Age ${Math.floor(e.age)}, ${month(e.dates[0]!)}: ${what}${e.dates.length > 1 ? `, exact ${e.dates.length} times` : ""}`} title={`${what}: ${e.dates.length > 1 ? `exact ${e.dates.length} times, ${e.dates.map(month).join(", ")}` : month(e.dates[0]!)}`} className={cn("flex break-inside-avoid items-baseline gap-2 rounded-md px-2 py-[3px] text-[12.5px]", near ? "bg-[#FBF5E6] ring-1 ring-[#E9D6A6]" : "")}>
                      <span aria-hidden className={cn("w-[46px] shrink-0 tabular-nums", past ? "text-muted" : "font-semibold text-ink-3")}>Age {Math.floor(e.age)}</span>
                      <span aria-hidden className={cn("min-w-0 flex-1 truncate", past ? "text-muted" : "text-ink")}><span className="text-muted">{SHORT[e.kind]}</span> {BODIES[e.body].name} {e.kind === "station" ? (e.turns === "retrograde" ? "turns Rx" : "turns direct") : <>{"\u260C\uFE0E"} {ANG[e.angle!] ?? e.angle}</>}{e.dates.length > 1 && <span className="text-muted"> ×{e.dates.length}</span>}</span>
                      <span aria-hidden className="shrink-0 tabular-nums text-[11.5px] text-muted">{new Date(t).getUTCFullYear()}</span>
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
