import Link from "next/link";
import { ScoreRadar } from "@/components/chart/radar";
import { BENCHMARK, BENCHMARK_SENTENCE } from "@/lib/reading/scores";
import { ChartWheel } from "@/components/chart/wheel";
import { InsightCard } from "@/components/reading";
import { PRICES } from "@/lib/plans";
import type { Timeline } from "@/lib/server/timeline";
import { EXAMPLE, exampleTimeline, homeExample } from "./example";

const MONTH_YEAR = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const monthYear = (d: Date) => MONTH_YEAR.format(d);
const span = (from: Date, to: Date) => (monthYear(from) === monthYear(to) ? monthYear(from) : `${monthYear(from)} – ${monthYear(to)}`);

const STEPS = [
  { n: "1", title: "Start With Your Own Chart", body: "Enter your birth date, time and place. You get your relationship pattern straight away: how you love, what you need and who you are drawn to. Free." },
  { n: "2", title: "Add The People You Have Loved", body: "A birth date is enough for each one. DateByFate looks for what they have in common, and how each of their charts met yours." },
  { n: "3", title: "Check Someone New", body: "Add the person you have just met. See which parts of your pattern they repeat, which they break, and what the two of you are like together." },
];

const FEATURES = [
  ["Today", "Your partner, this week in your chart, your next romance window and the sky today."],
  ["Your Chart And Synthesis", "Your wheel, each placement weighed by the aspects it makes, and the short version of what runs your chart."],
  ["People With Scores", "Everyone you have been with, are with or have just met, each read with your chart and scored in six areas."],
  ["Everyone Compared", "Your scores with every person, side by side: your pattern in numbers."],
  ["Patterns", "What repeats across the people you have been with, checked against chance."],
  ["Calendar", "What is working on the relationship side of your chart over the next 12 months."],
  ["Timeline", "Transits, progressions and solar arcs month by month, and the windows where they agree about love."],
  ["Journal", "What actually happened, by date, set against what was in your chart that day."],
  ["Practice", "The planetary days and hours where you live, and a practice matched to each pattern in your chart."],
  ["Report To Keep", "The whole reading of the two of you on one page that you can save as a PDF."],
  ["Invite Your Partner", "Send a link. They enter their own birth details and see the report for the two of you."],
] as const;

const FAQ = [
  { q: "Do I Need To Know My Birth Time?", a: "No. Without it you still get your Venus, Mars and Sun readings and most of your dynamics. Your rising sign and the section on who you are drawn to need a time, and you can add it later." },
  { q: "I Don’t Know My Exes’ Birth Times. Does It Still Work?", a: "Yes. A birth date is enough. We leave out the parts of their chart that depend on the time and use the rest." },
  { q: "What Does The Score Tell Me?", a: `Where to look. The overall number is a weighted average of six areas (Core Harmony, Emotional Compatibility, Love Language, Communication, Chemistry, and Commitment & Stability), and two charts picked at random score about ${BENCHMARK.timed.overall.median}. Under every score you get the specific contacts it was built from, with what each adds and what it asks for, in plain words.` },
  { q: "Is The Pattern Real Or Coincidence?", a: "With two or three partners, some repeats always happen by chance. So we measure it: every repeat is compared with how often it shows up among random people born in the same years, and the page tells you how many repeats chance alone would produce." },
  { q: "Who Can See The People I Add?", a: "Only you. Names and birth details are encrypted, and you can delete any person, or your whole account, at any time." },
];

/** The dark top of the home page: the headline beside the example couple's bi-wheel. Sits under `<SiteHeader dark />`. */
export function HomeHero() {
  const { you, them, scores } = homeExample();
  return (
    <section className="container grid items-center gap-x-12 gap-y-8 pb-12 pt-8 lg:grid-cols-[1.05fr_0.95fr] lg:pb-16 lg:pt-12">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-rose-line">Relationship Patterns, From Your Birth Chart</p>
        <h1 className="mt-4 text-5xl font-semibold leading-[1.05] sm:text-6xl">You Don’t Have A Type. You Have A Pattern.</h1>
        <p className="mt-5 max-w-xl text-lg text-cream/80">
          DateByFate reads your chart for the way you love, finds what your past partners had in common, and tells you whether the person you have just met is more of the same.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Link href="/reading" className="btn-primary !px-6 !py-3 text-base">Get Your Free Pattern</Link>
          <span className="text-sm text-cream/60">Two minutes. No account needed.</span>
        </div>
      </div>
      <figure className="mx-auto w-full max-w-[22rem] sm:max-w-[27rem] lg:max-w-[31rem]">
        <ChartWheel chart={you} outer={them} label={EXAMPLE.you.name} outerLabel={EXAMPLE.them.name} tone="dark" />
        <figcaption className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-center text-[13px] text-cream/70">
          <span className="chip border border-cream/25 bg-cream/5 text-cream">Example</span>
          <span>{EXAMPLE.you.name} inside, {EXAMPLE.them.name} outside. Point at or tap a planet to see what it touches.</span>
          <a href="#example" className="font-medium text-rose-line underline-offset-4 hover:underline">Their overall band is {scores.band}. See why.</a>
        </figcaption>
      </figure>
    </section>
  );
}

