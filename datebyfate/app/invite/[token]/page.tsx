import type { Metadata } from "next";
import { InviteBirthForm } from "@/app/invite/invite-forms";
import { Logo } from "@/components/logo";
import { Report } from "@/components/report";
import { formatDate } from "@/lib/format";
import { rateLimit } from "@/lib/server/auth";
import { chartsOf, loadSharedPair } from "@/lib/server/invites";

// The address is the key: keep it out of search engines and out of the Referer header of any link followed from here.
export const metadata: Metadata = { title: "Your Invitation", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[1020px] px-4 py-8 md:px-6 md:py-10">
      <div className="no-print"><Logo /></div>
      {children}
    </main>
  );
}

const Plain = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Frame>
    <div className="card mt-8 max-w-xl">
      <h1 className="text-[24px]">{title}</h1>
      <p className="mt-2 text-ink-2">{children}</p>
    </div>
  </Frame>
);

/** The page an invited partner opens. No account; the token in the address is the only key. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await rateLimit("invite", 60, 900_000))) return <Plain title="Please Wait A Few Minutes">Too many attempts from this connection. Try the link again in a few minutes.</Plain>;
  const pair = await loadSharedPair(token);
  // Invalid, expired and revoked links are not told apart.
  if (!pair) return <Plain title="This Link Is Not Available">It is not valid, or it has expired or been withdrawn. Ask the person who sent it for a new one.</Plain>;

  const charts = pair.answered ? chartsOf(pair) : null;
  return (
    <Frame>
      <div className="no-print">
        <h1 className="mt-8 text-[28px] leading-tight">{pair.inviter} Invited You</h1>
        <p className="mt-2 max-w-2xl text-ink-2">
          {pair.inviter} uses DateByFate, which reads two birth charts together, and would like to share the report for the two of you. {pair.inviter} entered birth details for you; check them and correct anything that is off, because the reading depends on them. A birth time matters most.
        </p>
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="card">
            <h2 className="mb-4 text-[20px]">Your Birth Details</h2>
            <InviteBirthForm token={token} initial={pair.invited.birth} answered={pair.answered} />
          </div>
          <div className="card self-start">
            <h2 className="text-[18px]">What Is Shared</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-2 marker:text-accent">
              <li>What you save here goes onto {pair.inviter}’s record of you, and {pair.inviter} sees it.</li>
              <li>You see {pair.inviter}’s birth details and chart, and the report for the two of you.</li>
              <li>You do not need an account, and nothing else of {pair.inviter}’s account is shown.</li>
            </ul>
            <p className="mt-3 text-sm text-muted">This link works until {formatDate(pair.expiresAt.slice(0, 10))}. Anyone who has it can open this page, so keep it to yourself.</p>
          </div>
        </div>
      </div>
      {charts ? (
        <div className="mt-10">
          <Report you={{ birth: pair.invited.birth, chart: charts.you }} them={{ name: pair.inviter, birth: pair.member.birth, chart: charts.them }} houses={charts.houses} audience="guest" />
        </div>
      ) : (
        <p className="mt-6 text-muted">The report for you and {pair.inviter} appears here once you have saved your details.</p>
      )}
    </Frame>
  );
}
