import { SETTINGS, type ByAspect, type ContactRule } from "./settings";

/**
 * TEST ONLY, not used by the app: heavier support weights at exactness for contacts among the Sun, Moon, Venus and Ascendant.
 * Only the first (support) facet of the conjunction, trine and sextile changes; the opposition to the axis equals its conjunction
 * (the Descendant is the same contact, counted once). Orbs, the orb taper, effort values and every other contact are untouched.
 */
type Three = [number, number, number];
const SUPPORT: Record<string, Three> = {
  "sun-sun": [10, 8, 5],
  "sun-moon": [10, 9, 6],
  "moon-venus": [10, 9, 6],
  "moon-moon": [10, 9, 6],
  "venus-sun": [9, 8, 5],
  "sun-axis": [9, 7, 5],
  "moon-axis": [9, 8, 5],
  "venus-venus": [9, 8, 6],
  "venus-axis": [8, 7, 5],
  "axis-axis": [8, 7, 5],
};
const withSupport = (pts: ByAspect, [c, t, s]: Three, axis: boolean): ByAspect => {
  const next = pts.map((p) => [...p]) as unknown as number[][];
  next[0]![0] = c; next[1]![0] = t; next[2]![0] = s;
  if (axis) next[3]![0] = c;
  return next as unknown as ByAspect;
};
export const PROPOSED_CONTACTS: ContactRule[] = [
  ...SETTINGS.contacts.map((r) => {
    const k = `${r.a}-${r.b}`;
    return SUPPORT[k] ? { ...r, pts: withSupport(r.pts, SUPPORT[k]!, r.b === "axis") } : r;
  }),
  // Not in the current table: the Moon and the Ascendant, and the two Ascendants.
  { a: "moon", b: "axis", area: "emotional", maxOrb: 4, pts: withSupport([[0, 0], [0, 0], [0, 0], [0, 0], [0, -2]] as unknown as ByAspect, SUPPORT["moon-axis"]!, true) },
  { a: "axis", b: "axis", area: "identity", maxOrb: 4, pts: withSupport([[0, 0], [0, 0], [0, 0], [0, 0], [0, -2]] as unknown as ByAspect, SUPPORT["axis-axis"]!, true) },
];
