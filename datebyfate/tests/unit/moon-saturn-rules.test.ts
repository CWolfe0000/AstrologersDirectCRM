import { describe, expect, it } from "vitest";
import { FORBIDDEN, NATAL_RULE, SYNASTRY_RULE, evaluateNatal, evaluateSynastry, type NatalFacts, type SynastryFacts } from "@/lib/reading/compat/rules/moon-saturn";

const natal = (o: Partial<NatalFacts> = {}): NatalFacts => ({ moonReliable: true, moonSaturn: { aspect: "opposition", orb: 3.1 }, moonNeptuneHard: null, moonSupport: [], moonSign: "Gemini", ...o });
const pair = (o: Partial<SynastryFacts> = {}): SynastryFacts => ({ x: { name: "you", you: true }, y: { name: "Person B", you: false }, aspect: "opposition", orb: 0.3, moonReliable: true, support: [], yHasNatalMoonSaturnHard: false, neptuneHardToYMoon: false, ...o });
const ALL = [natal(), natal({ moonNeptuneHard: { orb: 2 }, moonSupport: [{ from: "Venus", aspect: "trine", orb: 1 }], moonSign: "Cancer" })];

describe("Moon–Saturn, natal", () => {
  it("gives the four sentences for a close hard aspect", () => {
    const r = evaluateNatal(natal(), { you: true, name: "You" });
    expect(r.fired).toBe(true);
    expect(r.text).toBe("You may pick up on what someone else needs before saying what would help you feel cared for. When a response feels cool or ambiguous, it can be easy to wonder whether you’ve done something wrong. You take care seriously and show it by being there. Clear, steady reassurance helps you feel safe enough to ask for care in return.");
  });
  it("is silent for a wide orb, a conjunction, or an unreliable Moon, and says why", () => {
    expect(evaluateNatal(natal({ moonSaturn: { aspect: "opposition", orb: 5 } }), { you: true, name: "You" }).fired).toBe(false);
    expect(evaluateNatal(natal({ moonSaturn: { aspect: "conjunction", orb: 1 } }), { you: true, name: "You" }).why).toMatch(/does not cover/);
    expect(evaluateNatal(natal({ moonReliable: false }), { you: true, name: "You" }).why).toMatch(/not reliable/);
  });
  it("reads in the third person for a partner", () => {
    expect(evaluateNatal(natal(), { you: false, name: "Person B" }).text).toMatch(/^Person B may pick up on what someone else needs/);
  });
  it("adds a modifier sentence only when its contact is present", () => {
    const r = evaluateNatal(natal({ moonNeptuneHard: { orb: 2.5 }, moonSign: "Cancer" }), { you: true, name: "You" });
    expect(r.modifiers.filter((m) => m.applied).map((m) => m.id)).toEqual(["MN1", "MN3"]);
  });
});

describe("Saturn opposite Moon, synastry", () => {
  const khaled = pair({ support: [{ from: "Moon", aspect: "conjunction", orb: 3.4, sign: "Cancer" }], neptuneHardToYMoon: true });
  it("describes reliability and the risk of feeling evaluated even with no support, and leaves the reassurance sentence out", () => {
    const r = evaluateSynastry(pair());
    expect(r.fired).toBe(true);
    expect(r.text).toBe("Person B may experience your steadiness as something they can count on. When they are already feeling exposed, advice or questions about what to do next may feel more evaluative than you intend.");
    expect(r.parts.find((p) => p.id === "S3")!.included).toBe(false);
    expect(r.text).not.toMatch(/reassurance/);
  });
  it("adds the reassurance sentence only with independent support to the same Moon", () => {
    const r = evaluateSynastry(khaled);
    expect(r.parts.find((p) => p.id === "S3")!.included).toBe(true);
    expect(r.text).toContain("Your Cancer Moon conjunction helps explain why reassurance can also come naturally between you and Person B. You often recognize each other’s feelings and can offer warmth before turning to solutions.");
  });
  it("uses a different follow-on sentence for each kind of support", () => {
    expect(evaluateSynastry(pair({ support: [{ from: "Venus", aspect: "trine", orb: 2, sign: "Pisces" }] })).text).toMatch(/Your Pisces Venus trine helps explain.*offer warmth in a form Person B can receive easily/);
    expect(evaluateSynastry(pair({ support: [{ from: "Jupiter", aspect: "sextile", orb: 2, sign: "Gemini" }] })).text).toMatch(/regain perspective/);
  });
  it("covers only square and opposition, and only with a reliable Moon", () => {
    expect(evaluateSynastry(pair({ aspect: "trine" })).fired).toBe(false);
    expect(evaluateSynastry(pair({ moonReliable: false })).fired).toBe(false);
  });
  it("words the sentences with the pronouns chosen on the profile", () => {
    const he = evaluateSynastry(pair({ y: { name: "Person B", you: false, pronouns: "he" } })).text;
    expect(he).toMatch(/something he can count on\. When he is already feeling exposed/);
    const she = evaluateSynastry(pair({ y: { name: "Person B", you: false, pronouns: "she" } })).text;
    expect(she).toMatch(/something she can count on\. When she is already feeling exposed/);
    expect(evaluateNatal(natal(), { you: false, name: "Person B", pronouns: "she" }).text).toMatch(/help her feel cared for.*whether she’s done something wrong/);
    expect(evaluateNatal(natal({ moonNeptuneHard: { orb: 2 }, moonSign: "Taurus" }), { you: false, name: "Person B", pronouns: "he" }).text).toMatch(/whose feelings he is carrying.*once he feels safe/);
    expect(evaluateNatal(natal(), { you: false, name: "Person B" }).text).toMatch(/help them feel cared for.*whether they’ve done something wrong/);
  });
  it("names who is doing what when Saturn belongs to the partner", () => {
    const r = evaluateSynastry(pair({ x: { name: "Person B", you: false }, y: { name: "you", you: true } }));
    expect(r.text).toMatch(/^You may experience Person B’s steadiness as something you can count on\. When you are already feeling exposed.*than Person B intends\./);
  });
});

describe("no childhood or family claims", () => {
  it("none of the generated sentences contains a forbidden word", () => {
    for (const f of ALL) for (const you of [true, false]) expect(evaluateNatal(f, { you, name: "Person B" }).text).not.toMatch(FORBIDDEN);
    for (const o of [pair(), pair({ support: [{ from: "Moon", aspect: "conjunction", orb: 1, sign: "Cancer" }], neptuneHardToYMoon: true, yHasNatalMoonSaturnHard: true })]) expect(evaluateSynastry(o).text).not.toMatch(FORBIDDEN);
  });
  it("every part names its sources, and synastry parts are marked as editorial synthesis", () => {
    for (const p of [...NATAL_RULE.parts, ...SYNASTRY_RULE.parts]) expect(p.sources.length).toBeGreaterThan(0);
    for (const p of SYNASTRY_RULE.parts) expect(p.editorial).toBe(true);
    expect(SYNASTRY_RULE.editorialNote).toMatch(/Editorial synthesis/);
  });
});
