import { handler, HttpError, json, requireUser } from "@/lib/server/http";
import { linksFor } from "@/lib/server/clientaccess";
import { keyBelongs, receiveLocalUpload, storageDriver } from "@/lib/server/storage";

/** Development stand-in for the storage bucket (STORAGE_DRIVER=local). */
export const PUT = handler(async (req) => {
  if (storageDriver() !== "local") throw new HttpError(404, "Not found.");
  const user = await requireUser();
  // A client uploads a message attachment into the practice of an astrologer they see.
  const practices = user.role === "client" ? (await linksFor(user.id)).map((l) => l.practiceId) : [user.practiceId];
  const ticket = new URL(req.url).searchParams.get("ticket") ?? "";
  try {
    const r = await receiveLocalUpload(ticket, practices, req.headers.get("content-type"), req.body);
    if (!practices.some((p) => keyBelongs(r.key, p))) throw new HttpError(403, "Not allowed.");
    return json({ ok: true, key: r.key, bytes: r.bytes });
  } catch (e) {
    const err = e as Error & { status?: number };
    if (e instanceof HttpError) throw e;
    throw new HttpError(err.status ?? 500, err.message);
  }
});
