import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app-shell";
import { LibraryForm } from "@/components/library-form";
import { entry, original } from "@/lib/reading/library";
import { requireUser } from "@/lib/server/auth";
import { isAdmin, overrideMeta, refreshOverrides, type OverrideMeta } from "@/lib/server/overrides";

export const metadata: Metadata = { title: "Edit Reading" };

export default async function LibraryEntryPage({ params }: { params: Promise<{ key: string }> }) {
  const [{ key: raw }, user] = await Promise.all([params, requireUser()]);
  if (!isAdmin(user)) notFound();
  let key = raw;
  try {
    key = decodeURIComponent(raw);
  } catch {
    notFound();
  }
  const e = entry(key);
  const builtIn = original(key);
  if (!e || !builtIn) notFound();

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
  const meta = edited.get(key);
  const when = meta && new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(meta.updatedAt);

  return (
    <div>
      <PageHeader title={e.label} subtitle={`${e.group}. Source: ${e.source}.`}>
        <Link href="/app/library" className="btn-ghost">Back To The Library</Link>
      </PageHeader>

      {failed && <p role="alert" className="mb-4 rounded-lg bg-rose-soft px-4 py-3 text-[13px] text-rose-hover">The saved edits could not be read from the database just now, so this page may not show the latest text.</p>}

      <p className="mb-5 flex flex-wrap items-center gap-2 text-[13px] text-muted">
        {meta ? (
          <>
            <span className="chip bg-gold-soft text-ink">Edited</span>
            <span>Last edited by {meta.updatedBy} on {when} UTC.</span>
          </>
        ) : (
          <span>This reading shows its built-in text. It has not been edited.</span>
        )}
      </p>

      <LibraryForm entryKey={key} label={e.label} builtIn={builtIn} current={e.get()} edited={!!meta} />
    </div>
  );
}
