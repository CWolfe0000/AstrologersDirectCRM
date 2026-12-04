import type { BodyId, Chart, PointId } from "@/lib/astro/types";
import { midpoint } from "@/lib/astro/spherical";
import { COUPLE_ORBS, POINT_NAMES, SIGNS, aspectBetween, elementOf, houseOf, ordinal, signIndex, signName, type Element } from "@/lib/astro/zodiac";
import { titleCase } from "@/lib/format";
import { C_MOON_SIGN, C_SUN_SIGN } from "./composite-love";
import { dignityMeaning } from "@/lib/astro/dignity";
import { HEAVY, PRESSES, SIGN_MANNER, SUPPORTS, angleOf, aspectTiltOf, aspectsTo, rulersOf, the, tiltOf, weightsOf, type AngleId, type AspectContext } from "./context";
import { coupleReport } from "./couple";
import { attunement, elementBalance, relationOf } from "./elements";
import { aspectsOf, ownTitle } from "./own";
import { BENCHMARK, scoresBetween, type AreaId, type AreaScore } from "./scores";
import { stelliumOf } from "./stellium";
import { ELEMENT_PEOPLE, HOUSE_AREA, RULER_HOUSE } from "./text";
import { difficultAspects } from "./triggers";
import { configurationFindings } from "./compat/rules/configuration-synthesis";

/**
 * The synthesis: what runs a chart, or a pair of charts, ranked and connected.
 *
 * Every other reading takes one factor at a time. This one scores each candidate factor by how
 * much it dominates (rulership of the chart, closeness to an angle, tightness of orb, whether the
 * Sun or Moon is involved), keeps the three to six strongest, and writes a few paragraphs on how
 * they reinforce or pull against each other. The ranking rules and the numbers are DateByFate's
 * own; they follow the usual order of chart reading (chart ruler and angular planets first, then
 * the tightest aspects to the personal planets). Wording is reused from the existing tables where
 * one fits (DYNAMICS, SIGN_MANNER, HOUSE_AREA, RULER_HOUSE, ELEMENT_PEOPLE, the couple report, the
 * composite Sun and Moon); the rest is written here.
 *
 * Deterministic, and it makes no ephemeris calls: everything comes from the charts passed in.
 */

export interface SynthesisFactor {
  rank: number;
  /** Title Case. */
  title: string;
  /** One sentence: why it ranks (orb, angle, rulership). */
  why: string;
  /** One to three sentences on what it means for love. */
  body: string;
  kind: "ruler" | "angle" | "aspect" | "stellium" | "element" | "luminary" | "contact" | "composite" | "score";
}

export interface Synthesis {
  /** Title Case, eight words at most. */
  headline: string;
  /** Two to four short paragraphs of connected prose. */
  paragraphs: string[];
  /** The three to six factors that run this chart, strongest first. */
  factors: SynthesisFactor[];
  notes: string[];
}

type Tone = "hard" | "easy" | "mixed";
interface Candidate extends Omit<SynthesisFactor, "rank"> {
  score: number;
  tone: Tone;
  /** The planets it turns on, for finding factors that share one. */
  planets: BodyId[];
  /** The factor as a phrase inside a sentence: "Venus square Saturn". */
  gist: string;
  /** Up to eight words, Title Case. */
  headline: string;
}

const PLANETS: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const PERSONAL = new Set<BodyId>(["sun", "moon", "venus", "mars"]);
const NAME: Record<Element, string> = { fire: "Fire", earth: "Earth", air: "Air", water: "Water" };
const ANGLE_NAME: Record<AngleId, string> = { asc: "Ascendant", dsc: "Descendant", mc: "Midheaven", ic: "IC" };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const The = (id: BodyId) => cap(the(id));
const list = (xs: string[]) => xs.join(", ").replace(/, ([^,]*)$/, " and $1");
/** The first n sentences of a text. */
const sentences = (text: string, n: number) => text.split(/(?<=[.!?])\s+/).slice(0, n).join(" ");
const deg = (x: number) => `${x.toFixed(1)}°`;
/** 1 at exact, 0 at 8° and beyond. */
const closeness = (orb: number) => Math.max(0, 1 - orb / 8);

/** Who the text is about: the member ("you"), or someone else by name. After the name, "they". */
interface Voice {
  third: boolean;
  /** "you" / "Sam", and the verb form that goes with it. */
  subj: string;
  Subj: string;
  s: (verb: string) => string;
  are: string;
  have: string;
  /** "your" / "Sam’s" */
  poss: string;
  Poss: string;
  /** "you" / "they", "you" / "them", "your" / "their": these always take the plural verb. */
  they: string;
  them: string;
  their: string;
}
function voiceOf(person?: string | null): Voice {
  const name = person?.trim();
  if (!name) return { third: false, subj: "you", Subj: "You", s: (v) => v, are: "are", have: "have", poss: "your", Poss: "Your", they: "you", them: "you", their: "your" };
  return { third: true, subj: name, Subj: name, s: (v) => (/(o|s|sh|ch)$/.test(v) ? `${v}es` : `${v}s`), are: "is", have: "has", poss: `${name}’s`, Poss: `${name}’s`, they: "they", them: "them", their: "their" };
}

