"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/actions";
import type { Birth, MoonChoice } from "@/lib/astro/types";
import type { Person, Status } from "@/lib/people";
import { PRONOUN_OPTIONS, type Pronouns } from "@/lib/pronouns";
import { BirthFields } from "./birth-fields";
import { PlacePicker, type Place } from "./place-picker";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

export function Submit({ children, className = "btn-primary" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? "One Moment…" : children}
    </button>
  );
}

export function Notice({ state }: { state: FormState }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <p role={state.error ? "alert" : "status"} className={`rounded-xl px-3.5 py-2.5 text-sm ${state.error ? "bg-rose-soft text-rose-hover" : "bg-gold-soft text-ink"}`}>
      {state.error ?? state.ok}
    </p>
  );
}

/** A password box with a toggle that shows what is being typed. Hidden by default, and reset to hidden after each submit. */
export function PasswordField({ id, name, autoComplete, describedBy }: { id: string; name: string; autoComplete: string; describedBy?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input id={id} name={name} type={shown ? "text" : "password"} autoComplete={autoComplete} autoCapitalize="none" autoCorrect="off" spellCheck={false} required className="input pr-16" aria-describedby={describedBy} />
      <button type="button" onClick={() => setShown((s) => !s)} aria-pressed={shown} aria-controls={id} aria-label={shown ? "Hide Password" : "Show Password"} className="absolute inset-y-0 right-0 px-3.5 text-sm font-medium text-muted hover:text-ink">
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}

/** Gender and pronouns for one person: how the readings about them are worded. */
export function PronounsField({ id, who, value }: { id: string; who: "you" | "them"; value?: Pronouns | null }) {
  return (
    <div>
      <label className="label" htmlFor={id}>Gender And Pronouns</label>
      <select id={id} name="pronouns" required defaultValue={value ?? ""} className="input" aria-describedby={`${id}-hint`}>
        <option value="" disabled>Choose One</option>
        {PRONOUN_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{who === "you" ? "Used to word the readings about you." : "Used to word the readings about them. Only you see this."}</p>
    </div>
  );
}

/** A simple form of text fields bound to a server action (sign in, sign up, reset). */
export function AuthForm({ action, fields, submit, hidden }: { action: Action; submit: string; hidden?: Record<string, string>; fields: { name: string; label: string; type: string; autoComplete: string; hint?: string }[] }) {
  const [state, formAction] = useActionState(action, undefined);
  // Controlled, so that a rejected attempt keeps what was typed (passwords excepted).
  const [values, setValues] = useState<Record<string, string>>({});
  return (
    <form action={formAction} className="space-y-4">
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => (
        <div key={f.name}>
          <label className="label" htmlFor={f.name}>{f.label}</label>
          {f.type === "password" ? (
            <PasswordField id={f.name} name={f.name} autoComplete={f.autoComplete} describedBy={f.hint ? `${f.name}-hint` : undefined} />
          ) : (
            <input id={f.name} name={f.name} type={f.type} autoComplete={f.autoComplete} required className="input" aria-describedby={f.hint ? `${f.name}-hint` : undefined} value={values[f.name] ?? ""} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} />
          )}
          {f.hint && <p id={`${f.name}-hint`} className="mt-1.5 text-sm text-muted">{f.hint}</p>}
        </div>
      ))}
      <Notice state={state} />
      <Submit className="btn-primary w-full">{submit}</Submit>
    </form>
  );
}

const STASH = "dbf_birth";
/** The free reading keeps the birth details in this tab so that signing up doesn't mean typing them again. */
export const stashBirth = (b: Birth) => {
  try {
    sessionStorage.setItem(STASH, JSON.stringify(b));
  } catch {}
};

/** Your own birth details. */
export function SelfForm({ action, initial, name: savedName, submit, moonChoice, pronouns }: { action: Action; initial?: Birth | null; name?: string; submit: string; pronouns?: Pronouns | null; /** The Moon sign already selected for a birth with no time (the saved record's `moonChoice`). */ moonChoice?: MoonChoice | null }) {
  const [state, formAction] = useActionState(action, undefined);
  const [name, setName] = useState(savedName ?? "");
  const [prefill, setPrefill] = useState<Birth | null | undefined>(initial ?? undefined);
  useEffect(() => {
    if (initial) return;
    try {
      const raw = sessionStorage.getItem(STASH);
      setPrefill(raw ? (JSON.parse(raw) as Birth) : null);
    } catch {
      setPrefill(null);
    }
  }, [initial]);
  if (prefill === undefined) return <div className="h-64" aria-hidden="true" />;
  return (
    <form action={formAction} className="space-y-5">
      {savedName !== undefined && (
        <div>
          <label className="label" htmlFor="displayName">Your Name</label>
          <input id="displayName" name="displayName" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="input" autoComplete="given-name" />
          <p className="mt-1.5 text-sm text-muted">How DateByFate addresses you, and the name an invited partner sees.</p>
        </div>
      )}
      <PronounsField id="self-pronouns" who="you" value={pronouns} />
      <BirthFields who="you" initial={prefill} moon={{ initial: moonChoice }} />
      <Notice state={state} />
      <Submit>{submit}</Submit>
    </form>
  );
}


