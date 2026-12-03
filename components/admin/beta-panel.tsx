"use client";

import * as React from "react";
import { Download, Gauge, ListChecks } from "lucide-react";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cn, relTime } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import type { Answers, Survey, SurveyId } from "@/lib/surveys";

type Metrics = {
  astrologers: { total: number; week: number; month: number; active: number; verified: number };
  funnel: { setup: number; client: number; chart: number; page: number; booking: number; payments: number; delivered: number; invited: number };
  clients: { portal: number; signedIn: number };
  surveys: { signup: number; pulse: number; final: number; veryDisappointed: number; recommendAvg: number | null; easeAvg: number | null };
};
const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "—");

/** Admin: how the beta is going — the launch plan's measures. */
export function BetaMetrics() {
  const [m, setM] = React.useState<Metrics | null>(null);
  React.useEffect(() => { api<Metrics>("/api/admin/beta").then(setM, () => {}); }, []);
  if (!m) return null;
  const t = m.astrologers.total;
  const steps: [string, number][] = [
    ["Finished setup", m.funnel.setup], ["Added a client", m.funnel.client], ["Made a chart", m.funnel.chart], ["Booking page on", m.funnel.page],
    ["Invited a client to the portal", m.funnel.invited], ["Took an online booking", m.funnel.booking], ["Payments connected", m.funnel.payments], ["Delivered a reading", m.funnel.delivered],
  ];
  return (
    <section className="mb-8 rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-2 border-b border-line px-5 py-3.5"><Gauge className="size-4 text-accent" /><h2 className="text-[15px] font-semibold text-ink">Beta at a Glance</h2></div>
      <div className="grid gap-px bg-line sm:grid-cols-4">
        {[
          ["Astrologers", String(t), `${m.astrologers.week} this week · ${m.astrologers.month} this month`],
          ["Active This Week", String(m.astrologers.active), `${pct(m.astrologers.active, t)} of astrologers`],
          ["Client Portal", String(m.clients.portal), `${m.clients.signedIn} have signed in`],
          ["Very Disappointed Without It", m.surveys.final ? pct(m.surveys.veryDisappointed, m.surveys.final) : "—", `goal 40% · ${m.surveys.final} end-of-beta answers`],
        ].map(([label, value, sub]) => (
          <div key={label} className="bg-surface px-5 py-4">
            <p className="text-[12px] font-medium uppercase tracking-wide text-muted">{label}</p>
            <p className="mt-1 font-serif text-[28px] leading-none text-ink">{value}</p>
            <p className="mt-1 text-[12px] text-muted">{sub}</p>
          </div>
        ))}
      </div>
      <div className="px-5 py-4">
        <p className="mb-2 text-[13px] font-semibold text-ink">How Far Astrologers Get</p>
        <ul className="space-y-1.5">
          {steps.map(([label, n]) => (
            <li key={label} className="grid grid-cols-[200px_1fr_70px] items-center gap-3 text-[13px]">
              <span className="text-ink-3">{label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-canvas-3" aria-hidden><span className="block h-full rounded-full bg-accent" style={{ width: t ? `${(n / t) * 100}%` : 0 }} /></span>
              <span className="text-right tabular-nums text-ink">{n} <span className="text-muted">({pct(n, t)})</span></span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] text-muted">
          Surveys: {m.surveys.signup} sign-up, {m.surveys.pulse} check-ins{m.surveys.easeAvg !== null ? ` (ease ${m.surveys.easeAvg}/5)` : ""}, {m.surveys.final} end-of-beta{m.surveys.recommendAvg !== null ? ` (recommend ${m.surveys.recommendAvg}/10)` : ""}. Sample data isn’t counted.
        </p>
      </div>
    </section>
  );
}

/** Admin: survey answers, a summary of each question, CSV download, and the switch that opens the end-of-beta survey. */
export function BetaSurveys() {
  const toast = useStore((s) => s.toast);
  const [which, setWhich] = React.useState<SurveyId>("signup");
  const [data, setData] = React.useState<{ survey: Survey; responses: { id: string; name: string; email: string; at: string; answers: Answers }[]; finalOpen: boolean } | null>(null);
  const load = React.useCallback(() => api<NonNullable<typeof data>>(`/api/admin/surveys?survey=${which}`).then(setData, () => {}), [which]);
  React.useEffect(() => { void load(); }, [load]);
  if (!data) return null;
  const rs = data.responses;
  return (
    <section className="mb-8 rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5">
        <ListChecks className="size-4 text-accent" />
        <h2 className="text-[15px] font-semibold text-ink">Beta Surveys</h2>
        <div className="flex gap-1" role="tablist" aria-label="Survey">
          {(["signup", "pulse", "final"] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={which === id} onClick={() => setWhich(id)} className={cn("rounded-lg px-2.5 py-1 text-[12.5px] font-medium", which === id ? "bg-accent text-white" : "text-ink-3 hover:bg-canvas-2")}>{id === "signup" ? "Sign-Up" : id === "pulse" ? "Check-Ins" : "End of Beta"}</button>
          ))}
        </div>
        <a href={`/api/admin/surveys?survey=${which}&format=csv`} className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline"><Download className="size-3.5" /> Download CSV</a>
      </div>
      <div className="flex items-center gap-3 border-b border-line px-5 py-3 text-[13px]">
        <Switch id="final-open" checked={data.finalOpen} onCheckedChange={async (on) => { await api("/api/admin/surveys", { method: "PUT", body: { finalOpen: on } }); toast(on ? "End-of-Beta Survey Open" : "End-of-Beta Survey Closed", on ? "Astrologers see it on their dashboard." : undefined, "success"); void load(); }} />
        <label htmlFor="final-open" className="text-ink">Open the End-of-Beta Survey <span className="text-muted">(shows on every astrologer’s dashboard until they answer)</span></label>
      </div>
      <div className="px-5 py-4 text-[13px]">
        <p className="mb-3 text-muted">{rs.length} response{rs.length === 1 ? "" : "s"}.</p>
        {rs.length > 0 && (
          <div className="space-y-4">
            {data.survey.questions.map((q) => {
              const vals = rs.map((r) => r.answers[q.id]).filter((v) => v !== undefined && v !== "");
              let summary: React.ReactNode;
              if (q.kind === "choice" || q.kind === "multi") {
                const counts = q.options.map((o) => [o, vals.filter((v) => (Array.isArray(v) ? v.includes(o) : v === o)).length] as const).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]);
                summary = counts.map(([o, n]) => `${o} ${n}`).join(" · ") || "—";
              } else if (q.kind === "scale" || q.kind === "price") {
                const nums = vals.map(Number).filter((n) => Number.isFinite(n)).sort((x, y) => x - y);
                summary = nums.length ? `Average ${(nums.reduce((s, n) => s + n, 0) / nums.length).toFixed(1)} · median ${nums[Math.floor(nums.length / 2)]}${q.kind === "price" ? " ($/mo)" : ""}` : "—";
              } else {
                summary = (
                  <ul className="mt-1 space-y-1">
                    {rs.filter((r) => r.answers[q.id]).slice(0, 8).map((r) => <li key={r.id} className="text-ink-3">“{String(r.answers[q.id])}” <span className="text-muted">— {r.name}, {relTime(r.at, new Date())}</span></li>)}
                  </ul>
                );
              }
              return (
                <div key={q.id}>
                  <p className="font-medium text-ink">{q.text}</p>
                  <div className="text-ink-3">{summary}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
