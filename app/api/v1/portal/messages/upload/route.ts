import { z } from "zod";
import { handler, HttpError, json, rateLimit, readJson, requireUser } from "@/lib/server/http";
import { linksFor } from "@/lib/server/clientaccess";
import { ALLOWED_TYPES, createUpload } from "@/lib/server/storage";
import { MAX_ATTACHMENT_BYTES } from "@/lib/server/messages";

const Body = z.object({ practiceId: z.string().min(1).max(80), fileName: z.string().min(1).max(300), contentType: z.string().max(120), size: z.number().int().positive() }).strict();

/** A client starts an upload for a message attachment to one of their astrologers. */
export const POST = handler(async (req) => {
  rateLimit(req, "portal-upload", 40, 3_600_000);
  const user = await requireUser("client");
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(422, "Invalid upload request.");
  const { practiceId, fileName, contentType, size } = parsed.data;
  if (!(await linksFor(user.id)).some((l) => l.practiceId === practiceId)) throw new HttpError(404, "Not found.");
  if (!ALLOWED_TYPES.includes(contentType)) throw new HttpError(415, "This file type isn’t supported. Attach a PDF, Word document, image, audio or video file.");
  if (size > MAX_ATTACHMENT_BYTES) throw new HttpError(413, "Attachments can be up to 50 MB each.");
  return json(await createUpload(practiceId, fileName, contentType, size));
});
