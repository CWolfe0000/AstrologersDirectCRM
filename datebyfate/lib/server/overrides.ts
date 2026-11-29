import "server-only";
import { eq } from "drizzle-orm";
import type { Reading } from "@/lib/reading/context";
import { applyOverrides, entry } from "@/lib/reading/library";
import { db, schema } from "./db";
import { env } from "./env";

/**
 * The owner's edits to the reading library, kept in the `reading_overrides` table and applied over
 * the built-in text (see lib/reading/library.ts).
 *
 * The table is read at most once every 30 seconds per server process; a save or a restore in this
 * process is applied at once. Other server processes pick a change up within 30 seconds.
 */

export interface OverrideMeta { updatedBy: string; updatedAt: Date }

const TTL = 30_000;
let loadedAt = 0;
let inflight: Promise<void> | null = null;
let meta = new Map<string, OverrideMeta>();

/** Whether this member may edit the reading library (ADMIN_EMAILS). */
export function isAdmin(user: { email: string } | null | undefined): boolean {
  return !!user && env.adminEmails.includes(user.email.trim().toLowerCase());
}

function parseExpressions(json: string): string[] | null {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : null;
  } catch {
    return null;
  }
}

/** Read every saved override and apply the set. Throws when the database cannot be read. */
export async function refreshOverrides(): Promise<Map<string, OverrideMeta>> {
  const rows = await db().select().from(schema.readingOverrides);
  const usable = rows.flatMap((r) => {
    const expressions = parseExpressions(r.expressions);
    if (!expressions) console.error(`[overrides] Ignoring ${r.key}: its expressions are not a list of strings.`);
    return expressions ? [{ key: r.key, core: r.core, expressions, updatedBy: r.updatedBy, updatedAt: r.updatedAt }] : [];
  });
  const applied = new Set(applyOverrides(usable));
  meta = new Map(usable.filter((r) => applied.has(r.key)).map((r) => [r.key, { updatedBy: r.updatedBy, updatedAt: r.updatedAt }]));
  loadedAt = Date.now();
  return meta;
}

/**
 * Make sure the saved overrides are applied before any reading is built. Never throws: when the
 * database cannot be read, the error is logged and the text already in memory is used (the built-in
 * text, if nothing has been loaded yet). The next attempt is made after the same 30 seconds.
 */
export async function ensureOverrides(): Promise<void> {
  if (Date.now() - loadedAt < TTL) return;
  inflight ??= refreshOverrides()
    .then(() => undefined)
    .catch((err) => {
      loadedAt = Date.now();
      console.error("[overrides] Could not load the reading overrides; using the text already in memory.", err);
    })
    .finally(() => {
      inflight = null;
    });
  await inflight;
}

/** Who last edited each overridden entry, and when (as of the last load). */
export const overrideMeta = (): ReadonlyMap<string, OverrideMeta> => meta;

/** Save edited text for one entry and apply it at once in this process. */
export async function saveOverride(key: string, reading: Reading, by: string): Promise<void> {
  if (!entry(key)) throw new Error(`Unknown reading key ${key}`);
  const values = { core: reading.core, expressions: JSON.stringify(reading.expressions), updatedBy: by, updatedAt: new Date() };
  await db().insert(schema.readingOverrides).values({ key, ...values }).onConflictDoUpdate({ target: schema.readingOverrides.key, set: values });
  await refreshOverrides();
}

/** Take an entry's override off, so the built-in text shows again. */
export async function removeOverride(key: string): Promise<void> {
  await db().delete(schema.readingOverrides).where(eq(schema.readingOverrides.key, key));
  await refreshOverrides();
}
