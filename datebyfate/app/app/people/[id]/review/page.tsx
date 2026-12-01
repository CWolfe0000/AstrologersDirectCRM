import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app-shell";
import { composite as readComposite } from "@/lib/reading/composite";
import { COMPAT_PRIORITY, RULE_TABLE, compatReading } from "@/lib/reading/compat/engine";
import { needsProfile, type NeedsProfile } from "@/lib/reading/compat/needs";
import { requireUser } from "@/lib/server/auth";
import { isAdmin } from "@/lib/server/overrides";
import { compositeHouses, loadContext } from "@/lib/server/readings";

export const metadata: Metadata = { title: "Review: Relationship Needs And Compatibility" };

function NeedsColumn({ profile }: { profile: NeedsProfile }) {
  return (
    <section className="card">
      <h2 className="text-[20px]">{profile.name}</h2>
      <div className="mt-3 space-y-4">
        {profile.rows.map((r) => (
          <div key={r.id}>
            <h3 className="text-[15px]">{r.title}</h3>
            <p className="mt-1 text-ink-2">{r.synthesis}</p>
            <details className="more mt-1.5">
              <summary>Why This Shows Up</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] text-ink-2">{r.why.map((w, i) => <li key={i}>{w}</li>)}</ul>
            </details>
          </div>
        ))}
      </div>
      {profile.themes.length > 0 && <p className="mt-4 text-[12.5px] text-muted">Recurring Themes: {profile.themes.map((t) => t.title).join(", ")}</p>}
    </section>
  );
}

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  if (!isAdmin(user)) notFound();
  const ctx = await loadContext(user.id);
  const person = [...ctx.exes, ...ctx.matches].find((p) => p.id === id);
  if (!person || !ctx.self) notFound();
  const self = ctx.self;
  const needs = { you: needsProfile(self.chart, "You", true, self.pronouns), them: needsProfile(person.chart, person.name, false, person.pronouns) };
  const comp = readComposite(self.chart, person.chart, compositeHouses(self, person), person.name);
  const reading = compatReading(self.chart, person.chart, person.name, comp.chart, { needs, tz: { you: self.birth.tz, them: person.birth.tz }, pronouns: { you: self.pronouns, them: person.pronouns } });
  return (
    <div>
      <PageHeader title={`Review: ${person.name}`} subtitle="The new pair reading, in review. Members still see the current one.">
        <Link href={`/app/people/${person.id}`} className="btn-ghost">Back To The Current Page</Link>
      </PageHeader>
      <p className="card mb-5 text-[13.5px] text-ink-2">This page is visible only to the owner. It shows the flow from Relationship Needs into Compatibility, with the chart evidence, the rule that chose each headline and the trace. Version: Needs {needs.you.version}, Compatibility {reading.version}.</p>

      <h2 className="mb-3 text-[22px]">Relationship Needs</h2>
      <div className="grid gap-4 md:grid-cols-2"><NeedsColumn profile={needs.you} /><NeedsColumn profile={needs.them} /></div>

      <h2 className="mb-3 mt-8 text-[22px]">Compatibility</h2>
      <div className="space-y-5">
        {reading.cards.map((c) => (
          <article key={c.id} className="card">
            <p className="eyebrow">{c.title}</p>
            <h3 className="mt-1 text-[20px]">{c.headline}</h3>
            <p className="mt-2 text-ink-2">{c.synthesis}</p>
            {c.draws.length > 0 && (
              <details className="more mt-3" open>
                <summary>Draws On These Natal Needs</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] text-ink-2">{c.draws.map((d, i) => <li key={i}>{d}</li>)}</ul>
              </details>
            )}
            <details className="more mt-3">
              <summary>Chart Evidence</summary>
              <ul className="mt-2 space-y-2 text-[13.5px] text-ink-2">
                {c.evidence.map((e) => (
                  <li key={e.id}><span className="font-medium text-ink">{e.title}</span>{e.orb != null ? ` (${e.orb}°)` : ""}: {e.text}{e.merged ? ` (One connection with: ${e.merged.join(", ")}.)` : ""}</li>
                ))}
              </ul>
            </details>
            <details className="more mt-3">
              <summary>Trace: Why This Headline Won</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-ink-2">{c.trace.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </details>
          </article>
        ))}
      </div>

      <h2 className="mb-3 mt-8 text-[22px]">Headline Rules And Priorities</h2>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead><tr className="text-muted"><th className="py-1 pr-3">Rule</th><th className="py-1 pr-3">Card</th><th className="py-1 pr-3">When It Fires</th><th className="py-1">Headline</th></tr></thead>
          <tbody>{RULE_TABLE.map((r) => <tr key={r.id} className="border-t border-line align-top"><td className="py-1.5 pr-3 font-medium">{r.id}</td><td className="py-1.5 pr-3">{r.card}</td><td className="py-1.5 pr-3">{r.when}</td><td className="py-1.5">{r.headline}</td></tr>)}</tbody>
        </table>
        <p className="mt-4 text-[12.5px] text-muted">Internal evidence priorities, never shown to a member: {Object.entries(COMPAT_PRIORITY).map(([k, v]) => `${k} ${v}`).join(", ")}. A contact’s grade is ten times the grade of its write-up (1 to 8) plus these.</p>
      </div>
    </div>
  );
}
