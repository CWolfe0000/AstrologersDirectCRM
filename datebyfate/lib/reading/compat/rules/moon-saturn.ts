/**
 * DRAFT, NOT WIRED INTO ANY LIVE READING. Moon–Saturn, hard aspects (square and opposition), as two separate rules:
 * one for a person's own chart (natal) and one for a contact between two people's charts (synastry).
 *
 * Each rule says what activates it, whose experience it describes, which sentence comes from which source and page,
 * and what changes the reading when other contacts are present. The text is deterministic: the same facts always
 * give the same words. Nothing here describes childhood events or family histories (see `FORBIDDEN`).
 *
 * Source labels: "Owner draft" is text written by the owner; "Editorial synthesis" means the sentence is our adaptation of
 * natal notes to a contact between two people, because no source describes the synastry contact directly.
 */
import { pronounSet, type Pronouns } from "@/lib/pronouns";

export const MOON_SATURN_RULES_VERSION = "0.1.0-draft";

export interface RuleSource { author: string; page: string; used: string; notUsed?: string }
export interface RulePart { id: string; condition: string; sources: RuleSource[]; editorial?: boolean }

/** Words a generated Moon–Saturn sentence may never contain: no childhood events, no family histories, no health claims. */
export const FORBIDDEN = /\b(child|childhood|mother|father|parent|parents|family|families|grew up|raised|upbringing|abuse|trauma|anorexia|eating|illness|health)\b/i;

const TOMPKINS_NATAL: RuleSource = { author: "Tompkins, Aspects in Astrology", page: "pp. 194-196", used: "Takes the emotional realm seriously and is dependable in practical ways; needs to feel safe enough to find out what is felt; may not open up enough to receive the emotional feedback that would help (p. 196).", notUsed: "The childhood, mother and family passages (pp. 194-197), the health passages, and the comments on parents and children." };
const ARROYO_NATAL: RuleSource = { author: "Arroyo, Chart Interpretation Handbook, Moon–Saturn interchanges", page: "p. 491", used: "Security through handling responsibility; disciplined effort to feel right about oneself, with restrained emotional expression; a marked tendency to assume criticism is present even when it is not.", notUsed: "The comment on the childhood environment." };
const CARTER_HARD: RuleSource = { author: "Carter, The Astrological Aspects, inharmonious Moon–Saturn", page: "pp. 69-70", used: "Fear and a sense of inadequacy about one's duties; frustration where effort goes unrewarded.", notUsed: "The passages on the mother, hardship, health and popularity, which are dated or biographical." };
const CARTER_SOFT: RuleSource = { author: "Carter, The Astrological Aspects, harmonious Moon–Saturn", page: "pp. 67-68", used: "Capable of serious, responsible work; steadiness and organization.", notUsed: "The passages on the mother, children and health." };
const OWNER_SYN: RuleSource = { author: "Owner draft, DateByFate synastry write-ups, Saturn–Moon", page: "opposition and square entries", used: "Saturn can provide continuity, yet the Moon person may sometimes feel evaluated; independent reassurance to that Moon can make the stability more usable." };
const OWNER_SUPPORT: RuleSource = { author: "Owner draft, DateByFate synastry write-ups, Moon–Moon, Moon–Venus, Moon–Jupiter, Sun–Moon", page: "conjunction, trine and sextile entries", used: "The supportive sentence for each kind of support reaching the Moon." };
const TOMPKINS_NEPTUNE: RuleSource = { author: "Tompkins, Aspects in Astrology, Moon–Neptune", page: "pp. 204-205", used: "Takes on others' feelings easily and finds it hard to separate them from its own." };

/* ------------------------------ The natal rule ------------------------------ */

