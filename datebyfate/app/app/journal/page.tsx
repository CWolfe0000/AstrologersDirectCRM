import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app-shell";
import { JournalForm } from "@/components/journal-form";
import { Locked, Section } from "@/components/reading";
import { formatDate, plural } from "@/lib/format";
import { KIND_LABEL, coincidences, factorOf, type JournalEntry } from "@/lib/journal";
import { requireUser } from "@/lib/server/auth";
import { chartOnDates, journalFor } from "@/lib/server/journal";
import { loadContext } from "@/lib/server/readings";
import { TECHNIQUE_NAMES, type TimelineEvent } from "@/lib/server/timeline";

export const metadata: Metadata = { title: "Journal" };

/** What Coincided needs this many entries before it says anything. */
const ENOUGH = 3;
/** The most factors listed for one kind of event. */
const TOP = 8;

const PILL = ["border-line-strong bg-canvas-2 text-ink-2", "border-accent-200 bg-accent-100 text-accent-hover", "border-accent bg-accent text-white"];
const MARK = ["", "Supports Romance", "Strongly Supports Romance"];

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const [{ edit }, user] = await Promise.all([searchParams, requireUser()]);
  const { self, matches, exes } = await loadContext(user.id);
  const others = [...matches, ...exes];
  const entries = await journalFor(user.id, others);
  const names = new Map(others.map((p) => [p.id, p.name]));
  const people = others.map((p) => ({ id: p.id, name: p.name }));

  // The chart of each day is for subscribers, and needs the member's own birth details.
  const days = user.premium && self ? chartOnDates(self.chart, entries.map((e) => e.date)) : null;
  const counted = days ? coincidences(entries.filter((e) => days.has(e.date)).map((e) => ({ kind: e.kind, factors: days.get(e.date)!.map(factorOf) }))) : [];

  return (
    <div className="min-w-0">
      <PageHeader title="Journal" subtitle="What actually happened, by date: the day you met, moved in, fought, ended. Each entry is set against what was in your chart that day, which is evidence you can check for yourself.">
        <Link href="/app/timeline" className="btn-ghost">See The Timeline</Link>
      </PageHeader>

      {!self && <p className="card mb-5">Add <Link className="link" href="/app">your own birth details</Link> to see what was in your chart on each date.</p>}

      <section id="add" className="card scroll-mt-20">
        <h2 className="text-[22px]">Add An Entry</h2>
        <p className="mb-5 mt-1.5 max-w-2xl text-muted">The closest date you remember is fine. The days you met someone, it began and it ended are already here from your People records.</p>
        <JournalForm people={people} />
      </section>

      {entries.length >= ENOUGH && user.premium && self && (
        <Section title="What Coincided" intro="For each kind of event, the factors that were in force on more than one of its dates, by moving planet and technique. A handful of dates proves nothing yet, and the list gets more telling as you add entries. Slow factors last a year or more, so dates close together share them as a matter of course.">
          {counted.length === 0 ? (
            <p className="card text-ink-2">No kind of event has two dated entries yet. Two beginnings, or two endings, are the least that can be compared.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {counted.map(({ group, total, factors }) => (
                <article key={group.id} className="card min-w-0">
                  <p className="eyebrow">{plural(total, "Entry", "Entries")}</p>
                  <h3 className="mt-1 text-xl">{group.title}</h3>
                  {factors.length === 0 ? (
                    <p className="mt-3 text-ink-2">No factor was in force on more than one of these {total} dates.</p>
                  ) : (
                    <ol className="mt-3 divide-y divide-line border-t border-line">
                      {factors.slice(0, TOP).map((f) => (
                        <li key={f.factor} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2">
                          <span className="heading font-semibold text-ink">{f.factor}</span>
                          <span className="text-[13px] tabular-nums text-muted">{f.count} of {total} {group.noun}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                  {factors.length > TOP && <p className="mt-2 text-[13px] text-muted">And {plural(factors.length - TOP, "other factor")} on at least two of these dates.</p>}
                </article>
              ))}
            </div>
          )}
        </Section>
      )}

      <Section title="Entries" intro={entries.length ? `${plural(entries.length, "entry", "entries")}, newest first.` : undefined}>
        {entries.length === 0 && <p className="card text-ink-2">Nothing here yet. Add the first thing you remember the date of.</p>}
        {entries.length > 0 && !user.premium && (
          <Locked title={`What Was In Your Chart On ${entries.length === 1 ? "This Date" : `These ${entries.length} Dates`}`}>
            <p>Subscribe to see, under each entry, the transits, progressions and solar arcs in force for you that day, with the ones that support romance marked{entries.length >= ENOUGH ? ", and which factors keep coinciding with each kind of event" : ""}. Your journal itself stays free.</p>
          </Locked>
        )}
        {days && self && !self.chart.houses && entries.length > 0 && (
          <p className="rounded-lg bg-warn-50 px-4 py-3 text-[13px] text-ink-2">Without a birth time these lists leave out the Ascendant and Descendant, the houses and every contact that involves the Moon. <Link className="link" href="/app/you">Add your birth time</Link> to include them.</p>
        )}
        {entries.map((e) => (
          <Entry key={e.id} entry={e} person={e.personId ? names.get(e.personId) : undefined} events={days ? days.get(e.date) ?? null : undefined} editing={!e.derived && e.id === edit} people={people} />
        ))}
        {days && entries.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
            <Key className={PILL[2]!} text="Strongly Supports Romance" />
            <Key className={PILL[1]!} text="Supports Romance" />
            <Key className={PILL[0]!} text="Other Contacts" />
          </p>
        )}
      </Section>
    </div>
  );
}

function Key({ className, text }: { className: string; text: string }) {
  return <span className="inline-flex items-center gap-1.5"><span aria-hidden className={`inline-block h-2.5 w-5 rounded-[3px] border ${className}`} />{text}</span>;
}

/** `events`: undefined when the lists are not shown at all, null when this date has no reading (before the birth). */
function Entry({ entry: e, person, events, editing, people }: { entry: JournalEntry; person?: string; events?: TimelineEvent[] | null; editing: boolean; people: { id: string; name: string }[] }) {
  const anchor = `j-${e.id}`;
  return (
    <article id={anchor} className="card min-w-0 scroll-mt-20">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted">
            <time dateTime={e.date} className="font-semibold tabular-nums text-ink">{formatDate(e.date)}</time>
            <span className="chip bg-canvas-2 text-ink-2">{KIND_LABEL[e.kind]}</span>
            {person && e.personId && <Link href={`/app/people/${e.personId}`} className="link">{person}</Link>}
          </p>
          {/* The member's own words: shown as written. */}
          <p className="mt-1.5 break-words text-[17px] font-semibold text-ink">{e.title}</p>
        </div>
        {e.derived ? (
          e.personId && <Link href={`/app/people/${e.personId}`} className="btn-ghost">Edit In People</Link>
        ) : editing ? (
          <Link href={`/app/journal#${anchor}`} className="btn-ghost">Done</Link>
        ) : (
          <Link href={`/app/journal?edit=${encodeURIComponent(e.id)}#${anchor}`} className="btn-ghost">Edit</Link>
        )}
      </div>
      {e.note && !editing && <p className="mt-2 max-w-3xl whitespace-pre-line break-words text-ink-2">{e.note}</p>}
      {e.derived && <p className="mt-2 text-[13px] text-muted">From {person ? `${person}’s` : "a"} People record.</p>}
      {editing && !e.derived && <div className="mt-4 border-t border-line pt-4"><JournalForm people={people} initial={{ id: e.id, date: e.date, kind: e.kind, title: e.title, note: e.note, personId: e.personId }} /></div>}
      {events !== undefined && (
        <div className="mt-4 border-t border-line pt-3">
          <h4 className="text-[13px] font-semibold text-ink">In Your Chart That Day</h4>
          {events === null ? (
            <p className="mt-1.5 text-[13px] text-muted">This date is before your birth, so there is nothing to read.</p>
          ) : events.length === 0 ? (
            <p className="mt-1.5 text-[13px] text-muted">No transit, progression or solar arc was touching your relationship points that day.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {events.map((ev) => (
                <li key={ev.id} title={`${TECHNIQUE_NAMES[ev.technique].replace(/s$/, "")}${ev.romance ? `: ${MARK[ev.romance]}` : ""}`} className={`heading max-w-full rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${PILL[ev.romance]}`}>
                  {ev.technique === "transit" && <span className="sr-only">Transit: </span>}
                  {ev.title}
                  {ev.romance > 0 && <span className="sr-only"> ({MARK[ev.romance]})</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}
