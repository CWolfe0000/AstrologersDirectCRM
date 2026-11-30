/**
 * Compatibility scores between two charts: the public face of the version 2 engine.
 *
 * - scoring/settings.ts: the version, and every weight, orb, taper and cap, with the benchmark and the bands set from it.
 * - scoring/engine.ts: the scoring itself, and each card's wording.
 * - scoring/fated.ts: the Fated card (the Vertex, the lunar nodes and Pluto), which stands outside the scores.
 * - scoring/benchmark.ts: the random-pair benchmark, by birth-data coverage, that the bands are proposed from.
 * - scoring/present.ts: band-first presentation, the free member's one insight and the conditional Moon reading.
 */
export { AREA_ORDER, AREA_TITLES, BANDS, BENCHMARK, COVERAGE_LABEL, COVERAGE_ORDER, FACETS, PROPOSED_BANDS, SCORING_VERSION, SETTINGS, cutoffsOf, type AreaId, type BandCutoffs, type CoverageId, type Distribution } from "./scoring/settings";
export { BENCHMARK_SENTENCE, CONDITIONAL_LABEL, bandOf, benchmarkSentence, comparableEvidence, overallBandOf, scoresBetween, signed, taper, type AreaScore, type Coverage, type EvidenceMode, type EvidencePoint, type Factor, type Layer, type MoonBasis, type Scores, type Who } from "./scoring/engine";
export { FATED_SUBTITLE, fatedBetween, nodeOf, type Fated, type FatedSignature, type SignatureKind } from "./scoring/fated";
export { BANDS_IN_ORDER, BAND_TONE, cardDetails, conditionalReading, freeInsight, freeView, hasSelectedMoon, headline, overallDetails, toneOf, type Band, type ConditionalReading, type FreeInsight, type FreeView } from "./scoring/present";
export { bandShares } from "./scoring/benchmark";
