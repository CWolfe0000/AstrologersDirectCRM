import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import Link from "next/link";
import { PageHeader } from "@/components/app-shell";
import { signName } from "@/lib/astro/zodiac";
import { formatDate } from "@/lib/format";
import { STATUS_LABEL, statusOf } from "@/lib/people";
import { comparableEvidence, scoresBetween, toneOf } from "@/lib/reading/scores";
import { requireUser } from "@/lib/server/auth";
import { isAdmin } from "@/lib/server/overrides";
import { loadContext } from "@/lib/server/readings";

export const metadata: Metadata = { title: "People" };

export default async function People() {
  const user = await requireUser();
  const ctx = await loadContext(user.id);
  const people = [...ctx.matches, ...ctx.exes];
  // The rings are read side by side: when not everyone has a birth time, all of them are scored on the common evidence.
  const evidence = comparableEvidence([...(ctx.self ? [ctx.self.chart] : []), ...people.map((p) => p.chart)]);
  return (
    <div>
      <PageHeader title="People" subtitle="Everyone you have been with, are with, or have just met. Each one is read with your chart.">
        {isAdmin(user) && <Link href="/app/people/review" className="btn-ghost">Review The New Previews</Link>}
        <Link href="/app/people/compare" className="btn-ghost">Compare Everyone</Link>
        <Link href="/app/people/new?kind=ex" className="btn-ghost">Add A Past Partner</Link>
        <Link href="/app/people/new?kind=current" className="btn-ghost">Add Your Current Partner</Link>
        <Link href="/app/people/new?kind=match" className="btn-primary">Add Someone New</Link>
      </PageHeader>
      {!ctx.self && <p className="card mb-5">Add <Link className="link" href="/app">your own birth details</Link> first.</p>}
      {people.length === 0 ? (
        <p className="card text-ink-2">Nobody here yet. Add at least two past partners to see what they have in common.</p>
      ) : (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full min-w-[760px] text-left text-[13.5px]">
            <thead className="border-b border-line text-[11.5px] uppercase tracking-wider text-muted">
              <tr>
                {["Name", "Status", "Score", "Sun", "Moon", "Venus", "Mars", "Together"].map((h) => <th key={h} scope="col" className="px-4 py-2.5 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {people.map((p) => (
                <tr key={p.id} className="hover:bg-canvas">
                  <th scope="row" className="px-4 py-3 font-medium"><Link href={`/app/people/${p.id}`} className="link !text-ink inline-flex items-center gap-2.5"><Avatar name={p.name} sunSign={signName(p.chart.bodies.sun.lon)} size={28} />{p.name}</Link></th>
                  <td className="px-4 py-3"><span className={`chip ${statusOf(p) === "past" ? "bg-canvas-2 text-ink-2" : statusOf(p) === "current" ? "bg-accent-50 text-accent" : "bg-sage-50 text-sage-dark"}`}>{STATUS_LABEL[statusOf(p)]}</span></td>
                  <td className="px-4 py-3">{ctx.self ? <ScoreCell score={scoresBetween(ctx.self.chart, p.chart, p.name, { evidence })} /> : <span className="text-muted">–</span>}</td>
                  <td className="px-4 py-3">{signName(p.chart.bodies.sun.lon)}</td>
                  <td className="px-4 py-3">{p.chart.moonSignCertain ? signName(p.chart.bodies.moon.lon) : "Uncertain"}</td>
                  <td className="px-4 py-3">{signName(p.chart.bodies.venus.lon)}</td>
                  <td className="px-4 py-3">{signName(p.chart.bodies.mars.lon)}</td>
                  <td className="px-4 py-3 text-muted">{p.startDate ? `${formatDate(p.startDate)}${p.endDate ? ` – ${formatDate(p.endDate)}` : statusOf(p) === "current" ? " – now" : ""}` : p.startYear ? `${p.startYear}–${p.endYear ?? ""}` : "No dates"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {ctx.self && people.length > 0 && evidence === "common" && <p className="mt-3 max-w-3xl text-[12.5px] text-muted">Not everyone here has a birth time, so these scores use the evidence everyone can supply: no houses, angles or Vertex, and the Moon only where a contact holds through the whole day. Each person’s own page uses the fuller evidence, so a number there can differ.</p>}
    </div>
  );
}

/** The overall band leads, written beside a ring that fills with the score and carries the raw number small inside it. */
function ScoreCell({ score }: { score: { overall: number; band: string } }) {
  const r = 15, c = 2 * Math.PI * r;
  const tone = toneOf(score.band).ring;
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 40 40" className="size-10 shrink-0" role="img" aria-label={`${score.band}, ${score.overall} Out Of 100`}>
        <circle cx="20" cy="20" r={r} fill="none" stroke="#E7E2DA" strokeWidth="4" />
        <circle cx="20" cy="20" r={r} fill="none" stroke={tone} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(score.overall / 100) * c} ${c}`} transform="rotate(-90 20 20)" />
        <text x="20" y="24" textAnchor="middle" fontSize="11" fontWeight="500" fill="#68645F">{score.overall}</text>
      </svg>
      <span className="text-[14px] font-semibold text-ink">{score.band}</span>
    </span>
  );
}
