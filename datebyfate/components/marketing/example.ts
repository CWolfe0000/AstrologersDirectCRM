import "server-only";
import type { Birth, Chart } from "@/lib/astro/types";
import { coupleReport } from "@/lib/reading/couple";
import { ownPattern, type Insight } from "@/lib/reading/own";
import { scoresBetween, type Scores } from "@/lib/reading/scores";
import { coupleSynthesis, type Synthesis } from "@/lib/reading/synthesis";
import { chartFor } from "@/lib/server/charts";
import { timelineFor, type Timeline } from "@/lib/server/timeline";

/**
 * The example couple shown on the public home page. Both people are invented: the names, dates,
 * times and places were made up for this page and belong to nobody. Everything drawn from them is
 * computed by the same engine a member's account uses, so the page always matches the product.
 * Maya is in the member's seat ("you" in the reading text); Daniel is the person she added.
 */
export const EXAMPLE = {
  you: { name: "Maya", born: "9 February 1992, 12:30, Leeds", birth: { date: "1992-02-09", time: "12:30", place: "Leeds, United Kingdom", lat: 53.8008, lon: -1.5491, tz: "Europe/London" } satisfies Birth },
  them: { name: "Daniel", born: "22 March 1990, 21:15, Bristol", birth: { date: "1990-03-22", time: "21:15", place: "Bristol, United Kingdom", lat: 51.4545, lon: -2.5879, tz: "Europe/London" } satisfies Birth },
} as const;

/** How many months of romance windows the home page shows, starting with the current month. */
export const EXAMPLE_MONTHS = 48;

export interface HomeExample {
  you: Chart;
  them: Chart;
  scores: Scores;
  synthesis: Synthesis;
  /** Sample reading cards: one from Maya's own chart, two from the contacts between the charts. */
  cards: { insight: Insight; tag: string }[];
}

let example: HomeExample | null = null;

/** The example charts and readings. Computed once per server process: the births never change. */
export function homeExample(): HomeExample {
  if (example) return example;
  const you = chartFor(EXAMPLE.you.birth);
  const them = chartFor(EXAMPLE.them.birth);
  const name = EXAMPLE.them.name;
  const report = coupleReport(you, them, name);
  const own = ownPattern(you);
  const cards: HomeExample["cards"] = [];
  const love = own.core.find((i) => i.glyph?.planet === "venus") ?? own.core[0];
  if (love) cards.push({ insight: love, tag: `${EXAMPLE.you.name}’s Own Chart` });
  const eases = report.fusions[0] ?? report.flowing[0];
  if (eases) cards.push({ insight: eases, tag: report.fusions[0] ? "Where They Fuse" : "What Flows" });
  if (report.challenging[0]) cards.push({ insight: report.challenging[0], tag: "What Challenges" });
  example = { you, them, scores: scoresBetween(you, them, name), synthesis: coupleSynthesis(you, them, name), cards };
  return example;
}

let timeline: { key: string; value: Timeline } | null = null;

/** Maya's timeline from the current month on. Computed once per calendar month per server process. */
export function exampleTimeline(now = new Date()): Timeline {
  const key = `${now.getUTCFullYear()}-${now.getUTCMonth()}`;
  if (timeline?.key === key) return timeline.value;
  const { you } = homeExample();
  const value = timelineFor(you, Date.parse(you.utc), { from: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), months: EXAMPLE_MONTHS });
  timeline = { key, value };
  return value;
}
