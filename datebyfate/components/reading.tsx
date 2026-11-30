import Link from "next/link";
import { ARC_OF_INTIMACY } from "@/lib/reading/natal-love";
import type { Insight, OwnPattern, Placement } from "@/lib/reading/own";
import type { ElementBalance } from "@/lib/reading/elements";
import type { DifficultAspect, Gift, Trigger } from "@/lib/reading/triggers";
import { AREA_TITLES, SETTINGS, cardDetails, freeView, signed, toneOf, type ConditionalReading, type Factor, type Scores } from "@/lib/reading/scores";
import { GlyphMark } from "@/components/chart/glyphs";
import { ELEMENT_LABEL, ELEMENT_NAMES, elementClass } from "@/components/chart/palette";

export interface InsightCardProps {
  insight: Insight;
  tag?: React.ReactNode;
  /** Lays the "How It Shows Up" list open (it is closed by default). For print and report views. */
  open?: boolean;
  /** "quiet" is the receding surface, for supporting cards. Default "card". */
  variant?: "card" | "quiet";
  /** An id on the card, so a planet on the wheel can link to it (`hrefFor={(id) => "#" + id}`). */
  id?: string;
  className?: string;
}

/**
 * One reading. The symbols for it (`insight.glyph`) lead the card, so a page can be scanned without
 * reading; the several forms it takes are folded away behind a toggle that says how many there are,
 * with the sentence on which way this chart leans left in view.
 *
 * A contact between two charts (`insight.cases`) is laid out differently: its two forms, the best
 * case and the most challenging case, are always in view under their own heading, and the sentence
 * weighing them by the two planets' natal condition follows them.
 */
export function InsightCard({ insight, tag, open = false, variant = "card", id, className = "" }: InsightCardProps) {
  const forms = insight.expressions?.length ?? 0;
  return (
    <article id={id} className={`${variant === "quiet" ? "card-quiet" : "card"} scroll-mt-24 ${className}`}>
      <div className="flex items-start gap-3">
        {insight.glyph && <GlyphMark glyph={insight.glyph} />}
        <div className={`flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1 ${insight.glyph ? "min-h-11 content-center" : ""}`}>
          <h3 className="min-w-0 text-[18px] leading-snug">{insight.title}</h3>
          {tag}
        </div>
      </div>
      <p className="mt-2.5 text-ink-2">{insight.body}</p>
      {forms > 0 && insight.cases && (
        <div className="mt-3">
          <h4 className="text-[13px] font-medium text-accent">{forms > 1 ? "Best Case And When This Gets Hard" : "Best Case"}</h4>
          <ul className="mt-2 space-y-2 text-ink-2">
            {insight.expressions!.map((e) => {
              // Each form carries its own label ("At Its Best: …"), so it also stands alone in plain text.
              const cut = e.indexOf(": ");
              return (
                <li key={e} className="border-l-2 border-accent-200 pl-3">
                  {cut > 0 ? <><span className="font-medium text-ink">{e.slice(0, cut + 1)}</span>{e.slice(cut + 1)}</> : e}
                </li>
              );
            })}
          </ul>
          {insight.lean && <p className="mt-3 text-[13px] text-muted">{insight.lean}</p>}
        </div>
      )}
      {forms > 0 && !insight.cases && insight.lean && <p className="mt-2.5 border-l-2 border-accent-200 pl-3 text-[13px] text-muted">{insight.lean}</p>}
      {forms > 0 && !insight.cases && (
        <details className="more mt-3" open={open}>
          <summary>
            How It Shows Up <span className="font-normal text-muted">· {forms} {forms === 1 ? "Form" : "Forms"}</span>
          </summary>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-ink-2 marker:text-accent">
            {insight.expressions!.map((e) => <li key={e}>{e}</li>)}
          </ul>
        </details>
      )}
      <p className="mt-3 border-t border-line pt-2.5 text-[11.5px] font-medium uppercase tracking-wider text-muted">{insight.basis}</p>
    </article>
  );
}