export const NATAL_RULE = {
  id: "natal.moon-saturn.hard",
  scope: "natal" as const,
  /** What turns the rule on. */
  activates: "One person's own Moon makes a square or opposition to their own Saturn within 4° (the existing 'close' natal orb), and the Moon's degree is reliable (a birth time, or the Moon holds its sign across the whole birth day). A conjunction and a wider orb do not fire this rule.",
  /** Whose experience the text describes. */
  describes: "The person who has the aspect, in their own chart. Written in the second person for the member, and in the third person (they) for a partner.",
  parts: [
    { id: "N1", condition: "Always, when the rule fires.", sources: [ARROYO_NATAL, TOMPKINS_NATAL] },
    { id: "N2", condition: "Always, when the rule fires.", sources: [CARTER_HARD, ARROYO_NATAL], editorial: true },
    { id: "N3", condition: "Always, when the rule fires.", sources: [TOMPKINS_NATAL, CARTER_SOFT] },
    { id: "N4", condition: "Always, when the rule fires.", sources: [TOMPKINS_NATAL], editorial: true },
  ] as RulePart[],
  /** What changes the reading when other contacts are present. */
  modifiers: [
    { id: "MN1", when: "The same Moon also makes a hard aspect to Neptune within 4°.", effect: "Adds one sentence about checking whose feelings are being carried.", sources: [TOMPKINS_NEPTUNE] },
    { id: "MN2", when: "The same Moon also receives a trine or sextile from the Sun, Venus or Jupiter within 5°.", effect: "Adds one sentence that warmth tends to come easily and gives something to draw on.", sources: [OWNER_SUPPORT] },
    { id: "MN3", when: "The Moon is in Cancer or Taurus (its own sign or its exaltation).", effect: "Adds one sentence that expression tends to come naturally once the person feels safe.", sources: [{ author: "Essential dignity (lib/astro/dignity.ts)", page: "n/a", used: "Moon in Cancer or Taurus is strong by sign." }] },
  ],
};

/* ------------------------------ The synastry rule ------------------------------ */

export const SYNASTRY_RULE = {
  id: "synastry.saturn-moon.hard",
  scope: "synastry" as const,
  activates: "One person's Saturn (X) makes a square or opposition to the other person's Moon (Y), within 4° (the default eligibility orb for this contact), with the Moon's degree reliable. A conjunction, trine or sextile of Saturn to the Moon is a separate rule.",
  describes: "Mainly the Moon person (Y), and what Y may experience of X; the support sentence describes both people.",
  editorialNote: "Editorial synthesis: no source describes this contact between two people. The sentences adapt the natal Moon–Saturn notes and the owner's synastry write-up.",
  parts: [
    { id: "S1", condition: "Always, when the rule fires: reliability and responsibility are described whether or not anything else supports the Moon.", sources: [OWNER_SYN, TOMPKINS_NATAL, CARTER_SOFT], editorial: true },
    { id: "S2", condition: "Always, when the rule fires.", sources: [OWNER_SYN, TOMPKINS_NATAL], editorial: true },
    { id: "S3", condition: "ONLY when Saturn's owner (X) has a conjunction, trine or sextile from X's Sun, Moon, Venus or Jupiter to Y's same Moon, within its eligibility orb. This is the independent support. Without it, S3 does not appear.", sources: [OWNER_SYN, OWNER_SUPPORT], editorial: true },
  ] as RulePart[],
  modifiers: [
    { id: "MS1", when: "Y's own chart has a close hard Moon–Saturn aspect (the natal rule fires for Y).", effect: "Adds one sentence that Y may notice quickly whether care feels steady, so clear, specific reassurance matters.", sources: [ARROYO_NATAL, TOMPKINS_NATAL] },
    { id: "MS2", when: "X's Neptune (or Y's own Neptune pattern) also makes a hard aspect to Y's same Moon.", effect: "Adds one sentence that signals can be hard to read, so saying plainly what is meant helps.", sources: [TOMPKINS_NEPTUNE] },
    { id: "MS3", when: "The orb is within 1°.", effect: "No change to the words; the contact is ranked higher when choosing what leads the card.", sources: [] },
  ],
};

