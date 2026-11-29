/**
 * The reading library: one registry over every `Reading` (a core and its expressions) in the
 * text tables, so that the owner can edit any of them from the app.
 *
 * `set` changes the object the app actually reads: the entry in the exported table is mutated in
 * place, so `own.ts`, `composite.ts` and `couple.ts` see the new text through their existing
 * imports. The built-in text is copied when this module loads, so an override can be taken off
 * again (`reset`).
 *
 * Everything here is pure and synchronous. Loading the saved overrides from the database is done
 * in lib/server/overrides.ts.
 */

import { POINT_NAMES, SIGNS, ordinal } from "@/lib/astro/zodiac";
import {
  C_MARS_HOUSE, C_MARS_SIGN, C_MOON_HOUSE, C_MOON_SIGN, C_NODES_HOUSE, C_NODES_SIGN, C_OTHER_HOUSE, C_RISING_SIGN,
  C_SATURN_HOUSE, C_SUN_HOUSE, C_SUN_SIGN, C_VENUS_HOUSE, C_VENUS_SIGN,
} from "./composite-love";
import type { Reading } from "./context";
import { CHIRON_HOUSE, JUNO_HOUSE, JUNO_SIGN, VERTEX } from "./extra-points";
import { HOUSE_LOVE, MARS_LOVE, MOON_LOVE, RISING_LOVE, SUN_LOVE, VENUS_LOVE, type LoveHouse } from "./natal-love";
import { NODES_HOUSE_LOVE, NODES_SIGN_LOVE } from "./natal-nodes";
import { HOUSE_OVERLAY } from "./synastry";

export interface LibraryEntry {
  /** Stable id, used in the database and in the address of the editing page. */
  key: string;
  group: string;
  label: string;
  /** Which book the themes follow, or "Derived". */
  source: string;
  /** The text the app is using now. */
  get(): Reading;
  /** Replace the text the app uses. */
  set(r: Reading): void;
}

export interface OverrideRow { key: string; core: string; expressions: string[] }

const NATAL_SOURCE = "Skymates, Volume 1, Chs. 4–11 (The Forrests)";
const NATAL_NODES_SOURCE = "Derived (From The Forrests’ Method)";
const COMPOSITE_SOURCE = "Skymates, Volume Two, Chs. 5–16 (The Forrests)";
const OVERLAY_SOURCE = "Derived";
/** No book in the project's sources reads Chiron, Juno or the Vertex: see the header of extra-points.ts. */
const EXTRA_SOURCE = "Derived (No Book In Our Sources; Needs Editorial Review)";

const copy = (r: Reading): Reading => ({ core: r.core, expressions: [...r.expressions] });

const entries: LibraryEntry[] = [];
const byKey = new Map<string, LibraryEntry>();
const originals = new Map<string, Reading>();
const overridden = new Set<string>();

function add(key: string, group: string, label: string, source: string, target: Reading) {
  if (byKey.has(key)) throw new Error(`Reading library: duplicate key ${key}`);
  originals.set(key, copy(target));
  const e: LibraryEntry = {
    key, group, label, source,
    get: () => copy(target),
    set: (r) => {
      target.core = r.core;
      target.expressions = [...r.expressions];
    },
  };
  entries.push(e);
  byKey.set(key, e);
}

const signOf = (i: number) => SIGNS[i]!.name;
const opposite = (i: number) => SIGNS[(i + 6) % 12]!.name;
const oppositeHouse = (h: number) => ((h + 5) % 12) + 1;

function bySign(prefix: string, group: string, source: string, table: Reading[], label: (sign: string) => string) {
  table.forEach((r, i) => add(`${prefix}.sign.${i}`, group, label(signOf(i)), source, r));
}
function byHouse(prefix: string, group: string, source: string, table: Reading[], label: (house: string) => string) {
  table.forEach((r, i) => add(`${prefix}.house.${i + 1}`, group, label(ordinal(i + 1)), source, r));
}

/* ---------- Natal: 5 × 12 by sign, 5 houses × 12 planets ---------- */

bySign("natal.sun", "Natal: Sun By Sign", NATAL_SOURCE, SUN_LOVE, (s) => `Sun In ${s}`);
bySign("natal.moon", "Natal: Moon By Sign", NATAL_SOURCE, MOON_LOVE, (s) => `Moon In ${s}`);
bySign("natal.rising", "Natal: Rising Sign", NATAL_SOURCE, RISING_LOVE, (s) => `${s} Rising`);
bySign("natal.venus", "Natal: Venus By Sign", NATAL_SOURCE, VENUS_LOVE, (s) => `Venus In ${s}`);
bySign("natal.mars", "Natal: Mars By Sign", NATAL_SOURCE, MARS_LOVE, (s) => `Mars In ${s}`);

