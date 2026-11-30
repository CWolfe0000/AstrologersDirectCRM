/**
 * Aspect patterns: figures made by three or more planets at once. Each is a configuration, never a
 * single placement, and is read for love in our own wording.
 *
 *  - T-square: two planets in opposition, and a third (the apex) square to both.
 *  - Grand cross: two oppositions at right angles, so four squares join the four planets.
 *  - Grand trine: three planets each trine to the other two.
 *  - Yod: two planets in sextile, both quincunx (150°, within 3°) to a third (the apex).
 *  - Stellium: three or more planets in one sign.
 *
 * Orbs for the opposition, square, trine and sextile are the ones the wheel draws its aspect lines
 * with (lib/astro/wheel.ts), so every edge of a drawn figure lies on a line that is on the wheel.
 */
import type { BodyId, Chart } from "./types";
import { moonSignKnown } from "@/lib/astro/moon-day";
import { separation } from "./spherical";
import { LUMINARY_ORBS, NATAL_ORBS, POINT_NAMES, SIGNS, aspectBetween, norm360, signIndex, type AspectName, type Element } from "./zodiac";

export type PatternKind = "t-square" | "grand-trine" | "grand-cross" | "yod" | "stellium";

export interface Pattern {
  kind: PatternKind;
  /** The planets in the figure, in the order its outline is drawn (the apex in the middle of a T-square or yod). */
  bodies: BodyId[];
  /** Title Case. */
  title: string;
  /** One or two sentences, for love. */
  body: string;
  /** The focal planet of a T-square or a yod. */
  apex?: BodyId;
  /** The sign of a stellium, 0–11. */
  sign?: number;
  /** The element of a stellium, or of a grand trine whose three planets share one. */
  element?: Element;
  /** Sum of the orbs of the figure's aspects: smaller is tighter. 0 for a stellium. */
  orb: number;
}

export const QUINCUNX_ORB = 3;

/** The ten planets; the North Node is a point, and is left out of figures. */
const PLANETS: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const PERSONAL = new Set<BodyId>(["sun", "moon", "mercury", "venus", "mars"]);
const isLuminary = (id: BodyId) => id === "sun" || id === "moon";

/** What each planet is, in love, when a figure comes to a point on it. */
const FOCUS: Record<Exclude<BodyId, "node">, string> = {
  sun: "your sense of who you are",
  moon: "your feelings and your need for safety",
  mercury: "what you say and how you say it",
  venus: "the way you give and receive affection",
  mars: "desire, anger and the way you go after what you want",
  jupiter: "how much you hope for and how much you promise",
  saturn: "your fears, your limits and your sense of duty",
  uranus: "your need for freedom and for room to change",
  neptune: "your ideals and what you imagine a partner to be",
  pluto: "trust, control and how deep you are willing to go",
};

/** [what comes easily, what to add] */
const TRINE_TEXT: Record<Element, [string, string]> = {
  fire: ["warmth, confidence and desire", "You tend to trust a relationship to carry itself, so the effort you add by choice is what a partner notices."],
  earth: ["loyalty, patience and practical care", "You show love by what you do and provide, and saying the feeling out loud is the part to add."],
  air: ["talk, understanding and good company", "You tend to think a feeling through before you show it, and showing it is the part to add."],
  water: ["feeling, intuition and closeness", "You read a partner without words and tend to expect the same in return, so say what you need."],
};

const STELLIUM_MANNER: Record<Element, string> = {
  fire: "direct, warm and quick to act",
  earth: "steady, practical and slow to change",
  air: "talkative, curious and in need of room to think",
  water: "feeling, private and attuned to mood",
};