/* ------------------------------ Facts and evaluation ------------------------------ */

export interface NatalFacts {
  /** The Moon's degree is reliable. */
  moonReliable: boolean;
  /** Moon–Saturn: aspect and orb, or null. */
  moonSaturn: { aspect: "square" | "opposition" | "conjunction" | "trine" | "sextile"; orb: number } | null;
  moonNeptuneHard: { orb: number } | null;
  moonSupport: { from: "Sun" | "Venus" | "Jupiter"; aspect: "trine" | "sextile"; orb: number }[];
  moonSign: string | null;
}
export interface PartTrace { id: string; included: boolean; reason: string; text: string; sources: string[]; editorial: boolean }
export interface RuleResult { ruleId: string; fired: boolean; why: string; text: string; parts: PartTrace[]; modifiers: { id: string; applied: boolean; reason: string; text: string }[] }

const cite = (p: RulePart) => p.sources.map((s) => `${s.author}, ${s.page}`);

export function evaluateNatal(f: NatalFacts, voice: { you: boolean; name: string; pronouns?: Pronouns | null }): RuleResult {
  const hard = f.moonSaturn && (f.moonSaturn.aspect === "square" || f.moonSaturn.aspect === "opposition") && f.moonSaturn.orb <= 4;
  if (!f.moonReliable) return { ruleId: NATAL_RULE.id, fired: false, why: "The Moon's degree is not reliable (no birth time, and the Moon does not hold its sign across the day).", text: "", parts: [], modifiers: [] };
  if (!hard) return { ruleId: NATAL_RULE.id, fired: false, why: f.moonSaturn ? `Moon–Saturn is a ${f.moonSaturn.aspect} at ${f.moonSaturn.orb.toFixed(1)}°, which this rule does not cover (square or opposition within 4° only).` : "No Moon–Saturn aspect.", text: "", parts: [], modifiers: [] };
  const y = voice.you, N = voice.name, P = pronounSet(voice.pronouns);
  const T: Record<string, string> = y ? {
    N1: "You may pick up on what someone else needs before saying what would help you feel cared for.",
    N2: "When a response feels cool or ambiguous, it can be easy to wonder whether you’ve done something wrong.",
    N3: "You take care seriously and show it by being there.",
    N4: "Clear, steady reassurance helps you feel safe enough to ask for care in return.",
  } : {
    N1: `${N} may pick up on what someone else needs before saying what would help ${P.obj} feel cared for.`,
    N2: `When a response feels cool or ambiguous, it can be easy for ${N} to wonder whether ${P.subj}${P.have === "has" ? "’s" : "’ve"} done something wrong.`,
    N3: `${N} takes care seriously and shows it by being there.`,
    N4: `Clear, steady reassurance helps ${N} feel safe enough to ask for care in return.`,
  };
  const parts: PartTrace[] = NATAL_RULE.parts.map((p) => ({ id: p.id, included: true, reason: `${p.condition} Moon ${f.moonSaturn!.aspect} Saturn, ${f.moonSaturn!.orb.toFixed(1)}°.`, text: T[p.id]!, sources: cite(p), editorial: !!p.editorial }));
  const mods: RuleResult["modifiers"] = [];
  const mod = (id: string, applied: boolean, reason: string, text: string) => mods.push({ id, applied, reason, text: applied ? text : "" });
  mod("MN1", !!f.moonNeptuneHard && f.moonNeptuneHard.orb <= 4, f.moonNeptuneHard ? `Moon–Neptune hard aspect at ${f.moonNeptuneHard.orb.toFixed(1)}°.` : "No close Moon–Neptune hard aspect.", y ? "Because your Moon also meets Neptune, it can be hard to tell whose feelings you are carrying, and checking in out loud can help." : `Because ${N}’s Moon also meets Neptune, it can be hard to tell whose feelings ${P.subj} ${P.be} carrying, and checking in out loud can help.`);
  const sup = f.moonSupport.filter((s) => s.orb <= 5);
  mod("MN2", sup.length > 0, sup.length ? `${sup.map((s) => `${s.from} ${s.aspect} Moon ${s.orb.toFixed(1)}°`).join("; ")}.` : "No trine or sextile to the Moon from the Sun, Venus or Jupiter.", y ? "Warmth tends to come easily to you, which gives you something to draw on when you feel unsure." : `Warmth tends to come easily to ${N}, which gives ${P.obj} something to draw on when ${P.subj} ${P.s("feel")} unsure.`);
  mod("MN3", f.moonSign === "Cancer" || f.moonSign === "Taurus", f.moonSign ? `Moon in ${f.moonSign}.` : "Moon sign not strong by sign.", y ? "Your Moon is comfortable in its sign, so expression tends to come naturally once you feel safe." : `${N}’s Moon is comfortable in its sign, so expression tends to come naturally once ${P.subj} ${P.s("feel")} safe.`);
  const text = [...parts.map((p) => p.text), ...mods.filter((m) => m.applied).map((m) => m.text)].join(" ");
  return { ruleId: NATAL_RULE.id, fired: true, why: `Moon ${f.moonSaturn!.aspect} Saturn at ${f.moonSaturn!.orb.toFixed(1)}° (close), Moon degree reliable.`, text, parts, modifiers: mods };
}

