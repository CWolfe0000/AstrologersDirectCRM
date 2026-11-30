import { SETTINGS, type ByAspect, type ContactRule } from "./settings";

/**
 * TEST ONLY, not used by the app: each synastry contact gets ONE signed value on its primary card, chosen for the specific
 * planets and aspect, in the order conjunction, trine, sextile, opposition, square. It is not the old support plus the old
 * effort. The other expression of the contact is explained in the reading and is not scored. A positive value goes on the
 * card's first facet, or on the second where the old table put that card's support there (Communication ease).
 */
export const SIGNED: Record<string, { v: [number, number, number, number, number]; why: string }> = {
  "sun-sun": { v: [6, 5, 4, -2, -4], why: "Shared basic nature is the main thing; opposition polarises and square puts two wills at odds." },
  "sun-moon": { v: [8, 6, 5, 1, -3], why: "The classic pairing of will and need settles well; the opposition is more complementary than hostile, the square is not." },
  "sun-axis": { v: [5, 3, 3, 5, -3], why: "Character meeting the other's way of meeting life; the Descendant is the same contact as the Ascendant, counted once." },
  "moon-moon": { v: [8, 7, 5, -2, -4], why: "Shared emotional rhythm is the main thing; hard aspects mean different rhythms that need patience." },
  "moon-venus": { v: [7, 6, 5, 2, -2], why: "Care and affection are the subject. Hard aspects mean comfort offered in a form the other does not always recognise, so the main contribution is mildly negative, with the warmth still named in the reading." },
  "moon-uranus": { v: [-2, 2, 2, -5, -5], why: "Uranus unsettles the Moon's need for steadiness; flowing aspects let it feel like freedom." },
  "moon-neptune": { v: [2, 3, 2, -3, -3], why: "Empathy and merging are the main thing by conjunction; hard aspects blur what is real." },
  "moon-pluto": { v: [2, 3, 2, -4, -4], why: "Deep emotional pull by conjunction; hard aspects bring intensity and power struggles." },
  "moon-jupiter": { v: [4, 3, 2, 1, -1], why: "Generous reassurance; hard aspects only overreach." },
  "venus-venus": { v: [7, 6, 4, 1, -3], why: "Similar ways of giving and receiving affection; opposition differs but attracts; square misses each other's style." },
  "venus-sun": { v: [7, 5, 4, 1, -2], why: "Affection that warms the other's sense of self; hard aspects mismatch taste and ego." },
  "venus-mercury": { v: [4, 3, 3, -1, -2], why: "Affection put into words; hard aspects mean words and affection do not match." },
  "venus-jupiter": { v: [5, 4, 3, 1, 1], why: "Generosity and warmth; hard aspects are excess, which is still warm." },
  "venus-neptune": { v: [3, 3, 2, -1, -2], why: "Tenderness and romance; hard aspects idealise." },
  "venus-axis": { v: [5, 3, 3, 5, -2], why: "Affection meeting the other's presence; the Descendant is the same contact, counted once." },
  "mercury-mercury": { v: [7, 6, 4, 1, -3], why: "Ease of talk is the main thing; opposition sparks debate, square talks at cross purposes." },
  "mercury-moon": { v: [5, 4, 3, -3, -4], why: "Words and feelings meet easily by flowing aspects; hard aspects mean heart and mouth do not match." },
  "mercury-sun": { v: [5, 4, 3, -1, -3], why: "Understanding by flowing aspects; hard aspects mean the same words from different dictionaries." },
  "mercury-mars": { v: [4, 4, 3, -1, -3], why: "Mental stimulation is the main thing by conjunction (quick, sharp exchange); the pacing and tone friction is explained in the reading and not scored. Opposition and square are mostly sparring." },
  "mercury-jupiter": { v: [4, 3, 3, 1, -1], why: "Expansive talk; hard aspects exaggerate." },
  "mercury-saturn": { v: [-1, 3, 2, -4, -4], why: "Saturn restrains speech; flowing aspects give it structure." },
  "mercury-uranus": { v: [3, 4, 3, 1, -2], why: "Stimulating, original exchange; square is jarring." },
  "mercury-neptune": { v: [-1, 2, 2, -4, -4], why: "Vagueness and misreading are the main thing by conjunction and hard aspects." },
  "mercury-pluto": { v: [1, 3, 2, -2, -2], why: "Probing, intense conversation by conjunction." },
  "venus-mars": { v: [8, 6, 5, 5, 3], why: "Attraction is the main thing in every aspect; the differences in pacing from hard aspects are explained, not scored." },
  "venus-uranus": { v: [4, 3, 2, 2, 1], why: "Spark and novelty; hard aspects add instability." },
  "sun-mars": { v: [3, 4, 3, 1, -2], why: "Energy and drive; conjunction can also be abrasive, explained in the reading." },
  "moon-mars": { v: [1, 4, 3, -2, -3], why: "Flowing aspects excite; by conjunction and hard aspects the Moon is easily provoked." },
  "mars-mars": { v: [2, 4, 3, -2, -4], why: "Matched drive by flowing aspects; hard aspects compete." },
  "mars-axis": { v: [3, 2, 2, 3, -1], why: "Drive meeting presence; the Descendant is the same contact, counted once." },
  "venus-pluto": { v: [3, 3, 2, 1, 1], why: "Magnetic intensity in every aspect." },
  "mars-pluto": { v: [2, 3, 2, -1, -2], why: "Powerful drive; hard aspects turn it into force." },
  "saturn-moon": { v: [3, 7, 5, -3, -5], why: "Seriousness and steadiness by conjunction and flowing aspects. Opposition and square put pressure on the Moon's receiving person, so the main contribution is negative; the consistency Saturn brings is explained in the reading and not scored, and the same-target softening still applies." },
  "saturn-sun": { v: [4, 6, 5, -2, -4], why: "Structure and maturity for the Sun person; hard aspects feel like judgement." },
  "saturn-venus": { v: [3, 6, 5, -2, -4], why: "Affection that lasts when flowing; hard aspects feel withheld." },
  "saturn-axis": { v: [3, 4, 4, 3, -3], why: "Commitment meeting the other's presence; the Descendant is the same contact, counted once." },
  "saturn-ruler7": { v: [2, 3, 2, -1, -3], why: "Commitment meeting what the other wants in a partner." },
};

const FIRST = (r: ContactRule, i: number) => r.pts[i]![0] > 0 || (r.pts[i]![0] === 0 && r.pts[i]![1] <= 0);
export const SIGNED_CONTACTS: ContactRule[] = SETTINGS.contacts.map((r) => {
  const e = SIGNED[`${r.a}-${r.b}`];
  if (!e) throw new Error(`no signed value for ${r.a}-${r.b}`);
  const pts = e.v.map((v, i) => (v < 0 ? [0, v] : FIRST(r, i) ? [v, 0] : [0, v])) as unknown as ByAspect;
  // The signed rule has no second use: the same contact is not scored on another card.
  return { ...r, pts, secondary: undefined };
});
