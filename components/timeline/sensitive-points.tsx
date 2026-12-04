"use client";

import * as React from "react";
import { ChevronDown, Crosshair } from "lucide-react";
import { ASPECTS, BODIES, aspectVerb, fmtDeg, fmtOrb, signOf, type BodyId } from "@/lib/astro";
import type { TimelineContact } from "@/lib/astro/timeline";
import type { ActivationModel } from "@/lib/astro/activation";
import { HARD_ASPECTS, MAJOR_ASPECTS, overlapping, sensitiveDegrees, sensitiveEvents, type SensitiveDegree, type SensitiveEvent, type SensitiveHit } from "@/lib/astro/sensitive";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Checkbox, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/tabs";
import { SourcingContext, movingAt } from "./contact-source";
import Link from "next/link";
import { TECH, fmt, fmtRange, wheelHref } from "./labels";

const place = (lon: number) => `${fmtDeg(lon)} ${signOf(lon).name}`;
const hitName = (h: SensitiveHit) => (h.point ? BODIES[h.point].name : `${BODIES[h.mid![0]].name}/${BODIES[h.mid![1]].name} Midpoint`);
const moverName = (e: Pick<SensitiveEvent, "technique" | "source">) => {
  const n = BODIES[e.source as BodyId].name;
  return e.technique === "progressed" ? `Progressed ${n}` : e.technique === "solar-arc" ? `Solar Arc ${n}` : `Transiting ${n}`;
};
const dist = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/**
 * A degree every one of whose natal points is squared has a twin opposite it that
 * squares the same points. Look up where the planet really is to tell them apart.
 */
function useEvents(deg: SensitiveDegree, contacts: TimelineContact[]) {
  const ctx = React.useContext(SourcingContext);
  const person = useStore((s) => s.people.find((p) => p.id === ctx?.personId));
  const defaults = useStore((s) => s.defaults);
  const all = React.useMemo(() => sensitiveEvents(deg, contacts), [deg, contacts]);
  const [here, setHere] = React.useState<Set<string> | null>(deg.twoSided ? null : new Set());
  React.useEffect(() => {
    if (!deg.twoSided) return;
    if (!person?.birth) return setHere(new Set(all.map((e) => e.key)));
    let live = true;
    Promise.all(all.map(async (e) => {
      const at = (await movingAt(e.technique as "transit" | "progressed" | "solar-arc", e.closest.slice(0, 10), person.birth, defaults)).get(e.source);
      return !at || dist(at.lon, deg.lon) < 90 ? e.key : null;
    })).then((keys) => live && setHere(new Set(keys.filter(Boolean) as string[])), () => live && setHere(new Set(all.map((e) => e.key))));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deg.key, all, person?.birth]);
  if (!deg.twoSided) return { events: all, loading: false };
  return { events: here ? all.filter((e) => here.has(e.key)) : [], loading: !here };
}

function HitChip({ h }: { h: SensitiveHit }) {
  return (
    <span className="inline-flex items-baseline gap-1 whitespace-nowrap rounded-md border border-line bg-canvas px-1.5 py-0.5 text-[12px] text-ink-3" title={`${ASPECTS[h.aspect].name} ${hitName(h)}, ${fmtOrb(h.orb)} from exact`}>
      <span className="glyph text-[13px]" aria-hidden>{ASPECTS[h.aspect].glyph}</span>
      {h.point ? <><span className="glyph text-[13px]" aria-hidden>{BODIES[h.point].glyph}</span> {BODIES[h.point].name}</> : <>{BODIES[h.mid![0]].name}/{BODIES[h.mid![1]].name}</>}
      <span className="tabular-nums text-muted">{fmtOrb(h.orb)}</span>
    </span>
  );
}

