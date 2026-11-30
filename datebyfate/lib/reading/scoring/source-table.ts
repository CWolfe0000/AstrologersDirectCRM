import { SETTINGS, type ByAspect, type ContactRule } from "./settings";

/**
 * TEST ONLY, not used by the app: the source-guided signed table from the owner's synastry scoring proposal.
 * One signed value per contact (conjunction, trine, sextile, opposition, square), at exactness before the orb weight,
 * one primary card, no second uses. The values are proposed DateByFate choices informed by the sources; they are not read from a book.
 */
export const SOURCE_TABLE: Record<string, [number, number, number, number, number]> = {
  "sun-sun": [8, 6, 4, 2, -5], "sun-moon": [8, 7, 5, 2, -5], "sun-axis": [7, 5, 4, 8, -4],
  "moon-moon": [8, 7, 5, 2, -6], "moon-venus": [7, 6, 5, 1, 1], "moon-uranus": [-2, 3, 2, -5, -5], "moon-neptune": [2, 4, 2, -5, -5], "moon-pluto": [-2, 4, 3, -5, -5], "moon-jupiter": [5, 5, 3, 1, -2],
  "venus-venus": [7, 6, 5, 2, -4], "venus-sun": [7, 6, 4, 1, -3], "venus-mercury": [5, 4, 3, -2, -3], "venus-jupiter": [6, 5, 4, 2, 1], "venus-neptune": [4, 4, 3, -4, -5], "venus-axis": [6, 4, 3, 7, -2],
  "mercury-mercury": [7, 7, 5, -3, -5], "mercury-moon": [6, 6, 4, -3, -5], "mercury-sun": [5, 5, 3, -2, -4], "mercury-mars": [5, 4, 3, -3, -4], "mercury-jupiter": [5, 5, 3, 1, -2], "mercury-saturn": [-2, 4, 3, -4, -5], "mercury-uranus": [4, 5, 3, 1, -3], "mercury-neptune": [2, 3, 2, -4, -5], "mercury-pluto": [2, 4, 3, -4, -5],
  "venus-mars": [8, 7, 5, 4, 3], "venus-uranus": [4, 4, 3, 2, 1], "sun-mars": [4, 5, 3, 2, -3], "moon-mars": [-1, 4, 3, -3, -4], "mars-mars": [-2, 5, 3, -3, -5], "mars-axis": [5, 3, 2, 5, -2], "venus-pluto": [3, 4, 2, 2, -2], "mars-pluto": [2, 4, 2, -2, -4],
  "saturn-moon": [2, 6, 4, 0, -3], "saturn-sun": [3, 6, 4, -2, -4], "saturn-venus": [3, 6, 4, -3, -4], "saturn-axis": [3, 5, 3, 5, -4], "saturn-ruler7": [3, 5, 3, -2, -4],
};
/** The two rows the document marks †: not in the running settings, enabled as a separate test. */
export const ANGLE_ROWS: Record<string, [number, number, number, number, number]> = {
  "moon-axis": [7, 5, 4, 8, -4],
  "axis-axis": [4, 5, 3, 3, -4],
};
const first = (r: ContactRule, i: number) => r.pts[i]![0] > 0 || (r.pts[i]![0] === 0 && r.pts[i]![1] <= 0);
const toPts = (v: number[], r?: ContactRule) => v.map((x, i) => (x < 0 ? [0, x] : r && !first(r, i) ? [0, x] : [x, 0])) as unknown as ByAspect;
export const SOURCE_CONTACTS: ContactRule[] = SETTINGS.contacts.map((r) => {
  const v = SOURCE_TABLE[`${r.a}-${r.b}`];
  if (!v) throw new Error(`no source row for ${r.a}-${r.b}`);
  const pts = toPts(v, r) as unknown as number[][];
  // The Saturn–Moon opposition and square are +2, or +4 with independent support, by the rule, which the engine applies afterwards (opts.saturnMoon); the original entry stays so the contact exists for that rule to read.
  if (r.a === "saturn" && r.b === "moon") { pts[3] = [...r.pts[3]!]; pts[4] = [...r.pts[4]!]; }
  return { ...r, pts: pts as unknown as ByAspect, secondary: undefined };
});
export const SOURCE_CONTACTS_WITH_ANGLES: ContactRule[] = [
  ...SOURCE_CONTACTS,
  { a: "moon", b: "axis", area: "emotional", maxOrb: 4, pts: toPts(ANGLE_ROWS["moon-axis"]!) },
  { a: "axis", b: "axis", area: "identity", maxOrb: 4, pts: toPts(ANGLE_ROWS["axis-axis"]!) },
];
