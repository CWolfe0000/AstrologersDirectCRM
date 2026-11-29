import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { Locked } from "@/components/reading";
import { AstrologerButton, Report } from "@/components/report";
import { requireUser } from "@/lib/server/auth";
import { firstName } from "@/lib/server/invites";
import { compositeHouses, loadContext } from "@/lib/server/readings";

export const metadata: Metadata = { title: "Report To Keep" };

/** A Report To Keep: the whole reading for a pair on one print-ready page. Subscribers only. */
export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  const ctx = await loadContext(user.id);
  const person = [...ctx.exes, ...ctx.matches].find((p) => p.id === id);
  if (!person) notFound();
  const back = <Link href={`/app/people/${person.id}`} className="link no-print text-[13px]">← {person.name}</Link>;

  if (!ctx.self)
    return (
      <div>
        {back}
        <p className="card mt-3">Add <Link className="link" href="/app">your own birth details</Link> to read the two of you together.</p>
      </div>
    );
  if (!user.premium)
    return (
      <div>
        {back}
        <div className="mt-3 max-w-2xl">
          <Locked title="A Report To Keep">
            <p>Subscribe for the whole reading of you and {person.name} on one page that you can save as a PDF: both charts, your scores, every contact between you, your elements together, what you set off and bring out in each other, and the relationship’s own chart.</p>
          </Locked>
        </div>
      </div>
    );

  const names = [firstName(user.name), person.name];
  return (
    <div>
      <div className="mb-4">{back}</div>
      <Report
        you={{ name: names[0], birth: ctx.self.birth, chart: ctx.self.chart }}
        them={{ name: person.name, birth: person.birth, chart: person.chart }}
        houses={compositeHouses(ctx.self, person)}
        actions={
          <>
            <AstrologerButton names={names} />
            <PrintButton />
          </>
        }
      />
    </div>
  );
}