/** What a chart answers to when each planet rules it. Traditional rulers only. */
const RULER_DRIVE: Partial<Record<BodyId, string>> = {
  sun: "being seen and being fully oneself",
  moon: "feeling safe and looking after people",
  mercury: "talk, curiosity and understanding",
  venus: "affection, liking and being liked",
  mars: "desire, initiative and getting moving",
  jupiter: "growth, belief and room to roam",
  saturn: "duty, standards and self-command",
};
/** What a planet brings to the front of a chart when it is on an angle. */
const BRINGS: Partial<Record<BodyId, string>> = {
  sun: "a strong sense of self and a need to be recognised",
  moon: "feeling, responsiveness and a need for closeness",
  mercury: "talk, quick thinking and restlessness",
  venus: "charm, affection and the wish to please",
  mars: "drive, heat and a readiness to push",
  jupiter: "confidence, appetite and generosity",
  saturn: "reserve, caution and seriousness",
  uranus: "independence and a refusal to be predictable",
  neptune: "sensitivity, longing and a blurred outline",
  pluto: "intensity and a will that does not bend",
};
/** What each planet stands for in love, when two leading factors turn on the same one. */
const THEME: Partial<Record<BodyId, string>> = {
  sun: "the sense of self",
  moon: "the need for safety",
  mercury: "talk",
  venus: "affection and being wanted",
  mars: "desire and anger",
  jupiter: "appetite and optimism",
  saturn: "caution and self-protection",
  uranus: "the need for freedom",
  neptune: "longing and idealising",
  pluto: "intensity and control",
};
/** What being on each angle does. Each follows "On the Ascendant …". */
const ANGLE_PLACE: Record<AngleId, (v: Voice) => string> = {
  asc: (v) => `it is the first thing a new person meets in ${v.them}`,
  dsc: (v) => `${v.subj} ${v.s("tend")} to meet it in partners before owning it`,
  mc: (v) => `it is what ${v.subj} ${v.are} known for, and a partner lives alongside that public side`,
  ic: () => "it sits at the root of private life and shows once someone is let in at home",
};

const toneOf = (ctx: AspectContext): Tone => {
  const tilt = tiltOf(ctx);
  // Light support, like light pressure, does not settle which way a planet goes.
  return tilt === "heavy-pressure" ? "hard" : tilt === "support" && weightsOf(ctx).support >= HEAVY ? "easy" : "mixed";
};

/** How the leading factors connect: the second factor seen against the first. */
function link(a: Candidate, b: Candidate, v: Voice, said?: BodyId, third = false): string {
  const shared = b.planets.find((p) => a.planets.includes(p));
  if (shared && shared === said) return `${cap(b.gist)} brings in ${the(shared)} a third time, so that is where the weight of the chart lies.`;
  if (shared && THEME[shared]) return `${cap(b.gist)} turns on ${the(shared)} as well, so these are one theme met twice, not two: how ${v.subj} ${v.s("love")} runs through ${THEME[shared]}.`;
  if (a.tone === "hard" && b.tone === "hard") return `${cap(b.gist)} presses the same way. Both are tensions, so they compound: under strain a partner gets both at once.`;
  if (a.tone === "easy" && b.tone === "easy") return `${cap(b.gist)} backs it up. Both come without effort, so this side of ${v.them} is dependable and easy to take for granted.`;
  if ((a.tone === "hard" && b.tone === "easy") || (a.tone === "easy" && b.tone === "hard")) {
    const [hard, easy] = a.tone === "hard" ? [a, b] : [b, a];
    return `${cap(easy.gist)} pulls the other way from ${hard.gist}: one comes easily and the other takes effort, and a partner gets both.`;
  }
  return `${cap(b.gist)} ${said === undefined && third ? "is the third strand" : "works on it from another side"}. ${sentences(b.body, 1)}`;
}

/** Strongest first; the first three always, then up to six while they still carry weight. */
function pick(candidates: Candidate[], floor: number): Candidate[] {
  const sorted = candidates.map((c, i) => ({ c, i })).sort((p, q) => q.c.score - p.c.score || p.i - q.i).map((x) => x.c);
  return sorted.filter((c, i) => i < 3 || (i < 6 && c.score >= floor));
}
const publish = (cs: Candidate[]): SynthesisFactor[] => cs.map((c, i) => ({ rank: i + 1, title: titleCase(c.title), why: c.why, body: c.body, kind: c.kind }));

/**
 * What runs one chart in love.
 *
 * Scores (higher ranks first):
 * - chart ruler: 7.5, + up to 1.5 for the closeness of its strongest aspect, + 1.5 if it is on an angle;
 * - a planet within 8° of an angle: 4.5, + up to 3 for closeness to the angle, + 0.75 on the Ascendant or Descendant, + 0.75 for the Sun, Moon, Venus or Mars (two at most);
 * - a natal aspect that makes a relationship dynamic: 2.5, + up to 3 for closeness, + 0.5 if central (tight), + 0.5 if the Sun or Moon is in it, + 1 if the chart ruler is, + 0.5 if the ruler of the Sun sign is, + 0.5 if either planet is angular, + 0.5 if it is the difficult form (three at most);
 * - a stellium: 5, + 1.5 for each planet past three, + 1 in the 5th or 7th house;
 * - an element with half the chart or more: 5 and up; an element nearly absent: 4.5; otherwise the leading elements, 2.5;
 * - the ruler of the 7th house: 3.5, + 1.5 if angular, + up to 1.5 for its strongest aspect;
 * - Sun and Moon by element, when they make no aspect: 3 to 4; Venus and Mars likewise: 2.8 to 3.5.
 *
 * @param opts.person leave out for the member's own chart ("you"); a name gives the third person.
 */
