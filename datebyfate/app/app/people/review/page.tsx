import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app-shell";
import { composite as readComposite } from "@/lib/reading/composite";
import { compatReading } from "@/lib/reading/compat/engine";
import { needsProfile } from "@/lib/reading/compat/needs";
import { requireUser } from "@/lib/server/auth";
import { isAdmin } from "@/lib/server/overrides";
import { compositeHouses, loadContext } from "@/lib/server/readings";

export const metadata: Metadata = { title: "Review: People Previews" };

/** The proposed replacement for the score rings in People and Compare Everyone: the four conclusions for every pair, side by side. Owner only, until reviewed. */
export default async function PeopleReview() {
  const user = await requireUser();
  if (!isAdmin(user)) notFound();
  const ctx = await loadContext(user.id);
  if (!ctx.self) notFound();
  const self = ctx.self;
  const people = [...ctx.matches, ...ctx.exes];
  const you = needsProfile(self.chart, "You", true, self.pronouns);
  const rows = people.map((p) => {
    const needs = { you, them: needsProfile(p.chart, p.name, false, p.pronouns) };
    const comp = readComposite(self.chart, p.chart, compositeHouses(self, p), p.name);
    return { p, reading: compatReading(self.chart, p.chart, p.name, comp.chart, { needs, tz: { you: self.birth.tz, them: p.birth.tz }, pronouns: { you: self.pronouns, them: p.pronouns } }) };
  });
  return (
    <div>
      <PageHeader title="Review: People Previews" subtitle="Four descriptive conclusions for each person, in place of the score ring. Each pair is read on its own evidence, so adding someone never changes another pair.">
        <Link href="/app/people" className="btn-ghost">Back To People</Link>
      </PageHeader>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-[13.5px]">
          <thead><tr className="text-muted"><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Elemental Compatibility</th><th className="py-2 pr-4">Domestic Harmony</th><th className="py-2 pr-4">Physical Chemistry</th><th className="py-2">Building A Life Together</th></tr></thead>
          <tbody>
            {rows.map(({ p, reading }) => (
              <tr key={p.id} className="border-t border-line align-top">
                <th scope="row" className="py-3 pr-4 font-medium"><Link href={`/app/people/${p.id}/review`} className="link !text-ink">{p.name}</Link>{!p.birth.time && <span className="block text-[11.5px] font-normal text-muted">Birth Time Unknown</span>}</th>
                {reading.cards.map((c) => <td key={c.id} className="py-3 pr-4">{c.headline}{c.limited && !/Limited|Uncertain|Unavailable/.test(c.headline) ? <span className="block text-[11.5px] text-muted">Some Evidence Limited</span> : null}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
