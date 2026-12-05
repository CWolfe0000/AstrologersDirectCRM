import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app-shell";
import { Section } from "@/components/reading";
import { POINT_NAMES } from "@/lib/astro/zodiac";
import { requireUser } from "@/lib/server/auth";
import { isAdmin } from "@/lib/server/overrides";
import { loadContext } from "@/lib/server/readings";
import { idealPartnerResearch } from "@/lib/reading/ideal-partner/profile";

export const metadata: Metadata={title:"Your Ideal Partner"};
const range=(a:number,b:number)=>a===b?a+"°":a+"°–"+b+"°";

export default async function IdealPartnerPreview(){
  const user=await requireUser();
  if(!isAdmin(user))notFound();
  const {self}=await loadContext(user.id);
  if(!self)return <div><PageHeader title="Your Ideal Partner"/><p className="card">Add <Link href="/app" className="link">your birth details</Link> to explore complementary placements.</p></div>;
  const result=idealPartnerResearch(self.chart);
  return <div>
    <PageHeader title="Your Ideal Partner" subtitle="Explore configurations that could complement your relationship needs and the qualities you may bring to a partner."/>
    <p className="card mb-6 text-ink-2">Private research preview · {result.version}. These are illustrative planetary placements, not calculated partner birth charts or assessments of real people. No compatibility scores are published here.</p>
    <Section title="Your Relationship Needs">
      <div className="grid gap-4 lg:grid-cols-2">
        {result.needs.areas.map(a=><article key={a.id} className="card">
          <h3 className="text-xl">{a.title}</h3>
          <p className="mt-2 text-ink-2">{a.needs}</p>
          {a.existingReading&&<p className="mt-2 text-ink-2">{a.existingReading}</p>}
          <p className="mt-2 text-muted">{a.defensive}</p>
          <details className="mt-3"><summary className="link cursor-pointer">Chart Evidence</summary>
            <ul className="mt-2 space-y-1 text-[13px] text-muted">{a.evidence.map(e=><li key={e.point.id}>
              {POINT_NAMES[e.point.id]} · {e.point.lon.toFixed(2)}° Ecliptic Longitude{e.point.house?" · House "+e.point.house:""}{e.point.roles.length?" · "+e.point.roles.join(", "):""}{e.dignity?" · "+e.dignity:""}{e.angle?" · "+e.angle.distance.toFixed(1)+"° From "+e.angle.angle.toUpperCase():""}{e.sect?" · "+(e.sect==="in-sect"?"In Sect":"Out Of Sect"):""}
            </li>)}</ul>
          </details>
        </article>)}
      </div>
      {result.needs.notes.map(n=><p key={n} className="text-[13px] text-muted">{n}</p>)}
    </Section>
    <Section title="What You Bring To Love">
      <div className="grid gap-4 lg:grid-cols-2">
        {result.needs.areas.map(a=><article key={a.id} className="card"><h3 className="text-lg">{a.title}</h3><p className="mt-2 text-ink-2">{a.contribution}</p><p className="mt-2 text-muted">{a.observation}</p></article>)}
      </div>
    </Section>
    <Section title="Your Ideal Partner Profiles" intro="Each research profile explores one planetary function and alternative degree bands. Alternatives are not a combination of positions in one chart.">
      {result.profiles.length===0&&<p className="card">No profile has enough relevant flowing contacts within the research orbs.</p>}
      {result.profiles.map(p=><article key={p.anchor} className="card">
        <p className="eyebrow">Illustrative Profile</p><h3 className="mt-1 text-[24px]">{p.title}</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div><h4 className="text-[16px]">What They May Offer You</h4><p className="mt-1 text-ink-2">{p.whatTheyMayOffer}</p></div>
          <div><h4 className="text-[16px]">What You May Offer Them</h4><p className="mt-1 text-ink-2">{p.whatYouMayOffer}</p></div>
        </div>
        <h4 className="mt-4 text-[16px]">Complementary Placement Alternatives</h4>
        <div className="mt-2 grid gap-3 md:grid-cols-3">{p.alternatives.map(b=><details key={b.sign} className="card-quiet">
          <summary className="cursor-pointer font-semibold">{POINT_NAMES[p.anchor]} {range(b.firstSample,b.lastSample)} {b.sign}</summary>
          <p className="mt-1 text-[13px] text-muted">Sampled Every {b.step}°</p>
          <ul className="mt-2 space-y-1 text-[13px] text-ink-2">{b.representative.contacts.map(c=><li key={c.natal.id}>{c.aspect} Your {POINT_NAMES[c.natal.id]} · {c.orb.toFixed(1)}° · {c.geometry}</li>)}</ul>
          {b.representative.configurations.map(c=><p key={c.kind+c.natal.join(":")} className="mt-2 text-[13px] text-ink-2">{c.kind==="opposition-outlet"?"Potential Opposition Outlet":"Potential T-Square"}: {c.natal.map(n=>POINT_NAMES[n]).join(" / ")}</p>)}
        </details>)}</div>
        <h4 className="mt-4 text-[16px]">Relationship Considerations</h4><p className="mt-1 text-ink-2">{p.considerations}</p>
      </article>)}
    </Section>
    <p className="mt-6 text-[13px] text-muted">Preferences, complete-chart reciprocity, calculated birth-date searches, composite themes and comparisons with saved people are not available in this preview.</p>
  </div>;
}