export function chartSynthesis(chart: Chart, opts: { person?: string | null } = {}): Synthesis {
  const v = voiceOf(opts.person);
  const b = chart.bodies, h = chart.houses;
  const rulers = rulersOf(chart);
  const notes: string[] = [];
  const candidates: Candidate[] = [];
  const sign = (id: BodyId) => signName(b[id].lon);
  const manner = (id: BodyId) => (v.third ? SIGN_MANNER[signIndex(b[id].lon)]!.replace("your own", "their own") : SIGN_MANNER[signIndex(b[id].lon)]!);
  const el = (id: BodyId) => elementOf(b[id].lon);

  /** No placement is read alone: one sentence on the planet's essential dignity and on what its own aspects do to it. */
  const aspectLine = (id: BodyId): string => {
    const ctx = aspectsTo(chart, id);
    const line = aspectsAlone(id, ctx);
    const dig = ctx.dignity && ctx.dignity.kind !== "peregrine" ? ctx.dignity : null;
    if (!dig) return line;
    if (aspectTiltOf(ctx) === "none") return `No planet aspects ${the(id)} closely, so its sign is what counts: it is ${dig.phrase}, where it ${dignityMeaning(id, dig)}.`;
    return `${The(id)} is ${dig.phrase}; ${line.replace(/^The /, "the ")}`;
  };
  const aspectsAlone = (id: BodyId, ctx: AspectContext): string => {
    const detail = ctx.detail ?? [];
    const p = detail.find((d) => d.hard), s = detail.find((d) => !d.hard);
    const press = p ? `${The(p.other)} presses on it by ${p.aspect}, ${deg(p.orb)} from exact, which ${PRESSES[p.other]}` : "";
    const help = s ? `${The(s.other)} supports it by ${s.aspect}, ${deg(s.orb)} from exact, which ${SUPPORTS[s.other]}` : "";
    const tilt = aspectTiltOf(ctx);
    if (tilt === "none") return `No planet aspects ${the(id)} closely, so nothing in the chart presses on it or props it up.`;
    if (tilt === "support") return `${help}${p ? `; the ${p.aspect} from ${the(p.other)} counts for less` : ""}.`;
    if (tilt === "balanced") return `${press}, and ${the(s!.other)} supports it about as strongly by ${s!.aspect}, which ${SUPPORTS[s!.other]}.`;
    return `${press}${tilt === "light-pressure" ? ", though not closely enough to dominate it" : ""}${s ? `; the ${s.aspect} from ${the(s.other)} is the help at hand` : ""}.`;
  };

  if (h) {
    // The chart ruler: its sign, house and strongest aspect.
    const ruler = rulers.chart!;
    const ctx = aspectsTo(chart, ruler);
    const top = ctx.detail?.[0];
    const angle = angleOf(chart, ruler);
    const house = houseOf(b[ruler].lon, h.cusps);
    candidates.push({
      kind: "ruler",
      score: 7.5 + (top ? closeness(top.orb) * 1.5 : 0) + (angle ? 1.5 : 0),
      title: `${The(ruler)} Rules ${v.Poss} Chart From ${sign(ruler)}`,
      why: `${The(ruler)} rules the ${signName(h.asc)} Ascendant, which makes it the ruler of the whole chart; it is in ${sign(ruler)} in the ${ordinal(house)} house${angle ? `, ${deg(angle.distance)} from the ${ANGLE_NAME[angle.angle]}` : ""}${top ? `, and its strongest aspect is the ${top.aspect} with ${the(top.other)}, ${deg(top.orb)} from exact` : ""}.`,
      body: `${v.Poss} whole chart answers to ${the(ruler)}: ${RULER_DRIVE[ruler]}. In ${sign(ruler)} that comes out ${manner(ruler)}, and from the ${ordinal(house)} house it is spent on ${HOUSE_AREA[house - 1]}. ${aspectLine(ruler)}`,
      tone: toneOf(ctx),
      planets: [ruler],
      gist: `${the(ruler)} in ${sign(ruler)} as chart ruler`,
      headline: `${The(ruler)} In ${sign(ruler)} Runs This Chart`,
    });

    // Planets on the angles. The chart ruler on an angle is already counted above.
    const angular: Candidate[] = [];
    for (const id of PLANETS) {
      const at = angleOf(chart, id);
      if (!at || id === ruler) continue;
      const angleName = ANGLE_NAME[at.angle];
      angular.push({
        kind: "angle",
        score: 4.5 + (1 - at.distance / 8) * 3 + (at.angle === "asc" || at.angle === "dsc" ? 0.75 : 0) + (PERSONAL.has(id) ? 0.75 : 0),
        title: `${The(id)} On ${v.Poss} ${angleName}`,
        why: `${The(id)} is ${deg(at.distance)} from ${v.poss} ${angleName}; a planet within 8° of an angle is among the strongest in a chart.`,
        body: `${The(id)} brings ${BRINGS[id]}. On the ${angleName} ${ANGLE_PLACE[at.angle](v)}. ${aspectLine(id)}`,
        tone: toneOf(aspectsTo(chart, id)),
        planets: [id],
        gist: `${the(id)} on the ${angleName}`,
        headline: `${The(id)} On The ${angleName} Runs This Chart`,
      });
    }
    candidates.push(...angular.sort((p, q) => q.score - p.score).slice(0, 2));

    // The ruler of the 7th house: where partnership is carried.
    const dsc = signIndex(h.asc + 180);
    const partner = SIGNS[dsc]!.ruler as BodyId;
    const pctx = aspectsTo(chart, partner);
    const phouse = houseOf(b[partner].lon, h.cusps);
    const ptop = pctx.detail?.[0];
    candidates.push({
      kind: "ruler",
      score: 3.5 + (angleOf(chart, partner) ? 1.5 : 0) + (ptop ? closeness(ptop.orb) * 1.5 : 0),
      title: `${The(partner)} Rules ${v.Poss} Seventh House`,
      why: `${v.Poss} Descendant is in ${SIGNS[dsc]!.name}, so ${the(partner)} rules the house of partnership; it is in ${sign(partner)} in the ${ordinal(phouse)} house.`,
      body: `${v.third ? `Partnership for ${v.subj} runs through ${the(partner)}, and from the ${ordinal(phouse)} house that ties it to ${HOUSE_AREA[phouse - 1]}.` : RULER_HOUSE[phouse - 1]!} ${aspectLine(partner)}`,
      tone: toneOf(pctx),
      planets: [partner],
      gist: `${the(partner)} as ruler of the 7th house`,
      headline: `${The(partner)} Carries Partnership In This Chart`,
    });
  } else {
    notes.push(`Without a birth time there is no rising sign, so the chart ruler, the planets on the angles and the houses are left out of this summary${chart.moonSignCertain ? ", and the Moon’s aspects with them" : ", and so is the Moon, which changed sign that day"}. Add the birth time to see what they change.`);
  }

  // The tightest aspects among the Sun, Moon, Venus and Mars, and to them from the slower planets.
  const natal = aspectsOf(chart);
  const dynamics: Candidate[] = natal.map((a) => {
    const pair = [a.x, a.y];
    const rulesChart = pair.find((p) => p === rulers.chart), rulesSun = pair.find((p) => p === rulers.sun && p !== "sun");
    const angular = pair.find((p) => angleOf(chart, p));
    const extras = [
      rulesChart ? `${the(rulesChart)} rules the chart` : "",
      rulesSun && rulesSun !== rulesChart ? `${the(rulesSun)} rules the Sun sign` : "",
      angular ? `${the(angular)} is on the ${ANGLE_NAME[angleOf(chart, angular)!.angle]}` : "",
    ].filter(Boolean);
    const word = a.label.split(" ")[1]!;
    return {
      kind: a.key === "sun-moon" ? "luminary" : "aspect",
      score: 2.5 + closeness(a.orb) * 3 + (a.tight ? 0.5 : 0) + (pair.some((p) => p === "sun" || p === "moon") ? 0.5 : 0) + (rulesChart ? 1 : 0) + (rulesSun ? 0.5 : 0) + (angular ? 0.5 : 0) + (a.hard ? 0.5 : 0),
      title: `${v.third ? a.name : ownTitle(a.name)}: ${a.label}`,
      why: `${cap(the(a.x))} ${word} ${the(a.y)} is ${deg(a.orb)} from exact, ${a.tight ? "close enough to be central to the chart" : "a wide aspect"}${extras.length ? `, and ${list(extras)}` : ""}.`,
      body: sentences(v.third ? a.them : a.you, 2),
      tone: a.hard ? "hard" : "easy",
      planets: pair,
      gist: `${the(a.x)} ${word} ${the(a.y)}`,
      headline: `${a.label} Runs This Chart`,
    } satisfies Candidate;
  });
  candidates.push(...dynamics.sort((p, q) => q.score - p.score).slice(0, 3));

  // Sun and Moon, and Venus and Mars, by element when they make no aspect.
  const byElement = (x: BodyId, y: BodyId, score: Record<"same" | "compatible" | "discordant", number>, kind: Candidate["kind"], text: Record<"same" | "compatible" | "discordant", string>, why: string) => {
    const relation = relationOf(el(x), el(y));
    candidates.push({
      kind,
      score: score[relation],
      title: `${POINT_NAMES[x]} In ${sign(x)}, ${POINT_NAMES[y]} In ${sign(y)}`,
      why,
      body: text[relation],
      tone: relation === "discordant" ? "hard" : "easy",
      planets: [x, y],
      gist: `${the(x)} in ${sign(x)} with ${the(y)} in ${sign(y)}`,
      headline: `${POINT_NAMES[x]} And ${POINT_NAMES[y]} Set The Tone`,
    });
  };
  if (!natal.some((a) => a.key === "sun-moon")) {
    if (chart.moonSignCertain)
      byElement("sun", "moon", { same: 3.5, compatible: 3, discordant: 4 }, "luminary", {
        same: `${v.Poss} Sun and Moon are both in ${el("sun")} signs, so what ${v.subj} ${v.s("aim")} for and what settles ${v.them} run on the same energy. The signals a partner gets are consistent.`,
        compatible: `${v.Poss} Sun is in ${el("sun")} and ${v.their} Moon in ${el("moon")}, two elements that feed each other. What ${v.they} aim for and what settles ${v.them} agree, with little inner argument for a partner to get caught in.`,
        discordant: `${v.Poss} Sun is in ${el("sun")} and ${v.their} Moon in ${el("moon")}, two elements that do not mix. What ${v.they} aim for and what settles ${v.them} pull apart, so a partner meets one side and then the other.`,
      }, `The Sun and Moon are read together before anything else; here they ${h ? "make no close aspect" : "cannot be compared by degree without a birth time"}, so they are compared by element: ${el("sun")} and ${el("moon")}.`);
    else
      candidates.push({
        kind: "luminary",
        score: 3,
        title: `Sun In ${sign("sun")}`,
        why: "The Sun is the centre of any chart, and with the Moon’s sign uncertain it is the one light that can be read.",
        body: `${v.Poss} Sun is in ${sign("sun")}, so ${v.they} go about life ${manner("sun")}. ${aspectLine("sun")}`,
        tone: toneOf(aspectsTo(chart, "sun")),
        planets: ["sun"],
        gist: `the Sun in ${sign("sun")}`,
        headline: `The Sun In ${sign("sun")} Sets The Tone`,
      });
  }
  if (!natal.some((a) => a.key === "venus-mars"))
    byElement("venus", "mars", { same: 2.8, compatible: 2.8, discordant: 3.5 }, "element", {
      same: `${v.Poss} Venus and Mars are both in ${el("venus")} signs, so what ${v.subj} ${v.s("like")} and what ${v.they} go after agree. Affection and desire point at the same person.`,
      compatible: `${v.Poss} Venus is in ${el("venus")} and ${v.their} Mars in ${el("mars")}, two elements that feed each other. What ${v.they} like and what ${v.they} go after work together, so affection and desire rarely part company.`,
      discordant: `${v.Poss} Venus is in ${el("venus")} and ${v.their} Mars in ${el("mars")}, two elements that do not mix. What ${v.they} find lovable and what stirs desire are different things, and one person rarely answers both at first.`,
    }, `Venus and Mars make no close aspect, so affection and desire are compared by element: ${el("venus")} and ${el("mars")}.`);

  // A stellium.
  const stellium = stelliumOf(chart);
  if (stellium) {
    const name = SIGNS[stellium.sign]!.name;
    const house = h ? houseOf(b[stellium.planets[0]!].lon, h.cusps) : null;
    const n = stellium.planets.length;
    candidates.push({
      kind: "stellium",
      score: 5 + (n - 3) * 1.5 + (house === 5 || house === 7 ? 1 : 0),
      title: `A Stellium In ${name}`,
      why: `${list(stellium.planets.map((id) => The(id)))} are all in ${name}${house ? `, around the ${ordinal(house)} house` : ""}: ${n} of the five personal planets in one sign.`,
      body: `${n === 5 ? "All five" : n === 4 ? "Four" : "Three"} of ${v.poss} five personal planets are in ${name}, so most of what ${v.subj} ${v.s("bring")} to a relationship comes out one way: ${v.third ? SIGN_MANNER[stellium.sign]!.replace("your own", "their own") : SIGN_MANNER[stellium.sign]}. A partner with a personal planet in ${name} reads it at once; one without has to be told.`,
      tone: "mixed",
      planets: stellium.planets,
      gist: `the stellium in ${name}`,
      headline: `A ${name} Stellium Runs This Chart`,
    });
  }

  // The elements: a marked imbalance, or failing that the leading elements.
  const balance = elementBalance(chart);
  const pointsIn = (e: Element) => balance.points[e].map((p) => (v.third ? p.replace(/your/g, "their") : p));
  const pct = (e: Element) => `${Math.round(balance.shares[e] * 100)}%`;
  const elementCandidate = (e: Element, score: number, title: string, why: string, body: string, gist: string, headline: string): Candidate => ({ kind: "element", score, title, why, body, tone: "mixed", planets: [], gist, headline });
  for (const e of balance.excess)
    candidates.push(elementCandidate(e, 5 + (balance.shares[e] - 0.5) * 10, `Very Strong ${NAME[e]}`, `${pct(e)} of the chart’s weight is in ${e} signs: ${list(pointsIn(e))}.`,
      `More than half of ${v.poss} chart is in ${e}: ${ELEMENT_PEOPLE[e]}. A partner gets that at full strength, and ${v.they} tend to assume everyone else runs the same way.`, `very strong ${e}`, `${NAME[e]} Runs This Chart`));
  for (const e of balance.lacking)
    candidates.push(elementCandidate(e, 4.5, `Little ${NAME[e]}`, balance.points[e].length ? `Only ${list(pointsIn(e))} ${balance.points[e].length === 1 ? "is" : "are"} in ${e} signs, ${pct(e)} of the chart’s weight.` : `Nothing that counts toward the balance of the chart is in ${e} signs.`,
      `Almost nothing in ${v.poss} chart is in ${e}, the element of people who are ${ELEMENT_PEOPLE[e]}. ${v.Subj} ${v.s("tend")} to be drawn to that in a partner, and to find it hard to live with once ${v.they} have it.`, `the lack of ${e}`, `Little ${NAME[e]} Shapes This Chart`));
  if (!balance.excess.length && !balance.lacking.length) {
    const strong = balance.strong.slice(0, 2);
    const e = strong[0]!;
    candidates.push(elementCandidate(e, 2.5, `Mostly ${strong.map((x) => NAME[x]).join(" And ")}`, `${list(strong.map((x) => `${pct(x)} of the chart’s weight is in ${x}`))}, and no element is missing.`,
      `${v.Poss} chart leans to ${list(strong)}: ${strong.map((x) => ELEMENT_PEOPLE[x]).join("; ")}. No element is missing, so this is a leaning and not a gap for a partner to fill.`, `a leaning to ${list(strong)}`, `${strong.map((x) => NAME[x]).join(" And ")} Set The Tone`));
  }

  const top = pick(candidates, 4.5);
  const [f1, f2, f3] = top as [Candidate, Candidate, Candidate];
  const paragraphs: string[] = [];
  paragraphs.push(`What runs ${v.poss} chart in love, more than anything else in it, is ${f1.gist}. ${sentences(f1.body, f1.kind === "ruler" || f1.kind === "angle" ? 2 : 1)} ${link(f1, f2, v)}`);
  // The third factor is set against whichever of the first two it shares a planet with.
  const anchor = f3.planets.some((p) => f2.planets.includes(p)) && !f3.planets.some((p) => f1.planets.includes(p)) ? f2 : f1;
  const rest = top.slice(3);
  paragraphs.push(`${link(anchor, f3, v, f2.planets.find((p) => f1.planets.includes(p)), true)}${rest.length ? ` Behind these three stand ${list(rest.map((c) => c.gist))}.` : ""}`);
  const hard = top.find((c) => c.tone === "hard"), easy = top.find((c) => c.tone === "easy");
  paragraphs.push(
    hard && easy
      ? `The work is in ${hard.gist}, and the ease is in ${easy.gist}. When the first tightens, the second is what ${v.subj} ${v.have} to draw on, and a partner who brings it out makes the rest easier.`
      : hard
        ? `The work starts with ${hard.gist}. It is the strongest thing in the chart that is under pressure, and nothing of equal weight among the leading factors eases it, so it is what a relationship has to make room for first.`
        : easy
          ? `None of the leading factors is under heavy pressure. ${cap(easy.gist)} comes so readily that it is taken for granted, and that is the thing to watch: what costs no effort is rarely looked at.`
          : `None of the leading factors is plainly hard or plainly easy. Each can go either way, and the aspects each planet makes, set out in the readings of the separate placements, show what tips it.`,
  );

  return { headline: titleCase(f1.headline), paragraphs, factors: publish(top), notes };
}

