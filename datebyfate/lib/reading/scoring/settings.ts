import type { AspectName } from "@/lib/astro/zodiac";

/**
 * Every number the compatibility scores use, in one place.
 *
 * PROTOTYPE VALUES. The weights, orbs, taper and caps below are the prototype choices of the
 * owner's engine handoff (Draft 14), to be tested and changed here and nowhere else. Change
 * anything in this file and `SCORING_VERSION` must change with it, the benchmark in
 * tests/unit/scores.test.ts must be rerun, and `BENCHMARK` and `BANDS` below must be replaced with
 * what it reports (the test fails until they are).
 */
export const SCORING_VERSION = "2.1.0-prototype";

export type AreaId = "identity" | "emotional" | "love" | "intellectual" | "physical" | "lasting";

/**
 * One contact's points at exact: [first facet, second facet]. The first is never negative; the
 * second is signed. What the two facets are depends on the card (`FACETS`): on Commitment &
 * Stability they are structural support and effort or strain, on Chemistry attraction and physical
 * ease, on Communication stimulation and conversational ease.
 */
export type Pts = readonly [number, number];
/** Points by aspect, in the order conjunction, trine, sextile, opposition, square. */
export type ByAspect = readonly [Pts, Pts, Pts, Pts, Pts];
export const ASPECT_ORDER: readonly AspectName[] = ["conjunction", "trine", "sextile", "opposition", "square"];

/** The two things each card shows separately. */
export const FACETS: Record<AreaId, readonly [string, string]> = {
  identity: ["Rapport", "Friction"],
  emotional: ["Recognising Needs", "Under Pressure"],
  love: ["Affection Given And Received", "Effort"],
  intellectual: ["Stimulation", "Conversational Ease"],
  physical: ["Attraction", "Physical Ease"],
  lasting: ["Structural Support", "Effort Or Strain"],
};

export const AREA_TITLES: Record<AreaId, string> = {
  identity: "Core Harmony",
  emotional: "Emotional Compatibility",
  love: "Love Language",
  intellectual: "Communication",
  physical: "Chemistry",
  lasting: "Commitment & Stability",
};
export const AREA_ORDER: readonly AreaId[] = ["identity", "emotional", "love", "intellectual", "physical", "lasting"];

/** "axis" is the Ascendant–Descendant axis of the second person; "ruler7" the planet ruling their Descendant. */
export type RuleTarget = "sun" | "moon" | "mercury" | "venus" | "mars" | "jupiter" | "saturn" | "uranus" | "neptune" | "pluto" | "axis" | "ruler7";

export interface ContactRule {
  /** The two points. Read in both directions; a pair of the same planet is read once. */
  a: Exclude<RuleTarget, "axis" | "ruler7">;
  b: RuleTarget;
  /** The card where this contact has its primary, full contribution. */
  area: AreaId;
  pts: ByAspect;
  /** A cutoff tighter than the published orb, for contacts that only count when close. */
  maxOrb?: number;
  /** A second card where the same contact measures something else. Counted under that card's secondary cap. */
  secondary?: { area: AreaId; pts: ByAspect };
}

const none: Pts = [0, 0];

