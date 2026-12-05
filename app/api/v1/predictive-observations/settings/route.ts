import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/server/db";
import { handler, HttpError, json, readJson, requireUser } from "@/lib/server/http";
import { DEFAULT_PRACTICE_OBSERVATION_SETTINGS } from "@/lib/predictive-observations";

const table = schema.predictivePracticeSettings;
const input = z.object({
  checkInsEnabled: z.boolean(),
  sharedResearchEnabled: z.boolean(),
  delivery: z.enum(["manual", "automatic"]),
}).strict();

export const GET = handler(async () => {
  const user = await requireUser("owner");
  const [row] = await db().select().from(table).where(eq(table.practiceId, user.practiceId));
  return json({ settings: row ? {
    checkInsEnabled: row.checkInsEnabled,
    sharedResearchEnabled: row.sharedResearchEnabled,
    delivery: row.delivery,
  } : DEFAULT_PRACTICE_OBSERVATION_SETTINGS, automationAvailable: process.env.PREDICTIVE_OBSERVATION_AUTOMATION === "enabled" });
});

export const PUT = handler(async (req: Request) => {
  const user = await requireUser("owner");
  const parsed = input.safeParse(await readJson(req, 4096));
  if (!parsed.success) throw new HttpError(422, "Invalid observation settings.");
  const settings = parsed.data;
  await db().insert(table).values({ practiceId: user.practiceId, ...settings })
    .onConflictDoUpdate({ target: table.practiceId, set: { ...settings, updatedAt: new Date() } });
  return json({ settings });
});
