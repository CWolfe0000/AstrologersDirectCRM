"use client";

import * as React from "react";
import { Loader2, MessageSquareHeart } from "lucide-react";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cn, DATA_MODE } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import type { Answers, Question, Survey } from "@/lib/surveys";

/** The beta survey that's due (sign-up questions, the check-in, or the end-of-beta survey), on the dashboard. */
export function SurveyCard() {
  const toast = useStore((s) => s.toast);
  const [survey, setSurvey] = React.useState<Survey | null>(null);
  const [open, setOpen] = React.useState(false);
  const [a, setA] = React.useState<Answers>({});
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (DATA_MODE === "server") api<{ survey: Survey | null }>("/api/v1/surveys").then((r) => setSurvey(r.survey), () => {});
  }, []);
  if (!survey) return null;

  const send = async (later: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/v1/surveys", { body: later ? { survey: survey.id, later: true } : { survey: survey.id, answers: a } });
      if (!later) toast("Thank You", "Your answers help decide what we build next.", "success");
      setSurvey(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="beta-survey" className="rounded-xl border border-accent-100 bg-accent-50/50">
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <MessageSquareHeart className="size-5 text-accent" />
        <div className="min-w-0 flex-1">
          <h2 id="beta-survey" className="text-[15px] font-semibold text-ink">{survey.title}</h2>
          <p className="text-[13px] text-ink-3">{survey.intro} About {survey.minutes} minute{survey.minutes === 1 ? "" : "s"}.</p>
        </div>
        {!open && (
          <>
            <Button size="sm" onClick={() => setOpen(true)}>Answer Now</Button>
            <Button size="sm" variant="ghost" onClick={() => void send(true)} disabled={busy}>Later</Button>
          </>
        )}
      </div>
      {open && (
        <form className="space-y-5 border-t border-accent-100 px-5 py-4" onSubmit={(e) => { e.preventDefault(); void send(false); }}>
          {survey.questions.map((q, i) => <Ask key={q.id} q={q} n={i + 1} value={a[q.id]} onChange={(v) => setA((x) => ({ ...x, [q.id]: v }))} />)}
          {error && <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-[13px] text-danger">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Send Answers</Button>
            <Button type="button" variant="ghost" onClick={() => void send(true)} disabled={busy}>Later</Button>
          </div>
        </form>
      )}
    </section>
  );
}

function Ask({ q, n, value, onChange }: { q: Question; n: number; value: Answers[string] | undefined; onChange: (v: Answers[string]) => void }) {
  const id = `sv-${q.id}`;
  const label = <span className="text-[13.5px] font-medium text-ink">{n}. {q.text}{q.kind === "text" && q.optional ? <span className="font-normal text-muted"> (Optional)</span> : null}</span>;
  if (q.kind === "text")
    return <label htmlFor={id} className="block space-y-1.5">{label}<Textarea id={id} rows={2} maxLength={3000} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} /></label>;
  if (q.kind === "price")
    return (
      <label htmlFor={id} className="block space-y-1.5">{label}
        <span className="flex max-w-[160px] items-center gap-1.5"><span className="text-muted">$</span><Input id={id} type="number" min={0} max={10000} step={1} inputMode="numeric" value={value === undefined ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} /></span>
      </label>
    );
  if (q.kind === "scale") {
    const nums = Array.from({ length: q.max - q.min + 1 }, (_, i) => q.min + i);
    return (
      <fieldset className="space-y-1.5"><legend>{label}</legend>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] text-muted">{q.low}</span>
          {nums.map((v) => (
            <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cn("size-9 rounded-lg border text-[13px] font-medium", value === v ? "border-accent bg-accent text-white" : "border-line bg-surface text-ink hover:bg-canvas-2")}>{v}</button>
          ))}
          <span className="text-[12px] text-muted">{q.high}</span>
        </div>
      </fieldset>
    );
  }
  const multi = q.kind === "multi";
  const picked = multi ? ((value as string[] | undefined) ?? []) : [];
  return (
    <fieldset className="space-y-1.5"><legend>{label}{multi && <span className="ml-1 text-[12px] text-muted">(Choose all that apply)</span>}</legend>
      <div className="flex flex-wrap gap-1.5">
        {q.options.map((o) => {
          const on = multi ? picked.includes(o) : value === o;
          return (
            <button key={o} type="button" aria-pressed={on} onClick={() => onChange(multi ? (on ? picked.filter((x) => x !== o) : [...picked, o]) : o)} className={cn("rounded-full border px-3 py-1.5 text-[13px]", on ? "border-accent bg-accent text-white" : "border-line bg-surface text-ink hover:bg-canvas-2")}>{o}</button>
          );
        })}
      </div>
    </fieldset>
  );
}