export const SETTINGS = {
  /** Every card starts here; contacts add to it and take from it. */
  base: 50,
  /** The published cutoff for a contact between two charts: 7° for the major aspects, 5° for the sextile. */
  orbs: { conjunction: 7, opposition: 7, square: 7, trine: 7, sextile: 5 } satisfies Record<AspectName, number>,
  /**
   * How a contact's weight falls off with its orb: full within `fullWithin` degrees of exact, then
   * in a straight line down to `floor` of its weight at the cutoff, and nothing beyond it.
   */
  taper: { fullWithin: 1, floor: 0.2 },
  /** A "tight" contact: Arroyo's first-pass focus for close contacts, used for the Sun, Venus and Mars on the relationship axis. */
  tightOrb: 4,
  /** Pluto to Venus or Mars counts on Chemistry only this close. */
  plutoOrb: 3,

  /**
   * The contacts, each with the card where it counts in full. [first facet, second facet] by
   * aspect: conjunction, trine, sextile, opposition, square. For the axis, "conjunction" is a
   * conjunction with the Ascendant and "opposition" is a conjunction with the Descendant: the two
   * descriptions of one contact are never both counted.
   */
  contacts: [
    // Core Harmony: [rapport, friction]
    { a: "sun", b: "sun", area: "identity", pts: [[6, 0], [5, 0], [4, 0], [2, -3], [0, -5]] },
    { a: "sun", b: "moon", area: "identity", pts: [[8, 0], [6, 0], [5, 0], [3, -3], [0, -5]] },
    { a: "sun", b: "axis", area: "identity", maxOrb: 4, pts: [[5, 0], [3, 0], [3, 0], [5, 0], [0, -3]] },
    // Emotional Compatibility: [recognizing needs, under pressure]
    { a: "moon", b: "moon", area: "emotional", pts: [[8, 0], [7, 0], [5, 0], [2, -4], [0, -6]], secondary: { area: "identity", pts: [[3, 0], [3, 0], [2, 0], [1, -1], [0, -2]] } },
    { a: "moon", b: "venus", area: "emotional", pts: [[7, 0], [6, 0], [5, 0], [3, -2], [2, -3]], secondary: { area: "love", pts: [[3, 0], [3, 0], [2, 0], [1, -1], [1, -1]] } },
    { a: "moon", b: "uranus", area: "emotional", pts: [[0, -2], [0, 2], [0, 2], [0, -5], [0, -5]] },
    { a: "moon", b: "neptune", area: "emotional", pts: [[3, -3], [3, 0], [2, 0], [1, -4], [0, -4]] },
    { a: "moon", b: "pluto", area: "emotional", pts: [[3, -4], [3, 0], [2, 0], [0, -5], [0, -5]] },
    // Restored in 2.1.0 at about half the size of the Moon–Venus entry: reassurance by conjunction, trine and sextile, overreach by opposition and square.
    { a: "moon", b: "jupiter", area: "emotional", pts: [[4, 0], [3, 0], [2, 0], [1, -1], [0, -2]] },
    // Love Language: [affection given and received, effort]
    { a: "venus", b: "venus", area: "love", pts: [[7, 0], [6, 0], [4, 0], [2, -2], [0, -4]] },
    { a: "venus", b: "sun", area: "love", pts: [[7, 0], [5, 0], [4, 0], [2, -2], [0, -3]] },
    { a: "venus", b: "mercury", area: "love", pts: [[4, 0], [3, 0], [3, 0], [0, -1], [0, -2]] },
    { a: "venus", b: "jupiter", area: "love", pts: [[5, 0], [4, 0], [3, 0], [2, -1], [2, -2]] },
    // Restored in 2.1.0 at about half the size of the Venus–Venus and Venus–Sun entries: tenderness by conjunction, trine and sextile, idealization by opposition and square.
    { a: "venus", b: "neptune", area: "love", pts: [[4, 0], [3, 0], [2, 0], [1, -1], [0, -2]] },
    { a: "venus", b: "axis", area: "love", maxOrb: 4, pts: [[5, 0], [3, 0], [3, 0], [6, 0], [0, -2]], secondary: { area: "physical", pts: [[3, 0], [1, 0], [1, 0], [3, 0], [1, -1]] } },
    // Communication: [stimulation, conversational ease]
    { a: "mercury", b: "mercury", area: "intellectual", pts: [[0, 7], [0, 6], [0, 4], [3, -3], [2, -5]] },
    { a: "mercury", b: "moon", area: "intellectual", pts: [[0, 5], [0, 4], [0, 3], [0, -3], [0, -4]] },
    { a: "mercury", b: "sun", area: "intellectual", pts: [[0, 5], [0, 4], [0, 3], [2, -2], [0, -3]] },
    { a: "mercury", b: "mars", area: "intellectual", pts: [[5, -3], [4, 0], [3, 0], [3, -4], [3, -5]] },
    { a: "mercury", b: "jupiter", area: "intellectual", pts: [[4, 0], [3, 0], [3, 0], [2, -2], [2, -2]] },
    { a: "mercury", b: "saturn", area: "intellectual", pts: [[0, -1], [0, 3], [0, 2], [0, -4], [0, -4]] },
    { a: "mercury", b: "uranus", area: "intellectual", pts: [[5, -2], [4, 0], [3, 0], [3, -3], [3, -3]] },
    { a: "mercury", b: "neptune", area: "intellectual", pts: [[2, -3], [2, 0], [2, 0], [0, -4], [0, -4]] },
    { a: "mercury", b: "pluto", area: "intellectual", pts: [[3, -3], [3, 0], [2, 0], [2, -4], [2, -4]] },
    // Chemistry: [attraction, physical ease]
    { a: "venus", b: "mars", area: "physical", pts: [[8, 0], [5, 2], [4, 1], [6, -2], [5, -3]], secondary: { area: "love", pts: [[3, 0], [3, 0], [2, 0], [1, -1], [0, -2]] } },
    // Restored in 2.1.0 at about half the size of the Venus–Mars entry: spark by conjunction, trine and sextile, differences in pacing by opposition and square.
    { a: "venus", b: "uranus", area: "physical", pts: [[4, 0], [3, 0], [2, 0], [3, -1], [2, -2]] },
    { a: "sun", b: "mars", area: "physical", pts: [[5, -2], [4, 0], [3, 0], [4, -3], [3, -4]] },
    { a: "moon", b: "mars", area: "physical", pts: [[4, -3], [4, 0], [3, 0], [3, -4], [3, -4]], secondary: { area: "emotional", pts: [[0, -2], [0, 2], [0, 1], [0, -3], [0, -3]] } },
    { a: "mars", b: "mars", area: "physical", pts: [[4, -2], [4, 1], [3, 0], [2, -4], [2, -5]] },
    { a: "mars", b: "axis", area: "physical", maxOrb: 4, pts: [[5, -1], [2, 0], [2, 0], [5, -1], [2, -2]] },
    { a: "venus", b: "pluto", area: "physical", maxOrb: 3, pts: [[4, -2], [3, 0], [2, 0], [3, -3], [3, -3]] },
    { a: "mars", b: "pluto", area: "physical", maxOrb: 3, pts: [[4, -2], [3, 0], [2, 0], [3, -3], [3, -3]] },
    // Commitment & Stability: [structural support, effort or strain]
    { a: "saturn", b: "moon", area: "lasting", pts: [[8, -6], [7, 0], [5, 0], [8, -8], [6, -8]], secondary: { area: "emotional", pts: [[0, -3], [0, 2], [0, 1], [0, -3], [0, -3]] } },
    { a: "saturn", b: "sun", area: "lasting", pts: [[7, -5], [6, 0], [5, 0], [6, -6], [5, -7]] },
    { a: "saturn", b: "venus", area: "lasting", pts: [[7, -5], [6, 0], [5, 0], [6, -6], [5, -7]], secondary: { area: "love", pts: [[0, -2], [2, 0], [1, 0], [0, -3], [0, -3]] } },
    { a: "saturn", b: "axis", area: "lasting", pts: [[5, -4], [4, 0], [4, 0], [8, -3], [3, -4]] },
    { a: "saturn", b: "ruler7", area: "lasting", pts: [[4, -3], [3, 0], [2, 0], [3, -3], [2, -4]] },
  ] satisfies ContactRule[] as ContactRule[],

  /** All secondary uses on one card together move it by at most this much either way. */
  secondaryCap: 4,

  /**
   * Same-target mitigation, on Commitment & Stability: a strong supportive contact from the Saturn
   * person to the very point their Saturn strains softens that strain once. The structural support
   * is left as it is.
   */
  mitigation: {
    cap: 4,
    /** The supportive contact must be worth at least this many points where it is counted in full. */
    minSupport: 3,
    /** Whose planets can soften it, and by which aspects. */
    planets: ["sun", "moon", "venus", "jupiter"],
    aspects: ["conjunction", "trine", "sextile"] as AspectName[],
  },

  /** Natal promise and activation: the partner sets off, supports or brings out a pattern in the person's own chart. */
  natal: {
    cap: 8,
    /** A planet on, square or opposite one end of a difficult natal aspect. */
    complicates: -3,
    /** A planet trine or sextile one end of a difficult natal aspect, or the Moon, Venus or Jupiter on it. */
    supports: 2,
    /** A planet on, trine or sextile one end of a supportive natal aspect. */
    bringsOut: 1.5,
    /** A wide natal aspect counts for this share of a close one. */
    wideShare: 0.6,
    /** Full within 1° of exact, down to this share at the trigger's own limit (4° on, 3° square, opposite or trine, 2° sextile). */
    taper: { fullWithin: 1, floor: 0.4 },
    /** On Commitment & Stability: the natal condition of a Saturn that makes a contact, counted once per Saturn. */
    saturnStrong: 2,
    saturnStrained: -2,
    /** And of the Sun, Moon or Venus it meets by conjunction, square or opposition, once per point. */
    targetStrong: 1.5,
    targetStrained: -1.5,
  },

  /** House overlays: one person's planet in the other's house. The house owner experiences it. */
  overlays: {
    cap: 4,
    rules: [
      { planet: "sun", house: 1, area: "identity", points: 2 },
      { planet: "sun", house: 7, area: "identity", points: 2 },
      { planet: "moon", house: 4, area: "emotional", points: 2 },
      { planet: "moon", house: 7, area: "emotional", points: 1 },
      { planet: "venus", house: 5, area: "love", points: 2 },
      { planet: "venus", house: 7, area: "love", points: 2 },
      { planet: "venus", house: 11, area: "love", points: 1 },
      { planet: "saturn", house: 5, area: "love", points: -1 },
      { planet: "mercury", house: 3, area: "intellectual", points: 2 },
      { planet: "mercury", house: 9, area: "intellectual", points: 1 },
      { planet: "mars", house: 1, area: "physical", points: 1 },
      { planet: "mars", house: 5, area: "physical", points: 2 },
      { planet: "mars", house: 8, area: "physical", points: 2 },
      { planet: "venus", house: 8, area: "physical", points: 1 },
      { planet: "saturn", house: 7, area: "lasting", points: 2 },
      { planet: "saturn", house: 4, area: "lasting", points: 1 },
    ] as { planet: "sun" | "moon" | "mercury" | "venus" | "mars" | "saturn"; house: number; area: AreaId; points: number }[],
  },

  /**
   * The midpoint composite: tight aspects between two of its own planets. [first facet, second
   * facet] for a conjunction, a trine or sextile, and a square or opposition.
   */
  composite: {
    cap: 8,
    orb: 3,
    sextileOrb: 2,
    taper: { fullWithin: 1, floor: 0.4 },
    rules: [
      { a: "sun", b: "moon", area: "identity", conj: [4, 0], soft: [3, 0], hard: [1, -2] },
      { a: "moon", b: "venus", area: "emotional", conj: [4, 0], soft: [3, 0], hard: [2, -1] },
      { a: "moon", b: "mars", area: "emotional", conj: [0, -2], soft: [0, 2], hard: [0, -3] },
      { a: "moon", b: "uranus", area: "emotional", conj: [0, -2], soft: [0, 1], hard: [0, -3] },
      { a: "sun", b: "venus", area: "love", conj: [4, 0], soft: [2, 0], hard: [0, -1] },
      { a: "venus", b: "jupiter", area: "love", conj: [3, 0], soft: [3, 0], hard: [1, -1] },
      { a: "sun", b: "mercury", area: "intellectual", conj: [0, 3], soft: [0, 0], hard: [0, 0] },
      { a: "mercury", b: "mars", area: "intellectual", conj: [2, -2], soft: [2, 0], hard: [2, -3] },
      { a: "mercury", b: "saturn", area: "intellectual", conj: [0, -1], soft: [0, 2], hard: [0, -3] },
      { a: "venus", b: "mars", area: "physical", conj: [4, 0], soft: [3, 1], hard: [3, -2] },
      { a: "sun", b: "mars", area: "physical", conj: [3, -2], soft: [3, 0], hard: [2, -3] },
      { a: "venus", b: "saturn", area: "lasting", conj: [4, -4], soft: [5, 0], hard: [4, -6] },
      { a: "sun", b: "saturn", area: "lasting", conj: [4, -3], soft: [4, 0], hard: [3, -5] },
      { a: "moon", b: "saturn", area: "lasting", conj: [3, -4], soft: [4, 0], hard: [3, -5] },
    ] as { a: "sun" | "moon" | "mercury" | "venus"; b: "moon" | "mercury" | "venus" | "mars" | "jupiter" | "saturn" | "uranus"; area: AreaId; conj: Pts; soft: Pts; hard: Pts }[],
  },

  /** Juno, on Commitment & Stability only. */
  juno: {
    /** For the pair, both directions together. */
    cap: 2,
    points: 2,
    orb: 2,
    taper: { fullWithin: 1, floor: 0.5 },
    targets: ["venus", "moon", "saturn", "axis"] as ("venus" | "moon" | "saturn" | "axis")[],
  },

  /**
   * The Fated card: the Vertex and the lunar nodes (the true node, `chart.bodies.node`, the same position the chart wheel draws) by conjunction or opposition, and Pluto by
   * conjunction, square or opposition, to the other person's Sun, Moon, Venus, Mars and
   * Ascendant–Descendant axis. Shown, never scored.
   */
  fated: {
    orb: 2,
    plutoOrb: 2,
    targets: ["sun", "moon", "venus", "mars", "asc"] as ("sun" | "moon" | "venus" | "mars" | "asc")[],
  },

  /** An outer planet on the other person's Ascendant or Descendant leads the synthesis and carries no points. */
  anglePlanets: ["uranus", "neptune", "pluto"] as ("uranus" | "neptune" | "pluto")[],
  angleOrb: 3,

  /** The overall number: the cards averaged with these weights. */
  areaWeights: { identity: 3, emotional: 2, love: 2, intellectual: 1.5, physical: 1.5, lasting: 1.5 } satisfies Record<AreaId, number>,
} as const;

