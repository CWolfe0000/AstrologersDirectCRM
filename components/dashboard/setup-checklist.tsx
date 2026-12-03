"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Copy, X } from "lucide-react";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cn, DATA_MODE } from "@/lib/utils";
import { SITE_URL } from "@/lib/site";
import { Button } from "@/components/ui/button";

/** Real records (not the sample practice): their ids have an underscore. */
const real = (id: string) => id.includes("_");

/**
 * Getting started, after setup: the five things that make the practice real.
 * Disappears once all five are done, or when hidden.
 */
export function SetupChecklist() {
  const s = useStore();
  const update = useStore((x) => x.updatePractitioner);
  const toast = useStore((x) => x.toast);
  const [slug, setSlug] = React.useState<string | null>(null);
  const cl = s.practitioner.checklist ?? {};
  const show = DATA_MODE === "server" && !!s.practitioner.onboarding?.done && !cl.hidden;
  React.useEffect(() => {
    if (show) api<{ profile: { slug: string } }>("/api/v1/booking").then((r) => setSlug(r.profile.slug), () => {});
  }, [show]);
  if (!show) return null;

  const pageUrl = slug ? `${SITE_URL || `${typeof window !== "undefined" ? window.location.origin : ""}/book`}/${slug}` : null;
  const items = [
    { id: "client", label: "Add or import a client", done: s.clients.some((c) => real(c.id)), href: "/app/clients?import=1", cta: "Add Clients" },
    { id: "chart", label: "Make a chart", done: s.charts.some((c) => real(c.id)), href: "/app/charts/new", cta: "New Chart" },
    { id: "share", label: "Share your booking page link", done: !!cl.shared, href: null, cta: "Copy Link" },
    { id: "booking", label: "Take your first online booking", done: s.clients.some((c) => c.source === "Online booking"), href: "/app/share", cta: "Make a Share Card" },
    { id: "deliver", label: "Deliver a reading to a client", done: s.readings.some((r) => real(r.id) && r.status === "delivered"), href: "/app/delivery?new=1", cta: "Deliver a Reading" },
  ];
  const done = items.filter((i) => i.done).length;
  if (done === items.length) return null;

  const copy = async () => {
    if (!pageUrl) return;
    await navigator.clipboard?.writeText(pageUrl).catch(() => {});
    update({ checklist: { ...cl, shared: true } });
    toast("Link Copied", `${pageUrl.replace(/^https?:\/\//, "")}: put it in your bio, website and email signature.`, "success");
  };

  return (
    <section aria-labelledby="getting-started" className="rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <h2 id="getting-started" className="text-[15px] font-semibold text-ink">Getting Started</h2>
        <span className="text-[12.5px] text-muted">{done} of {items.length} done</span>
        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-canvas-3" aria-hidden><div className="h-full rounded-full bg-accent" style={{ width: `${(done / items.length) * 100}%` }} /></div>
        <button type="button" onClick={() => update({ checklist: { ...cl, hidden: true } })} className="ml-auto inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-ink" aria-label="Hide the getting-started list"><X className="size-3.5" /> Hide</button>
      </div>
      <ul className="divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 px-5 py-2.5 text-[13.5px]">
            <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", i.done ? "border-sage-dark bg-sage-dark text-white" : "border-line")} aria-hidden>{i.done && <Check className="size-3" />}</span>
            <span className={cn("flex-1", i.done ? "text-muted line-through" : "text-ink")}>{i.label}<span className="sr-only">{i.done ? " (done)" : ""}</span></span>
            {!i.done && (i.href ? (
              <Link href={i.href} className="text-[13px] font-medium text-accent hover:underline">{i.cta}</Link>
            ) : (
              <Button size="xs" variant="secondary" onClick={() => void copy()} disabled={!pageUrl}><Copy /> {i.cta}</Button>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