export interface SynastryFacts {
  /** Saturn's owner (X) and the Moon's owner (Y), as display names ("you" for the member). */
  x: { name: string; you: boolean; pronouns?: Pronouns | null };
  y: { name: string; you: boolean; pronouns?: Pronouns | null };
  aspect: "square" | "opposition" | "conjunction" | "trine" | "sextile";
  orb: number;
  moonReliable: boolean;
  /** Independent support: X's Sun, Moon, Venus or Jupiter in conjunction, trine or sextile to Y's same Moon. */
  support: { from: "Sun" | "Moon" | "Venus" | "Jupiter"; aspect: "conjunction" | "trine" | "sextile"; orb: number; sign: string | null }[];
  yHasNatalMoonSaturnHard: boolean;
  neptuneHardToYMoon: boolean;
}

const poss = (p: { name: string; you: boolean }) => (p.you ? "your" : `${p.name}’s`);
const subj = (p: { name: string; you: boolean }) => (p.you ? "you" : p.name);
const Subj = (p: { name: string; you: boolean }) => (p.you ? "You" : p.name);
/** Pronouns follow the person's record where it states them; where it does not, "they". */
const pron = (p: { you: boolean; pronouns?: Pronouns | null }) => (p.you ? "you" : pronounSet(p.pronouns).subj);
const beOf = (p: { you: boolean; pronouns?: Pronouns | null }) => (p.you ? "are" : pronounSet(p.pronouns).be);
const verb = (p: { you: boolean }, base: string, third: string) => (p.you ? base : third);

/** The sentence that follows the support: one per kind of support, adapted from the owner's write-ups. */
function supportFollow(s: SynastryFacts["support"][number], x: { name: string; you: boolean }, y: { name: string; you: boolean }): string {
  if (s.from === "Moon") return "You often recognize each other’s feelings and can offer warmth before turning to solutions.";
  if (s.from === "Venus") return `${Subj(x)} ${verb(x, "tend", "tends")} to offer warmth in a form ${subj(y)} can receive easily.`;
  if (s.from === "Jupiter") return `${Subj(x)} ${verb(x, "tend", "tends")} to make it easier for ${subj(y)} to regain perspective after a hard moment.`;
  return `${poss(x).replace(/^./, (c) => c.toUpperCase())} confidence and ${poss(y)} care tend to reinforce each other.`;
}

