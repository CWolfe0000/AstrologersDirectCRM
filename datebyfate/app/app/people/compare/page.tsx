import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app-shell";
import { Locked } from "@/components/reading";
import { STATUS_LABEL, type Status } from "@/lib/people";
import { BANDS, BENCHMARK, BENCHMARK_SENTENCE, bandOf, comparableEvidence, overallBandOf, scoresBetween } from "@/lib/reading/scores";
import { requireUser } from "@/lib/server/auth";
import { loadContext } from "@/lib/server/readings";
import { AREA_COLUMNS, SORT_KEYS, averages, choosePartner, compareNotes, extremes, scoreRow, sortRows, valueOf, type Column, type SortKey } from "@/lib/server/today";

export const metadata: Metadata = { title: "Everyone Compared" };

const STATUS_CHIP: Record<Status, string> = { past: "bg-canvas-2 text-ink-2", current: "bg-accent-50 text-accent", new: "bg-sage-50 text-sage-dark" };
/** A tint for each band. The band is also written under the number, so nothing rests on colour. */
const TINT: Record<string, string> = { "Very High": "bg-sage-100", High: "bg-sage-50", Mixed: "", Low: "bg-warn-50", "Very Low": "bg-accent-50" };

export default async function Compare({ searchParams }: { searchParams: Promise<{ sort?: string; dir?: string }> }) {
  const [{ sort: rawSort, dir }, user] = await Promise.all([searchParams, requireUser()]);
  const { self, matches, exes } = await loadContext(user.id);
  const back = <Link href="/app/people" className="link text-[13px]">← People</Link>;
  const title = "Everyone Compared";
  const subtitle = "Your scores with every person you have added, side by side: your pattern in numbers.";

  if (!self)
    return (
      <div>
        {back}
        <div className="mt-3"><PageHeader title={title} subtitle={subtitle} /></div>
        <p className="card">Add <Link className="link" href="/app">your own birth details</Link> first. The scores compare each person’s chart with yours.</p>
      </div>
    );

  const people = [...matches, ...exes];
  // A side-by-side view: when not everyone has a birth time, everyone is scored on the evidence all of them can supply.
  const evidence = people.some((p) => comparableEvidence([self.chart, p.chart]) === "common") ? "common" : "full";
  const all = people.map((p) => scoreRow(p, scoresBetween(self.chart, p.chart, p.name, { evidence: comparableEvidence([self.chart, p.chart]) })));
  const timed = new Map(people.map((p) => [p.id, !!p.chart.houses]));
  const columns: { key: SortKey; label: string }[] = [{ key: "name", label: "Name" }, { key: "status", label: "Status" }, { key: "overall", label: "Overall" }, ...(user.premium ? AREA_COLUMNS.map((a) => ({ key: a.id as SortKey, label: a.label })) : [])];
  const sort = columns.find((c) => c.key === rawSort && SORT_KEYS.includes(c.key))?.key ?? "overall";
  const natural = sort === "name" || sort === "status";
  const ascending = dir === "asc" ? true : dir === "desc" ? false : natural;
  const rows = sortRows(all, sort, ascending);
  const marks = extremes(all);
  const pastAverage = averages(all.filter((r) => r.status === "past"));
  const partner = choosePartner(matches)?.person ?? null;
  const notes = compareNotes(all, { partnerId: partner?.id, areas: user.premium });
  const scoreColumns: Column[] = ["overall", ...(user.premium ? AREA_COLUMNS.map((a) => a.id) : [])];

  // Choosing the column already sorted by turns it round; any other column starts in its natural order.
  const href = (key: SortKey) => {
    const keyNatural = key === "name" || key === "status";
    const asc = key === sort ? !ascending : keyNatural;
    const q = new URLSearchParams();
    if (key !== "overall") q.set("sort", key);
    if (asc !== keyNatural) q.set("dir", asc ? "asc" : "desc");
    const s = q.toString();
    return s ? `/app/people/compare?${s}` : "/app/people/compare";
  };

  const cell = (value: number | null, col: Column, mark: boolean) => {
    if (value === null) return <td key={col} className="px-3 py-2.5 text-center text-muted"><span aria-hidden>–</span><span className="sr-only">Not available without a birth time</span></td>;
    const band = col === "overall" ? overallBandOf(value) : bandOf(value);
    const m = mark ? marks[col] : null;
    const top = m?.max === value, bottom = m?.min === value;
    return (
      <td key={col} className={`px-3 py-2.5 text-center ${TINT[band] ?? ""}`}>
        <span className={`text-ink ${col === "overall" ? "text-[15px] font-semibold" : "text-[13.5px] font-medium"}`}>{band}</span>
        {top && <span className="ml-1 text-[11px] font-semibold text-sage-dark" title="Highest In This Column"><span aria-hidden>▲</span><span className="sr-only"> Highest in this column</span></span>}
        {bottom && <span className="ml-1 text-[11px] font-semibold text-accent" title="Lowest In This Column"><span aria-hidden>▼</span><span className="sr-only"> Lowest in this column</span></span>}
        <span className="block text-[11px] leading-tight tabular-nums text-muted">{value}</span>
      </td>
    );
  };

  return (
    <div className="min-w-0">
      {back}
      <div className="mt-3">
        <PageHeader title={title} subtitle={subtitle}>
          <Link href="/app/people/new?kind=ex" className="btn-ghost">Add A Past Partner</Link>
        </PageHeader>
      </div>

      {all.length === 0 ? (
        <p className="card text-ink-2">Nobody here yet. Add the people you have been with, are with, or have just met, and their scores with you appear here in one table.</p>
      ) : (
        <>
          <div className="card relative max-w-full overflow-x-auto !p-0" role="region" aria-label="Scores For Everyone You Have Added" tabIndex={0}>
            <table className={`w-full text-left text-[13.5px] ${user.premium ? "min-w-[1080px]" : "min-w-[520px]"}`}>
              <caption className="sr-only">Compatibility scores out of 100 for each person, sorted by {columns.find((c) => c.key === sort)!.label}, {ascending ? "ascending" : "descending"}.</caption>
              <thead className="border-b border-line text-[11.5px] uppercase tracking-wider text-muted">
                <tr>
                  {columns.map((c, i) => (
                    <th key={c.key} scope="col" aria-sort={c.key === sort ? (ascending ? "ascending" : "descending") : undefined} className={`whitespace-nowrap px-3 py-2.5 font-semibold ${i === 0 ? "sticky left-0 z-10 bg-white pl-4" : i === 1 ? "" : "text-center"}`}>
                      <Link href={href(c.key)} className={`inline-flex items-center gap-1 hover:text-ink ${c.key === sort ? "text-ink" : ""}`}>
                        {c.label}
                        {c.key === sort && <span aria-hidden>{ascending ? "↑" : "↓"}</span>}
                      </Link>
                    </th>
                  ))}
                  <th scope="col" className="whitespace-nowrap px-3 py-2.5 font-semibold">Birth Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row" className="sticky left-0 z-10 max-w-[9.5rem] truncate bg-white py-2.5 pl-4 pr-3 font-medium"><Link href={`/app/people/${r.id}?tab=between`} className="link !text-ink">{r.name}</Link></th>
                    <td className="px-3 py-2.5"><span className={`chip whitespace-nowrap ${STATUS_CHIP[r.status]}`}>{STATUS_LABEL[r.status]}</span></td>
                    {scoreColumns.map((col) => cell(valueOf(r, col), col, true))}
                    <td className="whitespace-nowrap px-3 py-2.5 text-[12.5px] text-muted">{timed.get(r.id) ? "Known" : "Not Known"}</td>
                  </tr>
                ))}
              </tbody>
              {pastAverage && (
                <tfoot className="border-t-2 border-line-strong bg-canvas">
                  <tr>
                    <th scope="row" className="sticky left-0 z-10 bg-canvas py-2.5 pl-4 pr-3 font-semibold">Past Partners Average</th>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[12.5px] text-muted">Average Of {pastAverage.count}</td>
                    {scoreColumns.map((col) => cell(valueOf(pastAverage, col), col, false))}
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <p className="mt-3 max-w-3xl text-[12.5px] text-muted">
            Each cell leads with its band, with the number out of 100 written small under it. ▲ marks the highest and ▼ the lowest in a column. {user.premium ? `For the six areas, Very High starts at ${BANDS.area.veryHigh}, High at ${BANDS.area.high}, Mixed at ${BANDS.area.mixed} and Low at ${BANDS.area.low}; the overall score averages the six, so it bunches closer together and its bands are narrower (Very High from ${BANDS.overall.veryHigh}, High from ${BANDS.overall.high}, Mixed from ${BANDS.overall.mixed}, Low from ${BANDS.overall.low}). ` : ""}{BENCHMARK_SENTENCE} Choose a column heading to sort by it.
          </p>

          <div className="mt-3 max-w-3xl rounded-xl border border-line bg-canvas px-4 py-3 text-[12.5px] text-ink-2">
            <p className="eyebrow">Data Coverage: {evidence === "common" ? "Common Evidence" : "Full Evidence"}</p>
            <p className="mt-1">
              {evidence === "common"
                ? `Not everyone in this table has a birth time${self.chart.houses ? "" : ", you included"}, so every row is scored on the evidence all of them can supply: the aspects between the charts, the composite and Juno, with no houses, angles, house overlays or Vertex, and the Moon only where a contact holds whatever the birth time that day. Each person’s own page uses the fuller evidence, so a number there can differ from the one here. On this evidence two charts picked at random score about ${BENCHMARK.common.overall.median} overall.`
                : "Everyone in this table has a birth time, so every row uses the full evidence: the Moon, the relationship axis, house overlays and the composite Moon all take part, as on each person’s own page."}
            </p>
          </div>

          {!user.premium && (
            <div className="mt-5">
              <Locked title="The Six Areas For Everyone You Have Added">
                <p>Subscribe to see Core Harmony, Emotional Compatibility, Love Language, Communication, Chemistry and Commitment & Stability for every person in one table, the averages for your past partners, and which areas repeat.</p>
              </Locked>
            </div>
          )}

          <section className="mt-10">
            <h2 className="text-[22px]">What The Numbers Say</h2>
            <div className="card mt-5 space-y-2.5">
              {notes.map((n) => <p key={n} className="text-ink-2">{n}</p>)}
              <p className="text-[13px] text-muted">Each score is built from the aspects your planets actually make to each other, weighed by planet pair, kind of aspect and closeness. The comparison is organised after Stephen Arroyo; the numbers and weights are DateByFate’s own, and the elements are described in words on each person’s page without adding points. A low score names where the work is. It is not a verdict on a person or on what happened.</p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
