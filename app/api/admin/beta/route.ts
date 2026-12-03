import { handler, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";
import { betaMetrics } from "@/lib/server/beta-metrics";

/** Admin: beta measures (setup, first use, weekly active, surveys). */
export const GET = handler(async () => {
  await requireAdmin();
  return json(await betaMetrics());
});