/** One question answered by tapping an option. Tapping the chosen option again clears the answer. */
function Pick({ name, question, hint, options, value, onChange }: { name: string; question: string; hint?: string; options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-labelledby={`${name}-q`}>
      <p id={`${name}-q`} className="label !mb-0">{question}</p>
      {hint && <p className="text-[12.5px] text-muted">{hint}</p>}
      <input type="hidden" name={name} value={value} />
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([v, label]) => (
          <button key={v} type="button" id={`${name}-${v}`} role="radio" aria-checked={value === v} onClick={() => onChange(value === v ? "" : v)}
            className={`h-9 rounded-full border px-4 text-[13.5px] font-medium transition-colors ${value === v ? "border-accent bg-accent text-white" : "border-line-strong bg-white text-ink hover:bg-canvas"}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A partner, past or current, or someone new. */
export function PersonForm({ action, status: firstStatus, initial, submit }: { action: Action; status: Status; initial?: Person; submit: string }) {
  const [state, formAction] = useActionState(action, undefined);
  const [name, setName] = useState(initial?.name ?? "");
  const [status, setStatus] = useState<Status>(firstStatus);
  const yn = (v: boolean | null | undefined) => (v === true ? "yes" : v === false ? "no" : "");
  const [extra, setExtra] = useState({
    metDate: initial?.metDate ?? "", startDate: initial?.startDate ?? "", endDate: initial?.endDate ?? "", ending: initial?.ending ?? "",
    stayedFriends: yn(initial?.stayedFriends), children: yn(initial?.children), livedTogether: yn(initial?.livedTogether), married: yn(initial?.married),
    movedInDate: initial?.movedInDate ?? "", marriedDate: initial?.marriedDate ?? "", onOff: yn(initial?.onOff),
    separationDate: initial?.separationDate ?? "", divorceDate: initial?.divorceDate ?? "",
    unfaithful: (initial?.unfaithful ?? "") as string, abuse: (initial?.abuse ?? "") as string, substance: (initial?.substance ?? "") as string, notes: initial?.notes ?? "",
  });
  const pick = (k: keyof typeof extra) => (v: string) => setExtra((x) => ({ ...x, [k]: v }));
  const [met, setMet] = useState<Place | null>(initial?.met ?? null);
  const set = (k: keyof typeof extra) => (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement | HTMLTextAreaElement>) => setExtra((x) => ({ ...x, [k]: e.target.value }));
  const today = new Date().toISOString().slice(0, 10);
  const past = status === "past";
  const YES_NO: [string, string][] = [["yes", "Yes"], ["no", "No"]];
  const dateField = (n: "metDate" | "startDate" | "endDate" | "movedInDate" | "marriedDate" | "separationDate" | "divorceDate", label: string) => (
    <div key={n}>
      <label className="label" htmlFor={n}>{label}</label>
      <input id={n} name={n} type="date" min="1940-01-01" max={today} className="input" value={extra[n]} onChange={set(n)} />
    </div>
  );
  return (
    <form action={formAction} className="space-y-5">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div>
        <label className="label" htmlFor="status">Who They Are To You</label>
        <select id="status" name="status" className="input" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
          <option value="current">Current Partner</option>
          <option value="past">Past Partner</option>
          <option value="new">Someone New</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="person-name">Name Or Nickname</label>
        <input id="person-name" name="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="input" autoComplete="off" aria-describedby="person-name-hint" />
        <p id="person-name-hint" className="mt-1.5 text-sm text-muted">Only you see this. A nickname or initial is enough.</p>
      </div>
      <PronounsField id="person-pronouns" who="them" value={initial?.pronouns} />
      <BirthFields who="them" initial={initial?.birth} moon={{ initial: initial?.moonChoice }} />
      <div className="border-t border-line pt-5">
        <PlacePicker value={met} onChange={setMet} label="Where You First Met In Person (Optional)" />
        <p className="-mt-1 text-sm text-muted">The chart of the relationship itself is cast for this place. Leave it empty if you are not sure.</p>
        <input type="hidden" name="metPlace" value={met?.place ?? ""} />
        <input type="hidden" name="metLat" value={met?.lat ?? ""} />
        <input type="hidden" name="metLon" value={met?.lon ?? ""} />
        <input type="hidden" name="metTz" value={met?.tz ?? ""} />
      </div>
      <div className="space-y-6 border-t border-line pt-5">
        <div>
          <h3 className="text-[18px]">About The Relationship</h3>
          <p className="mt-1 text-sm text-muted">Every question is optional. Answer what you know and skip the rest; the closest date you remember is fine. Only you see these answers, and they are stored encrypted.</p>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">Key Dates</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            {dateField("metDate", "Day You Met")}
            {status !== "new" && dateField("startDate", "Day It Began")}
            {past && dateField("endDate", "Day It Ended")}
          </div>
        </fieldset>

        {status !== "new" && (
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold">Living Together, Marriage And Children</legend>
            <Pick name="livedTogether" question={past ? "Did You Live Together?" : "Do You Live Together?"} options={YES_NO} value={extra.livedTogether} onChange={pick("livedTogether")} />
            {extra.livedTogether === "yes" && <div className="sm:w-1/2">{dateField("movedInDate", "Day You Moved In (If You Remember)")}</div>}
            <Pick name="married" question={past ? "Were You Married?" : "Are You Married?"} options={[["yes", "Yes"], ["no", "No, Not Applicable"]]} value={extra.married} onChange={pick("married")} />
            {extra.married === "yes" && <div className="sm:w-1/2">{dateField("marriedDate", "Date Of Marriage (If You Remember)")}</div>}
            {/* Only for a past partner you were married to. Either may be left blank; the day it ended stays its own field above. */}
            {past && extra.married === "yes" && (
              <div className="grid gap-4 sm:grid-cols-2">
                {dateField("separationDate", "Date Of Separation")}
                {dateField("divorceDate", "Date Divorce Was Finalized")}
              </div>
            )}
            <Pick name="children" question="Do You Have Children Together?" options={YES_NO} value={extra.children} onChange={pick("children")} />
          </fieldset>
        )}

        {status !== "new" && (
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold">How It {past ? "Went" : "Is Going"}</legend>
            <Pick name="onOff" question={past ? "Did You Break Up And Get Back Together At Any Point?" : "Have You Broken Up And Got Back Together At Any Point?"} options={YES_NO} value={extra.onOff} onChange={pick("onOff")} />
            <Pick name="unfaithful" question={past ? "Was Either Of You Unfaithful?" : "Has Either Of You Been Unfaithful?"} options={[["no", "No"], ["me", "I Was"], ["them", "They Were"], ["both", "Both Of Us"], ["unsure", "Not Sure"]]} value={extra.unfaithful} onChange={pick("unfaithful")} />
            <Pick name="abuse" question={past ? "Was There Abuse Of Any Kind?" : "Is There Abuse Of Any Kind?"} hint="Physical, emotional, sexual or financial." options={[["no", "No"], ["toward-me", "Yes, Toward Me"], ["toward-them", "Yes, Toward Them"], ["both", "Yes, Both Ways"], ["unsure", "Not Sure"]]} value={extra.abuse} onChange={pick("abuse")} />
            {!past && (extra.abuse === "toward-me" || extra.abuse === "both") && (
              <p className="rounded-lg bg-warn-50 px-4 py-3 text-[13px] text-ink-2">If you are not safe, please talk to someone you trust or a local support service. Nothing in a chart is a reason to stay.</p>
            )}
            <Pick name="substance" question={past ? "Did Alcohol Or Other Substance Use Cause Problems In This Relationship?" : "Has Alcohol Or Other Substance Use Caused Problems In This Relationship?"} hint="Private to you. It is never used in a score and never appears on a shared report or an invitation." options={[["yes", "Yes"], ["no", "No"], ["unsure", "Not Sure"], ["prefer-not", "Prefer Not To Say"]]} value={extra.substance} onChange={pick("substance")} />
          </fieldset>
        )}

        {past && (
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold">How It Ended</legend>
            <Pick name="ending" question="Who Ended It?" options={[["me", "I Did"], ["them", "They Did"], ["mutual", "Both Of Us"]]} value={extra.ending} onChange={pick("ending")} />
            <Pick name="stayedFriends" question="Did You Stay Friends?" options={YES_NO} value={extra.stayedFriends} onChange={pick("stayedFriends")} />
          </fieldset>
        )}

        <div>
          <label className="label" htmlFor="notes">Anything Else Worth Remembering (Optional)</label>
          <textarea id="notes" name="notes" rows={3} maxLength={1000} className="input !h-auto py-2" value={extra.notes} onChange={set("notes")} />
        </div>
      </div>
      <Notice state={state} />
      <Submit>{submit}</Submit>
    </form>
  );
}
