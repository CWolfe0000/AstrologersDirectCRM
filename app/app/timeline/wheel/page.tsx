"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Pause, Play, Plus, RotateCcw, Trash2, Waves, Zap } from "lucide-react";
import { api } from "@/lib/api";
import { ASPECTS, BODIES, SIGNS, aspectVerb, composite, degInSign, fmtOrb, getEngine, type AspectId, type BodyId, type ChartPoints, type ChartSettings } from "@/lib/astro";
import { findTriggers, pointKey, ringContacts, type Ring, type RingKind } from "@/lib/astro/quad";
import { useStore, personName } from "@/lib/store";
import { cn, TODAY } from "@/lib/utils";
import { ianaZone, zonedToUtc } from "@/lib/timezones";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/tabs";
import { QuadWheel } from "@/components/chart/quad-wheel";
import { EngineNotice } from "@/components/chart/chart-helpers";
import { PremiumGate, usePremium } from "@/components/plan/premium";
import { useHydrated } from "@/components/workspace/use-hydrated";

/**
 * Multi-wheel: one to four charts of any kind in one wheel (natal, transits,
 * progressions, solar arcs, returns, composite, Davison; any person), moved
 * through time an hour to a year at a time, or played. The panel lists every
 * contact between the rings within a tight orb, and flags when a fast
 * transiting planet sets off something important.
 */