const HOUSE_PLANET_NAMES: Record<keyof (typeof HOUSE_LOVE)[LoveHouse]["planets"], string> = {
  sun: POINT_NAMES.sun, moon: POINT_NAMES.moon, mercury: POINT_NAMES.mercury, venus: POINT_NAMES.venus, mars: POINT_NAMES.mars,
  jupiter: POINT_NAMES.jupiter, saturn: POINT_NAMES.saturn, uranus: POINT_NAMES.uranus, neptune: POINT_NAMES.neptune, pluto: POINT_NAMES.pluto,
  node: "North Node", southnode: "South Node",
};
for (const house of [4, 5, 6, 7, 8] as LoveHouse[]) {
  for (const planet of Object.keys(HOUSE_PLANET_NAMES) as (keyof typeof HOUSE_PLANET_NAMES)[]) {
    add(`natal.house.${house}.${planet}`, `Natal: Planets In The ${ordinal(house)} House`, `${HOUSE_PLANET_NAMES[planet]} In The ${ordinal(house)} House`, NATAL_SOURCE, HOUSE_LOVE[house].planets[planet]);
  }
}

/* ---------- Natal nodes: 12 by sign, 12 by house (indexed by the South Node) ---------- */

NODES_SIGN_LOVE.forEach((r, i) => add(`natal.nodes.sign.${i}`, "Natal: Nodes By Sign", `South Node In ${signOf(i)} / North Node In ${opposite(i)}`, NATAL_NODES_SOURCE, r));
NODES_HOUSE_LOVE.forEach((r, i) => add(`natal.nodes.house.${i + 1}`, "Natal: Nodes By House", `South Node In The ${ordinal(i + 1)} House / North Node In The ${ordinal(oppositeHouse(i + 1))} House`, NATAL_NODES_SOURCE, r));

/* ---------- Chiron, Juno and the Vertex: 12 + 12 + 12 + 1, all derived ---------- */

byHouse("extra.chiron", "Natal: Chiron By House", EXTRA_SOURCE, CHIRON_HOUSE, (h) => `Chiron In The ${h} House`);
bySign("extra.juno", "Natal: Juno By Sign", EXTRA_SOURCE, JUNO_SIGN, (s) => `Juno In ${s}`);
byHouse("extra.juno", "Natal: Juno By House", EXTRA_SOURCE, JUNO_HOUSE, (h) => `Juno In The ${h} House`);
add("extra.vertex", "Natal: The Vertex", "The Vertex", EXTRA_SOURCE, VERTEX);

/* ---------- Composite ---------- */

bySign("composite.sun", "Composite: Sun By Sign", COMPOSITE_SOURCE, C_SUN_SIGN, (s) => `Composite Sun In ${s}`);
byHouse("composite.sun", "Composite: Sun By House", COMPOSITE_SOURCE, C_SUN_HOUSE, (h) => `Composite Sun In The ${h} House`);
bySign("composite.moon", "Composite: Moon By Sign", COMPOSITE_SOURCE, C_MOON_SIGN, (s) => `Composite Moon In ${s}`);
byHouse("composite.moon", "Composite: Moon By House", COMPOSITE_SOURCE, C_MOON_HOUSE, (h) => `Composite Moon In The ${h} House`);
bySign("composite.rising", "Composite: Rising Sign", COMPOSITE_SOURCE, C_RISING_SIGN, (s) => `Composite ${s} Rising`);
bySign("composite.venus", "Composite: Venus By Sign", COMPOSITE_SOURCE, C_VENUS_SIGN, (s) => `Composite Venus In ${s}`);
byHouse("composite.venus", "Composite: Venus By House", COMPOSITE_SOURCE, C_VENUS_HOUSE, (h) => `Composite Venus In The ${h} House`);
bySign("composite.mars", "Composite: Mars By Sign", COMPOSITE_SOURCE, C_MARS_SIGN, (s) => `Composite Mars In ${s}`);
byHouse("composite.mars", "Composite: Mars By House", COMPOSITE_SOURCE, C_MARS_HOUSE, (h) => `Composite Mars In The ${h} House`);
byHouse("composite.saturn", "Composite: Saturn By House", COMPOSITE_SOURCE, C_SATURN_HOUSE, (h) => `Composite Saturn In The ${h} House`);
for (const planet of ["mercury", "jupiter", "uranus", "neptune", "pluto"] as const) {
  byHouse(`composite.other.${planet}`, `Composite: ${POINT_NAMES[planet]} By House`, COMPOSITE_SOURCE, C_OTHER_HOUSE[planet], (h) => `Composite ${POINT_NAMES[planet]} In The ${h} House`);
}
C_NODES_SIGN.forEach((r, i) => add(`composite.nodes.sign.${i}`, "Composite: Nodes By Sign", `Composite South Node In ${signOf(i)} / North Node In ${opposite(i)}`, COMPOSITE_SOURCE, r));
C_NODES_HOUSE.forEach((r, i) => add(`composite.nodes.house.${i + 1}`, "Composite: Nodes By House", `Composite South Node In The ${ordinal(i + 1)} House / North Node In The ${ordinal(oppositeHouse(i + 1))} House`, COMPOSITE_SOURCE, r));

