import { SETTINGS, type ByAspect, type ContactRule } from "./settings";

/** TEST ONLY, not used by the app: Venus–Mars graded on Love Language (no second use on Chemistry), and the Mercury–Mars conjunction without its −3. */
export const VENUS_MARS_ON_LOVE: ContactRule[] = SETTINGS.contacts.map((r) => (r.a === "venus" && r.b === "mars" ? { ...r, area: "love", secondary: undefined } : r));
export const MERCURY_MARS_NO_CONJUNCTION_EFFORT: ContactRule[] = SETTINGS.contacts.map((r) => {
  if (!(r.a === "mercury" && r.b === "mars")) return r;
  const pts = r.pts.map((p) => [...p]) as unknown as number[][];
  pts[0] = [5, 0];
  return { ...r, pts: pts as unknown as ByAspect };
});
export const BOTH: ContactRule[] = MERCURY_MARS_NO_CONJUNCTION_EFFORT.map((r) => (r.a === "venus" && r.b === "mars" ? { ...r, area: "love", secondary: undefined } : r));
