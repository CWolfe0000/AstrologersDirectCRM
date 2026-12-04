import "server-only";
import { and, asc, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { newId, seal, unseal } from "./crypto";
import { HttpError } from "./http";
import { getRecord, getSettings, listCollection, upsertRecord } from "./records";
import { clientUserFor, scope } from "./clientaccess";
import { link, sendMail } from "./mail";
import { ALLOWED_TYPES, exists, keyBelongs, removeObject } from "./storage";

export type Sender = "practitioner" | "client";
/** A file sent with a message. The storage key stays on the server. */
export interface Attachment { name: string; contentType: string; size: number }
type StoredFile = Attachment & { key: string };
export interface Message { id: string; from: Sender; body: string; at: string; readAt: string | null; files?: Attachment[] }
export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 50 * 1024 ** 2;

const MAX = 5000;
/** A second email for the same conversation is held back while the first is still unread, for this long. */
const EMAIL_QUIET_MS = 20 * 60_000;

const t = () => schema.messages;
const toMessage = (r: typeof schema.messages.$inferSelect): Message => {
  const open = unseal<{ body: string; files?: StoredFile[] }>(r.sealed);
  return {
    id: r.id,
    from: r.sender as Sender,
    body: open.body,
    at: r.createdAt.toISOString(),
    readAt: r.readAt?.toISOString() ?? null,
    ...(open.files?.length ? { files: open.files.map((f) => ({ name: f.name, contentType: f.contentType, size: f.size })) } : {}),
  };
};

/** Check the files named in a send request: uploaded to this practice, allowed types, within the limits. */
async function checkFiles(practiceId: string, raw: unknown): Promise<StoredFile[]> {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > MAX_ATTACHMENTS) throw new HttpError(422, `Attach up to ${MAX_ATTACHMENTS} files per message.`);
  const out: StoredFile[] = [];
  for (const x of raw as Record<string, unknown>[]) {
    const name = typeof x?.name === "string" ? x.name.trim().slice(0, 200) : "";
    const contentType = typeof x?.contentType === "string" ? x.contentType : "";
    const size = typeof x?.size === "number" && Number.isFinite(x.size) ? Math.floor(x.size) : 0;
    if (!name || !keyBelongs(x?.key, practiceId) || !ALLOWED_TYPES.includes(contentType) || size <= 0) throw new HttpError(422, "That attachment can’t be sent. Try attaching it again.");
    if (size > MAX_ATTACHMENT_BYTES) throw new HttpError(413, "Attachments can be up to 50 MB each.");
    if (!(await exists(x.key as string))) throw new HttpError(422, "That attachment didn’t finish uploading. Try attaching it again.");
    out.push({ key: x.key as string, name, contentType, size });
  }
  return out;
}

/** One attachment of one message, for whoever may read that conversation. */
export async function attachmentOf(messageId: string, index: number) {
  const [r] = await db().select().from(t()).where(eq(t().id, messageId)).limit(1);
  if (!r) return null;
  const f = unseal<{ files?: StoredFile[] }>(r.sealed).files?.[index];
  return f && keyBelongs(f.key, r.practiceId) ? { practiceId: r.practiceId, clientId: r.clientId, file: f } : null;
}

async function removeFilesOf(rows: (typeof schema.messages.$inferSelect)[]) {
  for (const r of rows) for (const f of unseal<{ files?: StoredFile[] }>(r.sealed).files ?? []) if (keyBelongs(f.key, r.practiceId)) await removeObject(f.key);
}

/** One conversation (oldest first). */
export async function thread(practiceId: string, clientId: string): Promise<Message[]> {
  const rows = await db().select().from(t()).where(and(eq(t().practiceId, practiceId), eq(t().clientId, clientId))).orderBy(asc(t().createdAt));
  return rows.map(toMessage);
}

/** The practice's conversations: last message and unread count (from the client) per client. */
export async function inbox(practiceId: string) {
  const rows = await db()
    .select({
      clientId: t().clientId,
      last: sql<Date>`max(${t().createdAt})`,
      unread: sql<number>`count(*) filter (where ${t().sender} = 'client' and ${t().readAt} is null)`,
    })
    .from(t())
    .where(eq(t().practiceId, practiceId))
    .groupBy(t().clientId)
    .orderBy(desc(sql`max(${t().createdAt})`));
  const out = [];
  for (const r of rows) {
    const [lastRow] = await db().select().from(t()).where(and(eq(t().practiceId, practiceId), eq(t().clientId, r.clientId))).orderBy(desc(t().createdAt)).limit(1);
    out.push({ clientId: r.clientId, at: new Date(r.last).toISOString(), unread: Number(r.unread), last: lastRow ? toMessage(lastRow) : null });
  }
  return out;
}