export { none as NO_POINTS };

export interface Distribution { min: number; p10: number; p25: number; median: number; p75: number; p90: number; max: number }

/**
 * What a pair's birth data cover, which decides how the Moon and the houses take part:
 * - `timed`: both birth times known, the fuller evidence of the pair page.
 * - `oneUntimed`: one birth time unknown, still on the fuller evidence the pair page uses.
 * - `bothUntimed`: neither birth time known, on the fuller evidence.
 * - `common`: one birth time unknown, on the common evidence set that a side-by-side comparison uses.
 */
export type CoverageId = "timed" | "oneUntimed" | "bothUntimed" | "common";
export const COVERAGE_ORDER: readonly CoverageId[] = ["timed", "oneUntimed", "bothUntimed", "common"];
export const COVERAGE_LABEL: Record<CoverageId, string> = { timed: "Both Birth Times Known", oneUntimed: "One Birth Time Unknown", bothUntimed: "Neither Birth Time Known", common: "Common Evidence" };

type ByCard = Record<"overall" | AreaId, Distribution>;

/**
 * The benchmark: what this version of the engine gives for pairs of charts drawn at random, by
 * birth-data coverage (`CoverageId`). The numbers are produced by `runBenchmark` (benchmark.ts) and
 * checked by tests/unit/scores.test.ts, which fails when they no longer match what the engine gives.
 * The interface and the method page state their ranges from here.
 *
 * `timed`, `oneUntimed`, `bothUntimed` and `common` each give the overall number and each card (a
 * card is counted only on the pairs where it could be scored: without birth times the Moon seldom
 * holds across the whole day, so Emotional Compatibility is often not scored). `pooled` is the six
 * cards together on `timed`, and `pooledBy` the same for every coverage. `scored` is how many of the
 * pairs each card could be scored on.
 */
