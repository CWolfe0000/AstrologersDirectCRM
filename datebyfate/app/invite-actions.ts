"use server";

import { revalidatePath } from "next/cache";
import { birthSchema } from "@/lib/people";
import { rateLimit, requireUser } from "@/lib/server/auth";
import { answerInvite, createInvite, invitePath, revokeInvite } from "@/lib/server/invites";

export type InviteLinkState = { error?: string; link?: string } | undefined;
export type InviteAnswerState = { error?: string; ok?: string } | undefined;

const BUSY = "Too many attempts. Please wait a few minutes and try again.";
const GONE = "This link is not valid, or it has expired or been withdrawn.";

/* ---------- Member side (signed in, subscribers) ---------- */

/** Makes a link for one person. The address is returned once and never stored. */
export async function createInviteLink(_: InviteLinkState, form: FormData): Promise<InviteLinkState> {
  const user = await requireUser();
  if (!user.premium) return { error: "Inviting your partner is for subscribers." };
  const personId = String(form.get("personId") ?? "");
  try {
    const link = await createInvite(user.id, personId);
    revalidatePath(`/app/people/${personId}/share`);
    return { link };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function revokeInviteLink(form: FormData) {
  const user = await requireUser();
  await revokeInvite(user.id, String(form.get("inviteId") ?? ""));
  revalidatePath(`/app/people/${String(form.get("personId") ?? "")}/share`);
}

/* ---------- Public side (no account) ---------- */

/** The invited person's own birth details, validated like the person form and saved onto their record. */
export async function saveInviteBirth(_: InviteAnswerState, form: FormData): Promise<InviteAnswerState> {
  if (!(await rateLimit("invite-save", 20, 3_600_000))) return { error: BUSY };
  const token = String(form.get("token") ?? "");
  const time = String(form.get("time") ?? "");
  const parsed = birthSchema.safeParse({
    date: String(form.get("date") ?? ""),
    time: form.get("timeUnknown") || !time ? null : time,
    place: String(form.get("place") ?? ""),
    lat: Number(form.get("lat") ?? NaN),
    lon: Number(form.get("lon") ?? NaN),
    tz: String(form.get("tz") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details." };
  if (!(await answerInvite(token, parsed.data))) return { error: GONE };
  revalidatePath(invitePath(token));
  revalidatePath("/app", "layout");
  return { ok: "Saved. Your shared report is below." };
}
