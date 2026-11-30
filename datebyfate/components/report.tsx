import type { Birth, Chart } from "@/lib/astro/types";
import { SynthesisCard } from "@/components/synthesis";
import { coupleSynthesis } from "@/lib/reading/synthesis";
import { ChartWheel } from "@/components/chart/wheel";
import { GiftList, InsightCard, NoteList, ScoreSummary, Section, TriggerList } from "@/components/reading";
import { formatDate } from "@/lib/format";
import { astrologerLink } from "@/lib/links";
import { composite as readComposite } from "@/lib/reading/composite";
import { coupleReport } from "@/lib/reading/couple";
import { attunement } from "@/lib/reading/elements";
import { scoresBetween, type Scores } from "@/lib/reading/scores";
import { difficultAspects, gifts } from "@/lib/reading/triggers";

/**
 * The report for two people on one page, made to be read top to bottom and to print well.
 * Used by the member's "Report To Keep" (/app/people/[id]/report) and by the page an invited
 * partner sees (/invite/[token]). The reader is always "you"; the other person is named.
 */

/** Hands the chart to a reader on AstrologersDirect. Renders nothing until ASTROLOGERS_DIRECT_URL is set (lib/links.ts). */
export function AstrologerButton({ names, className = "btn-ghost" }: { names?: string[]; className?: string }) {
  const href = astrologerLink({ names });
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${className} no-print`}>
      Talk To An Astrologer
    </a>
  );
}

/**
 * Print rules for the report. They only apply on pages that render a report.
 * A4 and Letter both work: the page size is left to the printer and only the margins are set.
 */
const PRINT_CSS = `
@page { margin: 16mm 14mm 18mm; }
@media print {
  html, body, .bg-canvas { background: #fff !important; }
  body { font-size: 11pt; }
  /* App chrome, buttons and anything marked as screen-only. */
  aside, header.sticky, nav, footer, .no-print, .report button, a[href="#main"] { display: none !important; }
  .lg\\:pl-\\[248px\\] { padding-left: 0 !important; }
  #main { max-width: none !important; padding: 0 !important; }
  .report { max-width: none !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  /* Keep a card, a list entry and a table row on one page; keep a heading with what follows it. */
  .report .card, .report article, .report li, .report tr, .report svg, .report .report-keep { break-inside: avoid; page-break-inside: avoid; }
  .report h1, .report h2, .report h3, .report h4, .report .eyebrow { break-after: avoid; page-break-after: avoid; }
  .report section { break-before: auto; }
  .report .card { box-shadow: none !important; border-color: #D6CFC6 !important; }
  .report .report-wheel { max-width: 150mm; margin-left: auto; margin-right: auto; }
  .report a { color: inherit; text-decoration: none; }
}
`;

const scoreTone = (n: number) => (n >= 65 ? "bg-sage" : n >= 50 ? "bg-warn" : "bg-accent");

/** The area scores with what each is built from written out (the on-screen cards fold that list away). */
function OpenScoreCards({ scores }: { scores: Scores }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {scores.areas.map((a) => (
        <article key={a.id} className="card">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-[18px] leading-snug">{a.title}</h3>
            <span className="whitespace-nowrap font-display text-[26px] leading-none">{a.score}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" role="img" aria-label={`${a.score} out of 100`}>
            <div className={`h-full rounded-full ${scoreTone(a.score)}`} style={{ width: `${a.score}%` }} />
          </div>
          <p className="mt-1.5 text-[12px] font-medium uppercase tracking-wider text-muted">{a.band}</p>
          <p className="mt-2 text-ink-2">{a.about}</p>
          {a.factors.length > 0 ? (
            <div className="mt-3 border-t border-line pt-2.5">
              <p className="eyebrow">What This Is Built From</p>
              <ul className="mt-2 space-y-1.5 text-[13px] text-ink-2">
                {a.factors.map((f) => (
                  <li key={f.label} className="flex justify-between gap-3">
                    <span>{f.label}</span>
                    <span className="whitespace-nowrap text-muted">{f.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-3 border-t border-line pt-2.5 text-[13px] text-muted">No close contacts of this kind between your charts.</p>
          )}
        </article>
      ))}
    </div>
  );
}

function BirthCard({ who, birth }: { who: string; birth: Birth }) {
  return (
    <div className="card">
      <h2 className="text-[20px]">{who}</h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        <dt className="text-muted">Date Of Birth</dt>
        <dd>{formatDate(birth.date)}</dd>
        <dt className="text-muted">Time Of Birth</dt>
        <dd>{birth.time ?? "Not Known"}</dd>
        <dt className="text-muted">Birthplace</dt>
        <dd>{birth.place}</dd>
      </dl>
    </div>
  );
}

export interface ReportProps {
  /** The reader. Their name is only used in the title; everywhere else they are "you". */
  you: { name?: string | null; birth: Birth; chart: Chart };
  them: { name: string; birth: Birth; chart: Chart };
  /** Composite houses from compositeHouses() (lib/server/readings.ts); null when a birth time is missing. */
  houses: { cusps: number[]; asc: number; mc: number; located?: boolean } | null;
  /** A guest reads through an invite link and has no account: advice that points into the app is left off. */
  audience?: "member" | "guest";
  /** Buttons shown above the report on screen (Save As PDF, Talk To An Astrologer). Not printed. */
  actions?: React.ReactNode;
}

export function Report({ you, them, houses, audience = "member", actions }: ReportProps) {
  const name = them.name;
  const report = coupleReport(you.chart, them.chart, name);
  const scores = scoresBetween(you.chart, them.chart, name);
  const elements = attunement(you.chart, them.chart, name);
  const yours = difficultAspects(you.chart, them.chart, null, name);
  const theirs = difficultAspects(them.chart, you.chart, name, null);
  const yourGifts = gifts(you.chart, them.chart, null, name);
  const theirGifts = gifts(them.chart, you.chart, name, null);
  const comp = readComposite(you.chart, them.chart, houses, name);
  // The composite's note about adding a meeting place points at a screen a guest does not have.
  const compNotes = audience === "guest" ? comp.notes.map((n) => n.split(" Add where you first met")[0]!) : comp.notes;
  const noTime = (birth: Birth) => (birth.time ? "" : " that can be read without a birth time");

  const relationTag = (l: (typeof elements.levels)[number]) => (
    <span className={`chip ${l.relation === "discordant" ? "bg-accent-50 text-accent" : "bg-sage-50 text-sage-dark"}`}>{l.relation === "same" ? "Same Element" : l.relation === "compatible" ? "Feed Each Other" : "Cross Purposes"}</span>
  );
  const column = (title: string, child: React.ReactNode) => (
    <div>
      <h3 className="mb-3 text-[18px]">{title}</h3>
      {child}
    </div>
  );

  return (
    <div className="report mx-auto max-w-[980px]">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">Relationship Report</p>
          <h1 className="mt-1 text-[30px] leading-tight">{you.name?.trim() || "You"} And {name}</h1>
          <p className="mt-1 text-muted">Prepared by DateByFate on {formatDate(new Date().toISOString().slice(0, 10))}.</p>
        </div>
        {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
      </header>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <BirthCard who="You" birth={you.birth} />
        <BirthCard who={name} birth={them.birth} />
      </div>

      <div className="mt-6"><SynthesisCard synthesis={coupleSynthesis(you.chart, them.chart, name)} eyebrow="The Short Version" /></div>

      <NoteList notes={[...report.notes, ...scores.notes]} />

      <Section title="Your Two Charts" intro={`Your chart inside, ${name}’s planets outside. Lines are aspects between the two.`}>
        <div className="card report-keep">
          <div className="report-wheel mx-auto max-w-[560px]">
            <ChartWheel chart={you.chart} outer={them.chart} label="Your Birth Chart" outerLabel={`${name}’s Planets`} />
          </div>
        </div>
      </Section>

      <Section title="Your Scores" intro="The scores compare your charts planet by planet through the elements, after Stephen Arroyo, and add the aspects your planets actually make to each other. Arroyo describes levels of harmony and gives no numbers: the numbers and weights are DateByFate’s own. A low score names where the work is. It is not a verdict.">
        <ScoreSummary scores={scores} name={name} />
        <OpenScoreCards scores={scores} />
      </Section>

      <Section title="How Your Charts Meet" intro="The contacts between your two charts, strongest first. No contact is good or bad in itself: the easy ones can make a couple complacent, and the hard ones supply much of the passion and the growth.">
        <p className="card text-ink-2">{report.bedrock}</p>
        {report.fusions.length > 0 && (
          <div>
            <h3 className="mb-3 mt-2 text-[18px]">Where You Fuse</h3>
            <div className="grid gap-4 lg:grid-cols-2">{report.fusions.map((i) => <InsightCard key={i.title} insight={i} />)}</div>
          </div>
        )}
        <div>
          <h3 className="mb-3 mt-2 text-[18px]">What Flows</h3>
          {report.flowing.length ? <div className="grid gap-4 lg:grid-cols-2">{report.flowing.map((i) => <InsightCard key={i.title} insight={i} />)}</div> : <p className="card text-ink-2">No close sextiles or trines between the two charts. Ease is something you would build.</p>}
        </div>
        <div>
          <h3 className="mb-3 mt-2 text-[18px]">What Challenges</h3>
          {report.challenging.length ? <div className="grid gap-4 lg:grid-cols-2">{report.challenging.map((i) => <InsightCard key={i.title} insight={i} />)}</div> : <p className="card text-ink-2">No close squares or oppositions between the two charts. That is comfortable, and it can leave a couple short of spark.</p>}
        </div>
      </Section>

      <Section title="Chiron, Juno And The Vertex Between You" intro="Each person’s Chiron, Juno and Vertex on the other’s Sun, Moon, Venus, Mars and rising sign, closest first. Chiron marks a tender place that is also a place of skill, Juno the terms on which a person commits, and the Vertex a meeting that feels appointed. They count by close contact only: within 3° for Chiron and Juno, and by conjunction within 2° for the Vertex. They are read beside the contacts above and do not change your scores.">
        {report.extras.length ? <div className="grid gap-4 lg:grid-cols-2">{report.extras.map((i) => <InsightCard key={i.title} insight={i} />)}</div> : <p className="card text-ink-2">No close contacts from Chiron, Juno or the Vertex between your two charts.</p>}
      </Section>

      <Section title="Your Elements Together" intro="Whether the two of you run on the same kind of energy. Where your elements are in tune you feed each other; where they are not, it takes energy. None of this decides the outcome.">
        <div className="card grid gap-4 sm:grid-cols-2">
          <p><span className="font-semibold">You.</span> <span className="text-ink-2">{elements.yours}</span></p>
          <p><span className="font-semibold">{name}.</span> <span className="text-ink-2">{elements.theirs}</span></p>
          {elements.supplies.map((t) => <p key={t} className="text-ink-2 sm:col-span-2">{t}</p>)}
        </div>
        <div>
          <h3 className="mt-2 text-[18px]">The Core: Sun And Moon</h3>
          <p className="mb-3 mt-1 text-ink-2">{elements.lightsVerdict}</p>
          <div className="grid gap-4 lg:grid-cols-2">{elements.lights.map((l) => <InsightCard key={l.title} insight={l} tag={relationTag(l)} />)}</div>
        </div>
        <div>
          <h3 className="mb-3 mt-2 text-[18px]">Attraction</h3>
          <p className="card text-ink-2">{elements.attraction}</p>
        </div>
        <div>
          <h3 className="mb-3 mt-2 text-[18px]">Planet By Planet</h3>
          <div className="grid gap-4 lg:grid-cols-2">{elements.levels.map((l) => <InsightCard key={l.title} insight={l} tag={relationTag(l)} />)}</div>
        </div>
      </Section>

      <Section title="What You Set Off In Each Other" intro="Each of you has difficult aspects in your own chart, whoever you are with. The other person’s planets can press on them (conjunction, square, opposition) or ease them (trine, sextile).">
        <div className="grid gap-8 lg:grid-cols-2">
          {column("In You", yours.length ? <TriggerList aspects={yours} quiet={`Nothing in ${name}’s chart touches this. It stays quiet between you.`} /> : <p className="card text-ink-2">Your chart has no difficult aspects between the relationship planets{noTime(you.birth)}.</p>)}
          {column(`In ${name}`, theirs.length ? <TriggerList aspects={theirs} quiet="Nothing in your chart touches this. It stays quiet between you." /> : <p className="card text-ink-2">{name}’s chart has no difficult aspects between the relationship planets{noTime(them.birth)}.</p>)}
        </div>
      </Section>

      <Section title="What You Bring Out In Each Other" intro="Each of you also has supportive aspects in your own chart. These are the strengths the other person’s planets land on or support.">
        <div className="grid gap-8 lg:grid-cols-2">
          {column("In You", yourGifts.length ? <GiftList gifts={yourGifts} quiet={`Nothing in ${name}’s chart touches this. It is yours either way.`} /> : <p className="card text-ink-2">Your chart has no supportive aspects between the relationship planets{noTime(you.birth)}.</p>)}
          {column(`In ${name}`, theirGifts.length ? <GiftList gifts={theirGifts} quiet="Nothing in your chart touches this. It is theirs either way." /> : <p className="card text-ink-2">{name}’s chart has no supportive aspects between the relationship planets{noTime(them.birth)}.</p>)}
        </div>
      </Section>

      <Section title="The Relationship Itself" intro="The composite chart is made of the midpoints between your planets. It describes the two of you as a third thing with needs of its own. Nothing in it is a verdict.">
        {compNotes.length > 0 && <NoteList notes={compNotes} />}
        {comp.pattern && <p className="card text-ink-2">{comp.pattern}</p>}
        {comp.sections.map((sec) => (
          <div key={sec.title}>
            <h3 className="mt-2 text-[18px]">{sec.title}</h3>
            <p className="mb-3 mt-1 text-muted">{sec.intro}</p>
            <div className="grid gap-4 lg:grid-cols-2">{sec.items.map((i) => <InsightCard key={i.title} insight={i} />)}</div>
          </div>
        ))}
        {comp.others.length > 0 && (
          <div>
            <h3 className="mb-3 mt-2 text-[18px]">The Other Planets</h3>
            <ul className="card space-y-2">{comp.others.map((o) => <li key={o.title}><span className="heading font-semibold">{o.title}.</span> <span className="text-ink-2">{o.body}</span></li>)}</ul>
          </div>
        )}
        {(comp.easy.length > 0 || comp.hard.length > 0) && (
          <div>
            <h3 className="mt-2 text-[18px]">Aspects To Its Sun And Moon</h3>
            <p className="mb-3 mt-1 text-muted">How the two of you handle what the relationship is about.</p>
            <div className="grid gap-4 lg:grid-cols-2">
              {comp.easy.map((i) => <InsightCard key={i.basis} insight={i} tag={<span className="chip bg-sage-50 text-sage-dark">Holds It Together</span>} />)}
              {comp.hard.map((i) => <InsightCard key={i.basis} insight={i} tag={<span className="chip bg-accent-50 text-accent">Tests It</span>} />)}
            </div>
          </div>
        )}
      </Section>

    </div>
  );
}