const KINDS: { id: RingKind; label: string; adj: string; people: 0 | 1 | 2; moves: boolean }[] = [
  { id: "natal", label: "Natal", adj: "Natal", people: 1, moves: false },
  { id: "transits", label: "Transits", adj: "Transiting", people: 0, moves: true },
  { id: "progressed", label: "Secondary Progressions", adj: "Progressed", people: 1, moves: true },
  { id: "solar-arc", label: "Solar Arc Directions", adj: "Solar Arc", people: 1, moves: true },
  { id: "solar-return", label: "Solar Return (Saved Chart)", adj: "Solar Return", people: 1, moves: false },
  { id: "lunar-return", label: "Lunar Return", adj: "Lunar Return", people: 1, moves: true },
  { id: "composite", label: "Composite", adj: "Composite", people: 2, moves: false },
  { id: "davison", label: "Davison", adj: "Davison", people: 2, moves: false },
];
const kindOf = (k: RingKind) => KINDS.find((x) => x.id === k)!;
const RING_COLORS = ["#29272B", "#4D5A70", "#6E4F6E", "#824B59"];
const MAJOR: AspectId[] = ["conjunction", "opposition", "square", "trine", "sextile"];
/** `c` is the saved chart a Solar Return ring comes from. */
type Spec = { kind: RingKind; a?: string; b?: string; c?: string };
type Step = "hour" | "day" | "week" | "month" | "year";
const cache = new Map<string, Promise<ChartPoints>>();
type Station = { body: BodyId; turns: "retrograde" | "direct"; date: string; lon: number };
const stationCache = new Map<string, Promise<Station[]>>();
const YEAR = 365.2422 * 86_400_000;
/** "in 1 year, 3 months" / "2 years ago" / "this month". */
function fromNow(date: string, now: string) {
  const months = Math.round((Date.parse(date) - Date.parse(now.slice(0, 10))) / (YEAR / 12));
  if (months === 0) return "this month";
  const a = Math.abs(months), y = Math.floor(a / 12), m = a % 12;
  const txt = [y ? `${y} year${y === 1 ? "" : "s"}` : "", m ? `${m} month${m === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ");
  return months > 0 ? `in ${txt}` : `${txt} ago`;
}

/** "natal.c1~transits~composite.c1.c2" ⇄ specs, so a view can be linked to. */
const encode = (specs: Spec[]) => specs.map((s) => [s.kind, s.a, s.kind === "solar-return" ? s.c : s.b].filter(Boolean).join(".")).join("~");
const decode = (v: string | null): Spec[] | null => {
  if (!v) return null;
  const out = v.split("~").slice(0, 4).map((part) => { const [kind, a, b] = part.split("."); return kind === "solar-return" ? { kind: kind as RingKind, a, c: b } : { kind: kind as RingKind, a, b }; }).filter((s) => KINDS.some((k) => k.id === s.kind));
  return out.length ? out : null;
};
const addStep = (local: string, step: Step, n: number) => {
  const d = new Date(`${local}:00Z`);
  if (step === "hour") d.setUTCHours(d.getUTCHours() + n);
  if (step === "day") d.setUTCDate(d.getUTCDate() + n);
  if (step === "week") d.setUTCDate(d.getUTCDate() + 7 * n);
  if (step === "month") d.setUTCMonth(d.getUTCMonth() + n);
  if (step === "year") d.setUTCFullYear(d.getUTCFullYear() + n);
  return d.toISOString().slice(0, 16);
};
const fmtMoment = (local: string) => new Date(`${local}:00Z`).toLocaleString("en-US", { timeZone: "UTC", weekday: "short", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function MultiWheelPage() {
  return (
    <React.Suspense>
      <MultiWheelView />
    </React.Suspense>
  );
}

function MultiWheelView() {
  const hydrated = useHydrated();
  const premium = usePremium();
  const router = useRouter();
  const params = useSearchParams();
  const clients = useStore((s) => s.clients);
  const people = useStore((s) => s.people);
  const defaults = useStore((s) => s.defaults);
  const tz = ianaZone(useStore((s) => s.practitioner.timezone));
  const consultations = useStore((s) => s.consultations);
  const charts = useStore((s) => s.charts);
  // A Solar Return ring only ever comes from a Solar Return chart saved for a reading.
  const returnCharts = React.useMemo(() => charts.filter((c) => c.type === "solar-return" && c.refDate && people.some((p) => p.id === c.personIds[0] && p.birth?.date)), [charts, people]);
  // Anyone with birth data: clients and the people in their lives.
  const list = React.useMemo(() => people.filter((p) => p.birth?.date).sort((a, b) => (clients.some((c) => c.id === b.id) ? 1 : 0) - (clients.some((c) => c.id === a.id) ? 1 : 0) || personName(a).localeCompare(personName(b))), [clients, people]);
  const first = params.get("client") ?? list[0]?.id ?? "";
  const [specs, setSpecs] = React.useState<Spec[]>(() => decode(params.get("rings")) ?? [{ kind: "natal", a: first }, { kind: "transits" }]);
  const nowLocal = () => new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(" ", "T");
  const [moment, setMoment] = React.useState(() => {
    const d = params.get("date");
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T12:00` : `${TODAY}T12:00`;
  });
  const [step, setStep] = React.useState<Step>("day");
  const [orb, setOrb] = React.useState(() => { const o = Number(params.get("orb")); return [0.25, 0.5, 1, 2, 3].includes(o) ? o : 1; });
  const [playing, setPlaying] = React.useState(false);
  // A link can arrive with one point already selected, so its contacts are the ones shown.
  const [selected, setSelected] = React.useState<string | null>(() => { const v = params.get("sel"); return v && /^[0-3]:[a-z]+$/.test(v) ? v : null; });
  const [data, setData] = React.useState<{ moment: string; rings: Ring[] } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const settings: ChartSettings = React.useMemo(() => ({ ...defaults, timeline: undefined }), [defaults]);

  // Keep the address in step with the rings, so the view can be bookmarked or shared.
  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    q.set("rings", encode(specs));
    q.delete("client");
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
  }, [specs]);

  const personOf = (id?: string) => people.find((p) => p.id === id);
  const firstName = (id?: string) => personOf(id)?.firstName || personName(personOf(id));
  const manyPeople = new Set(specs.flatMap((s) => [s.a, s.b]).filter(Boolean)).size > 1;
  const labelOf = (s: Spec) => {
    const k = kindOf(s.kind);
    if (s.kind === "solar-return") return returnCharts.find((c) => c.id === s.c)?.title ?? "Solar Return";
    if (k.people === 0) return k.label;
    if (k.people === 2) return `${firstName(s.a)} & ${firstName(s.b)} · ${k.label}`;
    return `${firstName(s.a)} · ${k.label}`;
  };
  const sessions = React.useMemo(() => consultations.filter((k) => specs.some((s) => s.a === k.clientId) && k.status !== "cancelled").map((k) => k.start.slice(0, 16)).sort(), [consultations, specs]);
  const nextSession = sessions.find((d) => d > moment);
  const prevSession = [...sessions].reverse().find((d) => d < moment);

  // Calculate every ring for the moment on screen (rings that don't move, once).
  React.useEffect(() => {
    if (!hydrated || !premium) return;
    const missing = specs.find((s) => (kindOf(s.kind).people >= 1 && !personOf(s.a)?.birth) || (kindOf(s.kind).people === 2 && !personOf(s.b)?.birth));
    if (missing) { setError("Choose a person with birth data for each ring."); return; }
    if (specs.some((s) => s.kind === "solar-return" && !returnCharts.some((c) => c.id === s.c))) { setError("Choose a saved Solar Return chart for that ring."); return; }
    let live = true;
    const engine = getEngine();
    const date = moment.slice(0, 10);
    const utc = zonedToUtc(`${moment}:00`, tz).toISOString();
    const get = (key: unknown[], f: () => Promise<ChartPoints>) => {
      const k = JSON.stringify([key, settings.zodiac, settings.houseSystem, settings.bodies]);
      let p = cache.get(k);
      if (!p) { p = f(); cache.set(k, p); if (cache.size > 500) cache.delete(cache.keys().next().value!); p.catch(() => cache.delete(k)); }
      return p;
    };
    (async () => {
      try {
        const natal = (id?: string) => { const p = personOf(id)!; return get(["natal", p.id, p.birth], () => engine.natal(p.birth, settings)); };
        const pts: ChartPoints[] = [];
        for (const [i, s] of specs.entries()) {
          const pa = personOf(s.a), pb = personOf(s.b);
          let p: ChartPoints;
          switch (s.kind) {
            case "natal": p = await natal(s.a); break;
            case "transits": p = await get(["t", utc, pts[0]?.asc], () => engine.positionsAt(utc, settings, pts[0])); break;
            case "progressed": p = await get(["p", pa!.id, pa!.birth, date], () => engine.progressed(pa!.birth, date, settings)); break;
            case "solar-arc": p = await get(["sa", pa!.id, pa!.birth, date], () => engine.solarArc(pa!.birth, date, settings)); break;
            case "solar-return": {
              const ch = returnCharts.find((c) => c.id === s.c)!;
              const who = personOf(ch.personIds[0])!;
              if (!engine.solarReturn) throw new Error("Returns need the Swiss Ephemeris engine.");
              p = await get(["sr", who.id, who.birth, ch.refDate, ch.returnPlace], () => engine.solarReturn!(who.birth, Number(ch.refDate!.slice(0, 4)), settings, ch.returnPlace));
              break;
            }
            case "lunar-return": {
              if (!engine.planetReturn) throw new Error("Returns need the Swiss Ephemeris engine.");
              // The latest return before this moment: the first after a lunar month earlier.
              const from = new Date(Date.parse(`${date}T00:00:00Z`) - 28 * 86_400_000).toISOString().slice(0, 10);
              p = await get(["lr", pa!.id, pa!.birth, from], () => engine.planetReturn!(pa!.birth, "moon", from, settings));
              break;
            }
            case "composite": p = composite(await natal(s.a), await natal(s.b)); break;
            case "davison":
              if (!engine.davison) throw new Error("Davison charts need the Swiss Ephemeris engine.");
              p = await get(["dv", pa!.id, pb!.id, pa!.birth, pb!.birth], () => engine.davison!(pa!.birth, pb!.birth, settings));
              break;
          }
          pts[i] = p;
        }
        if (live) {
          setData({ moment, rings: specs.map((s, i) => ({ key: `${i}`, kind: s.kind, label: labelOf(s), color: RING_COLORS[i]!, points: pts[i]!, personId: kindOf(s.kind).people === 1 ? s.a : undefined })) });
          setError(null);
        }
      } catch (e) {
        if (live) { setError((e as Error).message || "The chart couldn’t be calculated."); setPlaying(false); }
      }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, premium, specs, moment, settings, tz, people, returnCharts]);

  // Progressed stations for each person with a progressions ring (fetched once per person).
  const progressedPeople = [...new Set(specs.filter((s) => s.kind === "progressed" && s.a).map((s) => s.a!))];
  const [stations, setStations] = React.useState<Record<string, Station[]>>({});
  React.useEffect(() => {
    if (!hydrated || !premium) return;
    for (const id of progressedPeople) {
      const p = personOf(id);
      if (!p?.birth || stations[id]) continue;
      const k = JSON.stringify([id, p.birth, settings.zodiac]);
      let req = stationCache.get(k);
      if (!req) {
        req = api<{ stations: Station[] }>("/api/v1/astro/stations", { body: { birth: p.birth, settings: { zodiac: settings.zodiac, houseSystem: settings.houseSystem } } }).then((r) => r.stations);
        stationCache.set(k, req);
        req.catch(() => stationCache.delete(k));
      }
      void req.then((list) => setStations((x) => ({ ...x, [id]: list })), () => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, premium, progressedPeople.join(","), settings.zodiac]);

  // Playing: step once the current moment has been drawn.
  React.useEffect(() => {
    if (!playing || data?.moment !== moment) return;
    const t = setTimeout(() => setMoment((m) => addStep(m, step, 1)), 450);
    return () => clearTimeout(t);
  }, [playing, data, moment, step]);

  const rings = data?.rings ?? [];
  const adj = (ri: number) => {
    const s = specs[ri];
    if (!s) return "";
    const k = kindOf(s.kind);
    return manyPeople && k.people === 1 ? `${firstName(s.a)}’s ${k.adj}` : k.adj;
  };
  const name = (ri: number, id: BodyId) => `${adj(ri)} ${BODIES[id].name}`;
  const contacts = React.useMemo(() => (data ? ringContacts(data.rings, settings, orb, MAJOR) : []), [data, settings, orb]);
  const triggers = React.useMemo(() => (data ? findTriggers(data.rings, contacts, settings, name) : []), [data, contacts, settings]); // eslint-disable-line react-hooks/exhaustive-deps
  const triggerSet = React.useMemo(() => new Set(triggers.map((t) => t.contact)), [triggers]);
  const shown = contacts.map((c, i) => ({ c, i })).filter(({ c }) => !selected || selected === pointKey(c.from.ring, c.from.id) || selected === pointKey(c.to.ring, c.to.id));

  const setSpec = (i: number, patch: Partial<Spec>) => setSpecs((ss) => ss.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const preset = (p: Spec[]) => { setSpecs(p); setSelected(null); };
  const who = specs[0]?.a ?? first;
  const partner = list.find((p) => p.id !== who)?.id;

  if (hydrated && !premium) return (<div><PageHeader title="Multi-Wheel" /><PremiumGate feature="The Multi-Wheel" /></div>);
  if (hydrated && list.length === 0) return (<div><PageHeader title="Multi-Wheel" /><Card><EmptyState icon={<Waves />} title="No One with Birth Data Yet" body="Add a client with a birth date, time and place." /></Card></div>);

  return (
    <div>
      <PageHeader
        title="Multi-Wheel"
        description="Up to four charts in one wheel. Move through time, and see every close contact between them, with the moments a fast planet sets something off."
        actions={<div className="flex items-center gap-2"><EngineNotice /><Link href={`/app/timeline?client=${who}`} className="text-[13px] font-medium text-accent hover:underline">Timeline</Link></div>}
      />

      <Card className="mb-5">
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12.5px] font-medium text-ink">Quick Start:</span>
            <Button size="xs" variant="secondary" onClick={() => preset([{ kind: "natal", a: who }, { kind: "transits" }])}>Natal + Transits</Button>
            <Button size="xs" variant="secondary" onClick={() => preset([{ kind: "natal", a: who }, { kind: "progressed", a: who }, { kind: "solar-arc", a: who }, { kind: "transits" }])}>Natal, Progressions, Solar Arcs + Transits</Button>
            {partner && <Button size="xs" variant="secondary" onClick={() => preset([{ kind: "natal", a: who }, { kind: "natal", a: partner }, { kind: "transits" }])}>Two People + Transits</Button>}
          </div>
          <ol className="space-y-2">
            {specs.map((s, i) => {
              const k = kindOf(s.kind);
              return (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <span className="flex w-[92px] items-center gap-1.5 text-[12.5px] font-medium text-ink"><span className="size-2.5 rounded-full" style={{ background: RING_COLORS[i] }} aria-hidden />{i === 0 ? "Inner" : `Ring ${i + 1}`}</span>
                  <Select aria-label={`Ring ${i + 1} chart type`} value={s.kind} onChange={(e) => { const kind = e.target.value as RingKind; const n = kindOf(kind).people; const rc = kind === "solar-return" ? (returnCharts.find((c) => c.personIds[0] === (s.a ?? who)) ?? returnCharts[0]) : undefined; setSpec(i, { kind, a: rc ? rc.personIds[0] : n >= 1 ? s.a ?? who : undefined, b: n === 2 ? s.b ?? partner : undefined, c: rc?.id }); }} className="w-[250px]">
                    {KINDS.filter((x) => x.id !== "solar-return" || returnCharts.length > 0 || s.kind === "solar-return").map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </Select>
                  {s.kind === "solar-return" && (
                    <Select aria-label={`Ring ${i + 1} saved chart`} value={s.c ?? ""} onChange={(e) => { const ch = returnCharts.find((c) => c.id === e.target.value); if (ch) setSpec(i, { c: ch.id, a: ch.personIds[0] }); }} className="w-[300px]">
                      {!returnCharts.some((c) => c.id === s.c) && <option value="">Choose a Saved Chart</option>}
                      {returnCharts.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </Select>
                  )}
                  {k.people >= 1 && s.kind !== "solar-return" && (
                    <Select aria-label={`Ring ${i + 1} person`} value={s.a ?? ""} onChange={(e) => setSpec(i, { a: e.target.value })} className="w-[190px]">
                      {list.map((p) => <option key={p.id} value={p.id}>{personName(p)}</option>)}
                    </Select>
                  )}
                  {k.people === 2 && (
                    <Select aria-label={`Ring ${i + 1} second person`} value={s.b ?? ""} onChange={(e) => setSpec(i, { b: e.target.value })} className="w-[190px]">
                      {list.map((p) => <option key={p.id} value={p.id}>{personName(p)}</option>)}
                    </Select>
                  )}
                  {specs.length > 1 && <Button variant="ghost" size="icon-sm" aria-label={`Remove ring ${i + 1}`} onClick={() => setSpecs((ss) => ss.filter((_, j) => j !== i))}><Trash2 /></Button>}
                </li>
              );
            })}
          </ol>
          {specs.length < 4 && <Button size="sm" variant="secondary" onClick={() => setSpecs((ss) => [...ss, { kind: "transits" }])}><Plus /> Add a Ring</Button>}
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4 border-t border-line pt-4">
            <Field label="Date and Time">
              <Input type="datetime-local" aria-label="Date and Time" value={moment} onChange={(e) => e.target.value && setMoment(e.target.value.slice(0, 16))} className="w-[210px]" />
            </Field>
            <div>
              <p className="mb-1.5 text-[12.5px] font-medium text-ink">Step</p>
              <Segmented value={step} onChange={setStep} options={[{ value: "hour", label: "Hour" }, { value: "day", label: "Day" }, { value: "week", label: "Week" }, { value: "month", label: "Month" }, { value: "year", label: "Year" }]} />
            </div>
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="icon" aria-label="Previous Session" title={prevSession ? "Previous Session" : "No Earlier Session"} disabled={!prevSession} onClick={() => prevSession && setMoment(prevSession)}><ChevronsLeft /></Button>
              <Button variant="secondary" size="icon" aria-label={`Back one ${step}`} onClick={() => setMoment((m) => addStep(m, step, -1))}><ChevronLeft /></Button>
              <Button size="icon" aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying((x) => !x)}>{playing ? <Pause /> : <Play />}</Button>
              <Button variant="secondary" size="icon" aria-label={`Forward one ${step}`} onClick={() => setMoment((m) => addStep(m, step, 1))}><ChevronRight /></Button>
              <Button variant="secondary" size="icon" aria-label="Next Session" title={nextSession ? "Next Session" : "No Later Session"} disabled={!nextSession} onClick={() => nextSession && setMoment(nextSession)}><ChevronsRight /></Button>
              <Button variant="ghost" size="sm" onClick={() => setMoment(nowLocal())}>Now</Button>
            </div>
            <Field label="Close Orb">
              <Select aria-label="Close Orb" value={String(orb)} onChange={(e) => setOrb(Number(e.target.value))} className="w-[90px]">
                {[0.25, 0.5, 1, 2, 3].map((o) => <option key={o} value={o}>{o}°</option>)}
              </Select>
            </Field>
          </div>
        </CardBody>
      </Card>

      {error && <p className="mb-4 rounded-lg border border-danger/30 bg-danger-50 px-3 py-2 text-[13px] text-danger" role="alert">{error}</p>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card>
          <CardBody>
            {/* Always two lines, the date and then the rings, so the wheel below never shifts as rings change. */}
            <div className="mb-2">
              <p className="truncate font-serif text-[20px] leading-7 text-ink" aria-live="polite">{fmtMoment(moment)}</p>
              <span className="mt-1 flex h-5 flex-nowrap items-center gap-3 overflow-hidden text-[12px] text-muted">
                {rings.map((r, i) => <span key={r.key} title={r.label} className="inline-flex min-w-0 items-center gap-1.5"><span className="size-2.5 shrink-0 rounded-full" style={{ background: r.color }} /> <span className="truncate">{r.label}{i === 0 ? " (Inner)" : ""}</span></span>)}
              </span>
            </div>
            <div className={cn("mx-auto max-w-[720px] transition-opacity", data?.moment !== moment && "opacity-70")}>
              {data && rings.length ? <QuadWheel rings={rings} contacts={contacts} triggers={triggerSet} selected={selected} onSelect={setSelected} /> : <div className="flex aspect-square items-center justify-center text-muted">Calculating…</div>}
            </div>
            <p className="mt-2 text-center text-[12px] text-muted">Ringed points have a contact within {orb}°; gold means a fast planet is setting one off. Click a point to see only its contacts. Times are in your time zone.</p>
          </CardBody>
        </Card>

        <div className="space-y-5">
          {progressedPeople.map((id) => {
            const all = stations[id];
            // Turning points within ten years before and thirty after the date on screen.
            const list = (all ?? []).filter((st) => { const d = (Date.parse(st.date) - Date.parse(moment.slice(0, 10))) / YEAR; return d > -10 && d < 30; });
            return (
              <Card key={id}>
                <CardHeader title={`Progressed Stations${manyPeople ? ` · ${firstName(id)}` : ""}`} description="When a progressed planet turns retrograde or direct. A slow planet stays near its station for years, and the turn is a major turning point." />
                <CardBody>
                  {!all ? (
                    <p className="text-[13px] text-muted">Working out the stations…</p>
                  ) : list.length === 0 ? (
                    <p className="text-[13px] text-muted">No progressed planet turns in the ten years before or thirty after this date.</p>
                  ) : (
                    <ul className="space-y-1.5" aria-label="Progressed Stations">
                      {list.map((st) => {
                        const away = Math.abs(Date.parse(st.date) - Date.parse(moment.slice(0, 10))) / YEAR;
                        const near = away < 2;
                        const d = degInSign(st.lon);
                        return (
                          <li key={`${st.body}${st.date}`} className={cn("flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px]", near ? "border border-[#E9D6A6] bg-[#FBF5E6]" : "")}>
                            <RotateCcw className={cn("mt-0.5 size-3.5 shrink-0", st.turns === "direct" && "-scale-x-100", near ? "text-[#A4801F]" : "text-muted")} />
                            <span className="min-w-0 flex-1">
                              <span className={cn("font-medium", near ? "text-ink" : "text-ink-3")}>Progressed {BODIES[st.body].name} turns {st.turns}</span>
                              <span className="block text-muted">{new Date(`${st.date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", year: "numeric" })} · {fromNow(st.date, moment)} · {Math.floor(d)}°{String(Math.floor((d % 1) * 60)).padStart(2, "0")}′ {SIGNS[Math.floor(st.lon / 30)]!.name}</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardBody>
              </Card>
            );
          })}
          <Card>
            <CardHeader title="Triggers Now" description="A fast transiting planet (the Moon through Mars) on an angle, on a point a slower contact is working on, or on a tight aspect in the inner chart." />
            <CardBody>
              {triggers.length === 0 ? (
                <p className="text-[13px] text-muted">{specs.some((s) => s.kind === "transits") ? "No fast-planet triggers at this moment. Step by the hour to catch the Moon." : "Add a Transits ring to see triggers."}</p>
              ) : (
                <ul className="space-y-2" aria-label="Triggers">
                  {triggers.map((t) => {
                    const c = contacts[t.contact]!;
                    return (
                      <li key={t.contact}>
                        <button type="button" onClick={() => setSelected(pointKey(c.from.ring, c.from.id))} className="flex w-full items-start gap-2 rounded-lg border border-[#E9D6A6] bg-[#FBF5E6] px-3 py-2 text-left text-[12.5px] hover:bg-[#F7EBCF]">
                          <Zap className="mt-0.5 size-4 shrink-0 text-[#A4801F]" />
                          <span className="min-w-0 flex-1">
                            <span className="font-medium text-ink">{name(c.from.ring, c.from.id)} <span className="glyph">{ASPECTS[c.type].glyph}</span> {name(c.to.ring, c.to.id)}</span>
                            <span className="block text-ink-3">{t.reason.charAt(0).toUpperCase() + t.reason.slice(1)} · {fmtOrb(c.orb)} {c.applying ? "applying" : "separating"}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Close Contacts"
              description={selected ? `For ${(() => { const [ri, id] = selected.split(":"); return name(Number(ri), id as BodyId); })()} · ${shown.length}` : `${contacts.length} Within ${orb}° · Tightest First`}
              action={selected ? <button className="text-[12.5px] text-accent hover:underline" onClick={() => setSelected(null)}>Show All</button> : undefined}
            />
            <CardBody>
              {shown.length === 0 ? (
                <p className="text-[13px] text-muted">{rings.length > 1 ? `Nothing within ${orb}° at this moment.` : "Add a ring to compare charts."}</p>
              ) : (
                <ul className="divide-y divide-line/70" aria-label="Close Contacts">
                  {shown.map(({ c, i }) => (
                    <li key={i}>
                      <button type="button" onClick={() => setSelected(pointKey(c.from.ring, c.from.id))} className="flex w-full items-center gap-2 py-1.5 text-left text-[12.5px] hover:bg-canvas-2">
                        <span className="flex shrink-0 gap-0.5" aria-hidden><span className="size-2 rounded-full" style={{ background: RING_COLORS[c.from.ring] }} /><span className="size-2 rounded-full" style={{ background: RING_COLORS[c.to.ring] }} /></span>
                        <span className="min-w-0 flex-1">{name(c.from.ring, c.from.id)} <span className="glyph">{ASPECTS[c.type].glyph}</span> {aspectVerb(c.type)} {name(c.to.ring, c.to.id)}{triggerSet.has(i) && <Zap className="ml-1 inline size-3.5 text-[#A4801F]" aria-label="Trigger" />}</span>
                        <span className="shrink-0 tabular-nums text-ink-3">{fmtOrb(c.orb)}</span>
                        <span className={cn("w-[70px] shrink-0 text-right text-[11.5px]", c.applying ? "text-accent" : "text-muted")}>{c.applying ? "Applying" : "Separating"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
