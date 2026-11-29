import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app-shell";
import { plural } from "@/lib/format";
import { allEntries, allGroups, firstSentence, type LibraryEntry } from "@/lib/reading/library";
import { requireUser } from "@/lib/server/auth";
import { isAdmin, overrideMeta, refreshOverrides, type OverrideMeta } from "@/lib/server/overrides";

export const metadata: Metadata = { title: "Reading Library" };

export default async function Library({ searchParams }: { searchParams: Promise<{ q?: string | string[]; group?: string | string[] }> }) {
  const [params, user] = await Promise.all([searchParams, requireUser()]);
  if (!isAdmin(user)) notFound();

  // Always the latest edits here, not the 30-second cache the member pages use.
  let edited: ReadonlyMap<string, OverrideMeta>;
  let failed = false;
  try {
    edited = await refreshOverrides();
  } catch (err) {
    console.error("[library] Could not load the overrides.", err);
    edited = overrideMeta();
    failed = true;
  }

  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = one(params.q).trim().slice(0, 100);
  const groups = allGroups();
  const group = groups.includes(one(params.group)) ? one(params.group) : "";
  const needle = q.toLowerCase();
  const matches = (e: LibraryEntry) => {
    if (group && e.group !== group) return false;
    if (!needle) return true;
    const r = e.get();
    return [e.label, r.core, ...r.expressions].some((t) => t.toLowerCase().includes(needle));
  };
  const found = allEntries().filter(matches);
  const shown = groups.map((g) => ({ group: g, items: found.filter((e) => e.group === g) })).filter((g) => g.items.length > 0);
  const total = allEntries().length;

  return (
    <div>
      <PageHeader title="Reading Library" subtitle={`Every reading members see by sign and by house: ${total} texts, each with a core and three or four expressions. Open one to change its wording. ${edited.size === 0 ? "None has been edited yet." : `${edited.size} ${edited.size === 1 ? "has" : "have"} been edited.`}`} />

      {failed && <p role="alert" className="mb-4 rounded-lg bg-rose-soft px-4 py-3 text-[13px] text-rose-hover">The saved edits could not be read from the database just now, so the “Edited” marks below may be out of date.</p>}

      <form method="get" className="card flex flex-wrap items-end gap-3">
        <div className="min-w-[14rem] flex-1">
          <label className="label" htmlFor="q">Search</label>
          <input id="q" name="q" type="search" defaultValue={q} maxLength={100} placeholder="A word or phrase in the label or the text" className="input" />
        </div>
        <div className="min-w-[14rem]">
          <label className="label" htmlFor="group">Group</label>
          <select id="group" name="group" defaultValue={group} className="input">
            <option value="">All Groups</option>
            {groups.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <button type="submit" className="btn-primary">Search</button>
        {(q || group) && <Link href="/app/library" className="btn-ghost">Clear</Link>}
      </form>

      <p className="mt-4 text-[13px] text-muted">{found.length === total ? `All ${total} readings.` : `${found.length} of ${plural(total, "reading")}.`}</p>

      {shown.length === 0 && <p className="card mt-4 text-ink-2">No reading matches that search.</p>}

      {shown.map(({ group: g, items }) => (
        <section key={g} className="mt-8">
          <h2 className="text-[20px]">{g}</h2>
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white shadow-card">
            {items.map((e) => (
              <li key={e.key}>
                <Link href={`/app/library/${encodeURIComponent(e.key)}`} className="block px-5 py-3.5 hover:bg-canvas">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold text-ink">{e.label}</span>
                    {edited.has(e.key) && <span className="chip bg-gold-soft text-ink">Edited</span>}
                    <span className="text-[12px] text-muted">{e.source}</span>
                  </span>
                  <span className="mt-1 block text-[13.5px] text-ink-2">{firstSentence(e.get().core)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
