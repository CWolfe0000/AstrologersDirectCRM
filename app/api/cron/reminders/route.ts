import { timingSafeEqual } from "node:crypto";
import { sendDueReminders, sendDueWorkReminders } from "@/lib/server/reminders";
import { expireAbandoned } from "@/lib/server/payments";
import { sendWelcomeEmails } from "@/lib/server/welcome";

/**
 * Scheduled job (Vercel Cron calls it with "Authorization: Bearer $CRON_SECRET").
 * Sends consultation and Between Sessions reminder emails that are due.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("Set CRON_SECRET to enable scheduled jobs.", { status: 503 });
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response("Unauthorized", { status: 401 });
  const consultations = await sendDueReminders();
  const work = await sendDueWorkReminders();
  const expired = await expireAbandoned();
  const welcome = await sendWelcomeEmails();
  // Run only after the existing reminders. Keep an experimental job failure
  // from interfering with consultation and work reminders.
  let predictive = { enabled: false, scanned: 0, scheduled: 0, notified: 0, failed: 0 };
  if (process.env.PREDICTIVE_OBSERVATION_AUTOMATION === "enabled") {
    try {
      const { runPredictiveObservationJob } = await import("@/lib/server/predictive-observation-job");
      predictive = await runPredictiveObservationJob();
    } catch {
      predictive = { ...predictive, enabled: true, failed: 1 };
    }
  }
  return Response.json({ expired, welcome, sent: consultations.sent + work.sent, consultations: consultations.sent, work: work.sent, predictive });
}
