"use client";

import { useActionState, useEffect, useState } from "react";
import { removeJournalEntry, saveJournalEntry } from "@/app/journal-actions";
import { JOURNAL_KINDS, KIND_LABEL, MAX_NOTE, MAX_TITLE, type JournalData } from "@/lib/journal";
import { Notice, Submit } from "./forms";

const EMPTY = { date: "", kind: "met", title: "", personId: "", note: "" };

/**
 * One journal entry: a new one, or (with `initial`) a change to one the member wrote. Controlled, so
 * that a rejected attempt keeps what was typed.
 */
export function JournalForm({ people, initial }: { people: { id: string; name: string }[]; initial?: JournalData & { id: string } }) {
  const [state, formAction] = useActionState(saveJournalEntry, undefined);
  const start = initial ? { date: initial.date, kind: initial.kind as string, title: initial.title, personId: initial.personId ?? "", note: initial.note ?? "" } : EMPTY;
  const [v, setV] = useState(start);
  // The member's own today, which can be a day ahead of the server's.
  const [today, setToday] = useState<string | undefined>();
  useEffect(() => {
    const d = new Date();
    setToday(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }, []);
  // A new entry was added: clear the form for the next one.
  useEffect(() => {
    if (state?.ok && !initial) setV(EMPTY);
  }, [state, initial]);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV((x) => ({ ...x, [k]: e.target.value }));
  const id = (name: string) => `journal-${initial?.id ?? "new"}-${name}`;
  // Someone since removed from People stays out of the list; the entry keeps its text.
  const known = people.some((p) => p.id === v.personId);
  return (
    <div className="space-y-3">
      <form action={formAction} className="space-y-4">
        {initial && <input type="hidden" name="id" value={initial.id} />}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[10rem_11rem_1fr]">
          <div>
            <label className="label" htmlFor={id("date")}>Date</label>
            <input id={id("date")} name="date" type="date" required min="1900-01-01" max={today} className="input" value={v.date} onChange={set("date")} />
          </div>
          <div>
            <label className="label" htmlFor={id("kind")}>What Happened</label>
            <select id={id("kind")} name="kind" className="input" value={v.kind} onChange={set("kind")}>
              {JOURNAL_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </select>
          </div>
          <div className="min-w-0 sm:col-span-2 lg:col-span-1">
            <label className="label" htmlFor={id("title")}>Title</label>
            <input id={id("title")} name="title" required maxLength={MAX_TITLE} className="input" autoComplete="off" value={v.title} onChange={set("title")} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
          <div>
            <label className="label" htmlFor={id("person")}>Who It Concerns (Optional)</label>
            <select id={id("person")} name="personId" className="input" value={known ? v.personId : ""} onChange={set("personId")}>
              <option value="">Nobody In Particular</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="min-w-0">
            <label className="label" htmlFor={id("note")}>Note (Optional)</label>
            <textarea id={id("note")} name="note" rows={2} maxLength={MAX_NOTE} className="input !h-auto py-2" value={v.note} onChange={set("note")} aria-describedby={id("note-hint")} />
            <p id={id("note-hint")} className="mt-1.5 text-sm text-muted">Only you see this. It is stored encrypted.</p>
          </div>
        </div>
        <Notice state={state} />
        <Submit>{initial ? "Save Changes" : "Add To Journal"}</Submit>
      </form>
      {initial && (
        <form action={removeJournalEntry}>
          <input type="hidden" name="id" value={initial.id} />
          <Submit className="btn-ghost">Delete This Entry</Submit>
        </form>
      )}
    </div>
  );
}
