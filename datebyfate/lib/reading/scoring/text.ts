import type { Element } from "@/lib/astro/zodiac";
import type { AreaId } from "./settings";

/**
 * The plain-language wording of the compatibility scores: what each card measures, and what each
 * contact adds and asks for. Written for DateByFate; the organisation (each person's needs first,
 * the closest contacts between the charts next, the elements compared planet by planet as
 * description) follows Stephen Arroyo's outline of chart comparison.
 */

export const AREA_ABOUT: Record<AreaId, string> = {
  identity: "The Sun and Moon of each of you against the other’s, and the Sun on the relationship axis: whether each of you can be yourself in the other’s company.",
  emotional: "The Moon: whether each of you recognises what the other needs in order to feel safe, and, as a separate question, how those needs are handled under pressure.",
  love: "Venus: how each of you gives affection, and what each of you counts as affection when it is received.",
  intellectual: "Mercury: how the two of you talk things through and follow through on what you agree. That is a different question from how emotionally understood each of you feels, so it has its own card. Stimulation and conversational ease are shown separately.",
  physical: "Mars and Venus: attraction, pursuit and pace. Attraction and physical ease are shown separately, because one contact can add spark and a difference in pacing at once.",
  lasting: "Saturn on the other person’s Sun, Moon, Venus or relationship axis: follow-through, shared responsibility and commitments that are built and kept, and the effort the same contacts ask for. Support and effort are shown separately, even where they partly offset.",
};

/** What a contact adds, and what it asks for, keyed by the two points of its rule. Each completes "Adds …" and "Asks for effort: …". */
export const CONTACT_TEXT: Record<string, { plus: string; minus: string }> = {
  "sun-sun": { plus: "each of you recognises the other’s basic nature", minus: "two centres of gravity that pull in different directions" },
  "sun-moon": { plus: "one person’s character is what settles the other", minus: "what one of you is aiming for unsettles what the other needs in order to feel secure" },
  "moon-axis": { plus: "one person’s feelings and needs meet the other’s way of meeting the world, and are met with ease", minus: "one person’s moods cut across the other’s manner" },
  "axis-axis": { plus: "the two ways of meeting people and starting out sit comfortably together", minus: "the two ways of meeting people pull against each other" },
  "sun-axis": { plus: "one person’s character meets the other’s way of approaching life and partnership directly", minus: "one person’s direction cuts across the other’s way of meeting people" },
  "moon-moon": { plus: "a shared emotional rhythm, in which each of you recognises what the other needs", minus: "needs that arrive at different times and in different forms" },
  "moon-venus": { plus: "care given in a form the other takes as affection", minus: "comfort and affection offered in forms that do not quite match" },
  "moon-uranus": { plus: "room to feel without being crowded", minus: "closeness that comes and goes, which the Moon person can feel as uncertainty" },
  "moon-neptune": { plus: "tenderness and an unspoken sensitivity to each other’s moods", minus: "uncertainty about what is actually being offered, felt most by the Moon person" },
  "moon-jupiter": { plus: "reassurance and generosity around feelings, felt most by the Moon person", minus: "overreach, where comfort or optimism runs ahead of what is followed through, felt most by the Moon person" },
  "moon-pluto": { plus: "emotional depth and loyalty", minus: "feelings that run intense, where trust and privacy need care" },
  "moon-mars": { plus: "desire that answers feeling, and feeling that is met with energy", minus: "quick reactions when feelings are stirred" },
  "venus-venus": { plus: "the same idea of what affection looks like", minus: "different tastes in how affection is shown" },
  "venus-sun": { plus: "one person’s affection goes straight to who the other is", minus: "liking and being liked take some adjusting" },
  "venus-mercury": { plus: "affection that is easily put into words", minus: "words and affection that miss each other at times" },
  "venus-jupiter": { plus: "generosity and encouragement in love", minus: "promising or indulging more than can be kept up" },
  "venus-neptune": { plus: "tenderness and a gentle, romantic sensitivity to each other", minus: "idealization, where the picture of the person runs ahead of the person and has to be checked against how things are" },
  "venus-axis": { plus: "one person’s way of loving is what the other looks for in a partner", minus: "one person’s way of loving sits across the other’s approach to partnership" },
  "mercury-mercury": { plus: "thinking and talking in step", minus: "different speeds and styles of thinking, so points have to be restated" },
  "mercury-moon": { plus: "what one of you feels, the other can put into words", minus: "explanations offered where comfort was wanted" },
  "mercury-sun": { plus: "one person’s thinking takes up what matters to the other", minus: "talking past what matters to the other" },
  "mercury-mars": { plus: "quick, energetic exchange and high mental stimulation", minus: "more effort with pacing and tone, because words can land harder than they were meant" },
  "mercury-jupiter": { plus: "ideas that are enlarged and encouraged", minus: "talk that runs ahead of the detail and of what gets done" },
  "mercury-saturn": { plus: "focus, and talk that ends in decisions that are kept", minus: "one of you can feel corrected or slowed down" },
  "mercury-uranus": { plus: "sudden insight and a lively, unpredictable exchange", minus: "abrupt changes of subject or plan, which take patience" },
  "mercury-neptune": { plus: "imagination and intuitive understanding", minus: "vagueness about what was actually said or agreed" },
  "mercury-pluto": { plus: "conversations that go deep", minus: "pressure to answer or to disclose, where what is left unsaid matters" },
  "venus-mars": { plus: "direct attraction, in which one of you pursues what the other is drawn to", minus: "a difference in pacing between pursuit and response" },
  "sun-mars": { plus: "energy and desire directed at who the other is", minus: "two wills that compete" },
  "mars-mars": { plus: "matched drive and stamina", minus: "two drives that push at different speeds or in different directions" },
  "mars-axis": { plus: "one person’s drive meets the other directly, in person and in partnership", minus: "pushing against the other’s way of approaching things" },
  "venus-uranus": { plus: "spark, novelty and a sense of freshness in attraction", minus: "differences in pacing, where closeness and independence run at different speeds" },
  "venus-pluto": { plus: "intensity and a strong pull", minus: "intensity that needs care around trust and who sets the pace" },
  "mars-pluto": { plus: "intensity and a strong pull", minus: "intensity that needs care around trust and who sets the pace" },
  "saturn-moon": { plus: "follow-through, consistency and shared responsibility around emotional needs", minus: "emotional effort, because the Moon person can feel measured or be left waiting for reassurance" },
  "saturn-sun": { plus: "commitment that is taken seriously and built on", minus: "one of you can feel judged or held back by the other’s caution" },
  "saturn-venus": { plus: "affection backed by commitments that are kept", minus: "affection under pressure, where warmth can feel tested or delayed" },
  "saturn-axis": { plus: "a structural tie to the partnership itself, in which commitments are defined and kept", minus: "partnership that can feel like duty or restriction at times" },
  "saturn-ruler7": { plus: "seriousness lent to the other person’s approach to partnership", minus: "the planet that steers the other person’s partnerships meets caution or delay" },
};

