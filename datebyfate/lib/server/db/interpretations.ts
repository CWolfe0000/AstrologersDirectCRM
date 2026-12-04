import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "./index";
import { CONTENT_SECTIONS, orientSynastry, synastryKey, type LibraryEntry, type InterpretationContent, type InterpretationSource } from "@/lib/reading/library/types";
import type { AspectName } from "@/lib/astro/zodiac";

export function validateEntry(row: typeof schema.interpretationLibrary.$inferSelect): LibraryEntry {
  const content = row.content as InterpretationContent;
  if (!content || CONTENT_SECTIONS.some(k => typeof content[k] !== "string" || !content[k].trim())) throw new Error("Incomplete interpretation content");
  if (!Array.isArray(row.themes) || !row.themes.every(t=>typeof t==="string") || !Array.isArray(row.sources) || !row.sources.length || !row.sources.every(s=>s && typeof s.author==="string" && typeof s.work==="string" && typeof s.location==="string" && typeof s.scope==="string")) throw new Error("Invalid interpretation metadata");
  return {...row, content, themes: row.themes as string[], sources: row.sources as InterpretationSource[]};
}

/** Member-facing retrieval cannot return draft or reviewed content.
 * No member details, names or birth data are required by the library.
 * The caller remains responsible for checking entitlement and valid chart geometry.
 */
export async function publishedSynastry(ownPlanet: string, otherPlanet: string, aspect: AspectName) {
  const key=synastryKey(ownPlanet,otherPlanet,aspect);
  const [row]=await db().select().from(schema.interpretationLibrary).where(and(eq(schema.interpretationLibrary.key,key),eq(schema.interpretationLibrary.status,"published"))).limit(1);
  return row ? orientSynastry(validateEntry(row),ownPlanet,otherPlanet) : null;
}