/* ---------- Two charts ---------- */

/** The six score areas inside a sentence. */
const AREA_PROSE: Record<AreaId, string> = {
  identity: "core harmony",
  emotional: "emotional compatibility",
  love: "the way you each show love",
  intellectual: "communication",
  physical: "chemistry",
  lasting: "commitment and stability",
};
/** What a high and a low score in each area means in practice: [what it is like, what to do with it]. */
const AREA_PRACTICE: Record<AreaId, { high: [string, string]; low: [string, string] }> = {
  identity: {
    high: ["Each of you can be yourself in the other’s company without explaining it.", "That is the reserve to draw on when a particular contact between you gets difficult."],
    low: ["Your basic natures do not feed each other, so being together takes more energy than being apart.", "Build in time alone, and do not read the other’s need for it as rejection."],
  },
  emotional: {
    high: ["Each of you reacts in a way the other understands, so comfort offered is comfort received.", "Upsets end sooner between you than in most couples, as long as they are shown."],
    low: ["What settles one of you does not settle the other.", "Say what you need in plain words when you are upset; the other cannot guess it."],
  },
  love: {
    high: ["Affection lands as it is meant: what one of you does to show love is what the other counts as love.", "Keep showing it out loud, because this is what makes the harder contacts bearable."],
    low: ["Each of you shows love in a form the other does not count as love.", "Ask what the other does count, and give it in that form."],
  },
  intellectual: {
    high: ["You understand each other without translating, and talk is a pleasure in itself.", "Use it: the two of you can talk your way through most things."],
    low: ["You think and talk at different speeds and in different styles, so things get lost between you.", "Check what was heard before you answer it."],
  },
  physical: {
    high: ["Attraction and physical ease are strong and need little tending.", "It carries you through rough patches, and it can cover for things that still need saying."],
    low: ["Attraction and physical ease do not arrive unaided between you.", "It takes time, attention and saying what each of you wants."],
  },
  lasting: {
    high: ["Saturn ties your charts together with more support than strain, so commitments get made and kept.", "The same contacts can feel like duty, so keep some lightness in it."],
    low: ["The Saturn contacts between your charts ask for more effort than they give in support, so commitment takes deliberate work.", "Name the commitments one at a time and keep the small ones first."],
  },
};

