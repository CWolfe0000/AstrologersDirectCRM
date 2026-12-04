import { handler, HttpError, requireUser } from "@/lib/server/http";
import { linksFor } from "@/lib/server/clientaccess";
import { attachmentOf } from "@/lib/server/messages";
import { serveObject } from "@/lib/server/storage";

/** Open a file sent with a message: the practitioner of that practice, or the client the conversation is with. */
export const GET = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const url = new URL(req.url);
  const a = await attachmentOf((await ctx.params).id, Number(url.searchParams.get("i") ?? 0) | 0);
  if (!a) throw new HttpError(404, "File not found.");
  const allowed =
    user.role === "client"
      ? (await linksFor(user.id)).some((l) => l.practiceId === a.practiceId && l.clientId === a.clientId)
      : user.practiceId === a.practiceId;
  if (!allowed) throw new HttpError(404, "File not found.");
  return serveObject(req, a.file.key, { download: url.searchParams.get("download") === "1", fileName: a.file.name, contentType: a.file.contentType });
});
