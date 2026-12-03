import { handler, HttpError, json, readJson } from "@/lib/server/http";
import { logAdmin, requireAdmin } from "@/lib/server/admin";
import { finalSurveyOpen, setFinalSurveyOpen, surveyResults } from "@/lib/server/surveys";
import { SURVEYS, type SurveyId } from "@/lib/surveys";

/** Admin: survey answers. ?survey=signup|pulse|final; &format=csv downloads them. */
export const GET = handler(async (req: Request) => {
  await requireAdmin();
  const u = new URL(req.url);
  const id = (u.searchParams.get("survey") ?? "signup") as SurveyId;
  if (!(id in SURVEYS)) throw new HttpError(404, "No such survey.");
  const rows = await surveyResults(id);
  if (u.searchParams.get("format") === "csv") {
    const qs = SURVEYS[id].questions;
    const cell = (v: unknown) => { const s = Array.isArray(v) ? v.join("; ") : v === undefined ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [["Date", "Name", "Email", ...qs.map((q) => q.text)].map(cell).join(","), ...rows.map((r) => [r.at.slice(0, 10), r.name, r.email, ...qs.map((q) => r.answers[q.id])].map(cell).join(","))];
    return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="astrologersdirect-${id}-survey.csv"` } });
  }
  return json({ survey: SURVEYS[id], responses: rows, finalOpen: await finalSurveyOpen() });
});

/** Admin: open or close the end-of-beta survey ({ finalOpen }). */
export const PUT = handler(async (req: Request) => {
  const admin = await requireAdmin();
  const { finalOpen } = (await readJson(req)) as { finalOpen?: boolean };
  await setFinalSurveyOpen(!!finalOpen);
  await logAdmin(admin.email, "final-survey", "platform", finalOpen ? "open" : "closed");
  return json({ ok: true });
});
