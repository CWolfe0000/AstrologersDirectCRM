/**
 * Reverse synastry research, v0.1. No production callers.
 * A candidate is ONE hypothetical longitude, never a manufactured birth chart.
 * This module reuses natal geometry and the compatibility rule registry;
 * it does not publish seven-category compatibility scores for partial charts.
 */
import type { BodyId, Chart, PointId } from "@/lib/astro/types";
import { aspectBetween, houseOf, LUMINARY_ORBS, NATAL_ORBS, norm360, POINT_NAMES, SIGNS, signIndex, TIGHT_ORBS, type AspectName, type Orbs } from "@/lib/astro/zodiac";
import { ASPECT_ORDER, SETTINGS, type AreaId } from "../scoring/settings";
import { RESEARCH_CONFIG, type ResearchArea } from "../scoring/research-v3";

export const IDEAL_PARTNER_VERSION = "0.1.0-research";
export type CandidatePoint = "sun" | "moon" | "mercury" | "venus" | "mars" | "jupiter" | "saturn" | "asc" | "dsc";
export const CANDIDATE_POINTS: readonly CandidatePoint[] = ["sun","moon","mercury","venus","mars","jupiter","saturn","asc","dsc"];
const PLANETS: readonly BodyId[] = ["sun","moon","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto"];
const PERSONAL = new Set<PointId>(["sun","moon","mercury","venus","mars","asc","dsc"]);
const luminary = (id: PointId) => id === "sun" || id === "moon";
const round = (n: number) => Math.round(n * 1000) / 1000;
const hard = (a: AspectName) => a === "square" || a === "opposition";
const flowing = (a: AspectName) => a === "trine" || a === "sextile";
const sortedPair = (a: string, b: string) => [a,b].sort().join("-");
const ruler = (lon: number): BodyId => SIGNS[signIndex(lon)]!.ruler;
export interface SearchSettings {
  orbs: Orbs;
  natalOrbs: Orbs;
  luminaryOrbs: Orbs;
  step: 0.25 | 0.5 | 1;
}
export const SEARCH_SETTINGS: SearchSettings = {
  orbs: {...TIGHT_ORBS}, natalOrbs: {...NATAL_ORBS}, luminaryOrbs: {...LUMINARY_ORBS}, step: 1,
};
export const PRIORITIES = ["emotional-availability","marriage","financial-stability","financial-generosity","provider-partnership","shared-finances","ambition","family-life","physical-affection","intellectual-stimulation","sexual-compatibility","psychological-intimacy","independence","reliability","adventure","shared-values"] as const;
export type Priority = typeof PRIORITIES[number];
export type PreferenceLevel = "essential" | "preferred" | "unimportant";
export type Preferences = Partial<Record<Priority, PreferenceLevel>>;
export const PREFERENCE_AREAS: Record<Priority, readonly ResearchArea[]> = {
  "emotional-availability":["emotional"], marriage:["lasting"],
  "financial-stability":["lasting"], "financial-generosity":["love","lasting"],
  "provider-partnership":["lasting","love"], "shared-finances":["lasting","boundaries"],
  ambition:["identity"], "family-life":["emotional","lasting"], "physical-affection":["love","physical"],
  "intellectual-stimulation":["intellectual"], "sexual-compatibility":["physical"],
  "psychological-intimacy":["emotional","intellectual","boundaries"], independence:["boundaries"],
  reliability:["lasting"], adventure:["identity","physical"], "shared-values":["identity","love"],
};
// Preference mapping is an editorial emphasis, never evidence of money,
// generosity, marriage intentions, psychological maturity or behavior.
export function priorityAreas(preferences: Preferences): ResearchArea[] {
  const levels: PreferenceLevel[] = ["essential","preferred"];
  return [...new Set(levels.flatMap(level=>PRIORITIES.filter(p=>preferences[p]===level).flatMap(p=>PREFERENCE_AREAS[p])))];
}
interface NatalPoint { id: PointId; lon: number; house: number | null; roles: string[] }
export function natalEvidence(chart: Chart): NatalPoint[] {
  const timed = !!chart.houses;
  // Initial conservative policy: no uncertain degree-dependent Moon evidence.
  // Full-day interval support is a separate future improvement, not guessed.
  const ids = PLANETS.filter(id=>id!=="moon" || timed || chart.moonExact);
  const roles = new Map<BodyId,string[]>();
  function add(id: BodyId, role: string) { roles.set(id,[...(roles.get(id)??[]),role]); }
  for (const id of ["moon","venus","mercury","mars"] as const) {
    if (ids.includes(id)) add(ruler(chart.bodies[id].lon), POINT_NAMES[id]+" Dispositor");
  }
  if (chart.houses) for (const h of [1,2,4,5,7,8,10]) {
    const cusp = chart.houses.cusps[h-1];
    if (Number.isFinite(cusp)) add(ruler(cusp!), h===1?"Chart Ruler":"House "+h+" Ruler");
  }
  const p: NatalPoint[] = ids.filter(id=>Number.isFinite(chart.bodies[id].lon)).map(id=>({
    id, lon:norm360(chart.bodies[id].lon), house:chart.houses?houseOf(chart.bodies[id].lon,chart.houses.cusps):null, roles:roles.get(id)??[],
  }));
  if (chart.houses) {
    // The axis is represented once in the contact graph. Opposition to ASC
    // also describes conjunction with DSC, not a second independent factor.
    p.push({id:"asc",lon:norm360(chart.houses.asc),house:null,roles:["Ascendant–Descendant Axis"]});
    p.push({id:"mc",lon:norm360(chart.houses.mc),house:null,roles:["Midheaven–IC Axis"]});
  }
  return p;
}
const FUNCTION: Record<BodyId | "asc" | "dsc" | "mc",string> = {
  sun:"identity and self-expression", moon:"emotional responsiveness and reassurance",
  mercury:"communication and perception", venus:"affection and values", mars:"desire and initiative",
  jupiter:"encouragement and shared possibilities", saturn:"responsibility, limits and consistency",
  uranus:"independence and change", neptune:"imagination and sensitivity", pluto:"depth, authority and vulnerability",
  node:"developmental direction", asc:"self-presentation and partnership expectations",
  dsc:"partnership expectations", mc:"public direction and private foundations",
};
export interface Contact {
  natal: NatalPoint; candidate: CandidatePoint; aspect: AspectName; orb: number;
  geometry: "flowing" | "challenging" | "context-dependent";
  areas: ResearchArea[];
  userFunction: string; partnerFunction: string;
}
function ruleTarget(id: PointId): string {
  return id==="asc"||id==="dsc"?"axis":id;
}
function contactAreas(natal: NatalPoint, candidate: CandidatePoint, asp: AspectName, orb: number): ResearchArea[] {
  const n = ruleTarget(natal.id), c = ruleTarget(candidate);
  // DSC is the opposite end of ASC. Normalize the geometry before consulting
  // axis rules so an ASC/DSC pair cannot appear as two pieces of evidence.
  const normalized = candidate==="dsc" ? ({conjunction:"opposition",opposition:"conjunction",square:"square",trine:"sextile",sextile:"trine"} as const)[asp] : asp;
  const areas: ResearchArea[] = [];
  for (const rule of SETTINGS.contacts) {
    const matches = (rule.a===n && rule.b===c) || (rule.a===c && rule.b===n) ||
      (rule.a===c && rule.b==="ruler7" && natal.roles.includes("House 7 Ruler"));
    if (!matches || orb>Math.min(rule.maxOrb??Infinity,SETTINGS.orbs[normalized])) continue;
    const index = ASPECT_ORDER.indexOf(normalized);
    if (rule.pts[index]?.some(x=>x!==0)) areas.push(rule.area);
    if (rule.secondary?.pts[index]?.some(x=>x!==0)) areas.push(rule.secondary.area);
  }
  const pair = sortedPair(natal.id,candidate==="dsc"?"asc":candidate);
  if (RESEARCH_CONFIG.rules[pair]?.[normalized] && orb<=RESEARCH_CONFIG.orbs[normalized]) areas.push("boundaries");
  return [...new Set(areas)];
}
export interface Configuration {
  kind: "opposition-outlet" | "opposition-t-square";
  natal: [PointId,PointId];
  natalOrb: number;
  candidate: CandidatePoint;
  contacts: [Contact,Contact];
}
export interface PlacementEvaluation {
  kind: "illustrative-placement";
  candidate: CandidatePoint; longitude: number;
  contacts: Contact[]; configurations: Configuration[];
  constructive: Contact[]; challenging: Contact[]; contextDependent: Contact[];
  // No claim about the candidate's own natal needs from an isolated placement.
  reciprocalStatus: "planetary-functions-only";
  coverage: { birthTimeKnown:boolean; moonDegreeKnown:boolean };
}
export function evaluatePlacement(chart: Chart, candidate: CandidatePoint, longitude: number, config=SEARCH_SETTINGS): PlacementEvaluation {
  if (!Number.isFinite(longitude)) throw new RangeError("A finite longitude is required");
  const lon = norm360(longitude);
  const natal = natalEvidence(chart);
  const contacts: Contact[] = [];
  for (const p of natal) {
    const hit = aspectBetween(p.lon,lon,config.orbs);
    if (!hit) continue;
    contacts.push({natal:p,candidate,aspect:hit.name,orb:round(hit.orb),
      geometry:flowing(hit.name)?"flowing":hard(hit.name)?"challenging":"context-dependent",
      areas:contactAreas(p,candidate,hit.name,hit.orb),userFunction:FUNCTION[p.id],partnerFunction:FUNCTION[candidate]});
  }
  const configurations: Configuration[] = [];
  for (let i=0;i<contacts.length;i++) for(let j=i+1;j<contacts.length;j++) {
    const a=contacts[i]!, b=contacts[j]!;
    // Exclude purely generational opposition pairs from priority configurations.
    if (!PERSONAL.has(a.natal.id)&&!PERSONAL.has(b.natal.id)&&!a.natal.roles.length&&!b.natal.roles.length) continue;
    const natalAspect=aspectBetween(a.natal.lon,b.natal.lon,luminary(a.natal.id)||luminary(b.natal.id)?config.luminaryOrbs:config.natalOrbs);
    if(natalAspect?.name!=="opposition") continue;
    const outlet=(a.aspect==="trine"&&b.aspect==="sextile")||(a.aspect==="sextile"&&b.aspect==="trine");
    const tSquare=a.aspect==="square"&&b.aspect==="square";
    if(outlet||tSquare) configurations.push({kind:outlet?"opposition-outlet":"opposition-t-square",natal:[a.natal.id,b.natal.id],natalOrb:round(natalAspect.orb),candidate,contacts:[a,b]});
  }
  return {kind:"illustrative-placement",candidate,longitude:lon,contacts,configurations,
    constructive:contacts.filter(c=>c.geometry==="flowing"),challenging:contacts.filter(c=>c.geometry==="challenging"),
    contextDependent:contacts.filter(c=>c.geometry==="context-dependent"),
    reciprocalStatus:"planetary-functions-only",coverage:{birthTimeKnown:!!chart.houses,moonDegreeKnown:!!chart.houses||!!chart.moonExact}};
}
export interface DegreeBand {
  sign: string; firstSample: number; lastSample: number;
  step: number; sampleCount: number;
  representative: PlacementEvaluation;
  classification: "potential-outlet" | "configuration-tension" | "mixed-outlet-and-tension" | "flowing-contacts" | "challenging-contacts" | "mixed-contacts" | "context-dependent";
}
function classification(e: PlacementEvaluation): DegreeBand["classification"] {
  const outlet=e.configurations.some(c=>c.kind==="opposition-outlet");
  const tension=e.configurations.some(c=>c.kind==="opposition-t-square");
  if(outlet&&(tension||e.challenging.length)) return "mixed-outlet-and-tension";
  if(tension) return "configuration-tension";
  if(outlet) return "potential-outlet";
  if(e.constructive.length&&e.challenging.length) return "mixed-contacts";
  if(e.challenging.length) return "challenging-contacts";
  if(e.constructive.length) return "flowing-contacts";
  return "context-dependent";
}
function signature(e:PlacementEvaluation) {
  return e.contacts.map(c=>c.natal.id+":"+c.aspect+":"+c.areas.join(",")).sort().join("|")+"#"+
    e.configurations.map(c=>c.kind+":"+c.natal.join(",")).sort().join("|");
}
function totalOrb(e:PlacementEvaluation) {return e.contacts.reduce((n,c)=>n+c.orb,0);}
export function scanDegreeBands(chart: Chart, candidate: CandidatePoint, config=SEARCH_SETTINGS): DegreeBand[] {
  // Every sampled longitude is evaluated against the complete available
  // natal graph. Bands split at sign changes and changes in evidence.
  // Endpoints are samples, not exact continuous interval boundaries.
  if (![0.25,0.5,1].includes(config.step)) throw new RangeError("Unsupported scan step");
  const out:DegreeBand[]=[];
  let previous:DegreeBand|undefined;
  let previousSignature="";
  for(let lon=0;lon<360;lon+=config.step) {
    const e=evaluatePlacement(chart,candidate,lon,config);
    if(!e.contacts.length){previous=undefined;continue;}
    const sig=signature(e),sign=SIGNS[signIndex(lon)]!.name,degree=lon%30;
    if(previous&&previous.sign===sign&&previousSignature===sig&&previous.lastSample+config.step===degree) {
      previous.lastSample=degree; previous.sampleCount++;
      if(totalOrb(e)<totalOrb(previous.representative)) previous.representative=e;
    } else {
      previous={sign,firstSample:degree,lastSample:degree,step:config.step,sampleCount:1,representative:e,classification:classification(e)};
      out.push(previous);
    }
    previousSignature=sig;
  }
  return out;
}
