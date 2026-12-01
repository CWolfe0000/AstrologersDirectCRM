import type { Evidence, NeedsInput } from "./evidence";
import { NEEDS_SECTIONS } from "./evidence";
import { responseSchema, type AiResponse } from "./schema";

/**
 * Checks an AI response against the evidence it was given. An id match alone does not show a sentence
 * is supported, so the text is also read for the claims it makes: aspects, signs, houses and angles must
 * each be found in a record the same expression cites, and nothing may be asserted that the birth data
 * leaves out. Anything unclear is returned as a flag for owner review, not silently accepted.
 */
export interface Problem { section: string; path: string; code: string; message: string }
export interface Validation { ok: boolean; problems: Problem[]; flags: Problem[] }

const PLANETS = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
const SIGN_NAMES = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const ASPECT_WORDS: Record<string, string> = { conjunct: "conjunction", conjunction: "conjunction", conjoins: "conjunction", opposition: "opposition", opposite: "opposition", opposes: "opposition", square: "square", squares: "square", trine: "trine", trines: "trine", sextile: "sextile", sextiles: "sextile" };

/** The owner's editorial standard (CLAUDE.md): no loaded labels about the person, no invented biography, no absolutes. */
const LOADED = /\b(dangerous|alarming|intimidating|toxic|manipulative|narcissist\w*|abusive|wounded|damaged|broken|needy|clingy|obsessive|controlling|cold-hearted|psychopath\w*|doomed|cursed)\b/i;
const BIOGRAPHY = /\b(childhood|as a child|growing up|grew up|your (mother|father|parents|family)|past lives?|trauma\w*|abandonment|neglect\w*)\b/i;
const ABSOLUTE = /\b(always|never|everyone|no one|nobody|all (men|women|people))\b/i;
const HOUSE_WORDS = /\b(\d{1,2}(st|nd|rd|th) house|house of|Ascendant|Descendant|rising|IC\b|Midheaven|chart ruler|ruler of the)/i;

const sentences = (t: string) => t.split(/(?<=[.!?])\s+/);
const hasId = (ev: Evidence[], pred: (e: Evidence) => boolean) => ev.some(pred);

