/**
 * Compatibility scores between two charts: the public face of the version 2 engine.
 *
 * - scoring/settings.ts: the version, and every weight, orb, taper and cap, with the benchmark and the bands set from it.
 * - scoring/engine.ts: the scoring itself, and each card's wording.
 * - scoring/fated.ts: the Fated card (the Vertex, the lunar nodes and Pluto), which stands outside the scores.
 * - scoring/benchmark.ts: the random-pair benchmark the bands are set from.
 */
export { AREA_ORDER, AREA_TITLES, BANDS, BENCHMARK, FACETS, SCORING_VERSION, SETTINGS, type AreaId, type Distribution } from "./scoring/settings";
export { BENCHMARK_SENTENCE, bandOf, comparableEvidence, overallBandOf, scoresBetween, signed, taper, type AreaScore, type Coverage, type EvidenceMode, type EvidencePoint, type Factor, type Layer, type Scores, type Who } from "./scoring/engine";
export { FATED_SUBTITLE, fatedBetween, meanNode, nodeOf, type Fated, type FatedSignature, type SignatureKind } from "./scoring/fated";