const ASPECT_WORDS = /\b(Conjunct|Opposite|Square|Trine|Sextile|On|Your)\b/g;
/** "Sam’s Mars Square Your Venus" → "Sam’s Mars square your Venus" */
/** The two points of a contact, whichever way round its title puts them. */
const pairKey = (title: string) => (title.match(/(Your|\S+’s) (North Node|[A-Z][a-z]+)/g) ?? []).sort().join("|");
/** A sentence that opens with a planet's name keeps its capital when it is joined onto another. */
const PROPER = /^(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Chiron|Juno)\b/;
const inSentence = (title: string) => title.replace(ASPECT_WORDS, (w) => w.toLowerCase());

/**
 * What runs a pair of charts: what carries the two people, where the work is, and what to do about it.
 *
 * Scores (higher ranks first):
 * - the bedrock (Sun, Moon and Ascendant links): 6 with close aspects, + 0.5 for each (to + 2), + up to 1 for the tightest; 5.5 when nothing links them at all; 5 when they are linked by sign only;
 * - a contact from the couple report: 4, + up to 3 for closeness, + 1.5 if it leads its list, + 0.5 if second (three at most);
 * - a difficult natal aspect that the other person sets off: 5, + up to 2 for how close their planet is, + 1 if the natal aspect is close;
 * - Sun and Moon by element: 4, rising to 6 when all or none of the pairings are in harmony;
 * - the highest and the lowest of the six scores: 4, + 1 for every 4 points away from the benchmark median for a card;
 * - the composite Sun and Moon by sign: 4.2.
 */