export const BENCHMARK: {
  version: string;
  pairs: number;
  seed: string;
  timed: ByCard;
  oneUntimed: ByCard;
  bothUntimed: ByCard;
  common: ByCard;
  pooled: Distribution;
  pooledBy: Record<CoverageId, Distribution>;
  scored: Record<CoverageId, Record<AreaId, number>>;
} = /*BM*/{ version: SCORING_VERSION, pairs: 600, seed: "datebyfate-scores-v2",
  timed: { overall: { min: 44, p10: 50, p25: 52, median: 54, p75: 56, p90: 57, max: 61 }, identity: { min: 36, p10: 46, p25: 49, median: 52, p75: 55, p90: 59, max: 69 }, emotional: { min: 24, p10: 42, p25: 47, median: 50, p75: 55, p90: 59, max: 70 }, love: { min: 39, p10: 48, p25: 52, median: 56, p75: 60, p90: 64, max: 80 }, intellectual: { min: 37, p10: 46, p25: 50, median: 54, p75: 58, p90: 62, max: 78 }, physical: { min: 41, p10: 49, p25: 52, median: 56, p75: 60, p90: 64, max: 81 }, lasting: { min: 39, p10: 48, p25: 51, median: 56, p75: 60, p90: 64, max: 83 } },
  oneUntimed: { overall: { min: 45, p10: 50, p25: 51, median: 53, p75: 54, p90: 56, max: 60 }, identity: { min: 38, p10: 45, p25: 48, median: 50, p75: 53, p90: 56, max: 64 }, emotional: { min: 32, p10: 44, p25: 47, median: 50, p75: 53, p90: 55, max: 63 }, love: { min: 38, p10: 48, p25: 51, median: 55, p75: 59, p90: 63, max: 76 }, intellectual: { min: 37, p10: 46, p25: 49, median: 53, p75: 57, p90: 61, max: 74 }, physical: { min: 42, p10: 49, p25: 51, median: 55, p75: 59, p90: 63, max: 76 }, lasting: { min: 40, p10: 48, p25: 50, median: 54, p75: 57, p90: 62, max: 76 } },
  bothUntimed: { overall: { min: 46, p10: 50, p25: 51, median: 52, p75: 54, p90: 55, max: 61 }, identity: { min: 39, p10: 46, p25: 48, median: 50, p75: 52, p90: 54, max: 59 }, emotional: { min: 47, p10: 49, p25: 49, median: 50, p75: 51, p90: 51, max: 52 }, love: { min: 38, p10: 48, p25: 51, median: 54, p75: 58, p90: 61, max: 76 }, intellectual: { min: 37, p10: 46, p25: 49, median: 53, p75: 56, p90: 61, max: 71 }, physical: { min: 40, p10: 48, p25: 51, median: 54, p75: 57, p90: 61, max: 73 }, lasting: { min: 40, p10: 48, p25: 50, median: 52, p75: 55, p90: 58, max: 69 } },
  common: { overall: { min: 46, p10: 49, p25: 51, median: 52, p75: 54, p90: 55, max: 59 }, identity: { min: 38, p10: 45, p25: 48, median: 50, p75: 52, p90: 55, max: 64 }, emotional: { min: 39, p10: 46, p25: 48, median: 50, p75: 52, p90: 54, max: 60 }, love: { min: 39, p10: 48, p25: 51, median: 55, p75: 58, p90: 62, max: 76 }, intellectual: { min: 37, p10: 46, p25: 49, median: 53, p75: 57, p90: 61, max: 74 }, physical: { min: 40, p10: 48, p25: 51, median: 54, p75: 58, p90: 62, max: 73 }, lasting: { min: 40, p10: 48, p25: 50, median: 53, p75: 56, p90: 60, max: 76 } },
  pooled: { min: 24, p10: 46, p25: 50, median: 54, p75: 58, p90: 63, max: 83 },
  pooledBy: { timed: { min: 24, p10: 46, p25: 50, median: 54, p75: 58, p90: 63, max: 83 }, oneUntimed: { min: 32, p10: 46, p25: 49, median: 53, p75: 56, p90: 61, max: 76 }, bothUntimed: { min: 37, p10: 47, p25: 49, median: 52, p75: 56, p90: 59, max: 76 }, common: { min: 37, p10: 47, p25: 49, median: 52, p75: 56, p90: 60, max: 76 } },
  scored: { timed: { identity: 600, emotional: 600, love: 600, intellectual: 600, physical: 600, lasting: 600 }, oneUntimed: { identity: 600, emotional: 548, love: 600, intellectual: 600, physical: 600, lasting: 600 }, bothUntimed: { identity: 600, emotional: 132, love: 600, intellectual: 600, physical: 600, lasting: 600 }, common: { identity: 600, emotional: 537, love: 600, intellectual: 600, physical: 600, lasting: 600 } },
}/*END*/;

