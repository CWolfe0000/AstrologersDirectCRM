import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app-shell";
import { MoonPhaseIcon } from "@/components/moon-phase";
import { moonPhase } from "@/lib/astro/moon";
import { POINT_NAMES, signName } from "@/lib/astro/zodiac";
import { formatDate, plural, titleCase } from "@/lib/format";
import { STATUS_LABEL, statusOf, type Status } from "@/lib/people";
import { planetaryDayAt } from "@/lib/reading/hours";
import { comparableEvidence, freeView, scoresBetween } from "@/lib/reading/scores";
import { leadLine } from "@/lib/reading/transit-condition";
import { requireUser } from "@/lib/server/auth";
import { loadContext, relationshipTargets } from "@/lib/server/readings";
import { bodiesAt } from "@/lib/server/swiss";
import { timelineFor } from "@/lib/server/timeline";
import { transitWindows } from "@/lib/server/timing";
import { choosePartner, nextRomance, nextShared, thisWeek } from "@/lib/server/today";

export const metadata: Metadata = { title: "Today" };

const DAY = 86_400_000;
/** How far ahead "this week" looks, and how far back the sweep starts so that a peak just passed is still seen. */
const AHEAD = 10;
const BEHIND = 10;
const MONTHS_AHEAD = 48;
const SHOWN_PEOPLE = 8;

const MONTH_YEAR = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const monthSpan = (from: Date, to: Date) => (from.getTime() === to.getTime() ? MONTH_YEAR.format(from) : `${MONTH_YEAR.format(from)} – ${MONTH_YEAR.format(to)}`);

const STATUS_CHIP: Record<Status, string> = { past: "bg-canvas-2 text-ink-2", current: "bg-accent-50 text-accent", new: "bg-sage-50 text-sage-dark" };
const STATUS_ORDER: Record<Status, number> = { current: 0, new: 1, past: 2 };

