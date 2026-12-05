/** Shared domain model. Server endpoints must enforce these rules using authenticated,
 * persisted practice/client settings, never settings supplied by a caller. */
export const OBSERVATION_VERSION = "1";
export const RESEARCH_CONSENT_VERSION = "1";
export type ObservationStage = "before" | "during" | "after" | "comparison";
export type ConsentState = "not-asked" | "accepted" | "declined" | "withdrawn";
export interface PracticeObservationSettings {
  checkInsEnabled: boolean;
  sharedResearchEnabled: boolean;
  delivery: "manual" | "automatic";
}
export interface ClientObservationPermissions {
  checkInsEnabled: boolean;
  excludedFromSharedResearch: boolean;
  consent: ConsentState;
  consentVersion?: string;
  consentAt?: string;
}
export const DEFAULT_PRACTICE_OBSERVATION_SETTINGS: Readonly<PracticeObservationSettings> =
  Object.freeze({ checkInsEnabled: false, sharedResearchEnabled: false, delivery: "manual" });
export const DEFAULT_CLIENT_OBSERVATION_PERMISSIONS: Readonly<ClientObservationPermissions> =
  Object.freeze({ checkInsEnabled: false, excludedFromSharedResearch: false, consent: "not-asked" });
export function maySendCheckIn(
  practice: PracticeObservationSettings, client: ClientObservationPermissions,
  automatic = false,
): boolean {
  return practice.checkInsEnabled === true && client.checkInsEnabled === true &&
    (!automatic || practice.delivery === "automatic");
}
export function mayContributeResearch(
  practice: PracticeObservationSettings, client: ClientObservationPermissions,
): boolean {
  return practice.sharedResearchEnabled === true && client.excludedFromSharedResearch === false &&
    client.consent === "accepted" && client.consentVersion === RESEARCH_CONSENT_VERSION &&
    !!client.consentAt && Number.isFinite(Date.parse(client.consentAt));
}
export const OBSERVATION_AREAS = [
  "Relationships", "Career & Business", "Finances", "Home & Family",
  "Personal Growth", "Health & Wellbeing", "Friendships", "Other",
] as const;
export type ObservationArea = typeof OBSERVATION_AREAS[number];
export const OBSERVATION_OUTLOOKS = ["supportive", "challenging", "mixed", "uneventful"] as const;
export interface ObservationResponse {
  change: "changed" | "no-change";
  areas: ObservationArea[];
  significance: number;
  outlook: typeof OBSERVATION_OUTLOOKS[number];
  eventDate?: string;
  datePrecision?: "day" | "month" | "approximate";
  notes?: string;
}
export const OBSERVATION_PROMPT = {
  title: "Your Personal Check-In",
  intro: "Take a moment to reflect on any experiences, changes or realizations you have had recently.",
  change: "Have you experienced any significant changes recently?",
  areas: "Which areas of your life have been particularly active?",
  significance: "How significant have your recent experiences been?",
  outlook: "How would you characterize this period?",
  date: "When did the most significant development occur, if known?",
  notes: "Is there anything else you would like to share with your astrologer?",
} as const;
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
/** Validate untrusted response input before storage. No response is not a no-change response. */
export function validObservationResponse(input: unknown): input is ObservationResponse {
  if (!input || typeof input !== "object") return false;
  const r = input as Partial<ObservationResponse>;
  if (r.change !== "changed" && r.change !== "no-change") return false;
  if (!Array.isArray(r.areas) || r.areas.some(a => !OBSERVATION_AREAS.includes(a)) ||
      new Set(r.areas).size !== r.areas.length) return false;
  if (typeof r.significance !== "number" || !Number.isInteger(r.significance) ||
      r.significance < 0 || r.significance > 10) return false;
  if (!r.outlook || !OBSERVATION_OUTLOOKS.includes(r.outlook)) return false;
  if (r.change === "no-change" && (r.areas.length || r.significance !== 0 ||
      r.outlook !== "uneventful" || r.eventDate !== undefined)) return false;
  if (r.change === "changed" && (r.areas.length === 0 || r.significance === 0 || r.outlook === "uneventful")) return false;
  if (r.eventDate !== undefined && (typeof r.eventDate !== "string" || !validDate(r.eventDate))) return false;
  if (r.eventDate !== undefined && r.datePrecision !== "day" && r.datePrecision !== "month" && r.datePrecision !== "approximate") return false;
  if (r.eventDate === undefined && r.datePrecision !== undefined) return false;
  return r.notes === undefined || (typeof r.notes === "string" && r.notes.length <= 3000);
}
export type ObservationStatus = "pending" | "delivered" | "completed" | "skipped" | "expired" | "withdrawn";
