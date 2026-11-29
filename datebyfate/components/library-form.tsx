"use client";

import { useActionState, useEffect, useState } from "react";
import { restoreReading, saveReading } from "@/app/admin-actions";
import type { Reading } from "@/lib/reading/context";
import { Notice, Submit } from "./forms";
import { InsightCard } from "./reading";

// The same limits the server action enforces (LIMITS in lib/reading/library.ts). They are repeated
// here so that the browser does not have to download the whole library to count characters.
const CORE_MIN = 20;
const CORE_MAX = 900;
const EXPRESSION_MIN = 20;
const EXPRESSION_MAX = 400;
const EXPRESSIONS_MIN = 3;
const EXPRESSIONS_MAX = 4;

const AREA = "block w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-[14px] leading-relaxed text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

function Count({ n, min, max }: { n: number; min: number; max: number }) {
  const off = n < min || n > max;
  return <span className={`text-[12px] tabular-nums ${off ? "font-semibold text-rose-hover" : "text-muted"}`}>{n} / {max}</span>;
}

/** The first thing wrong with what is typed, so it can be said before saving. */
function problemOf(core: string, expressions: string[]): string | null {
  const c = core.trim().length;
  if (c < CORE_MIN) return `The core needs at least ${CORE_MIN} characters.`;
  if (c > CORE_MAX) return `The core can be at most ${CORE_MAX} characters.`;
  for (const [i, raw] of expressions.entries()) {
    const x = raw.trim();
    if (x.length < EXPRESSION_MIN) return `Expression ${i + 1} needs at least ${EXPRESSION_MIN} characters.`;
    if (x.length > EXPRESSION_MAX) return `Expression ${i + 1} can be at most ${EXPRESSION_MAX} characters.`;
    if (!x.endsWith(".")) return `Expression ${i + 1} must end with a full stop.`;
  }
  return null;
}

/** One reading of the library: the built-in text, the editing form and a preview of the member's card. */
export function LibraryForm({ entryKey, label, builtIn, current, edited }: { entryKey: string; label: string; builtIn: Reading; current: Reading; edited: boolean }) {
  const [saved, saveAction] = useActionState(saveReading, undefined);
  const [restored, restoreAction] = useActionState(restoreReading, undefined);
  const [core, setCore] = useState(current.core);
  const [expressions, setExpressions] = useState(current.expressions);
  // Only the newer of the two results is shown.
  const [last, setLast] = useState<"save" | "restore" | null>(null);
  useEffect(() => {
    if (saved) setLast("save");
  }, [saved]);
  useEffect(() => {
    if (!restored) return;
    setLast("restore");
    if (restored.ok) {
      setCore(builtIn.core);
      setExpressions(builtIn.expressions);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored]);

  const setExpression = (i: number, value: string) => setExpressions((xs) => xs.map((x, j) => (j === i ? value : x)));
  const problem = problemOf(core, expressions);
  const trimmed = expressions.map((x) => x.trim()).filter(Boolean);

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="space-y-6">
        <section className="card">
          <h2 className="text-[18px]">Edit The Text</h2>
          <p className="mt-1 text-[13px] text-muted">The core says what the placement is and what it needs. The expressions are the forms it takes, most constructive first and hardest last.</p>
          <form action={saveAction} className="mt-4 space-y-4">
            <input type="hidden" name="key" value={entryKey} />
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <label className="label" htmlFor="core">Core</label>
                <Count n={core.trim().length} min={CORE_MIN} max={CORE_MAX} />
              </div>
              <textarea id="core" name="core" rows={7} required value={core} onChange={(e) => setCore(e.target.value)} className={AREA} />
            </div>
            {expressions.map((x, i) => (
              <div key={i}>
                <div className="flex items-baseline justify-between gap-3">
                  <label className="label" htmlFor={`expression-${i}`}>Expression {i + 1}</label>
                  <span className="flex items-baseline gap-3">
                    <Count n={x.trim().length} min={EXPRESSION_MIN} max={EXPRESSION_MAX} />
                    {expressions.length > EXPRESSIONS_MIN && (
                      <button type="button" className="text-[12px] font-medium text-accent hover:underline" onClick={() => setExpressions((xs) => xs.filter((_, j) => j !== i))} aria-label={`Remove Expression ${i + 1}`}>Remove</button>
                    )}
                  </span>
                </div>
                <textarea id={`expression-${i}`} name="expression" rows={3} required value={x} onChange={(e) => setExpression(i, e.target.value)} className={AREA} />
              </div>
            ))}
            {expressions.length < EXPRESSIONS_MAX && (
              <button type="button" className="btn-ghost" onClick={() => setExpressions((xs) => [...xs, ""])}>Add A Fourth Expression</button>
            )}
            {problem && <p className="text-[13px] text-rose-hover">{problem}</p>}
            {last === "save" && <Notice state={saved} />}
            <Submit>Save</Submit>
          </form>
        </section>

        <section className="card">
          <h2 className="text-[18px]">Built-In Text</h2>
          <p className="mt-1 text-[13px] text-muted">The text that ships with the app. It is kept, and restoring it removes your edit.</p>
          <p className="eyebrow mt-4">Core</p>
          <p className="mt-1 text-ink-2">{builtIn.core}</p>
          <p className="eyebrow mt-4">Expressions</p>
          <ol className="mt-1 list-decimal space-y-1.5 pl-5 text-ink-2">
            {builtIn.expressions.map((x) => <li key={x}>{x}</li>)}
          </ol>
          <form action={restoreAction} className="mt-5 space-y-3 border-t border-line pt-4">
            <input type="hidden" name="key" value={entryKey} />
            {last === "restore" && <Notice state={restored} />}
            {edited ? <Submit className="btn-ghost">Restore Built-In Text</Submit> : <p className="text-[13px] text-muted">Nothing to restore: this reading shows its built-in text.</p>}
          </form>
        </section>
      </div>

      <section className="xl:sticky xl:top-6">
        <h2 className="text-[18px]">Preview</h2>
        <p className="mb-3 mt-1 text-[13px] text-muted">The card as a member sees it, with what you have typed. The title and the two small lines depend on the member’s own chart; the ones here are examples.</p>
        <InsightCard
          insight={{
            title: label,
            body: core.trim(),
            expressions: trimmed,
            lean: "In your chart this is supported (trine Jupiter), which favours the first expressions.",
            basis: `${label}; supported by trine Jupiter`,
          }}
        />
      </section>
    </div>
  );
}