export function coupleSynthesis(you: Chart, them: Chart, name: string): Synthesis {
  const report = coupleReport(you, them, name);
  const scores = scoresBetween(you, them, name);
  const att = attunement(you, them, name);
  const candidates: Candidate[] = [];
  const notes = [...new Set([...report.notes, ...scores.notes])];

  // The bedrock: Sun, Moon and Ascendant against Sun, Moon and Ascendant.
  const triad = (c: Chart): [PointId, number][] => [["sun", c.bodies.sun.lon], ...(c.houses ? ([["moon", c.bodies.moon.lon], ["asc", c.houses.asc]] as [PointId, number][]) : [])];
  const links: { label: string; orb: number }[] = [];
  for (const [yid, ylon] of triad(you))
    for (const [tid, tlon] of triad(them)) {
      const asp = aspectBetween(ylon, tlon, COUPLE_ORBS);
      if (asp) links.push({ label: `your ${POINT_NAMES[yid]} ${asp.name} ${name}’s ${POINT_NAMES[tid]}`, orb: asp.orb });
    }
  links.sort((p, q) => p.orb - q.orb);
  const unlinked = report.bedrock.startsWith("Nothing");
  const bedrock: Candidate = {
    kind: "luminary",
    score: links.length ? 6 + Math.min(2, links.length * 0.5) + (1 - links[0]!.orb / 7) : unlinked ? 5.5 : 5,
    title: "The Bedrock: Sun, Moon And Rising Signs",
    why: links.length
      ? `The Sun, Moon and Ascendant of two people are compared before anything else; here ${links.length === 1 ? "one close aspect links" : `${links.length} close aspects link`} them, the tightest being ${links[0]!.label}, ${deg(links[0]!.orb)} from exact.`
      : `The Sun, Moon and Ascendant of two people are compared before anything else; no close aspect links yours to ${name}’s.`,
    body: report.bedrock,
    tone: links.length ? "easy" : unlinked ? "hard" : "mixed",
    planets: [],
    gist: "the links between your Sun, Moon and rising signs",
    headline: "",
  };
  candidates.push(bedrock);

  // The tightest contacts either way, from the couple report.
  const contacts: Candidate[] = [];
  const kinds = [["fusions", "conjunctions", "mixed"], ["flowing", "easy contacts", "easy"], ["challenging", "hard contacts", "hard"]] as const;
  for (const [key, label, tone] of kinds)
    report[key].forEach((c, i) => {
      const [aspect, from] = c.basis.split(", ");
      const orb = parseFloat(from ?? "7") || 0;
      contacts.push({
        kind: "contact",
        score: 4 + (1 - orb / 7) * 3 + (i === 0 ? 1.5 : i === 1 ? 0.5 : 0),
        title: c.title,
        why: `${cap(aspect!)}, ${deg(orb)} from exact: ${i === 0 ? "the strongest" : "one of the strongest"} of the ${label} between your charts, ranked by the planets involved and by closeness.`,
        // The reading of the contact, not the line saying what it is: the case its kind leads with, or,
        // for a conjunction, the challenging case when the two planets' natal condition makes that likelier.
        body: sentences((key === "challenging" || (key === "fusions" && c.likelier === "challenging") ? c.expressions?.[1] : c.expressions?.[0])?.replace(/^At Its [A-Za-z ]+: /, "") ?? c.body, 2),
        tone,
        planets: [],
        gist: inSentence(c.title),
        headline: "",
      });
    });
  contacts.sort((p, q) => q.score - p.score);
  // The three tightest, but never all of one kind when the other kind exists: the closest hard contact and the closest easy one are both kept.
  const chosen = contacts.slice(0, 3);
  for (const wanted of [(c: Candidate) => c.tone === "hard", (c: Candidate) => c.tone !== "hard"]) {
    const missing = contacts.find(wanted);
    if (missing && chosen.length === 3 && !chosen.some(wanted)) chosen[2] = missing;
  }
  candidates.push(...chosen);

  // The most pressed aspect in either person's own chart that the other sets off.
  const pressed = [
    ...difficultAspects(you, them, null, name).map((d) => ({ d, mine: true })),
    ...difficultAspects(them, you, name, null).map((d) => ({ d, mine: false })),
  ]
    .filter((x) => x.d.triggers.length)
    .map((x) => ({ ...x, t: x.d.triggers[0]!, score: 5 + (1 - x.d.triggers[0]!.orb / 4) * 2 + (x.d.basis.endsWith("close") ? 1 : 0) }))
    .sort((p, q) => q.score - p.score)[0];
  const natalLabel = pressed?.d.basis.split(",")[0];
  if (pressed)
    candidates.push({
      kind: "aspect",
      score: pressed.score,
      title: pressed.t.title,
      why: `${pressed.mine ? "Your" : `${name}’s`} own chart has ${pressed.d.basis.replace(/, (close|wide)$/, "")}, and ${inSentence(pressed.t.title)} lands within ${deg(pressed.t.orb)}.`,
      body: `${pressed.d.name} is ${pressed.mine ? "your" : `${name}’s`} own pattern, there with any partner. ${sentences(pressed.d.body, 1)} ${pressed.t.body}`,
      tone: "hard",
      planets: [],
      gist: inSentence(pressed.t.title),
      headline: "",
    });

  // The element picture: each person's Sun and Moon against the other's.
  const n = att.lights.length, inTune = att.lights.filter((l) => l.relation !== "discordant").length;
  candidates.push({
    kind: "element",
    score: 4 + Math.abs(inTune / n - 0.5) * 4,
    title: `Sun And Moon By Element: ${inTune} Of ${n} In Harmony`,
    why: `${inTune === n ? (n === 1 ? "The one pairing" : `All ${n} pairings`) : inTune === 0 ? "None" : `${inTune} of the ${n} pairings`} of your Sun and Moon with ${name}’s ${inTune === 1 ? "is" : "are"} in elements that feed each other.`,
    body: `${att.lightsVerdict}${att.supplies[0] ? ` ${sentences(att.supplies[0], 1)}` : ""}`,
    tone: inTune === n ? "easy" : inTune === 0 ? "hard" : "mixed",
    planets: [],
    gist: "the element picture",
    headline: "",
  });

  // The highest and lowest of the six scores, and what each means in practice.
  const byScore = scores.areas.filter((a) => a.computed).map((a, i) => ({ a, i })).sort((p, q) => q.a.score - p.a.score || p.i - q.i).map((x) => x.a);
  const hi = byScore[0]!, lo = byScore[byScore.length - 1]!;
  // The bands come from the random-pair benchmark (scoring/settings.ts).
  const isHigh = hi.band === "High" || hi.band === "Very High", isLow = lo.band === "Low" || lo.band === "Very Low";
  const heaviest = (a: AreaScore) => (a.factors[0] ? ` Its heaviest link: ${a.factors[0].label}.` : "");
  const scoreCandidate = (a: AreaScore, high: boolean): Candidate => ({
    kind: "score",
    score: 4 + Math.abs(a.score - BENCHMARK.pooled.median) / 4,
    title: `${high ? "Strongest" : "Weakest"} Area: ${a.title}, ${a.score}`,
    why: `${a.title} scores ${a.score} of 100 (${a.band.toLowerCase()}), the ${high ? "highest" : "lowest"} of the ${byScore.length} areas.${heaviest(a)}`,
    body: high
      ? isHigh ? AREA_PRACTICE[a.id].high.join(" ") : `At ${a.score} this is the strongest of your areas and still mixed. Nothing between you runs unaided, so this is the first place to put effort, because it repays it soonest.`
      : isLow ? AREA_PRACTICE[a.id].low.join(" ") : `At ${a.score} this is the lowest of your areas and still not low. Nothing between you is badly out of tune, so the work is in particular contacts, not in a whole side of the relationship.`,
    tone: high ? "easy" : "hard",
    planets: [],
    gist: AREA_PROSE[a.id],
    headline: "",
  });
  candidates.push(scoreCandidate(hi, true));
  if (lo.id !== hi.id) candidates.push(scoreCandidate(lo, false));

  // The composite Sun and Moon by sign: midpoints, so nothing beyond the two charts is needed.
  const moonOk = !!you.houses && !!them.houses;
  const cSun = signIndex(midpoint(you.bodies.sun.lon, them.bodies.sun.lon)), cMoon = signIndex(midpoint(you.bodies.moon.lon, them.bodies.moon.lon));
  const compositeLine = sentences(C_SUN_SIGN[cSun]!.core, 1);
  candidates.push({
    kind: "composite",
    score: 4.2,
    title: `Composite Sun In ${SIGNS[cSun]!.name}${moonOk ? `, Moon In ${SIGNS[cMoon]!.name}` : ""}`,
    why: `The composite chart is made of the midpoints of your two charts and describes the relationship itself; its Sun is in ${SIGNS[cSun]!.name}${moonOk ? ` and its Moon in ${SIGNS[cMoon]!.name}` : ""}.`,
    body: `${compositeLine}${moonOk ? ` ${sentences(C_MOON_SIGN[cMoon]!.core, 1)}` : ""}`,
    tone: "mixed",
    planets: [],
    gist: `a composite Sun in ${SIGNS[cSun]!.name}`,
    headline: "",
  });

  // Configuration synthesis uses complete directional contacts, before report display truncation.
  const configuration = configurationFindings(you, them, name)[0];
  if (configuration) candidates.push({
    kind: "contact", score: 20 + configuration.score, title: configuration.title,
    why: configuration.basis, body: configuration.body, tone: "mixed",
    planets: [], gist: "a natal configuration activated across the two charts", headline: "",
  });
  const top = pick(candidates, 4.3);

  // What carries the pair.
  const easyContact = contacts.find((c) => c.tone === "easy") ?? contacts.find((c) => c.tone === "mixed");
  const hardContact = contacts.find((c) => c.tone === "hard");
  const carries = [
    `Between you and ${name}, start with the bedrock. ${sentences(report.bedrock, 1)}`,
    easyContact ? `${cap(easyContact.gist)} is the ${easyContact.tone === "easy" ? "closest easy link" : "closest fusion"} between the charts.` : "",
    isHigh ? `${cap(AREA_PROSE[hi.id])} is the strongest of your areas at ${hi.score}: ${AREA_PRACTICE[hi.id].high[0]!.replace(/^./, (c, _i: number, all: string) => (PROPER.test(all) ? c : c.toLowerCase()))}` : `${cap(AREA_PROSE[hi.id])} is the strongest of your areas at ${hi.score}, which is still mixed, so nothing here carries the two of you unaided.`,
    inTune * 2 >= n ? `By element, ${inTune} of the ${n} pairings of your Sun and Moon with ${name}’s are in harmony, which is what lets each of you be yourself with the other.` : "",
  ];
  // Where the work is.
  const work = [
    hardContact ? `The work is in ${hardContact.gist}${lo.id !== hi.id ? `, and in ${AREA_PROSE[lo.id]}, the lowest of your areas at ${lo.score}` : ""}. ${sentences(hardContact.body, 1)}` : `No hard contact stands out between the charts${lo.id !== hi.id ? `; the work is in ${AREA_PROSE[lo.id]}, the lowest of your areas at ${lo.score}` : ""}.`,
    pressed ? `Part of the strain is older than the two of you: ${hardContact && pairKey(hardContact.title) === pairKey(pressed.t.title) ? "that same contact" : inSentence(pressed.t.title)} sets off ${pressed.mine ? "your" : `${name}’s`} own ${natalLabel}, which ${pressed.mine ? "you carry" : `${name} carries`} into any relationship.` : "",
    inTune * 2 < n ? `By element, ${inTune === 0 ? "none" : `only ${inTune}`} of the ${n} pairings of your Sun and Moon with ${name}’s ${inTune === 1 ? "is" : "are"} in harmony, so the pair rests on its particular contacts more than on likeness.` : "",
  ];
  // What to do about it.
  const todo = [
    lo.id !== hi.id && isLow ? `For ${AREA_PROSE[lo.id]}: ${AREA_PRACTICE[lo.id].low[1].replace(/^./, (c, _i: number, all: string) => (PROPER.test(all) ? c : c.toLowerCase()))}` : "",
    pressed ? `When ${inSentence(pressed.t.title)} sets things off, treat it as ${pressed.mine ? "your" : `${name}’s`} own pattern being pressed, not as something the other is doing on purpose.` : "",
    isHigh ? `Lean on ${AREA_PROSE[hi.id]}. ${AREA_PRACTICE[hi.id].high[1]}` : "",
    `As a pair, the composite Sun in ${SIGNS[cSun]!.name} says what keeps this going. ${compositeLine}`,
  ];
  const paragraphs = [carries, work, todo].map((p) => p.filter(Boolean).join(" ")).filter(Boolean);
  if (configuration) paragraphs.unshift(configuration.body);

  const headline = lo.id === hi.id ? `${hi.title} Sets The Tone` : isHigh && isLow ? `${hi.title} Carries, ${lo.title} Takes Work` : isHigh ? `${hi.title} Carries This Pair` : isLow ? `${lo.title} Is Where The Work Is` : `An Even Match With No Extremes`;
  return { headline: titleCase(headline), paragraphs, factors: publish(top), notes };
}