const MODES = ["Cardinal", "Fixed", "Mutable"] as const;
const COUNT = ["", "", "", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
/** The name as it reads in a sentence: "the Sun", "the Moon", "Venus". */
const nm = (id: BodyId) => (isLuminary(id) ? `the ${POINT_NAMES[id]}` : POINT_NAMES[id]);
const cap = (text: string) => text[0]!.toUpperCase() + text.slice(1);
/** "the Sun, Mercury and Venus", in the usual order of the planets whatever order the figure is drawn in. */
const list = (ids: BodyId[]) => [...ids].sort((a, b) => PLANETS.indexOf(a) - PLANETS.indexOf(b)).map(nm).join(", ").replace(/, ([^,]*)$/, " and $1");

export interface PatternOptions {
  /**
   * Count a cluster made only of Jupiter, Saturn, Uranus, Neptune and Pluto as a stellium. Off by
   * default: those planets stay in a sign for a year or more, so such a cluster belongs to everyone
   * born around then. A stellium needs at least one of the Sun, Moon, Mercury, Venus or Mars.
   */
  generational?: boolean;
}

/** The figures in a chart: grand crosses, T-squares, grand trines and yods (tightest first within each kind), then stelliums. */
export function detectPatterns(chart: Chart, options: PatternOptions = {}): Pattern[] {
  // Without a birth time the Moon can be 6° either way, so it makes no aspects (as on the wheel).
  const ids = PLANETS.filter((id) => id !== "moon" || chart.houses || chart.moonExact);
  const lon = (id: BodyId) => chart.bodies[id].lon;
  const key = (a: BodyId, b: BodyId) => `${a}|${b}`;

  const major = new Map<string, { name: AspectName; orb: number }>();
  const quincunx = new Map<string, number>();
  for (const a of ids)
    for (const b of ids) {
      if (a === b) continue;
      const hit = aspectBetween(lon(a), lon(b), isLuminary(a) || isLuminary(b) ? LUMINARY_ORBS : NATAL_ORBS);
      if (hit) major.set(key(a, b), hit);
      const q = Math.abs(separation(lon(a), lon(b)) - 150);
      if (q <= QUINCUNX_ORB) quincunx.set(key(a, b), q);
    }
  const orbOf = (a: BodyId, b: BodyId, name: AspectName) => {
    const hit = major.get(key(a, b));
    return hit && hit.name === name ? hit.orb : null;
  };
  const byLon = (xs: BodyId[]) => [...xs].sort((p, q) => norm360(lon(p)) - norm360(lon(q)));
  /** Keeps the tightest of figures that are nearly the same one (they share `share` planets or more). */
  const distinct = (found: Pattern[], share: number) => {
    const kept: Pattern[] = [];
    for (const p of found.sort((x, y) => x.orb - y.orb)) if (!kept.some((k) => k.bodies.filter((b) => p.bodies.includes(b)).length >= share)) kept.push(p);
    return kept;
  };

  const oppositions: [BodyId, BodyId, number][] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const o = orbOf(ids[i]!, ids[j]!, "opposition");
      if (o !== null) oppositions.push([ids[i]!, ids[j]!, o]);
    }

  // Grand crosses: two oppositions joined by four squares.
  let crosses: Pattern[] = [];
  for (let i = 0; i < oppositions.length; i++)
    for (let j = i + 1; j < oppositions.length; j++) {
      const [a, c, o1] = oppositions[i]!;
      const [b, d, o2] = oppositions[j]!;
      if (new Set([a, b, c, d]).size < 4) continue;
      const squares = [orbOf(a, b, "square"), orbOf(b, c, "square"), orbOf(c, d, "square"), orbOf(d, a, "square")];
      if (squares.some((s) => s === null)) continue;
      const bodies = byLon([a, b, c, d]);
      const modes = new Set(bodies.map((id) => signIndex(lon(id)) % 3));
      crosses.push({
        kind: "grand-cross",
        bodies,
        title: modes.size === 1 ? `Grand Cross In ${MODES[[...modes][0]!]} Signs` : "Grand Cross",
        body: `${cap(list(bodies))} hold one another in two oppositions and four squares. You carry a great deal of drive and a great deal of strain at once, and in love you tend to answer every demand at the same moment: a relationship goes best for you when it has a steady rhythm and one thing is dealt with at a time.`,
        orb: o1 + o2 + squares.reduce<number>((t, s) => t + s!, 0),
      });
    }
  crosses = distinct(crosses, 3);

  // T-squares: an opposition with a third planet square to both ends. One that is part of a grand cross is not repeated.
  let tSquares: Pattern[] = [];
  for (const [a, b, o] of oppositions)
    for (const apex of ids) {
      if (apex === a || apex === b) continue;
      const s1 = orbOf(apex, a, "square"), s2 = orbOf(apex, b, "square");
      if (s1 === null || s2 === null) continue;
      if (crosses.some((x) => [a, b, apex].every((id) => x.bodies.includes(id)))) continue;
      tSquares.push({
        kind: "t-square",
        bodies: [a, apex, b],
        apex,
        title: `T-Square With ${POINT_NAMES[apex]} At The Apex`,
        body: `${cap(nm(a))} and ${nm(b)} pull against each other across your chart, and both press on ${nm(apex)}. In love the strain comes out through ${FOCUS[apex as keyof typeof FOCUS]}, and that is where you do your growing: a partner meets this side of you early and often.`,
        orb: o + s1 + s2,
      });
    }
  tSquares = distinct(tSquares, 2);

  // Grand trines.
  let trines: Pattern[] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++)
      for (let k = j + 1; k < ids.length; k++) {
        const [a, b, c] = [ids[i]!, ids[j]!, ids[k]!];
        const t = [orbOf(a, b, "trine"), orbOf(b, c, "trine"), orbOf(a, c, "trine")];
        if (t.some((x) => x === null)) continue;
        const bodies = byLon([a, b, c]);
        const els = new Set(bodies.map((id) => SIGNS[signIndex(lon(id))]!.element as Element));
        const element = els.size === 1 ? [...els][0]! : undefined;
        trines.push({
          kind: "grand-trine",
          bodies,
          element,
          title: element ? `Grand Trine In ${element[0]!.toUpperCase()}${element.slice(1)}` : "Grand Trine",
          body: `${cap(list(bodies))} stand a third of the sky apart and feed one another, so ${element ? TRINE_TEXT[element][0] : "what these three planets stand for"} ${element ? "come" : "comes"} easily to you in love. ${element ? TRINE_TEXT[element][1] : TRINE_TEXT.fire[1]}`,
          orb: t.reduce<number>((s, x) => s + x!, 0),
        });
      }
  trines = distinct(trines, 2);

  // Yods: a sextile, with both ends quincunx to a third planet.
  let yods: Pattern[] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const [a, b] = [ids[i]!, ids[j]!];
      const s = orbOf(a, b, "sextile");
      if (s === null) continue;
      for (const apex of ids) {
        if (apex === a || apex === b) continue;
        const q1 = quincunx.get(key(apex, a)), q2 = quincunx.get(key(apex, b));
        if (q1 === undefined || q2 === undefined) continue;
        yods.push({
          kind: "yod",
          bodies: [a, apex, b],
          apex,
          title: `Yod Pointing To ${POINT_NAMES[apex]}`,
          body: `${cap(nm(a))} and ${nm(b)} work together easily, and both stand at an awkward angle to ${nm(apex)}. In love ${FOCUS[apex as keyof typeof FOCUS]} is the part that keeps needing adjustment, and the adjusting is what gives your relationships their direction.`,
          orb: s + q1 + q2,
        });
      }
    }
  yods = distinct(yods, 2);

  // Stelliums: three or more planets in one sign.
  const stelliums: Pattern[] = [];
  const bySign = new Map<number, BodyId[]>();
  for (const id of PLANETS) {
    if (id === "moon" && !moonSignKnown(chart)) continue;
    const s = signIndex(lon(id));
    bySign.set(s, [...(bySign.get(s) ?? []), id]);
  }
  for (const [sign, members] of [...bySign].sort((x, y) => y[1].length - x[1].length || x[0] - y[0])) {
    if (members.length < 3) continue;
    if (!options.generational && !members.some((id) => PERSONAL.has(id))) continue;
    const name = SIGNS[sign]!.name;
    const element = SIGNS[sign]!.element as Element;
    stelliums.push({
      kind: "stellium",
      bodies: byLon(members),
      sign,
      element,
      title: `Stellium In ${name}`,
      body: `${COUNT[members.length]} planets stand together in ${name}: ${list(members)}. So much of you is in one sign that in love you are ${STELLIUM_MANNER[element]}, and you tend to feel most at home with someone who has a planet in ${name} too.`,
      orb: 0,
    });
  }

  return [...crosses, ...tSquares, ...trines, ...yods, ...stelliums];
}