export async function unreadCount(practiceId: string, reader: Sender, clientId?: string) {
  const other: Sender = reader === "practitioner" ? "client" : "practitioner";
  const [r] = await db()
    .select({ n: sql<number>`count(*)` })
    .from(t())
    .where(and(eq(t().practiceId, practiceId), eq(t().sender, other), isNull(t().readAt), ...(clientId ? [eq(t().clientId, clientId)] : [])));
  return Number(r?.n ?? 0);
}

/** Mark everything the other side sent in a conversation as read. */
export async function markRead(practiceId: string, clientId: string, reader: Sender) {
  const other: Sender = reader === "practitioner" ? "client" : "practitioner";
  await db().update(t()).set({ readAt: new Date() }).where(and(eq(t().practiceId, practiceId), eq(t().clientId, clientId), eq(t().sender, other), isNull(t().readAt)));
}

/** Send a message, then tell the other side in the app and (unless one is already waiting unread) by email. */
export async function send(practiceId: string, clientId: string, from: Sender, raw: unknown, rawFiles?: unknown): Promise<Message> {
  const body = typeof raw === "string" ? raw.trim() : "";
  const files = await checkFiles(practiceId, rawFiles);
  if (!body && !files.length) throw new HttpError(422, "Write a message first.");
  if (body.length > MAX) throw new HttpError(422, `Messages can be up to ${MAX.toLocaleString()} characters.`);
  const person = await getRecord(practiceId, "people", clientId);
  const client = await getRecord(practiceId, "clients", clientId);
  if (!person || !client) throw new HttpError(404, "Client not found.");

  // Was there already an unread message from this sender recently? Then don't email again.
  const [recent] = await db()
    .select({ id: t().id })
    .from(t())
    .where(and(eq(t().practiceId, practiceId), eq(t().clientId, clientId), eq(t().sender, from), isNull(t().readAt), gt(t().createdAt, new Date(Date.now() - EMAIL_QUIET_MS))))
    .limit(1);

  const row = { id: newId("msg"), practiceId, clientId, sender: from, sealed: seal(files.length ? { body, files } : { body }) };
  const [saved] = await db().insert(t()).values(row).returning();
  const msg = toMessage(saved!);

  const settings = await getSettings(practiceId);
  const pr = (settings?.practitioner ?? {}) as { name?: string; firstName?: string; email?: string; practice?: string };
  const astrologer = pr.name ?? "Your astrologer";
  const first = String(person.firstName ?? "Your client");
  const text = body || (files.length === 1 ? `Sent a file: ${files[0]!.name}` : `Sent ${files.length} files`);
  const preview = text.length > 280 ? `${text.slice(0, 277)}…` : text;
  const at = new Date().toISOString().slice(0, 19);

  if (from === "practitioner") {
    const u = await clientUserFor(practiceId, clientId);
    if (u) {
      await upsertRecord(practiceId, "portalNotifications", { id: newId("pn"), clientId, title: `New Message From ${pr.firstName ?? astrologer}`, body: preview.slice(0, 200), at, read: false, href: "/portal/messages" });
      if (!recent && u.emailVerifiedAt)
        await sendMail(u.email, `New Message From ${astrologer}`, `Hi ${first},\n\n${astrologer} sent you a message:\n\n${preview}\n\nRead and reply in your client portal:\n${link(`/portal/messages?practice=${encodeURIComponent(practiceId)}`)}\n`);
    }
  } else {
    await upsertRecord(practiceId, "notifications", { id: newId("n"), type: "client", title: "New Message", body: `${first} ${String(person.lastName ?? "")}`.trim() + `: ${preview.slice(0, 160)}`, at, read: false, href: `/app/messages?client=${encodeURIComponent(clientId)}` });
    if (!recent) {
      const to = pr.email?.includes("@") ? pr.email : (await ownerEmail(practiceId));
      if (to) await sendMail(to, `New Message From ${first}`, `${first} ${String(person.lastName ?? "")}`.trim() + ` sent you a message:\n\n${preview}\n\nReply in AstrologersDirect:\n${link(`/app/messages?client=${encodeURIComponent(clientId)}`)}\n`);
    }
  }
  return msg;
}

async function ownerEmail(practiceId: string) {
  const [u] = await db().select({ email: schema.users.email }).from(schema.users).where(and(eq(schema.users.practiceId, practiceId), eq(schema.users.role, "owner"))).limit(1);
  return u?.email ?? null;
}

/** When a client record is deleted, its conversation goes too. */
export async function deleteThread(practiceId: string, clientId: string) {
  await removeFilesOf(await db().select().from(t()).where(and(eq(t().practiceId, practiceId), eq(t().clientId, clientId))));
  await db().delete(t()).where(and(eq(t().practiceId, practiceId), eq(t().clientId, clientId)));
}
export async function deleteAllMessages(practiceId: string) {
  await db().delete(t()).where(eq(t().practiceId, practiceId));
}

/** Names for an inbox (people records are encrypted per practice). */
export async function clientNames(practiceId: string) {
  const people = await listCollection(practiceId, "people");
  return Object.fromEntries(people.map((p) => [String(p.id), `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim()]));
}

export { scope };
