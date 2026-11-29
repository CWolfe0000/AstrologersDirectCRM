import "server-only";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import type { Birth, Chart } from "@/lib/astro/types";
import type { Person } from "@/lib/people";
import { chartFor } from "./charts";
import { newToken, sha256 } from "./crypto";
import { db, schema } from "./db";
import { env } from "./env";
import { getPerson, listPeople, savePerson } from "./people";
import { compositeHouses } from "./readings";

/**
 * Invite links. A member sends one to someone in their People list; whoever opens it can enter that
 * person's own birth details and read the report for the two of them, without an account.
 * The token is made and hashed like a session token (lib/server/crypto.ts): the raw token only
 * lives in the link, and the table keeps its SHA-256.
 */

export const INVITE_DAYS = 30;
/** Links that can be open for one person at a time. */
export const MAX_ACTIVE_INVITES = 5;
const DAY = 86_400_000;

export type InviteState = "active" | "expired" | "revoked";
type InviteTimes = { expiresAt: Date; revokedAt: Date | null };

/* ---------- Pure rules ---------- */

export const inviteExpiry = (from: Date = new Date()) => new Date(from.getTime() + INVITE_DAYS * DAY);

/** Revoked wins over expired. A link stops working at the instant it expires. */
export function inviteState(invite: InviteTimes, now: Date = new Date()): InviteState {
  if (invite.revokedAt) return "revoked";
  return invite.expiresAt.getTime() > now.getTime() ? "active" : "expired";
}

/** What newToken() makes: 32 random bytes, base64url. Anything else is not looked up. */
export const tokenShape = (raw: unknown): raw is string => typeof raw === "string" && /^[A-Za-z0-9_-]{43}$/.test(raw);

/** The stored id of a link, or null for something that cannot be a token. */
export const inviteId = (raw: unknown) => (tokenShape(raw) ? sha256(raw) : null);

export const invitePath = (raw: string) => `/invite/${raw}`;

/** "Alex Morgan" is shown to the invited person as "Alex". */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || "Someone";

/**
 * Everything the public page may know. Only the pair: the member's first name and birth details,
 * and the invited person's birth details. Not the member's email or surname, not where they live,
 * not what the member called the invited person or recorded about the relationship, nobody else.
 */
export interface SharedPair {
  /** The member's first name. */
  inviter: string;
  member: { birth: Birth };
  invited: { birth: Birth };
  /** Latitude of the place the two first met, if the member gave one: the composite houses are cast for it. */
  metLat: number | null;
  answered: boolean;
  expiresAt: string;
}

const birthOnly = (b: Birth): Birth => ({ date: b.date, time: b.time, place: b.place, lat: b.lat, lon: b.lon, tz: b.tz });

export function sharedPair(memberName: string, self: Pick<Person, "birth">, person: Pick<Person, "birth" | "met">, invite: { expiresAt: Date; answeredAt: Date | null }): SharedPair {
  return {
    inviter: firstName(memberName),
    member: { birth: birthOnly(self.birth) },
    invited: { birth: birthOnly(person.birth) },
    metLat: person.met?.lat ?? null,
    answered: !!invite.answeredAt,
    expiresAt: invite.expiresAt.toISOString(),
  };
}

/** The two charts and the composite houses, with the invited person as "you". */
export function chartsOf(pair: SharedPair): { you: Chart; them: Chart; houses: ReturnType<typeof compositeHouses> } {
  const met = pair.metLat === null ? null : { place: "", lat: pair.metLat, lon: 0, tz: "UTC" };
  const side = (birth: Birth) => ({ id: "", kind: "match" as const, name: "", birth, met, chart: chartFor(birth) });
  const you = side(pair.invited.birth);
  const them = side(pair.member.birth);
  return { you: you.chart, them: them.chart, houses: compositeHouses(you, them) };
}

/* ---------- Member side ---------- */

export interface InviteSummary {
  id: string;
  createdAt: Date;
  expiresAt: Date;
  answeredAt: Date | null;
}

/** Links for one person that still work, newest first. */
export async function listInvites(userId: string, personId: string): Promise<InviteSummary[]> {
  return db()
    .select({ id: schema.invites.id, createdAt: schema.invites.createdAt, expiresAt: schema.invites.expiresAt, answeredAt: schema.invites.answeredAt })
    .from(schema.invites)
    .where(and(eq(schema.invites.userId, userId), eq(schema.invites.personId, personId), isNull(schema.invites.revokedAt), gt(schema.invites.expiresAt, new Date())))
    .orderBy(desc(schema.invites.createdAt));
}

/** Makes a link for someone the member has saved (never for the member's own record). Returns the full address, once. */
export async function createInvite(userId: string, personId: string): Promise<string> {
  const person = await getPerson(userId, personId);
  if (!person || person.kind === "self") throw new Error("Not found");
  if ((await listInvites(userId, personId)).length >= MAX_ACTIVE_INVITES) throw new Error(`You can have ${MAX_ACTIVE_INVITES} open links for one person. Revoke one first.`);
  const { raw, hash } = newToken();
  await db().insert(schema.invites).values({ id: hash, userId, personId, expiresAt: inviteExpiry() });
  return env.appUrl + invitePath(raw);
}

export async function revokeInvite(userId: string, id: string) {
  await db().update(schema.invites).set({ revokedAt: new Date() }).where(and(eq(schema.invites.userId, userId), eq(schema.invites.id, id), isNull(schema.invites.revokedAt)));
}

/* ---------- Public side ---------- */

async function activeInvite(raw: unknown) {
  const id = inviteId(raw);
  if (!id) return null;
  const [row] = await db().select().from(schema.invites).where(eq(schema.invites.id, id));
  return row && inviteState(row) === "active" ? row : null;
}

/** The pair behind a link, or null when the link is invalid, expired or revoked, or the report cannot be made. */
export async function loadSharedPair(raw: unknown): Promise<SharedPair | null> {
  const invite = await activeInvite(raw);
  if (!invite) return null;
  const [[user], people] = await Promise.all([db().select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, invite.userId)), listPeople(invite.userId)]);
  const self = people.find((p) => p.kind === "self");
  const person = people.find((p) => p.id === invite.personId && p.kind !== "self");
  if (!user || !self || !person) return null;
  return sharedPair(user.name, self, person, invite);
}

/** Saves the invited person's own birth details onto their record, keeping every other field. False when the link no longer works. */
export async function answerInvite(raw: unknown, birth: Birth): Promise<boolean> {
  const invite = await activeInvite(raw);
  if (!invite) return false;
  const person = await getPerson(invite.userId, invite.personId);
  if (!person || person.kind === "self") return false;
  const { id, kind, ...data } = person;
  await savePerson(invite.userId, kind, { ...data, birth }, id);
  await db().update(schema.invites).set({ answeredAt: new Date() }).where(eq(schema.invites.id, invite.id));
  return true;
}