export function evaluateSynastry(f: SynastryFacts): RuleResult {
  const X = f.x, Y = f.y;
  if (f.aspect !== "square" && f.aspect !== "opposition") return { ruleId: SYNASTRY_RULE.id, fired: false, why: `Saturn ${f.aspect} Moon is a different rule (this one covers square and opposition).`, text: "", parts: [], modifiers: [] };
  if (!f.moonReliable) return { ruleId: SYNASTRY_RULE.id, fired: false, why: "The Moon's degree is not reliable, so the contact is not read.", text: "", parts: [], modifiers: [] };
  const best = [...f.support].sort((a, b) => a.orb - b.orb)[0];
  const parts: PartTrace[] = [
    { id: "S1", included: true, reason: `${SYNASTRY_RULE.parts[0]!.condition} Saturn ${f.aspect} Moon at ${f.orb.toFixed(1)}°.`, text: `${Subj(Y)} may experience ${poss(X)} steadiness as something ${pron(Y)} can count on.`, sources: cite(SYNASTRY_RULE.parts[0]!), editorial: true },
    { id: "S2", included: true, reason: SYNASTRY_RULE.parts[1]!.condition, text: `When ${pron(Y)} ${beOf(Y)} already feeling exposed, advice or questions about what to do next may feel more evaluative than ${subj(X)} ${verb(X, "intend", "intends")}.`, sources: cite(SYNASTRY_RULE.parts[1]!), editorial: true },
    best
      ? { id: "S3", included: true, reason: `Independent support reaches the same Moon: ${poss(X)} ${best.from} ${best.aspect} ${poss(Y)} Moon at ${best.orb.toFixed(1)}°.`, text: `${poss(X).replace(/^./, (c) => c.toUpperCase())} ${best.sign ? `${best.sign} ` : ""}${best.from} ${best.aspect === "conjunction" ? "conjunction" : best.aspect} helps explain why reassurance can also come naturally between ${subj(X)} and ${subj(Y)}. ${supportFollow(best, X, Y)}`.replace("Your Cancer Moon conjunction", "Your Cancer Moon conjunction"), sources: cite(SYNASTRY_RULE.parts[2]!), editorial: true }
      : { id: "S3", included: false, reason: `No conjunction, trine or sextile from ${poss(X)} Sun, Moon, Venus or Jupiter reaches ${poss(Y)} Moon, so the reassurance sentence is left out.`, text: "", sources: cite(SYNASTRY_RULE.parts[2]!), editorial: true },
  ];
  const mods: RuleResult["modifiers"] = [];
  const mod = (id: string, applied: boolean, reason: string, text: string) => mods.push({ id, applied, reason, text: applied ? text : "" });
  mod("MS1", f.yHasNatalMoonSaturnHard, f.yHasNatalMoonSaturnHard ? `${Subj(Y)} already ${verb(Y, "have", "has")} a close Moon–Saturn aspect in ${poss(Y)} own chart.` : `${Subj(Y)} ${verb(Y, "do", "does")} not have a close natal Moon–Saturn hard aspect.`, `Because ${poss(Y)} own chart already carries a Moon–Saturn sensitivity, ${pron(Y)} may notice quickly whether care feels steady, so clear, specific reassurance matters.`);
  mod("MS2", f.neptuneHardToYMoon, f.neptuneHardToYMoon ? `A Neptune contact also reaches ${poss(Y)} Moon.` : "No Neptune hard contact to the same Moon.", "Signals can also be hard to read here, so saying plainly what is meant helps.");
  mod("MS3", f.orb <= 1, `Orb ${f.orb.toFixed(1)}°.`, "");
  const text = [...parts.filter((p) => p.included).map((p) => p.text), ...mods.filter((m) => m.applied && m.text).map((m) => m.text)].join(" ");
  return { ruleId: SYNASTRY_RULE.id, fired: true, why: `Saturn ${f.aspect} Moon at ${f.orb.toFixed(1)}°; Moon degree reliable.`, text, parts, modifiers: mods };
}
