import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/server/db";
import { handler, HttpError, json, readJson, requireUser } from "@/lib/server/http";

const table = schema.predictiveClientPermissions;
const input = z.object({ clientId: z.string().min(1).max(200), excludedFromSharedResearch: z.boolean() }).strict();

// A practitioner can exclude a client, but cannot grant or revoke that client's consent.
export const PUT = handler(async (req: Request) => {
  const user = await requireUser("owner");
  const parsed = input.safeParse(await readJson(req, 4096));
  if (!parsed.success) throw new HttpError(422, "Invalid client research settings.");
  const { clientId, excludedFromSharedResearch } = parsed.data;
  const [client] = await db().select({ id: schema.clients.id }).from(schema.clients)
    .where(and(eq(schema.clients.practiceId, user.practiceId), eq(schema.clients.id, clientId)));
  if (!client) throw new HttpError(404, "Client not found.");
  await db().insert(table).values({ practiceId: user.practiceId, clientId, excludedFromSharedResearch })
    .onConflictDoUpdate({ target: [table.practiceId, table.clientId], set: { excludedFromSharedResearch, updatedAt: new Date() } });
  return json({ excludedFromSharedResearch });
});