/**
 * A sentence of context added to the card note of a contact that is read by its kind of aspect:
 * `soft` for a conjunction, trine or sextile, `hard` for a square or opposition. Keyed like CONTACT_TEXT.
 */
export const CONTACT_NOTE: Record<string, { soft: string; hard: string }> = {
  "moon-jupiter": {
    soft: "Read in context: Jupiter enlarges and encourages what the Moon person feels, so this contact leans toward reassurance. It is counted at a modest size, in proportion to its orb.",
    hard: "Read in context: by square or opposition Jupiter enlarges what the Moon person feels past what is needed, so this contact leans toward overreach, where comfort or optimism runs ahead of what is followed through. It is a tendency, counted at a modest size in proportion to its orb.",
  },
  "venus-uranus": {
    soft: "Read in context: Uranus brings novelty and surprise to what the Venus person finds attractive, so this contact leans toward spark. It is counted at a modest size, in proportion to its orb.",
    hard: "Read in context: by square or opposition Uranus pulls toward independence just where Venus looks for closeness, so this contact leans toward differences in pacing, with closeness and freedom running at different speeds. It is a tendency, counted at a modest size in proportion to its orb.",
  },
  "venus-neptune": {
    soft: "Read in context: Neptune softens what the Venus person gives and receives, so this contact leans toward tenderness. It is counted at a modest size, in proportion to its orb.",
    hard: "Read in context: by square or opposition Neptune can blur the line between a person and the picture of them, so this contact leans toward idealization, where what is felt has to be checked against how things are. It is a tendency, counted at a modest size in proportion to its orb.",
  },
};

/** The same contact where it is counted a second time, on another card, for what it measures there. Keyed "<rule>|<card>". */
export const SECONDARY_TEXT: Record<string, { plus: string; minus: string }> = {
  "moon-moon|identity": { plus: "emotional familiarity, which makes it easier to be yourselves together", minus: "different emotional rhythms, which take some of the ease out of ordinary company" },
  "moon-venus|love": { plus: "affection that also comforts", minus: "affection and comfort that do not quite match" },
  "venus-axis|physical": { plus: "one person’s charm lands in the other’s field of attraction", minus: "attraction that sits across the other’s approach" },
  "venus-mars|love": { plus: "pursuit that is received as affection", minus: "a difference in pace between pursuing and being courted" },
  "moon-mars|emotional": { plus: "feelings met with energy and directness", minus: "quick reactions when feelings are stirred, felt most by the Moon person" },
  "saturn-moon|emotional": { plus: "steadiness when feelings run high", minus: "the Moon person can feel measured or kept at a distance when upset" },
  "saturn-venus|love": { plus: "affection that is taken seriously", minus: "affection that can feel earned or tested" },
};

