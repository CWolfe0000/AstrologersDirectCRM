import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/server/db";
import { linksFor, resolveScoped } from "@/lib/server/clientaccess";
import { handler, HttpError, json, readJson, requireUser } from "@/lib/server/http";
import { RESEARCH_CONSENT_VERSION } from "@/lib/predictive-observations";

const table = schema.predictiveClientPermissions;
const input = z.object({
  practice: z.string().min(1).max(200),
  checkInsEnabled: z.boolean(),
  research: z.enum(["unchanged", "accepted", "declined", "withdrawn"]),
  consentVersion: z.string().optional(),
}).strict();

export const GET = handler(async () => {
  const user = await requireUser("client");
  const links = await linksFor(user.id);
  return json({ practices: await Promise.all(links.map(async (link) => {
    const [row] = await db().select().from(table)
      .where(and(eq(table.practiceId, link.practiceId), eq(table.clientId, link.clientId)));
    const [practice] = await db().select({ name: schema.practices.name }).from(schema.practices)
      .where(eq(schema.practices.id, link.practiceId));
    return { practice: link.practiceId, name: practice?.name ?? "Your astrologer",
      checkInsEnabled: row?.checkInsEnabled ?? false,
      consent: row?.consent ?? "not-asked", consentVersion: row?.consentVersion ?? null };
  })), consentVersion: RESEARCH_CONSENT_VERSION });
});

export const PUT = handler(async (req: Request) => {
  const user = await requireUser("client");
  const parsed = input.safeParse(await readJson(req, 4096));
  if (!parsed.success) throw new HttpError(422, "Invalid observation permissions.");
  const { practice, checkInsEnabled, research } = parsed.data;
  // Acceptance is unavailable until the full disclosure and consent audit workflow is implemented.
  if (research === "accepted") throw new HttpError(409, "Research enrollment is not yet available.");
  const { practiceId, clientId } = await resolveScoped(user, practice + "~permissions");
  const consentUpdate = research === "unchanged" ? {} : {
    consent: research, consentVersion: RESEARCH_CONSENT_VERSION, consentAt: new Date(),
  };
  await db().insert(table).values({ practiceId, clientId, checkInsEnabled, ...consentUpdate })
    .onConflictDoUpdate({ target: [table.practiceId, table.clientId],
      set: { checkInsEnabled, ...consentUpdate, updatedAt: new Date() } });
  return json({ saved: true });
});