/**
 * Score bands as PUBLISHED: Very High is the highest tenth of random pairs, High the rest of the
 * highest quarter, Mixed the middle half, Low the rest of the lowest quarter and Very Low the lowest
 * tenth. `area` is for one card (the six cards pooled), `overall` for the overall number.
 *
 * These are the cut-offs set from the version 2.0.0 benchmark (both birth times known). They are NOT
 * recalculated from `BENCHMARK` when the benchmark is rerun: the owner decides when the published
 * bands change. `PROPOSED_BANDS` below is what the same rule gives for each coverage on the current
 * benchmark, for her review.
 */
export const BANDS = {
  area: { veryHigh: 62, high: 58, mixed: 50, low: 46 },
  overall: { veryHigh: 57, high: 55, mixed: 52, low: 50 },
};

export interface BandCutoffs { veryHigh: number; high: number; mixed: number; low: number }
/** The band rule applied to a distribution: Very High from its p90, High from p75, Mixed from p25, Low from p10. */
export const cutoffsOf = (d: Distribution): BandCutoffs => ({ veryHigh: d.p90, high: d.p75, mixed: d.p25, low: d.p10 });

/**
 * PROPOSED, NOT IN USE: the same band rule applied to each coverage of the current benchmark. Nothing
 * reads this except the benchmark test and the report to the owner; `BANDS` is what members see.
 */
export const PROPOSED_BANDS: { area: Record<CoverageId, BandCutoffs>; overall: Record<CoverageId, BandCutoffs> } = /*PB*/{
  area: { timed: { veryHigh: 63, high: 58, mixed: 50, low: 46 }, oneUntimed: { veryHigh: 61, high: 56, mixed: 49, low: 46 }, bothUntimed: { veryHigh: 59, high: 56, mixed: 49, low: 47 }, common: { veryHigh: 60, high: 56, mixed: 49, low: 47 } },
  overall: { timed: { veryHigh: 57, high: 56, mixed: 52, low: 50 }, oneUntimed: { veryHigh: 56, high: 54, mixed: 51, low: 50 }, bothUntimed: { veryHigh: 55, high: 54, mixed: 51, low: 50 }, common: { veryHigh: 55, high: 54, mixed: 51, low: 49 } },
}/*END*/;
