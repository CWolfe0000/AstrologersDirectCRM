"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Map as MapIcon, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { BODIES, type BodyId } from "@/lib/astro";
import type { Person } from "@/lib/data/types";
import { useStore } from "@/lib/store";
import { cn, TODAY } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { usePremium } from "@/components/plan/premium";

/**
 * A whole life on one card: every conjunction to the natal angles by slow
 * transit, progression and solar arc, and every progressed station, birth to
 * 100, with today marked.
 */
type Ev = { kind: "transit" | "progressed" | "solar-arc" | "station"; body: BodyId; angle?: string; turns?: string; dates: string[]; age: number };
type Filter = "all" | Ev["kind"];
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" }, { id: "transit", label: "Slow Transits" }, { id: "progressed", label: "Progressed" }, { id: "solar-arc", label: "Solar Arc" }, { id: "station", label: "Stations" },
];
const ADJ: Record<Ev["kind"], string> = { transit: "Transiting", progressed: "Progressed", "solar-arc": "Solar Arc", station: "Progressed" };
const YEAR = 365.2422 * 86_400_000;
const month = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", year: "numeric" });
const cache = new Map<string, Promise<Ev[]>>();

export function LifeAnglesCard({ clientId, person }: { clientId: string; person: Person }) {
  const premium = usePremium();
  const defaults = useStore((s) => s.defaults);
  const [events, setEvents] = React.useState<Ev[] | null | "error">(null);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [whole, setWhole] = React.useState(false);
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
  const ageNow = (now - Date.parse(`${person.birth.date}T12:00:00Z`)) / YEAR;
  const list = events && events !== "error" ? events.filter((e) => filter === "all" || e.kind === filter) : [];
  // By default: the last five years and the next fifteen.
  const shown = whole ? list : list.filter((e) => e.age > ageNow - 5 && e.age < ageNow + 15);
  const nextUp = shown.find((e) => Date.parse(`${e.dates[0]}T12:00:00Z`) >= now);
  const decades = new Map<number, Ev[]>();
  for (const e of shown) { const d = Math.floor(e.age / 10) * 10; decades.set(d, [...(decades.get(d) ?? []), e]); }
  const wheel = `/app/timeline/wheel?rings=${encodeURIComponent(`natal.${clientId}~progressed.${clientId}~solar-arc.${clientId}~transits`)}`;

  return (
    <Card>
      <CardHeader title="Life Map: Planets on the Angles" icon={<MapIcon />} action={<Link href={wheel} className="text-[12.5px] font-medium text-accent hover:underline">Open Multi-Wheel</Link>} />
      <CardBody className="pt-0">
        <p className="mb-3 text-[12.5px] text-muted">Every conjunction to the natal Ascendant, Descendant, Midheaven and IC by slow transit (Jupiter to Pluto), progression and solar arc, and every progressed station, from birth to 100.</p>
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
            {shown.length === 0 && <p className="text-[13px] text-muted">Nothing in these years.</p>}
            <div className="space-y-4" aria-label="Life map">
              {[...decades.entries()].map(([d, evs]) => (
                <section key={d}>
                  <h3 className="mb-1 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-muted">Ages {d}–{d + 9}</h3>
                  <ul className="space-y-1">
                    {evs.map((e) => {
                      const t = Date.parse(`${e.dates[0]}T12:00:00Z`);
                      const near = Math.abs(t - now) < YEAR;
                      const past = !near && t < now;
                      return (
                        <React.Fragment key={`${e.kind}${e.body}${e.angle ?? e.turns}${e.dates[0]}`}>
                          {e === nextUp && e !== shown[0] && <li aria-hidden className="flex items-center gap-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent"><span className="h-px flex-1 bg-accent/40" />Today<span className="h-px flex-1 bg-accent/40" /></li>}
                          <li className={cn("flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-[13px]", near ? "border border-[#E9D6A6] bg-[#FBF5E6]" : past ? "opacity-55" : "")}>
                            <span className="w-[74px] shrink-0 tabular-nums text-[12px] text-muted">{month(e.dates[0]!)}<span className="block">Age {Math.floor(e.age)}</span></span>
                            {e.kind === "station" && <RotateCcw className="mt-0.5 size-3.5 shrink-0 text-[#A4801F]" />}
                            <span className="min-w-0 flex-1">
                              <span className="font-medium text-ink">{ADJ[e.kind]} {BODIES[e.body].name} {e.kind === "station" ? `turns ${e.turns}` : `conjunct ${e.angle}`}</span>
                              {e.dates.length > 1 && <span className="block text-[12px] text-muted">{e.dates.length} passes: {e.dates.map(month).join(", ")}</span>}
                            </span>
                          </li>
                        </React.Fragment>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setWhole((w) => !w)}>{whole ? "Show the Years Around Now" : `Show the Whole Life (${list.length})`}</Button>
          </>
        )}
      </CardBody>
    </Card>
  );
}