/** What a composite aspect adds and asks for, keyed by its two planets. */
export const COMPOSITE_TEXT: Record<string, { plus: string; minus: string }> = {
  "sun-moon": { plus: "the relationship itself is at ease with what it needs", minus: "a tension at the root of the relationship that has to be aired" },
  "moon-venus": { plus: "affection that is openly shown between you", minus: "some emotional ups and downs around affection" },
  "moon-mars": { plus: "feelings that are acted on and given an outlet", minus: "touchiness and quick anger as a pair" },
  "moon-uranus": { plus: "openness and room as a pair", minus: "closeness that runs on and off" },
  "sun-venus": { plus: "liking each other is central to the relationship", minus: "affection that takes some adjusting" },
  "venus-jupiter": { plus: "generosity and enjoyment as a pair", minus: "a tendency to overdo or overpromise together" },
  "sun-mercury": { plus: "the relationship talks easily about itself", minus: "" },
  "mercury-mars": { plus: "lively, direct exchange as a pair", minus: "arguments that start quickly" },
  "mercury-saturn": { plus: "careful talk and decisions that are kept", minus: "talk that turns critical or heavy" },
  "venus-mars": { plus: "attraction that belongs to the relationship itself", minus: "affection and desire that pull at different speeds" },
  "sun-mars": { plus: "energy and momentum as a pair", minus: "competing as a pair" },
  "venus-saturn": { plus: "the capacity to establish commitments and keep them", minus: "affection under pressure, where warmth is shown with reserve or has to wait" },
  "sun-saturn": { plus: "durability and seriousness about the relationship", minus: "the relationship can feel confining or heavy" },
  "moon-saturn": { plus: "emotional steadiness as a pair", minus: "reserve where warmth is wanted" },
};

/** How a sentence names one of the two people: the member ("you") or the other person by name. */
export interface Voice {
  /** "you" / "Sam", as subject and as object. */
  subj: string;
  /** "your" / "Sam’s" */
  poss: string;
  /** The verb form that goes with the subject: "feel" / "feels". */
  s: (verb: string) => string;
  are: string;
}

/** What a house overlay means for the house owner (`h`), who experiences it; `g` owns the planet. Keyed "<planet>-<house>". */
export const OVERLAY_TEXT: Record<string, (h: Voice, g: Voice) => string> = {
  "sun-1": (h, g) => `${h.subj} ${h.s("feel")} seen and energised in ${g.poss} company`,
  "sun-7": (h, g) => `${h.subj} ${h.s("meet")} ${g.subj} as a partner, not a passing acquaintance`,
  "moon-4": (h, g) => `${h.subj} ${h.s("feel")} at home with ${g.subj}`,
  "moon-7": (h, g) => `${h.subj} ${h.s("feel")} looked after by ${g.subj} in partnership`,
  "venus-5": (h, g) => `${h.subj} ${h.s("experience")} ${g.poss} affection as courtship, romance and play`,
  "venus-7": (h, g) => `${h.subj} ${h.s("experience")} ${g.poss} affection as partnership`,
  "venus-11": (h, g) => `${h.subj} ${h.s("experience")} ${g.poss} affection as friendship first`,
  "saturn-5": (h, g) => `romance and play with ${g.subj} can carry a weight of expectation for ${h.subj}`,
  "mercury-3": (h, g) => `everyday talk with ${g.subj} comes easily to ${h.subj}`,
  "mercury-9": (h, g) => `${h.subj} ${h.are} drawn into bigger ideas and plans by ${g.subj}`,
  "mars-1": (h, g) => `${h.subj} ${h.are} physically stirred and pushed into action by ${g.subj}`,
  "mars-5": (h, g) => `${h.subj} ${h.s("experience")} ${g.poss} desire as play and pursuit`,
  "mars-8": (h, g) => `${h.subj} ${h.s("experience")} ${g.poss} desire as intense and private`,
  "venus-8": (h, g) => `${h.subj} ${h.s("experience")} ${g.poss} affection as close and private`,
  "saturn-7": (h, g) => `${h.subj} ${h.s("experience")} the relationship with ${g.subj} as a serious commitment`,
  "saturn-4": (h, g) => `${h.subj} ${h.s("experience")} ${g.subj} as a steadying presence at home and in private life`,
};

/** The expectation Juno brings out, by what it touches. */
export const JUNO_TEXT: Record<"venus" | "moon" | "saturn" | "axis", string> = {
  venus: "loyalty and affection are expected to go together",
  moon: "commitment is expected to feel like home",
  saturn: "commitment is expected to be defined, formal and kept",
  axis: "the Juno person’s picture of a committed partner meets the other’s own partnership axis",
};

export const ELEMENT_FEEL: Record<Element, string> = {
  fire: "enthusiasm and directness",
  earth: "what is practical and steady",
  air: "conversation and ideas",
  water: "feeling and sensitivity",
};

/** What each personal point stands for, in the Fated card and the angle contacts. */
export const POINT_FUNCTION: Record<string, string> = {
  sun: "character and direction",
  moon: "feelings and needs",
  venus: "affection",
  mars: "drive and desire",
  asc: "manner and presence",
  dsc: "approach to partnership",
};

/** What an outer planet on the relationship axis puts at the centre. */
export const ANGLE_THEME: Record<"uranus" | "neptune" | "pluto", string> = {
  uranus: "freedom, change and room within the partnership",
  neptune: "ideals, longing and how clearly each of you sees the other",
  pluto: "trust, vulnerability and the intensity of the bond",
};