export default async function Today() {
  const user = await requireUser();
  const { self, matches, exes } = await loadContext(user.id);
  if (!self)
    return (
      <div>
        <PageHeader title="Today" />
        <p className="card">Add <Link className="link" href="/app">your own birth details</Link> to see your day: your partner, this week in your chart, your next romance window and the sky today.</p>
      </div>
    );

  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const place = self.home ?? null;
  const zone = place?.tz ?? self.birth.tz;
  const subtitle = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: zone }).format(now);

  /* Your partner */
  const people = [...matches, ...exes];
  const chosen = choosePartner(matches);
  const partner = chosen?.person ?? null;
  const scores = partner ? scoresBetween(self.chart, partner.chart, partner.name) : null;
  const ranked = scores ? scores.areas.filter((a) => a.computed).sort((a, b) => b.score - a.score) : [];
  const highest = ranked[0], lowest = ranked[ranked.length - 1];
  // The list of people is a comparison: when not everyone has a birth time, all of them are scored on the common evidence.
  const evidence = comparableEvidence([self.chart, ...people.map((p) => p.chart)]);

  /* This week in your chart: the calendar's own periods, swept from a few days back. */
  const week = thisWeek(transitWindows(relationshipTargets(self.chart), now - BEHIND * DAY, 365 + BEHIND, { chart: self.chart, birthDate: self.birth.date }), today, AHEAD);
  const weekShown = user.premium ? week : week.slice(0, 1);

  /* Next romance window: the timeline's months, from this month on. */
  const range = { from: new Date(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), 1)), months: MONTHS_AHEAD };
  const own = timelineFor(self.chart, Date.parse(self.chart.utc), range);
  const romance = nextRomance(own.months);
  const shared = partner ? nextShared(own.months, timelineFor(partner.chart, Date.parse(partner.chart.utc), range).months) : null;

  /* The sky today */
  const sky = bodiesAt(now, ["sun", "moon"]);
  const phase = moonPhase(sky.sun.lon, sky.moon.lon);
  const day = place ? planetaryDayAt(now, place.lat, place.lon, place.tz) : null;
  const hour = day?.hours.find((h) => now >= h.start && now < h.end);
  const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone });

  /* Your people */
  const listed = [...people].sort((a, b) => STATUS_ORDER[statusOf(a)] - STATUS_ORDER[statusOf(b)]);

  return (
    <div className="min-w-0">
      <PageHeader title="Today" subtitle={subtitle} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Your Partner">
          {partner && scores && chosen ? (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <Link href={`/app/people/${partner.id}`} className="link break-words font-display text-[24px] leading-tight !text-ink">{partner.name}</Link>
                <span className={`chip ${STATUS_CHIP[chosen.status]}`}>{STATUS_LABEL[chosen.status]}</span>
              </div>
              {chosen.status === "new" && <p className="mt-1.5 text-[13px] text-muted">You have no current partner saved, so this is the newest person you added.</p>}
              <div className="mt-4">
                <p className="eyebrow">Overall Compatibility</p>
                <p className="mt-0.5 font-display text-[36px] leading-none">{scores.band}</p>
                <details className="mt-2">
                  <summary className="cursor-pointer text-[13px] font-medium text-accent">Details</summary>
                  <p className="mt-1 text-[13.5px] text-ink-2">{freeView(scores).details}</p>
                </details>
                {!user.premium && freeView(scores).insight && <p className="mt-3 text-[13.5px] text-ink-2">{freeView(scores).insight}</p>}
              </div>
              {user.premium && highest && lowest ? (
                <dl className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
                  {([["Highest Area", highest], ["Lowest Area", lowest]] as const).map(([label, a]) => (
                    <div key={label}>
                      <dt className="eyebrow">{label}</dt>
                      <dd className="mt-0.5 text-ink-2"><span className="font-semibold text-ink">{a.title}</span> · {a.score} · {a.band}</dd>
                    </div>
                  ))}
                </dl>
              ) : !user.premium ? (
                <p className="mt-4 border-t border-line pt-4 text-[13.5px] text-ink-2">The six areas behind this number, and which is highest and lowest, are for subscribers. <Link className="link" href="/pricing">See Plans</Link></p>
              ) : null}
              <Actions>
                <Link href={`/app/people/${partner.id}`} className="btn-ghost">Their Page</Link>
                <Link href={`/app/people/${partner.id}?tab=between`} className="btn-ghost">Between You</Link>
              </Actions>
            </>
          ) : (
            <>
              <p className="text-ink-2">{exes.length ? "You have not added a current partner or someone new. Add one to see how your charts meet, here and on their own page." : "Nobody here yet. Add the person you are with, or someone you have just met, to see how your charts meet."}</p>
              <Actions>
                <Link href="/app/people/new?kind=current" className="btn-primary">Add Your Current Partner</Link>
                <Link href="/app/people/new?kind=match" className="btn-ghost">Add Someone New</Link>
              </Actions>
            </>
          )}
        </Card>

        <Card title="This Week In Your Chart">
          {week.length === 0 ? (
            <p className="text-ink-2">No slow planet is exact on your relationship points, or at its closest, in the next {AHEAD} days. The calendar has the whole year.</p>
          ) : (
            <ul className="divide-y divide-line">
              {weekShown.map(({ window: w, kind, date, retrograde }) => (
                <li key={w.basis + w.start} className="py-3 first:pt-0">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-ink">{POINT_NAMES[w.planet as keyof typeof POINT_NAMES]} {titleCase(w.touches)}</span>
                    {w.major && <span className="chip bg-accent-50 text-accent">Major</span>}
                    {w.yearRuler && <span className="chip bg-sage-50 text-sage-dark">Year Ruler</span>}
                    {w.condition?.natalLabel && <span className="chip bg-canvas text-ink-2">{w.condition.natalLabel}</span>}
                    {w.now && <span className="chip bg-warn-50 text-warn">Now {w.now.orb.toFixed(1)}° From Exact, {w.now.applying ? "Applying" : "Separating"}</span>}
                  </p>
                  <p className="mt-0.5 text-[12.5px] font-medium text-warn">
                    {kind === "exact" ? `Exact ${formatDate(date)}${retrograde ? ", Retrograde" : ""}` : `Closest ${formatDate(date)}`} · In Range {w.start <= today ? "Now" : `From ${formatDate(w.start)}`}, {w.ongoing ? "Beyond A Year" : `Until ${formatDate(w.end)}`}
                  </p>
                  <p className="mt-1 text-[14px] text-ink-2"><span className="font-medium text-ink">{w.title}.</span> {w.body.split(/(?<=[.?!])\s/)[0]}</p>
                  {w.condition && <p className="mt-1 text-[13.5px] text-ink-2"><span className="font-medium text-ink">In your chart.</span> {leadLine(w.condition)}</p>}
                  {w.background?.map((line) => <p key={line} className="mt-1 text-[13.5px] text-ink-2">Background: {line}</p>)}
                </li>
              ))}
            </ul>
          )}
          {week.length > weekShown.length && <p className="mt-3 border-t border-line pt-3 text-[13.5px] text-ink-2">{plural(week.length - weekShown.length, "more period")} this week, for subscribers. <Link className="link" href="/pricing">See Plans</Link></p>}
          {!self.chart.houses && <p className="mt-3 text-[12.5px] text-muted">Without a birth time this reads your Sun, Venus and Mars only.</p>}
          <Actions><Link href="/app/calendar" className="btn-ghost">Open Calendar</Link></Actions>
        </Card>

        <Card title="Next Romance Window">
          {romance ? (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <p className="font-display text-[24px] leading-tight">{romance.open ? "Open Now" : monthSpan(romance.from, romance.to)}</p>
                <span className={`chip ${romance.strength === 3 ? "bg-accent text-white" : "bg-accent-50 text-accent"}`}>{romance.strength === 3 ? "Ideal Window" : "Good Window"}</span>
              </div>
              <p className="mt-2 text-ink-2">
                {romance.open
                  ? romance.beyond ? `A romance window is open now and runs past ${MONTH_YEAR.format(romance.to)}, the end of the four years looked at.` : `A romance window is open now. It runs to the end of ${MONTH_YEAR.format(romance.to)}.`
                  : `Your next romance window ${romance.from.getTime() === romance.to.getTime() ? `is ${MONTH_YEAR.format(romance.from)}` : `opens in ${MONTH_YEAR.format(romance.from)} and runs ${romance.beyond ? "past" : "to the end of"} ${MONTH_YEAR.format(romance.to)}`}.`}
                {" "}{romance.strength === 3 ? "It is marked ideal: transits, progressions and solar arcs all point the same way in at least one of its months." : "It is marked good: two of the three techniques agree."}
              </p>
            </>
          ) : (
            <p className="text-ink-2">No romance window opens in your chart in the next {MONTHS_AHEAD} months by this method. The timeline shows each contact on its own.</p>
          )}
          {partner && (
            <p className="mt-3 border-t border-line pt-3 text-ink-2">
              {shared ? <>You and {partner.name} {shared.open ? "both have a window now" : "next both have a window in"}{shared.open ? `, through ${MONTH_YEAR.format(shared.to)}` : ` ${monthSpan(shared.from, shared.to)}`}.</> : `You and ${partner.name} have no romance window in the same month in the next ${MONTHS_AHEAD} months.`}
            </p>
          )}
          <p className="mt-3 text-[12.5px] text-muted">A window marks a period that favours love. Nothing here predicts an event.</p>
          <Actions><Link href="/app/timeline" className="btn-ghost">Open Timeline</Link></Actions>
        </Card>

        <Card title="The Sky Today">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <MoonPhaseIcon elongation={phase.elongation} southern={(place?.lat ?? self.birth.lat) < 0} className="shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-[24px] leading-tight">{phase.name}</p>
              <p className="mt-0.5 text-ink-2">{phase.percent}% Lit · {phase.waxing ? "Waxing" : "Waning"}</p>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div>
              <dt className="eyebrow">Sun</dt>
              <dd className="mt-0.5 font-medium text-ink">{signName(sky.sun.lon)}</dd>
            </div>
            <div>
              <dt className="eyebrow">Moon</dt>
              <dd className="mt-0.5 font-medium text-ink">{signName(sky.moon.lon)}</dd>
            </div>
            {day && (
              <>
                <div>
                  <dt className="eyebrow">Planetary Day</dt>
                  <dd className="mt-0.5 font-medium text-ink">{day.weekday}, Day Of {POINT_NAMES[day.ruler]}</dd>
                </div>
                <div>
                  <dt className="eyebrow">Planetary Hour</dt>
                  <dd className="mt-0.5 font-medium text-ink">{hour ? `${POINT_NAMES[hour.planet]}, Until ${clock.format(hour.end)}` : "Not Available"}</dd>
                </div>
              </>
            )}
          </dl>
          {place && day && <p className="mt-3 text-[12.5px] text-muted">Planetary day and hour are for {place.place}. The day runs from sunrise to the next sunrise.</p>}
          {place && !day && <p className="mt-3 text-[13.5px] text-ink-2">The Sun does not rise and set today in {place.place}, so planetary hours cannot be worked out there.</p>}
          {!place && <p className="mt-3 text-[13.5px] text-ink-2">Planetary hours depend on local sunrise. Save where you live now to see the planetary day and hour here.</p>}
          <Actions><Link href="/app/practice" className="btn-ghost">{place ? "Open Practice" : "Set Where You Live"}</Link></Actions>
        </Card>

        <Card title="Your People" className="lg:col-span-2">
          {listed.length === 0 ? (
            <p className="text-ink-2">Nobody here yet. Add at least two past partners to see what they have in common.</p>
          ) : (
            <ul className="grid gap-x-8 sm:grid-cols-2">
              {listed.slice(0, SHOWN_PEOPLE).map((p) => (
                <li key={p.id} className="flex items-center gap-3 border-b border-line py-2.5">
                  <Link href={`/app/people/${p.id}`} className="link min-w-0 flex-1 truncate !text-ink">{p.name}</Link>
                  <span className={`chip shrink-0 ${STATUS_CHIP[statusOf(p)]}`}>{STATUS_LABEL[statusOf(p)]}</span>
                  {user.premium && (() => {
                    const r = scoresBetween(self.chart, p.chart, p.name, { evidence });
                    return <span className="shrink-0 text-right text-[13px] font-semibold" title="Overall Compatibility">{r.band}<span className="ml-1 text-[11.5px] font-normal tabular-nums text-muted">{r.overall}</span><span className="sr-only"> out of 100 overall</span></span>;
                  })()}
                </li>
              ))}
            </ul>
          )}
          {listed.length > SHOWN_PEOPLE && <p className="mt-3 text-[13px] text-muted">And {plural(listed.length - SHOWN_PEOPLE, "more person", "more people")} on the People page.</p>}
          {listed.length > 0 && !user.premium && <p className="mt-3 text-[13px] text-muted">Subscribers see the overall score beside each name.</p>}
          <Actions>
            <Link href="/app/people" className="btn-ghost">All People</Link>
            {listed.length > 0 && <Link href="/app/people/compare" className="btn-ghost">Compare Everyone</Link>}
            {listed.length === 0 && <Link href="/app/people/new?kind=ex" className="btn-primary">Add A Past Partner</Link>}
          </Actions>
        </Card>
      </div>
    </div>
  );
}

function Card({ title, className = "", children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`card flex min-w-0 flex-col ${className}`}>
      <h2 className="mb-3 text-[20px]">{title}</h2>
      {children}
    </section>
  );
}

/** The card's links, kept at the bottom so the cards in a row line up. */
function Actions({ children }: { children: React.ReactNode }) {
  return <div className="mt-auto flex flex-wrap gap-2 pt-4">{children}</div>;
}
