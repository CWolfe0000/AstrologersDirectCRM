import type { AspectName } from "@/lib/astro/zodiac";

export interface InterpretationContent {
  summary: string;
  relationshipDynamic: string;
  planetAExperience: string;
  planetBExperience: string;
  attraction: string;
  challenges: string;
  constructiveExpression: string;
  defensiveExpression: string;
  growthOpportunity: string;
}
export interface InterpretationSource {
  author: string;
  work: string;
  location: string;
  scope: string;
}
export interface LibraryEntry {
  key: string;
  technique: string;
  planetA: string;
  planetB: string;
  aspect: string;
  title: string;
  content: InterpretationContent;
  themes: string[];
  sources: InterpretationSource[];
  version: number;
  status: "draft" | "reviewed" | "published";
}
export const CONTENT_SECTIONS = ["summary","relationshipDynamic","planetAExperience","planetBExperience","attraction","challenges","constructiveExpression","defensiveExpression","growthOpportunity"] as const;

/** Symmetric geometry, directional ownership. Predictive techniques need their own ordered keys. */
export function synastryKey(ownPlanet: string, otherPlanet: string, aspect: AspectName): string {
  return "synastry."+[ownPlanet.toLowerCase(),otherPlanet.toLowerCase()].sort().join("-")+"."+aspect;
}
/** Both stored perspectives address the reader of that perspective in the second person.
 * Do not silently present the other person's text as an assertion of their actual feelings.
 */
export function orientSynastry(entry: LibraryEntry, ownPlanet: string, otherPlanet: string) {
  const own=ownPlanet.toLowerCase(), other=otherPlanet.toLowerCase();
  if(entry.technique!=="synastry" || entry.key!==synastryKey(own,other,entry.aspect as AspectName)) throw new Error("Interpretation configuration mismatch");
  const forward=own===entry.planetA&&other===entry.planetB;
  const reverse=own===entry.planetB&&other===entry.planetA;
  if(!forward&&!reverse) throw new Error("Interpretation endpoint mismatch");
  return {
    ...entry,
    sharedPlanetaryFunction: own === other,
    yourPlanet: own,
    theirPlanet: other,
    yourExperience: entry.content[forward?"planetAExperience":"planetBExperience"],
    theirExperience: entry.content[forward?"planetBExperience":"planetAExperience"],
    theirPerspectiveVoice: "second-person" as const,
  };
}
