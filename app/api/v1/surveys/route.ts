import { handler, HttpError, json, rateLimit, readJson, requireUser } from "@/lib/server/http";
import { answerSurvey, dueSurvey, snoozeSurvey } from "@/lib/server/surveys";

/** The beta survey due for this astrologer now, if any. */
export const GET = handler(async () => {
  const user = await requireUser("owner");
  return json({ survey: await dueSurvey(user) });
});

/** Answer it ({ survey, answers }), or put it off ({ survey, later: true }). */
export const POST = handler(async (req: Request) => {
  rateLimit(req, "survey", 30, 3_600_000);
  const user = await requireUser("owner");
  const b = (await readJson(req, 50_000)) as { survey?: string; answers?: unknown; later?: boolean };
  if (!b.survey) throw new HttpError(422, "Which survey?");
  if (b.later) await snoozeSurvey(user.id, b.survey);
  else await answerSurvey(user.id, b.survey, b.answers);
  return json({ ok: true });
});