export function validateNeeds(input: NeedsInput, raw: unknown): Validation {
  const problems: Problem[] = [], flags: Problem[] = [];
  const bad = (section: string, path: string, code: string, message: string) => problems.push({ section, path, code, message });
  const parsed = responseSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, problems: [{ section: "-", path: "", code: "shape", message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }], flags };
  const res: AiResponse = parsed.data;

  // Completeness: each requested section exactly once, in order.
  const ids = res.sections.map((s) => s.section_id);
  for (const s of NEEDS_SECTIONS) {
    const n = ids.filter((i) => i === s.id).length;
    if (n !== 1) bad(s.id, "", n === 0 ? "missing_section" : "duplicate_section", `${s.id} appears ${n} times.`);
  }
  for (const i of ids) if (!NEEDS_SECTIONS.some((s) => s.id === i)) bad(i, "", "unknown_section", `Unknown section ${i}.`);

  for (const sec of res.sections) {
    const spec = input.sections.find((s) => s.id === sec.section_id);
    if (!spec) continue;
    const allowed = new Map(spec.evidence.map((e) => [e.id, e]));
    if (sec.interpretations.length === 0 && spec.evidence.length > 0) bad(sec.section_id, "", "empty", "No interpretation although evidence is available.");
    sec.interpretations.forEach((it, n) => {
      for (const kind of ["constructive", "under_pressure"] as const) {
        const ex = it[kind], path = `interpretations.${n}.${kind}`;
        const cited: Evidence[] = [];
        for (const id of ex.evidence_ids) {
          const e = allowed.get(id);
          if (!e) bad(sec.section_id, path, "foreign_evidence", `${id} is not evidence for this section.`);
          else if (e.owner !== input.owner) bad(sec.section_id, path, "wrong_owner", `${id} belongs to another person.`);
          else cited.push(e);
        }
        const text = ex.text;
        if (LOADED.test(text)) bad(sec.section_id, path, "loaded_label", `Loaded label: "${text.match(LOADED)![0]}".`);
        if (BIOGRAPHY.test(text)) bad(sec.section_id, path, "invented_biography", `Biography is not in the evidence: "${text.match(BIOGRAPHY)![0]}".`);
        if (ABSOLUTE.test(text)) bad(sec.section_id, path, "absolute", `Absolute wording: "${text.match(ABSOLUTE)![0]}". Use tendencies.`);
        if (/[—–]/.test(text)) bad(sec.section_id, path, "dash", "Use plain punctuation, no long dashes.");
        if (!input.birthTimeKnown && HOUSE_WORDS.test(text)) bad(sec.section_id, path, "unreliable_houses", `Houses and angles are not reliable without a birth time: "${text.match(HOUSE_WORDS)![0]}".`);

        for (const sent of sentences(text)) {
          // Planet–aspect–planet statements need a cited aspect of that kind between those two points.
          const pa = new RegExp(`\\b(${PLANETS.join("|")})\\b\\s+(?:is\\s+|in\\s+\\w+\\s+)?(${Object.keys(ASPECT_WORDS).join("|")})\\s+(?:to\\s+|with\\s+)?(?:your\\s+|their\\s+)?(?:\\w+\\s+in\\s+\\w+\\s+)?\\b(${PLANETS.join("|")})\\b`, "gi");
          for (const m of sent.matchAll(pa)) {
            const a = m[1]!.toLowerCase(), asp = ASPECT_WORDS[m[2]!.toLowerCase()]!, b = m[3]!.toLowerCase();
            if (!hasId(cited, (e) => e.kind === "aspect" && e.aspect === asp && e.points.includes(a) && e.points.includes(b)))
              bad(sec.section_id, path, "unsupported_aspect", `"${m[0]}" is not a cited ${asp} between ${a} and ${b}.`);
          }
          // Any aspect word needs some cited aspect of that kind.
          for (const m of sent.matchAll(new RegExp(`\\b(${Object.keys(ASPECT_WORDS).join("|")})\\b`, "gi"))) {
            const asp = ASPECT_WORDS[m[1]!.toLowerCase()]!;
            if (/^square$/i.test(m[1]!) && !/\b(Moon|Sun|Venus|Mars|Mercury|Saturn|Jupiter|Uranus|Neptune|Pluto)\b/.test(sent)) continue;
            if (!hasId(cited, (e) => e.kind === "aspect" && e.aspect === asp)) bad(sec.section_id, path, "unsupported_aspect", `"${m[1]}" is claimed but no cited record is a ${asp}.`);
          }
          // "<Planet> in <Sign>" must match a cited placement.
          for (const m of sent.matchAll(new RegExp(`\\b(${PLANETS.join("|")})\\b\\s+in\\s+(${SIGN_NAMES.join("|")})\\b`, "g"))) {
            const p = m[1]!.toLowerCase(), s = m[2]!;
            if (!hasId(cited, (e) => e.points.includes(p) && (e.signs.includes(s) || e.display.includes(s)))) bad(sec.section_id, path, "unsupported_sign", `"${m[0]}" is not in a cited record.`);
          }
          // "<n>th house" must match a cited house.
          for (const m of sent.matchAll(/\b(\d{1,2})(?:st|nd|rd|th) house\b/g)) {
            if (!hasId(cited, (e) => e.house === Number(m[1]))) bad(sec.section_id, path, "unsupported_house", `"${m[0]}" is not in a cited record.`);
          }
        }
        // Conditional evidence must be worded as uncertain.
        if (cited.some((e) => e.certainty === "conditional") && !/\b(could|might|either|or|depending|if)\b/i.test(text)) flags.push({ section: sec.section_id, path, code: "conditional_tone", message: "Cites conditional evidence but the wording does not show the uncertainty." });
      }
    });
  }
  return { ok: problems.length === 0, problems, flags };
}