/* ---------- Synastry: one person's planets in the other's houses ---------- */

HOUSE_OVERLAY.forEach((r, i) => add(`synastry.overlay.${i + 1}`, "Synastry: House Overlays", `Their Planets In Your ${ordinal(i + 1)} House`, OVERLAY_SOURCE, r));

/* ---------- Reading and changing the library ---------- */

export const allEntries = (): readonly LibraryEntry[] => entries;
export const entry = (key: string): LibraryEntry | undefined => byKey.get(key);
/** The groups, in the order the library lists them. */
export const allGroups = (): string[] => [...new Set(entries.map((e) => e.group))];

/** The built-in text of an entry, whatever is overriding it now. */
export function original(key: string): Reading | undefined {
  const o = originals.get(key);
  return o && copy(o);
}

/** Whether an entry currently shows edited text put there by `applyOverrides`. */
export const isOverridden = (key: string) => overridden.has(key);

/** Put the built-in text back. Returns false for a key that is not in the library. */
export function reset(key: string): boolean {
  const e = byKey.get(key);
  const o = originals.get(key);
  if (!e || !o) return false;
  e.set(o);
  overridden.delete(key);
  return true;
}

/**
 * Apply a full set of saved overrides: each row replaces its entry's text, and every entry that
 * was overridden before and is not in this set goes back to its built-in text. Rows with a key the
 * library does not know, or without usable text, are ignored. Returns the keys applied.
 */
export function applyOverrides(rows: readonly OverrideRow[]): string[] {
  const applied = new Set<string>();
  for (const row of rows) {
    const e = byKey.get(row.key);
    if (!e || typeof row.core !== "string" || !Array.isArray(row.expressions) || row.expressions.some((x) => typeof x !== "string")) continue;
    e.set({ core: row.core, expressions: row.expressions });
    applied.add(row.key);
  }
  for (const key of [...overridden]) if (!applied.has(key)) reset(key);
  for (const key of applied) overridden.add(key);
  return [...applied];
}

/* ---------- Validation, shared by the editing form and the server action ---------- */

export const LIMITS = { coreMin: 20, coreMax: 900, expressionMin: 20, expressionMax: 400, expressionsMin: 3, expressionsMax: 4 } as const;

/** Trim what was typed. */
export const tidy = (r: Reading): Reading => ({ core: r.core.trim(), expressions: r.expressions.map((x) => x.trim()) });

/** What is wrong with an edited reading, as one sentence, or null when it can be saved. */
export function readingProblem(input: Reading): string | null {
  const r = tidy(input);
  if (r.core.length < LIMITS.coreMin) return `The core needs at least ${LIMITS.coreMin} characters.`;
  if (r.core.length > LIMITS.coreMax) return `The core can be at most ${LIMITS.coreMax} characters. It is ${r.core.length}.`;
  if (r.expressions.length < LIMITS.expressionsMin || r.expressions.length > LIMITS.expressionsMax) return "A reading has three or four expressions.";
  for (const [i, x] of r.expressions.entries()) {
    const n = i + 1;
    if (x.length < LIMITS.expressionMin) return `Expression ${n} needs at least ${LIMITS.expressionMin} characters.`;
    if (x.length > LIMITS.expressionMax) return `Expression ${n} can be at most ${LIMITS.expressionMax} characters. It is ${x.length}.`;
    if (!x.endsWith(".")) return `Expression ${n} must end with a full stop.`;
  }
  if (new Set(r.expressions).size !== r.expressions.length) return "Two expressions are the same. Each one should be a different form.";
  return null;
}

/** The first sentence of a text, for lists. */
export function firstSentence(text: string): string {
  const m = /^.*?[.!?](?=\s|$)/.exec(text);
  return m ? m[0] : text;
}