const LAYER_LABEL: Record<Factor["layer"], string> = { synastry: "Between The Charts", "natal-activation": "Natal Pattern", overlay: "House Overlay", composite: "Composite", juno: "Juno" };
const pointsTone = (n: number) => (n > 0 ? "text-sage-dark" : n < 0 ? "text-accent" : "text-muted");

/**
 * The relationship in brief, with the overall BAND as the headline and the raw number out of 100 in
 * a details line under it, with what random pairs score. With `detail` false (a free member) only the
 * band, that details line and ONE plain-language insight from the single strongest contact between
 * the charts are shown: no card's score, factor, adjustment or radar. `conditional` adds the labelled
 * reading for a selected Moon sign as one more line; it is never the comparable score.
 */
export function ScoreSummary({ scores, name, detail = true, conditional = null }: { scores: Scores; name: string; detail?: boolean; conditional?: ConditionalReading | null }) {
  const view = freeView(scores);
  const number = (
    <div>
      <p className="eyebrow">Overall Compatibility With {name}</p>
      <p className={`mt-1 font-display leading-none ${detail ? "text-[30px]" : "text-[40px]"}`}>{view.band}</p>
      <details className="mt-2">
        <summary className="cursor-pointer text-[13px] font-medium text-accent">Details</summary>
        <p className="mt-1 text-[13.5px] text-ink-2">{view.details} It is a weighted average of the six cards, with Core Harmony counting most.</p>
      </details>
      {conditional && (
        <p className="mt-3 rounded-lg bg-canvas-2 px-3 py-2 text-[13.5px] text-ink-2"><span className="font-medium text-ink">{conditional.label}.</span> {conditional.line} This is not the comparable score: it holds only if the selected sign is right.</p>
      )}
    </div>
  );
  if (!detail)
    return (
      <div className="card">
        {number}
        {view.insight && <p className="mt-4 border-t border-line pt-3 text-ink-2"><span className="eyebrow block">The Contact That Stands Out</span>{view.insight}</p>}
        <p className="mt-3 text-[12px] font-medium uppercase tracking-wider text-muted">{scores.coverage.label}</p>
      </div>
    );
  const line = (label: string, f: Factor) => (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 text-[13.5px] text-ink-2">
        <span className="font-medium text-ink">{f.label}</span> · {AREA_TITLES[f.area]} · <span className={`whitespace-nowrap font-medium ${pointsTone(f.points)}`}>{f.support ? signed(f.support) : ""}{f.support && f.effort ? " / " : ""}{f.effort ? signed(f.effortAfter ?? f.effort) : ""}</span>
      </dd>
    </div>
  );
  return (
    <div className="card">
      <p className="eyebrow">You And {name}: What The Scores Rest On</p>
      <p className="mt-2 text-ink-2">{scores.synthesis}</p>
      <dl className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
        {scores.strongest && line("Strongest Support", scores.strongest)}
        {scores.friction && line("Clearest Friction", scores.friction)}
        {scores.changed.length > 0 && (
          <div className="md:col-span-2">
            <dt className="eyebrow">What Changed The Score</dt>
            <dd className="mt-1">
              <ul className="space-y-1 text-[13.5px] text-ink-2">
                {scores.changed.map((f) => (
                  <li key={`${f.area}-${f.label}`} className="flex justify-between gap-3">
                    <span>{f.label} · {AREA_TITLES[f.area]}</span>
                    <span className={`whitespace-nowrap font-medium ${pointsTone(f.points)}`}>{signed(f.points)}</span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-4 border-t border-line pt-4">{number}</div>
      <p className="mt-3 text-[12px] font-medium uppercase tracking-wider text-muted">{scores.coverage.label} · Scoring Version {scores.version}</p>
      <p className="mt-1 text-[12.5px] text-muted">{scores.coverage.summary}</p>
    </div>
  );
}

/**
 * One card per area. The synthesis comes first, then the two things the card shows separately
 * (support and effort, or their equivalents), then every factor with its signed points and the
 * caps that were applied. `open` lays the factor list open, for print and report views.
 */
export function ScoreCards({ scores, open = false }: { scores: Scores; open?: boolean }) {
  return (
    <div className={`grid gap-4 lg:grid-cols-2 ${open ? "" : "xl:grid-cols-3"}`}>
      {scores.areas.map((a) => {
        const built = (
          <>
            <ul className="mt-2 space-y-2.5 text-[13px] text-ink-2">
              {a.factors.map((f) => (
                <li key={f.label}>
                  <div className="flex justify-between gap-3">
                    <span className="font-medium text-ink">{f.label}</span>
                    <span className="whitespace-nowrap font-medium">
                      {f.support > 0 && <span className="text-sage-dark">{signed(f.support)}</span>}
                      {f.support > 0 && f.effort < 0 && <span className="text-muted"> / </span>}
                      {f.effort < 0 && <span className="text-accent">{signed(f.effort)}{f.effortAfter !== undefined ? ` → ${signed(f.effortAfter)}` : ""}</span>}
                      {!f.support && !f.effort && <span className="text-muted">0</span>}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] font-medium uppercase tracking-wider text-muted">{LAYER_LABEL[f.layer]} · {f.role === "primary" ? "Primary" : "Adjustment"}</p>
                  <p className="mt-0.5 text-muted">{f.note}</p>
                </li>
              ))}
            </ul>
            {a.caps.length > 0 && (
              <div className="mt-3">
                <p className="text-[11.5px] font-medium uppercase tracking-wider text-muted">Caps Applied</p>
                <ul className="mt-1 space-y-1 text-[13px] text-muted">{a.caps.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            )}
            <p className="mt-3 text-[12.5px] text-muted">Every card starts at {SETTINGS.base}. Primary contacts count in full; adjustments are capped for each kind. The elements are described in the summary above and carry no points.</p>
          </>
        );
        return (
          <article key={a.id} className="card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-[18px] leading-snug">{a.title}</h3>
                {a.computed && <p className="mt-0.5 font-display text-[22px] leading-none text-ink-2">{a.band}</p>}
              </div>
              {a.computed ? <span className="whitespace-nowrap text-[12.5px] text-muted" title={cardDetails(a)}>{a.score} / 100</span> : <span className="chip whitespace-nowrap bg-canvas-2 text-ink-2">Not Scored</span>}
            </div>
            <p className="mt-2 text-ink">{a.synthesis}</p>
            {a.computed && (
              <>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-3 text-[13px]">
                  {a.facets.map((f) => (
                    <div key={f.label}>
                      <dt className="text-[11.5px] font-medium uppercase tracking-wider text-muted">{f.label}</dt>
                      <dd className={`mt-0.5 font-medium ${pointsTone(f.points)}`}>{signed(f.points)}</dd>
                    </div>
                  ))}
                  {a.adjustments !== 0 && (
                    <div className="col-span-2">
                      <dt className="text-[11.5px] font-medium uppercase tracking-wider text-muted">Adjustments, After Caps</dt>
                      <dd className={`mt-0.5 font-medium ${pointsTone(a.adjustments)}`}>{signed(a.adjustments)}</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" role="img" aria-label={`${a.band}: ${cardDetails(a)}`}>
                  <div className={`h-full rounded-full ${toneOf(a.band).bar}`} style={{ width: `${a.score}%` }} />
                </div>
              </>
            )}
            <p className="mt-2 text-[13.5px] text-ink-2">{a.about}</p>
            {a.highlights.map((h) => <p key={h} className="mt-2 rounded-lg bg-sage-50 px-3 py-2 text-[13.5px] text-ink">{h}</p>)}
            {a.context.length > 0 && (
              <div className="mt-3">
                <p className="text-[11.5px] font-medium uppercase tracking-wider text-muted">Natal Condition Of The Planets Involved</p>
                <ul className="mt-1 space-y-1 text-[13px] text-ink-2">{a.context.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            )}
            {a.factors.length > 0 ? (
              open ? (
                <div className="mt-3 border-t border-line pt-2.5">
                  <p className="eyebrow">What This Is Built From</p>
                  {built}
                </div>
              ) : (
                <details className="mt-3 border-t border-line pt-2.5">
                  <summary className="cursor-pointer text-[13px] font-medium text-accent">What This Is Built From ({a.factors.length})</summary>
                  {built}
                </details>
              )
            ) : (
              <p className="mt-3 border-t border-line pt-2.5 text-[13px] text-muted">No close contacts of this kind between your charts.</p>
            )}
          </article>
        );
      })}
    </div>
  );
}

export function Section({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-[22px]">{title}</h2>
      {intro && <p className="mt-1.5 max-w-2xl text-muted">{intro}</p>}
      <div className="mt-5 grid gap-4">{children}</div>
    </section>
  );
}

export function NoteList({ notes }: { notes: string[] }) {
  if (!notes.length) return null;
  return (
    <ul className="mt-6 space-y-2">
      {notes.map((n) => <li key={n} className="rounded-xl bg-gold-soft px-4 py-3 text-sm text-ink-2">{n}</li>)}
    </ul>
  );
}

/** What a locked section says: what is behind it, in real numbers, and the way in. */
export function Locked({ title, children, signedIn = true }: { title: string; children: React.ReactNode; signedIn?: boolean }) {
  return (
    <div className="rounded-xl border border-accent-200 bg-accent-50 p-5">
      <p className="eyebrow !text-accent">Subscribers</p>
      <h3 className="mt-1 text-xl font-semibold">{title}</h3>
      <div className="mt-2 text-ink-2">{children}</div>
      <Link href={signedIn ? "/pricing" : "/signup"} className="btn-primary mt-4">{signedIn ? "See Plans" : "Create A Free Account"}</Link>
    </div>
  );
}

/** The headline placements as chips, each in the colour of its sign's element. `tone="dark"` is for a dark band. */
export function Placements({ placements, tone = "light" }: { placements: Placement[]; tone?: "light" | "dark" }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Placements">
      {placements.map((p) => (
        <li key={p.point} className={`chip ${elementClass(p.sign, tone === "dark" ? "chipDark" : "chip")}`}>
          <span className={`mr-1 font-normal ${tone === "dark" ? "text-cream/70" : "text-muted"}`}>{p.point}</span> {p.sign}
        </li>
      ))}
    </ul>
  );
}

export type PatternPart = "pattern" | "elements" | "dynamics" | "intimacy" | "all";

/** The headline of a pattern: its name, and the one line that goes with it. */
/**
 * `bare` drops the card, for use inside a dark band (`SkyBand`), where `tone="dark"` also turns the
 * text and the placement chips pale.
 */
export function PatternHeadline({ pattern, placements, tone = "light", bare = false }: { pattern: OwnPattern; placements: Placement[]; tone?: "light" | "dark"; bare?: boolean }) {
  const dark = tone === "dark";
  return (
    <div className={bare ? "" : dark ? "card-dark" : "card-raised"}>
      <p className={`eyebrow ${dark ? "!text-cream/60" : ""}`}>Your Pattern</p>
      <h2 className={`mt-1 leading-tight ${bare ? "text-[30px] sm:text-[36px]" : "text-[26px]"}`}>{pattern.headline.name}</h2>
      <p className={`mt-2 ${dark ? "text-cream/85" : "text-ink-2"}`}>{pattern.headline.line}</p>
      <div className="mt-4"><Placements placements={placements} tone={tone} /></div>
    </div>
  );
}

/** The readings of your own chart, whole or one part at a time (the tabs on the You page). */
export function PatternBody({ pattern, elements, part, open = false }: { pattern: OwnPattern; elements: { balance: ElementBalance; insights: Insight[] }; part: PatternPart; /** Lays every "How It Shows Up" list open, for print and report views. */ open?: boolean }) {
  const show = (p: PatternPart) => part === "all" || part === p;

  return (
    <div className="[&>section:first-of-type]:mt-0">
      {show("pattern") && <NoteList notes={pattern.notes} />}
      {show("pattern") && (
        <Section title="How You Are In Love" intro="Your Sun, Moon, rising sign, Venus and Mars. Each comes with the several forms it takes, and the aspects that planet makes in your chart say which way it leans.">
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{pattern.core.map((i) => <InsightCard open={open} key={i.title} insight={i} />)}</div>
        </Section>
      )}
      {show("pattern") && pattern.stellium && (
        <Section title="Where Your Chart Is Concentrated">
          <InsightCard open={open} insight={pattern.stellium} />
        </Section>
      )}
      {show("pattern") && pattern.nodes.length > 0 && (
        <Section title="Your Nodes" intro="The lunar nodes in your chart: what you fall back on in love, and what love asks you to grow into.">
          <div className="grid gap-4 lg:grid-cols-2">{pattern.nodes.map((i) => <InsightCard open={open} key={i.title} insight={i} />)}</div>
        </Section>
      )}
      {show("pattern") && pattern.extras && pattern.extras.length > 0 && (
        <Section title="Chiron, Juno And The Vertex" intro="Three further points in your chart. Chiron marks a place you are tender about and skilled around, Juno what commitment means to you, and the Vertex a point of meetings that feel appointed. Each is weighed by the close aspects it makes to your planets. Chiron by house and the Vertex need a birth time.">
          <div className="grid gap-4 lg:grid-cols-2">{pattern.extras.map((i) => <InsightCard open={open} key={i.title} insight={i} />)}</div>
        </Section>
      )}
      {show("pattern") && pattern.drawnTo.length > 0 && (
        <Section title="Who You Are Drawn To" intro="Your Descendant and the ruler of your 7th house.">
          <div className="grid gap-4 lg:grid-cols-2">{pattern.drawnTo.map((i) => <InsightCard open={open} key={i.title} insight={i} />)}</div>
        </Section>
      )}
      {show("elements") && (
        <Section title="Your Elements" intro="Fire, earth, air and water are the kinds of energy you run on. What your chart is full of comes naturally. What it lacks you have to cultivate, and it is often what draws you to other people.">
          <ElementBars balance={elements.balance} />
          <div className="grid gap-4 lg:grid-cols-2">{elements.insights.map((i) => <InsightCard open={open} key={i.title} insight={i} />)}</div>
        </Section>
      )}
      {show("dynamics") && (
        <Section title="Your Recurring Dynamics" intro={pattern.dynamics.length ? "The aspects between your Sun, Moon, Mercury, Venus and Mars and the other planets: what tends to happen once you are in a relationship, and how you talk and listen in one, closest aspect first." : undefined}>
          {pattern.dynamics.length ? (
            <div className="grid gap-4 lg:grid-cols-2">{pattern.dynamics.map((i) => <InsightCard open={open} key={i.basis} insight={i} />)}</div>
          ) : (
            <p className="card text-ink-2">Your chart has no close aspects between the relationship planets, so no single dynamic dominates.</p>
          )}
        </Section>
      )}
      {show("intimacy") &&
        (pattern.arc.length > 0 ? (
          <Section title="Your Arc Of Intimacy" intro={ARC_OF_INTIMACY}>
            {pattern.arc.map((a) => (
              <div key={a.house}>
                <p className="mb-3 text-ink-2">{a.meaning}</p>
                <div className="grid gap-4 lg:grid-cols-2">{a.items.map((i) => <InsightCard open={open} key={i.title} insight={i} />)}</div>
              </div>
            ))}
          </Section>
        ) : part === "intimacy" ? (
          <p className="card text-ink-2">You have no planets in your 4th to 8th houses, or your birth time is not known, so there is nothing to read here.</p>
        ) : null)}
    </div>
  );
}

function Touches({ label, items }: { label: string; items: Trigger[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-4 border-t border-line pt-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
      <ul className="mt-2 space-y-2">
        {items.map((t) => (
          <li key={t.title}>
            <span className="font-semibold">{t.title}.</span> <span className="text-ink-2">{t.body}</span> <span className="whitespace-nowrap text-sm text-muted">{t.orb.toFixed(1)}° from exact</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AspectCard({ name, body, basis, tag, active, quiet, children }: { name: string; body: string; basis: string; tag: string; active: boolean; quiet: string; children: React.ReactNode }) {
  return (
    <article className={`card ${active ? "" : "!bg-transparent !shadow-none"}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <h4 className="font-display text-xl font-semibold">{name}</h4>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${!active ? "bg-cream-2 text-ink-2" : tag.startsWith("Set Off") ? "bg-rose-soft text-rose-hover" : "bg-gold-soft text-gold"}`}>{tag}</span>
      </div>
      <p className="mt-2 text-ink-2">{body}</p>
      <p className="mt-3 text-xs font-medium uppercase tracking-wider text-muted">{basis}</p>
      {children}
      {!active && <p className="mt-3 text-sm text-muted">{quiet}</p>}
    </article>
  );
}

/** One person's difficult aspects, with what the other person's chart does to each: sets it off, eases it, or both. */
export function TriggerList({ aspects, quiet }: { aspects: DifficultAspect[]; quiet: string }) {
  return (
    <div className="grid gap-4">
      {aspects.map((a) => {
        const tag = a.triggers.length && a.eased.length ? "Set Off And Eased" : a.triggers.length ? "Set Off" : a.eased.length ? "Eased" : "Left Alone";
        return (
          <AspectCard key={a.key} name={a.name} body={a.body} basis={a.basis} tag={tag} active={tag !== "Left Alone"} quiet={quiet}>
            <Touches label="Set Off By" items={a.triggers} />
            <Touches label="Eased By" items={a.eased} />
          </AspectCard>
        );
      })}
    </div>
  );
}

/** One person's supportive aspects, with what in the other person's chart brings each out. */
export function GiftList({ gifts, quiet }: { gifts: Gift[]; quiet: string }) {
  return (
    <div className="grid gap-4">
      {gifts.map((g) => (
        <AspectCard key={g.key} name={g.name} body={g.body} basis={g.basis} tag={g.broughtOut.length ? "Brought Out" : "Not Touched"} active={g.broughtOut.length > 0} quiet={quiet}>
          <Touches label="Brought Out By" items={g.broughtOut} />
        </AspectCard>
      ))}
    </div>
  );
}

/** The share of a chart in each element, each bar in its element's colour. */
export function ElementBars({ balance }: { balance: ElementBalance }) {
  return (
    <dl className="card grid gap-3.5">
      {ELEMENT_NAMES.map((e) => {
        const share = Math.round(balance.shares[e] * 100);
        return (
          <div key={e} className="grid grid-cols-[5.25rem_1fr] items-center gap-x-3 sm:grid-cols-[5.25rem_1fr_14rem]">
            <dt className="flex items-center gap-2 font-semibold">
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${elementClass(e, "dot")}`} />
              {ELEMENT_LABEL[e]}
            </dt>
            <dd className="flex items-center gap-3">
              <span className={`h-2.5 flex-1 overflow-hidden rounded-full ${elementClass(e, "tint")}`}><span className={`block h-full rounded-full ${elementClass(e, "bg")}`} style={{ width: `${share}%` }} /></span>
              <span className={`w-10 text-right text-sm font-medium tabular-nums ${elementClass(e, "textDark")}`}>{share}%</span>
            </dd>
            <dd className="col-span-2 text-sm text-muted sm:col-span-1">{balance.points[e].join(", ") || "None"}</dd>
          </div>
        );
      })}
    </dl>
  );
}
