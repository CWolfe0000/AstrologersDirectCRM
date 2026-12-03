import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "./db";
import { newId } from "./crypto";
import { HttpError } from "./http";
import { getSettings } from "./records";
import { SURVEYS, checkAnswers, type Answers, type SurveyId } from "@/lib/surveys";

const DAY = 86_400_000;
/** "Later" hides a survey for this long. */
const SNOOZE_DAYS = 3;
/** The check-in comes round this often after the sign-up survey. */
const PULSE_DAYS = 14;

export async function finalSurveyOpen() {
  const [row] = await db().select().from(schema.platformSettings).where(eq(schema.platformSettings.key, "finalSurveyOpen"));
  return row?.value === true;
}
export async function setFinalSurveyOpen(on: boolean) {
  await db().insert(schema.platformSettings).values({ key: "finalSurveyOpen", value: on }).onConflictDoUpdate({ target: schema.platformSettings.key, set: { value: on, updatedAt: new Date() } });
}

/** The survey this astrologer should see now, if any: end-of-beta first (when open), then sign-up, then the check-in. */
export async function dueSurvey(user: { id: string; practiceId: string }, now = Date.now()) {
  const settings = await getSettings(user.practiceId);
  if (!(settings?.practitioner as { onboarding?: { done?: boolean } } | undefined)?.onboarding?.done) return null;
  const rows = await db().select().from(schema.surveyResponses).where(eq(schema.surveyResponses.userId, user.id)).orderBy(desc(schema.surveyResponses.createdAt));
  const last = (id: SurveyId, skipped?: boolean) => rows.find((r) => r.survey === id && (skipped === undefined || !!r.skipped === skipped));
  const snoozed = (id: SurveyId) => { const s = last(id, true); return !!s && now - s.createdAt.getTime() < SNOOZE_DAYS * DAY && (!last(id, false) || s.createdAt > last(id, false)!.createdAt); };
  if ((await finalSurveyOpen()) && !last("final", false) && !snoozed("final")) return SURVEYS.final;
  const signup = last("signup", false);
  if (!signup) return snoozed("signup") ? null : SURVEYS.signup;
  const lastPulse = last("pulse", false);
  const since = (lastPulse ?? signup).createdAt.getTime();
  if (now - since >= PULSE_DAYS * DAY && !snoozed("pulse")) return SURVEYS.pulse;
  return null;
}

export async function answerSurvey(userId: string, survey: string, answers: unknown) {
  if (!(survey in SURVEYS)) throw new HttpError(404, "No such survey.");
  const s = SURVEYS[survey as SurveyId];
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) throw new HttpError(422, "Please answer the questions.");
  const a = answers as Answers;
  const problem = checkAnswers(s, a);
  if (problem) throw new HttpError(422, problem);
  // Keep only this survey's questions.
  const clean = Object.fromEntries(s.questions.filter((q) => a[q.id] !== undefined && a[q.id] !== "").map((q) => [q.id, a[q.id]]));
  await db().insert(schema.surveyResponses).values({ id: newId("sv"), userId, survey, answers: clean });
}

export async function snoozeSurvey(userId: string, survey: string) {
  if (!(survey in SURVEYS)) throw new HttpError(404, "No such survey.");
  await db().insert(schema.surveyResponses).values({ id: newId("sv"), userId, survey, skipped: 1 });
}

/** Admin: every answer to a survey, newest first, with who gave it. */
export async function surveyResults(survey: SurveyId) {
  const rows = await db()
    .select({ r: schema.surveyResponses, name: schema.users.name, email: schema.users.email })
    .from(schema.surveyResponses)
    .innerJoin(schema.users, eq(schema.users.id, schema.surveyResponses.userId))
    .where(and(eq(schema.surveyResponses.survey, survey), eq(schema.surveyResponses.skipped, 0)))
    .orderBy(desc(schema.surveyResponses.createdAt));
  return rows.map(({ r, name, email }) => ({ id: r.id, name, email, at: r.createdAt.toISOString(), answers: (r.answers ?? {}) as Answers }));
}