function Row({ deg, contacts, asOf, open, onToggle, onOpenContact }: { deg: SensitiveDegree; contacts: TimelineContact[]; asOf: string; open: boolean; onToggle: () => void; onOpenContact: (c: TimelineContact) => void }) {
  const { events, loading } = useEvents(deg, contacts);
  const personId = React.useContext(SourcingContext)?.personId;
  const next = events.find((e) => e.end.slice(0, 10) >= asOf);
  const now = next && next.start.slice(0, 10) <= asOf;
  const span = (e: Pick<SensitiveEvent, "start" | "end" | "startOpen" | "endOpen">) => `${e.startOpen ? "Before " : ""}${fmtRange(e.start, e.end)}${e.endOpen ? " +" : ""}`;
  const id = `sp-${deg.key.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <li className="border-b border-line/70 last:border-0">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className="grid w-full grid-cols-[1fr_auto] items-start gap-x-4 gap-y-2 px-5 py-3 text-left hover:bg-canvas-2 md:grid-cols-[150px_1fr_230px_auto]">
        <span>
          <span className="block font-serif text-[18px] leading-6 text-ink"><span className="glyph mr-1 text-[15px]" aria-hidden>{signOf(deg.lon).glyph}</span>{place(deg.lon)}</span>
          <span className="block text-[12px] text-muted">{deg.points} Natal Point{deg.points === 1 ? "" : "s"}{deg.hits.length > deg.points ? `, ${deg.hits.length - deg.points} Midpoint${deg.hits.length - deg.points === 1 ? "" : "s"}` : ""}</span>
        </span>
        <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted transition-transform md:order-last", open && "rotate-180")} aria-hidden />
        <span className="col-span-2 md:col-span-1">
          <span className="flex flex-wrap gap-1.5">{deg.hits.map((h) => <HitChip key={`${h.id}${h.aspect}${h.side}`} h={h} />)}</span>
          {deg.pattern && <span className="mt-1.5 inline-block rounded-full bg-accent-50 px-2 py-0.5 text-[11.5px] font-medium text-accent">{deg.pattern}</span>}
        </span>
        <span className="col-span-2 text-[12.5px] md:col-span-1">
          {loading ? <span className="text-muted">Checking…</span> : next ? (
            <>
              <span className="block font-medium text-ink"><span className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ background: TECH[next.technique].color }} aria-hidden />{moverName(next)}</span>
              <span className="block text-muted">{now ? "In Orb Now · " : "Next · "}{span(next)}</span>
            </>
          ) : <span className="text-muted">{events.length ? "No Later Hits in This Range" : "No Hits in This Range"}</span>}
        </span>
      </button>
      {open && (
        <div id={id} className="space-y-4 border-t border-line/70 bg-canvas/60 px-5 py-4">
          <div>
            <h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">What a Planet at {place(deg.lon)} Touches</h4>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[12.5px]">
                <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-muted"><th className="py-1.5 font-medium">Natal</th><th className="py-1.5 font-medium">Position</th><th className="py-1.5 font-medium">Aspect</th><th className="py-1.5 font-medium">Exact At</th><th className="py-1.5 text-right font-medium">Orb From This Degree</th></tr></thead>
                <tbody>
                  {deg.hits.map((h) => (
                    <tr key={`${h.id}${h.aspect}${h.side}`} className="border-b border-line/60 last:border-0">
                      <td className="py-1.5 text-ink">{hitName(h)}</td>
                      <td className="py-1.5 tabular-nums text-ink-3">{place(h.lon)}</td>
                      <td className="py-1.5 text-ink-3"><span className="glyph mr-1" aria-hidden>{ASPECTS[h.aspect].glyph}</span>{ASPECTS[h.aspect].name}</td>
                      <td className="py-1.5 tabular-nums text-ink-3">{place(h.exactAt)}</td>
                      <td className="py-1.5 text-right tabular-nums text-ink-3">{fmtOrb(h.orb)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">When It Is Triggered</h4>
            {loading ? <p className="text-[12.5px] text-muted">Checking where each planet is…</p> : events.length === 0 ? (
              <p className="text-[12.5px] text-muted">Nothing reaches two or more of these points together in the range on screen. Widen the range or the timeline’s orbs to look further.</p>
            ) : (
              <ul className="space-y-2">
                {events.map((e) => {
                  const also = overlapping(e, events);
                  return (
                    <li key={e.key} className="rounded-lg border border-line bg-surface px-3 py-2.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <p className="text-[13px] font-medium text-ink"><span className="mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10.5px] font-semibold" style={{ background: TECH[e.technique].soft, color: TECH[e.technique].color }}>{TECH[e.technique].label}</span>{moverName(e)}</p>
                        <p className="flex items-baseline gap-3 text-[12.5px] text-ink-3">In Orb {span(e)}{personId && <Link href={wheelHref(personId, [e.technique as "transit" | "progressed" | "solar-arc"], e.closest, { technique: e.technique as "transit", id: e.source }, 3)} className="font-medium text-accent hover:underline">View Chart</Link>}</p>
                      </div>
                      <dl className="mt-2 grid gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-[minmax(0,1fr)_auto]">
                        {e.parts.map((p, i) => (
                          <React.Fragment key={i}>
                            <dt><button type="button" onClick={() => onOpenContact(p.contact)} className="text-left text-ink-3 underline decoration-line underline-offset-2 hover:text-accent">{aspectVerb(p.hit.aspect)[0]!.toUpperCase() + aspectVerb(p.hit.aspect).slice(1)} natal {hitName(p.hit)}</button></dt>
                            <dd className="tabular-nums text-muted sm:text-right">{p.exacts.length ? `Exact ${p.exacts.map((x) => fmt(x)).join(", ")}` : `Closest ${fmtOrb(p.minOrb)}, Not Exact in Range`} · In Orb {fmtRange(p.start, p.end)}</dd>
                          </React.Fragment>
                        ))}
                      </dl>
                      {also.length > 0 && <p className="mt-2 rounded-md bg-warn-50 px-2 py-1 text-[12px] text-warn">Stacked: {[...new Set(also.map(moverName))].join(", ")} {also.length === 1 ? "is" : "are"} on this degree in the same period.</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/** Degrees where one moving planet reaches several natal points at once, and when that happens. */
export function SensitivePoints({ m, asOf, onOpenContact }: { m: ActivationModel; asOf: string; onOpenContact: (c: TimelineContact) => void }) {
  const [set, setSet] = React.useState<"hard" | "major">("hard");
  const [orb, setOrb] = React.useState(1.5);
  const [mids, setMids] = React.useState(false);
  const [open, setOpen] = React.useState<string | null>(null);
  const [all, setAll] = React.useState(false);
  const degrees = React.useMemo(() => sensitiveDegrees(m.natal.points.map((p) => ({ id: p.id, lon: p.lon })), { aspects: set === "hard" ? HARD_ASPECTS : MAJOR_ASPECTS, orb, midpoints: mids }), [m.natal, set, orb, mids]);
  const shown = all ? degrees : degrees.slice(0, 8);
  return (
    <Card>
      <CardHeader icon={<Crosshair />} title="Sensitive Points" description="Degrees where a single moving planet aspects several natal points at once, the pattern it completes there, and when transits, progressions and solar arcs arrive." />
      <CardBody className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-line">
        <div>
          <p className="mb-1.5 text-[12.5px] font-medium text-ink">Aspects</p>
          <Segmented size="sm" value={set} onChange={setSet} options={[{ value: "hard", label: "Hard Aspects" }, { value: "major", label: "All Major Aspects" }]} />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-medium text-ink">Orb</span>
          <Select aria-label="Sensitive Point Orb" value={String(orb)} onChange={(e) => setOrb(Number(e.target.value))} className="w-[90px]">
            {[1, 1.5, 2, 3].map((o) => <option key={o} value={o}>{o}°</option>)}
          </Select>
        </label>
        <div className="pb-1.5"><Checkbox label={<span className="text-[13px]">Include Midpoints (1° Orb)</span>} checked={mids} onChange={(e) => setMids(e.target.checked)} /></div>
        <p className="ml-auto pb-2 text-[12.5px] text-muted">{degrees.length} Found</p>
      </CardBody>
      {degrees.length === 0 ? (
        <CardBody className="text-[13px] text-muted">No degree reaches two natal points within {orb}°. Try a wider orb or all major aspects.</CardBody>
      ) : (
        <ul aria-label="Sensitive Points">
          {shown.map((deg) => <Row key={deg.key} deg={deg} contacts={m.tl.contacts} asOf={asOf} open={open === deg.key} onToggle={() => setOpen(open === deg.key ? null : deg.key)} onOpenContact={onOpenContact} />)}
        </ul>
      )}
      {degrees.length > 8 && <div className="border-t border-line px-5 py-2.5"><button type="button" onClick={() => setAll(!all)} className="text-[13px] font-medium text-accent hover:underline">{all ? "Show Fewer" : `Show All ${degrees.length}`}</button></div>}
      <CardBody className="border-t border-line text-[12px] leading-relaxed text-muted">
        <div className="text-left">A sensitive point is the middle of the stretch of zodiac where every listed aspect is within orb, so each row gives the natal position, the degree where that aspect is exact, and how far this point is from it. Timing comes from the timeline’s own contacts and orbs, for the range on screen: a hit is one planet in orb of at least two of the points on the same pass. Select any contact for its positions and dates. Midpoints are listed for reference and are not timed.</div>
      </CardBody>
    </Card>
  );
}
