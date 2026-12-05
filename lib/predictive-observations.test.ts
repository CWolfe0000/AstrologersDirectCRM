import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRACTICE_OBSERVATION_SETTINGS as practice,
  DEFAULT_CLIENT_OBSERVATION_PERMISSIONS as client,
  RESEARCH_CONSENT_VERSION, maySendCheckIn, mayContributeResearch, validObservationResponse,
} from "./predictive-observations";

describe("predictive observations", () => {
  const enabled = { ...practice, checkInsEnabled: true, sharedResearchEnabled: true };
  const accepted = { ...client, checkInsEnabled: true, consent: "accepted" as const,
    consentVersion: RESEARCH_CONSENT_VERSION, consentAt: "2026-12-04T00:00:00Z" };
  it("defaults to no delivery or research", () => {
    expect(maySendCheckIn(practice, client)).toBe(false);
    expect(mayContributeResearch(practice, client)).toBe(false);
  });
  it("requires both parties to permit check-ins, and explicit automation", () => {
    expect(maySendCheckIn(enabled, accepted)).toBe(true);
    expect(maySendCheckIn(enabled, accepted, true)).toBe(false);
    expect(maySendCheckIn({ ...enabled, delivery: "automatic" }, accepted, true)).toBe(true);
    expect(maySendCheckIn(enabled, { ...accepted, checkInsEnabled: false })).toBe(false);
  });
  it("never overrides a practice opt-out or client withdrawal", () => {
    expect(mayContributeResearch(enabled, accepted)).toBe(true);
    expect(mayContributeResearch(practice, accepted)).toBe(false);
    expect(mayContributeResearch(enabled, { ...accepted, excludedFromSharedResearch: true })).toBe(false);
    expect(mayContributeResearch(enabled, { ...accepted, consent: "withdrawn" })).toBe(false);
    expect(mayContributeResearch(enabled, { ...accepted, consentVersion: "old" })).toBe(false);
    expect(mayContributeResearch(enabled, { ...accepted, consentAt: undefined })).toBe(false);
  });
  it("does not require research consent for private check-ins", () => {
    expect(maySendCheckIn(enabled, { ...accepted, consent: "declined" })).toBe(true);
    expect(mayContributeResearch(enabled, { ...accepted, consent: "declined" })).toBe(false);
  });
  it("distinguishes an explicit no-change response from a missing one", () => {
    expect(validObservationResponse(undefined)).toBe(false);
    expect(validObservationResponse({ change: "no-change", areas: [], significance: 0, outlook: "uneventful" })).toBe(true);
    expect(validObservationResponse({ change: "no-change", areas: ["Finances"], significance: 0, outlook: "uneventful" })).toBe(false);
  });
  it("validates actual dates and response values", () => {
    const response = { change: "changed", areas: ["Finances"], significance: 5, outlook: "mixed", eventDate: "2026-12-04", datePrecision: "day" };
    expect(validObservationResponse(response)).toBe(true);
    expect(validObservationResponse({ ...response, eventDate: "2026-02-30" })).toBe(false);
    expect(validObservationResponse({ ...response, significance: NaN })).toBe(false);
    expect(validObservationResponse({ ...response, areas: ["Finances", "Finances"] })).toBe(false);
    expect(validObservationResponse({ ...response, datePrecision: undefined })).toBe(false);
  });
});