/** One band for each run of months of the same strength, as the Timeline page draws them. */
function bandsOf(timeline: Timeline) {
  const bands: { at: number; months: number; strength: 2 | 3; from: Date; to: Date }[] = [];
  timeline.months.forEach((m, i) => {
    if (!m.strength) return;
    const last = bands[bands.length - 1];
    if (last && last.at + last.months === i && last.strength === m.strength) (last.months++, (last.to = m.start));
    else bands.push({ at: i, months: 1, strength: m.strength, from: m.start, to: m.start });
  });
  return bands;
}

function RomanceStrip() {
  const timeline = exampleTimeline();
  const months = timeline.months;
  const n = months.length;
  const bands = bandsOf(timeline);
  const years = [...new Set(months.map((m) => m.start.getUTCFullYear()))].map((y) => ({ year: y, months: months.filter((m) => m.start.getUTCFullYear() === y).length }));
  const pct = (k: number) => `${(k / n) * 100}%`;
  const name = EXAMPLE.you.name;
  const range = span(months[0]!.start, months[n - 1]!.start);
  const first = timeline.windows[0];
  return (
    <div className="card mt-5 sm:!p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-xl">{name}’s Romance Windows</h3>
        <p className="text-[13px] tabular-nums text-muted">{range}</p>
      </div>
      <div className="mt-4" role="img" aria-label={`${name}’s romance windows, ${range}: ${bands.length ? bands.map((b) => `${span(b.from, b.to)}, ${b.strength === 3 ? "ideal" : "good"}`).join("; ") : "none"}`}>
        <div className="flex text-[12px] font-semibold tabular-nums text-ink">
          {years.map((y) => (
            <div key={y.year} className="overflow-hidden border-l border-line-strong pl-1.5 first:border-l-0 first:pl-0" style={{ width: pct(y.months) }}>{y.months >= 4 ? y.year : " "}</div>
          ))}
        </div>
        <div className="relative mt-1 h-9 overflow-hidden rounded-md bg-canvas-2">
          {years.slice(0, -1).reduce<number[]>((at, y) => [...at, (at[at.length - 1] ?? 0) + y.months], []).map((k) => <span key={k} className="absolute inset-y-0 w-px bg-line-strong" style={{ left: pct(k) }} />)}
          {bands.map((b) => (
            <span key={b.at} title={`${span(b.from, b.to)}: ${b.strength === 3 ? "ideal, all three techniques agree" : "good, two techniques agree"}`} className={`absolute inset-y-1.5 rounded-[3px] ${b.strength === 3 ? "bg-accent" : "bg-accent-200"}`} style={{ left: `calc(${pct(b.at)} + 1px)`, width: `calc(${pct(b.months)} - 2px)` }} />
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] text-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block h-2.5 w-5 rounded-[3px] bg-accent-200" />Good Window</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block h-2.5 w-5 rounded-[3px] bg-accent" />Ideal Window</span>
        {first && <span>The next one opens in {monthYear(first.from)}.</span>}
      </div>
      <p className="mt-3 max-w-3xl text-ink-2">
        A window opens when a strong transit to the relationship points of the chart peaks while a progression or a solar arc points the same way, and it is ideal when both do. That convergence marks a period that favours love. It does not predict an event.
      </p>
    </div>
  );
}

/** Everything on the home page below the dark hero. */
export function HomeBody() {
  const { scores, synthesis, cards } = homeExample();
  const you = EXAMPLE.you, them = EXAMPLE.them;
  return (
    <>
      <section id="example" className="container scroll-mt-6 py-12">
        <p className="eyebrow">See What You Get</p>
        <h2 className="mt-2 max-w-3xl text-4xl font-semibold">An Example Couple, Read By The Real Engine</h2>
        <p className="mt-3 max-w-3xl text-ink-2">
          {you.name} and {them.name} are invented: {you.name} born {you.born}, {them.name} born {them.born}. Everything below is worked out from those two charts by the same engine as a member’s account, and it is written to {you.name}, so “you” is her.
        </p>

        <div className="mt-7 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="card flex flex-col justify-center">
            <ScoreRadar scores={scores} label={`${you.name} And ${them.name}`} />
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4">
              <div className="min-w-0 flex-1 basis-56">
                <p className="eyebrow">Overall Compatibility</p>
                <p className="mt-1 font-display text-[36px] leading-none">{scores.band}</p>
                <details className="mt-2">
                  <summary className="cursor-pointer text-[13px] font-medium text-accent">Details</summary>
                  <p className="mt-1 text-[13.5px] text-ink-2">{scores.overall} out of 100, a weighted average of the six areas. {BENCHMARK_SENTENCE}</p>
                </details>
              </div>
            </div>
          </div>
          <div className="card border-accent/20 sm:!p-6">
            <p className="eyebrow !text-accent">The Two Of You: The Short Version</p>
            <h3 className="mt-1 text-[26px] leading-tight">{synthesis.headline}</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{synthesis.paragraphs[0]}</p>
            <p className="mt-4 border-t border-line pt-3 text-[13px] text-muted">
              In an account this goes on to where the work is and what to do about it, then ranks the {synthesis.factors.length} things that decide the pair, each with its reason.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {cards.map((c, i) => (
            <InsightCard key={c.insight.title} className={i === 2 ? "hidden md:block" : ""} insight={c.insight} tag={<span className="chip bg-accent-50 text-accent">{c.tag}</span>} />
          ))}
        </div>

        <RomanceStrip />
      </section>

      <section className="bg-cream-2 py-12">
        <div className="container">
          <p className="eyebrow">How It Works</p>
          <h2 className="mt-2 max-w-2xl text-4xl font-semibold">Three Charts In, One Pattern Out</h2>
          <ol className="mt-7 grid gap-x-8 gap-y-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="flex gap-4">
                <span className="font-display text-4xl leading-none text-rose">{s.n}</span>
                <div>
                  <h3 className="text-xl font-semibold leading-snug">{s.title}</h3>
                  <p className="mt-1.5 text-ink-2">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <h2 className="mt-10 text-3xl font-semibold">What Is Inside</h2>
          <ul className="mt-5 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(([title, body]) => (
              <li key={title} className="border-t border-line-strong py-2.5">
                <h3 className="text-[17px] font-semibold leading-snug">{title}</h3>
                <p className="mt-0.5 text-[13.5px] text-ink-2">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="container grid gap-x-12 gap-y-10 py-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Checked Against Chance</p>
          <h2 className="mt-2 text-4xl font-semibold">We Tell You When It Is Probably A Coincidence</h2>
          <p className="mt-4 text-lg text-ink-2">Compare any three people and you will find things they share. Most astrology apps stop there and call it fate.</p>
          <p className="mt-3 text-ink-2">
            DateByFate compares every repeat with a group of 500 random people born in the same years as your partners. You see how common each one is, how many repeats a random group would show, and how many you have. If your pattern is no stronger than chance, the page says so.
          </p>
          <Link href="/method" className="link mt-4 inline-block">Read How The Method Works</Link>
        </div>
        <div>
          <p className="eyebrow">Questions</p>
          <h2 className="mt-2 text-4xl font-semibold">Before You Start</h2>
          <div className="mt-5 divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-3.5">
                <summary className="heading flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                  {f.q}
                  <span className="text-rose transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-2 max-w-2xl text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="container">
        <div className="rounded-3xl bg-night px-6 py-12 text-center text-cream sm:px-12">
          <h2 className="mx-auto max-w-2xl text-4xl font-semibold">Start With Your Own Pattern</h2>
          <p className="mx-auto mt-3 max-w-xl text-cream/75">
            Your own reading is free. The pattern across your exes, checks on new people and your calendar are {PRICES.monthly.label} a month, or {PRICES.yearly.label} a year.
          </p>
          <Link href="/reading" className="btn-primary mt-6 !px-6 !py-3 text-base">Get Your Free Pattern</Link>
        </div>
      </section>
    </>
  );
}
