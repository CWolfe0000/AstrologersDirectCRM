"use client";

import { useEffect, useState } from "react";
import { type MoonDayView, NOT_SURE_LABEL, SELECTED_MOON_LABEL } from "@/lib/astro/moon-day";
import type { MoonChoice as SavedChoice } from "@/lib/astro/types";

/**
 * The Moon sign of a birth with no recorded time. Asks the server which signs the Moon was in across
 * the local birth day at the birthplace (GET /api/moon) and shows: the one sign, when there was only
 * one; or both signs in order with the change time beside each, plus "I’m Not Sure", as an optional
 * choice. The change time comes from the server already written in the birthplace's clock time, so
 * the browser's own zone never enters into it.
 *
 * Renders the form field `moonSign`: "" (nothing chosen), "unsure", or a sign number 0–11.
 */
export function MoonChoice({ date, tz, who, initial }: { date: string; tz: string | null; who: "you" | "them"; initial?: SavedChoice | null }) {
  const [view, setView] = useState<MoonDayView | null>(null);
  const [failed, setFailed] = useState(false);
  // A saved choice belongs to the birth date and zone it was made for.
  const [value, setValue] = useState(initial && initial.date === date && initial.tz === tz ? (initial.sign === null ? "unsure" : String(initial.sign)) : "");

  useEffect(() => {
    setView(null);
    setFailed(false);
    if (!/^(19|2\d)\d{2}-\d{2}-\d{2}$/.test(date) || !tz) return;
    const stop = new AbortController();
    fetch(`/api/moon?date=${date}&tz=${encodeURIComponent(tz)}`, { signal: stop.signal })
      .then((r) => (r.ok ? (r.json() as Promise<MoonDayView>) : Promise.reject(new Error("lookup failed"))))
      .then((v) => {
        setView(v);
        // The birth date or place changed: keep the choice only if that sign is still one of the day's two.
        setValue((was) => (v.status === "two" && (was === "unsure" || v.options.some((o) => String(o.sign) === was)) ? was : ""));
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setFailed(true);
      });
    return () => stop.abort();
  }, [date, tz]);

  const field = <input type="hidden" name="moonSign" value={view?.status === "two" ? value : ""} />;
  if (!date) return field;
  if (!tz || view?.status === "needs-place")
    return (
      <div>
        {field}
        <p className="label !mb-0">Moon Sign</p>
        <p className="mt-1 text-sm text-muted">Choose a birthplace to see the Moon sign. The Moon may have changed sign that day, and which day it was depends on where the birth took place.</p>
      </div>
    );
  if (failed)
    return (
      <div>
        {field}
        <p className="label !mb-0">Moon Sign</p>
        <p className="mt-1 text-sm text-muted">The Moon sign for that day could not be looked up just now. You can save without it and come back to this.</p>
      </div>
    );
  if (!view) return field;

  if (view.status === "one") {
    const only = view.options[0]!;
    return (
      <div>
        {field}
        <p className="label !mb-0">Moon Sign</p>
        <p className="mt-2"><span className="chip border border-line bg-white" id="moon-one">{only.label}</span></p>
        <p className="mt-2 text-sm text-ink-2">{only.about}</p>
        <p className="mt-1 text-sm text-muted">The Moon stayed in this sign for the whole day at the birthplace, so it can be used without a birth time.</p>
      </div>
    );
  }

  const selected = view.options.find((o) => String(o.sign) === value);
  const pill = (v: string, label: string) => (
    <button key={v} type="button" id={`moonSign-${v}`} role="radio" aria-checked={value === v} onClick={() => setValue(value === v ? "" : v)}
      className={`min-h-9 rounded-full border px-4 py-1.5 text-left text-[13.5px] font-medium transition-colors ${value === v ? "border-accent bg-accent text-white" : "border-line-strong bg-white text-ink hover:bg-canvas"}`}>
      {label}
    </button>
  );
  return (
    <div role="radiogroup" aria-labelledby="moonSign-q">
      {field}
      <p id="moonSign-q" className="label !mb-0">Which Moon Sign Fits Best? (Optional)</p>
      <p className="mt-1 text-sm text-muted">
        The Moon changed sign at {view.changeTime} on the day {who === "you" ? "you were" : "they were"} born. Times are local to the birthplace on the birth date ({view.zone}).
        If you know roughly when the birth was, such as morning or evening, choose the sign for that part of the day. Tap your choice again to clear it.
      </p>
      <div className="mt-3 space-y-3">
        {view.options.map((o) => (
          <div key={o.sign}>
            {pill(String(o.sign), o.label)}
            <p className="mt-1.5 text-sm text-ink-2">{o.about}</p>
          </div>
        ))}
        <div>{pill("unsure", NOT_SURE_LABEL)}</div>
      </div>
      {selected ? (
        <p className="mt-3" role="status"><span className="chip border border-line bg-white" id="moon-selected">{SELECTED_MOON_LABEL}: {selected.name}</span></p>
      ) : (
        <p className="mt-3 text-sm text-muted" role="status">With no sign selected, both possible Moon signs are kept in the reading.</p>
      )}
    </div>
  );
}
