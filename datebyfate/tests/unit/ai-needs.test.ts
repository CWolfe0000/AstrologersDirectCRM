import { describe, expect, it } from "vitest";
import { needsInput } from "@/lib/reading/ai/evidence";
import { validateNeeds } from "@/lib/reading/ai/validate";
import { userPrompt } from "@/lib/reading/ai/prompt";
import { NEEDS_SECTIONS } from "@/lib/reading/ai/evidence";
import { personA, untimed } from "./scores-fixtures";

const full = needsInput(personA, "p1", "she");
const blank = needsInput(untimed(personA), "p1", "she");
const sec = (i: typeof full, id: string) => i.sections.find((s) => s.id === id)!;

/** A valid response that cites one record per section and says nothing the record does not hold. */
function reply(i: typeof full, text = (e: string) => `You may notice this when ${e} comes up.`, under = () => "Under pressure it can feel heavier.") {
  return {
    sections: NEEDS_SECTIONS.map((s) => {
      const ev = sec(i, s.id).evidence[0];
      return { section_id: s.id, interpretations: ev ? [{ constructive: { text: text(ev.display), evidence_ids: [ev.id] }, under_pressure: { text: under(), evidence_ids: [ev.id] } }] : [] };
    }),
  };
}

describe("needs evidence", () => {
  it("gives every record a stable id, one owner and pseudonymous ownership", () => {
    for (const e of Object.values(full.evidence)) { expect(e.owner).toBe("p1"); expect(e.id.startsWith("p1.")).toBe(true); }
    expect(JSON.stringify(full)).not.toMatch(/Person A|Khaled|@/);
    expect(JSON.stringify(needsInput(personA, "p1", "she"))).toBe(JSON.stringify(full));
  });
  it("leaves houses, angles and the chart ruler out when the birth time is unknown", () => {
    expect(blank.birthTimeKnown).toBe(false);
    for (const e of Object.values(blank.evidence)) { expect(e.house).toBeNull(); expect(["angle", "ruler"]).not.toContain(e.kind); }
    expect(sec(blank, "what_you_look_for_in_a_partner").coverage).toMatch(/birth time/);
  });
  it("puts the evidence in the prompt by id and labels conditional findings", () => {
    const p = userPrompt(full);
    for (const s of NEEDS_SECTIONS) expect(p).toContain(`## ${s.id}`);
    for (const e of sec(full, "what_feels_like_home").evidence) expect(p).toContain(e.id);
  });
});

describe("needs validation", () => {
  it("accepts a response that stays inside its evidence", () => {
    const v = validateNeeds(full, reply(full));
    expect(v.problems).toEqual([]);
    expect(v.ok).toBe(true);
  });
  it("rejects a missing or duplicated section", () => {
    const r = reply(full); r.sections.pop();
    expect(validateNeeds(full, r).problems.map((p) => p.code)).toContain("missing_section");
    const d = reply(full); d.sections.push(d.sections[0]!);
    expect(validateNeeds(full, d).problems.map((p) => p.code)).toContain("duplicate_section");
  });
  it("rejects a missing expression", () => {
    const r = reply(full) as { sections: { interpretations: Record<string, unknown>[] }[] };
    delete r.sections[0]!.interpretations[0]!.under_pressure;
    expect(validateNeeds(full, r).ok).toBe(false);
  });
  it("rejects evidence ids that are not in the section or belong to someone else", () => {
    const r = reply(full);
    r.sections[0]!.interpretations[0]!.constructive.evidence_ids = ["p2.moon.sign"];
    expect(validateNeeds(full, r).problems.map((p) => p.code)).toContain("foreign_evidence");
    const other = needsInput(personA, "p2", "she");
    const mixed = { ...full, evidence: { ...full.evidence, ...other.evidence }, sections: full.sections.map((s) => ({ ...s, evidence: [...s.evidence, ...other.sections.find((o) => o.id === s.id)!.evidence] })) };
    const r2 = reply(full); r2.sections[0]!.interpretations[0]!.constructive.evidence_ids = [other.sections[0]!.evidence[0]!.id];
    expect(validateNeeds(mixed, r2).problems.map((p) => p.code)).toContain("wrong_owner");
  });
  it("rejects a sentence that cites a valid id but names an aspect, sign or house the record does not hold", () => {
    const home = sec(full, "what_feels_like_home");
    const moon = home.evidence.find((e) => e.id === "p1.moon.sign")!;
    const wrongSign = moon.signs[0] === "Leo" ? "Pisces" : "Leo";
    const r = reply(full); const i = r.sections[0]!.interpretations[0]!;
    i.constructive = { text: `Your Moon in ${wrongSign} makes this easy.`, evidence_ids: [moon.id] };
    expect(validateNeeds(full, r).problems.map((p) => p.code)).toContain("unsupported_sign");
    i.constructive = { text: "Your Moon conjunct Saturn makes this easy.", evidence_ids: [moon.id] };
    expect(validateNeeds(full, r).problems.map((p) => p.code)).toContain("unsupported_aspect");
    i.constructive = { text: "Your Moon in the 11th house makes this easy.", evidence_ids: [moon.id] };
    expect(validateNeeds(full, r).problems.map((p) => p.code)).toContain("unsupported_house");
  });
  it("rejects a shared sign described as a conjunction", () => {
    const r = reply(full); const i = r.sections[0]!.interpretations[0]!;
    i.constructive = { text: "Your Moon is conjunct their Moon in Cancer.", evidence_ids: ["p1.moon.sign"] };
    expect(validateNeeds(full, r).problems.map((p) => p.code)).toContain("unsupported_aspect");
  });
  it("rejects loaded labels, invented biography, absolutes and dashes", () => {
    for (const [bad, code] of [["This can make you dangerous.", "loaded_label"], ["Since childhood you hold back.", "invented_biography"], ["You always hold back.", "absolute"], ["You pause — then act.", "dash"]] as const) {
      const r = reply(full); r.sections[0]!.interpretations[0]!.constructive.text = bad;
      expect(validateNeeds(full, r).problems.map((p) => p.code)).toContain(code);
    }
  });
  it("keeps houses and angles out of the narrative when the birth time is unknown", () => {
    const r = reply(blank); r.sections[0]!.interpretations[0]!.constructive.text = "Your Ascendant sets the tone, and your 4th house shows home.";
    expect(validateNeeds(blank, r).problems.map((p) => p.code)).toContain("unreliable_houses");
  });
  it("accepts an empty list only where there is no evidence", () => {
    const empty = { ...full, sections: full.sections.map((s) => (s.id === "what_gets_sensitive_under_stress" ? { ...s, evidence: [] } : s)) };
    const r = reply(empty); expect(r.sections.find((s) => s.section_id === "what_gets_sensitive_under_stress")!.interpretations).toEqual([]);
    expect(validateNeeds(empty, r).ok).toBe(true);
    const r2 = reply(full); r2.sections[0]!.interpretations = [];
    expect(validateNeeds(full, r2).problems.map((p) => p.code)).toContain("empty");
  });
});
