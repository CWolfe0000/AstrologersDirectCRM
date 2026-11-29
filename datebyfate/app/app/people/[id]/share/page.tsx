import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { revokeInviteLink } from "@/app/invite-actions";
import { CreateInvite } from "@/app/invite/invite-forms";
import { PageHeader } from "@/components/app-shell";
import { Locked } from "@/components/reading";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/lib/server/auth";
import { INVITE_DAYS, firstName, listInvites } from "@/lib/server/invites";
import { loadContext } from "@/lib/server/readings";

export const metadata: Metadata = { title: "Invite Your Partner" };

const day = (d: Date) => formatDate(d.toISOString().slice(0, 10));

/** Invite Your Partner: a link through which they enter their own birth details and read the shared report. Subscribers only. */
export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  const ctx = await loadContext(user.id);
  const person = [...ctx.exes, ...ctx.matches].find((p) => p.id === id);
  if (!person) notFound();

  const header = (
    <>
      <Link href={`/app/people/${person.id}`} className="link text-[13px]">← {person.name}</Link>
      <div className="mt-3">
        <PageHeader title="Invite Your Partner" subtitle={`Send ${person.name} a link. They enter their own birth details and see the report for the two of you.`} />
      </div>
    </>
  );

  if (!ctx.self)
    return (
      <div>
        {header}
        <p className="card">Add <Link className="link" href="/app">your own birth details</Link> first: the shared report is read from both charts.</p>
      </div>
    );
  if (!user.premium)
    return (
      <div>
        {header}
        <div className="max-w-2xl">
          <Locked title={`Invite ${person.name}`}>
            <p>Subscribe to send {person.name} a private link. They check or correct their own birth date, time and place, which makes your reading of the two of you more accurate, and they see the shared report without needing an account.</p>
          </Locked>
        </div>
      </div>
    );

  const invites = await listInvites(user.id, person.id);
  return (
    <div className="max-w-3xl">
      {header}
      <div className="card">
        <h2 className="text-[20px]">What {person.name} Will See</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-2 marker:text-accent">
          <li>Your first name ({firstName(user.name)}), and your birth date, time and place with your chart.</li>
          <li>The birth details you entered for them, which they can correct. What they save replaces what is on {person.name}’s record here.</li>
          <li>The report for the two of you, written from their side.</li>
        </ul>
        <p className="mt-3 text-ink-2">They do not see your email, the name or notes you saved for them, the dates of the relationship, your journal, or anyone else in your People list. Anyone who has the link can open it, so send it only to {person.name}. A link works for {INVITE_DAYS} days, and you can revoke it at any time.</p>
        <div className="mt-5"><CreateInvite personId={person.id} name={person.name} /></div>
      </div>

      <div className="card mt-6">
        <h2 className="mb-3 text-[20px]">Active Links</h2>
        {invites.length === 0 ? (
          <p className="text-muted">No open links for {person.name}.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-semibold text-muted">
                  <th scope="col" className="px-2 py-1.5">Created</th>
                  <th scope="col" className="px-2 py-1.5">Expires</th>
                  <th scope="col" className="px-2 py-1.5">Answered</th>
                  <th scope="col" className="px-2 py-1.5"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {invites.map((i) => (
                  <tr key={i.id} className="border-b border-line last:border-b-0">
                    <td className="whitespace-nowrap px-2 py-2">{day(i.createdAt)}</td>
                    <td className="whitespace-nowrap px-2 py-2">{day(i.expiresAt)}</td>
                    <td className="whitespace-nowrap px-2 py-2">{i.answeredAt ? day(i.answeredAt) : <span className="text-muted">Not Yet</span>}</td>
                    <td className="px-2 py-2 text-right">
                      <form action={revokeInviteLink}>
                        <input type="hidden" name="inviteId" value={i.id} />
                        <input type="hidden" name="personId" value={person.id} />
                        <button type="submit" className="btn border border-danger/30 bg-white text-danger hover:bg-danger-50">Revoke</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
