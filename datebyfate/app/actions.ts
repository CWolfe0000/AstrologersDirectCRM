"use server";

import { and, eq, ne } from "drizzle-orm";
import { chartSynthesis, type Synthesis } from "@/lib/reading/synthesis";
import { ensureOverrides } from "@/lib/server/overrides";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Chart } from "@/lib/astro/types";
import { birthSchema, homeSchema, personFromForm, type PersonKind } from "@/lib/people";
import type { Interval } from "@/lib/plans";
import { elementReading } from "@/lib/reading/elements";
import { ownPattern, placementsOf, type OwnPattern, type Placement } from "@/lib/reading/own";
import { consumeEmailToken, consumeResetToken, createSession, currentSessionId, destroySession, hashPassword, issueEmailToken, issueResetToken, passwordProblem, rateLimit, requireUser, verifyPassword } from "@/lib/server/auth";
import { packEmail, unpackEmail } from "@/lib/email-token";
import { billingConfigured, cancelSubscriptionNow, checkoutUrl, portalUrl } from "@/lib/server/billing";
import { chartFor } from "@/lib/server/charts";
import { revalidateMoonChoice } from "@/lib/server/moon-day";
import { newId } from "@/lib/server/crypto";
import { db, schema } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { sendMail } from "@/lib/server/mail";
import { deletePerson, saveHome, savePerson } from "@/lib/server/people";

export type FormState = { error?: string; ok?: string } | undefined;

const BUSY = "Too many attempts. Please wait a few minutes and try again.";
const emailSchema = z.string().trim().toLowerCase().email().max(200);

/* ---------- Accounts ---------- */

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("signup", 10, 3_600_000))) return { error: BUSY };
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const email = emailSchema.safeParse(form.get("email"));
  const password = String(form.get("password") ?? "");
  if (!name) return { error: "Enter your first name." };
  if (!email.success) return { error: "Enter a valid email address." };
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  const id = newId("u");
  const created = await db().insert(schema.users).values({ id, email: email.data, name, passwordHash: await hashPassword(password) }).onConflictDoNothing().returning();
  if (created.length === 0) return { error: "There is already an account with that email. Sign in instead." };
  await createSession(id);
  redirect("/app");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("login", 20, 900_000))) return { error: BUSY };
  const email = emailSchema.safeParse(form.get("email"));
  const password = String(form.get("password") ?? "");
  const wrong = { error: "That email and password don’t match." };
  if (!email.success) return wrong;
  const [u] = await db().select().from(schema.users).where(eq(schema.users.email, email.data));
  if (u?.lockedUntil && u.lockedUntil > new Date()) return { error: "Too many wrong passwords. Try again in 15 minutes, or reset your password." };
  if (!(await verifyPassword(password, u?.passwordHash ?? null)) || !u) {
    if (u) {
      const failed = u.failedLogins + 1;
      await db().update(schema.users).set({ failedLogins: failed >= 8 ? 0 : failed, lockedUntil: failed >= 8 ? new Date(Date.now() + 900_000) : null }).where(eq(schema.users.id, u.id));
    }
    return wrong;
  }
  await db().update(schema.users).set({ failedLogins: 0, lockedUntil: null }).where(eq(schema.users.id, u.id));
  await createSession(u.id);
  redirect("/app/today");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("reset", 5, 3_600_000))) return { error: BUSY };
  const email = emailSchema.safeParse(form.get("email"));
  if (email.success) {
    const [u] = await db().select().from(schema.users).where(eq(schema.users.email, email.data));
    if (u) {
      const token = await issueResetToken(u.id);
      await sendMail(u.email, "Reset your DateByFate password", `Hi ${u.name},\n\nUse this link to choose a new password. It works once and expires in two hours.\n\n${env.appUrl}/reset?token=${token}\n\nIf you didn’t ask for this, you can ignore this email.`);
    }
  }
  // The same answer whether or not the account exists.
  return { ok: "If there is an account with that email, we’ve sent a link to reset the password." };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("reset-use", 10, 3_600_000))) return { error: BUSY };
  const password = String(form.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  const userId = await consumeResetToken(String(form.get("token") ?? ""));
  if (!userId) return { error: "This link has expired or was already used. Ask for a new one." };
  await db().update(schema.users).set({ passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null }).where(eq(schema.users.id, userId));
  // Signs out every device, then signs this one in.
  await db().delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  await createSession(userId);
  redirect("/app");
}

/** Signed in: change the password. Needs the current one, and signs every other device out. */
export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await rateLimit("change-password", 10, 3_600_000))) return { error: BUSY };
  const current = String(form.get("current") ?? ""), next = String(form.get("next") ?? ""), again = String(form.get("again") ?? "");
  const [u] = await db().select().from(schema.users).where(eq(schema.users.id, user.id));
  if (!u || !(await verifyPassword(current, u.passwordHash))) return { error: "Your current password isn’t right." };
  const problem = passwordProblem(next);
  if (problem) return { error: problem };
  if (next !== again) return { error: "The two new passwords don’t match." };
  if (next === current) return { error: "Choose a password different from your current one." };
  await db().update(schema.users).set({ passwordHash: await hashPassword(next), failedLogins: 0, lockedUntil: null }).where(eq(schema.users.id, user.id));
  const keep = await currentSessionId();
  await db().delete(schema.sessions).where(keep ? and(eq(schema.sessions.userId, user.id), ne(schema.sessions.id, keep)) : eq(schema.sessions.userId, user.id));
  return { ok: "Your password is changed. Every other device has been signed out." };
}

/** Signed in: ask to change the email. A link goes to the NEW address, and nothing changes until it is opened. */
export async function requestEmailChange(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await rateLimit("change-email", 6, 3_600_000))) return { error: BUSY };
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  const [u] = await db().select().from(schema.users).where(eq(schema.users.id, user.id));
  if (!u || !(await verifyPassword(String(form.get("current") ?? ""), u.passwordHash))) return { error: "Your current password isn’t right." };
  if (email.data === u.email) return { error: "That is already your email address." };
  const answer = { ok: `If ${email.data} can be used, we’ve sent a confirmation link to it. Your email changes when you open the link, within two hours.` };
  const [taken] = await db().select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email.data));
  // The same answer whether or not the address already has an account.
  if (taken) return answer;
  const token = await issueEmailToken(user.id, email.data);
  await sendMail(email.data, "Confirm your new DateByFate email", `Hi ${u.name},\n\nOpen this link, while signed in, to make this your DateByFate email address. It works once and expires in two hours.\n\n${env.appUrl}/app/account/confirm-email?token=${token}&to=${packEmail(email.data)}\n\nIf you didn’t ask for this, you can ignore this email and nothing will change.`);
  await sendMail(u.email, "A change of your DateByFate email was requested", `Hi ${u.name},\n\nSomeone signed in to your account asked to change its email address to ${email.data}. Nothing changes unless that address’s owner opens the link we sent there.\n\nIf this wasn’t you, change your password now.`);
  return answer;
}

/** Signed in, from the emailed link: make the new address the account's email. */
export async function confirmEmailChange(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await rateLimit("confirm-email", 10, 3_600_000))) return { error: BUSY };
  const email = unpackEmail(String(form.get("to") ?? ""));
  if (!email) return { error: "This link is not valid. Ask for a new one from your account page." };
  const owner = await consumeEmailToken(String(form.get("token") ?? ""), email);
  if (!owner || owner !== user.id) return { error: "This link has expired, was already used, or belongs to a different account. Ask for a new one from your account page." };
  const [old] = await db().select({ email: schema.users.email, name: schema.users.name }).from(schema.users).where(eq(schema.users.id, user.id));
  try {
    await db().update(schema.users).set({ email }).where(eq(schema.users.id, user.id));
  } catch {
    return { error: "That address can’t be used. Ask for a new link with a different one." };
  }
  if (old) await sendMail(old.email, "Your DateByFate email was changed", `Hi ${old.name},\n\nThe email address on your DateByFate account is now ${email}. If this wasn’t you, reset your password right away.`);
  redirect("/app/account?email=changed");
}

export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (String(form.get("confirm") ?? "").trim().toLowerCase() !== "delete") return { error: "Type DELETE to confirm." };
  const [u] = await db().select().from(schema.users).where(eq(schema.users.id, user.id));
  if (u?.stripeSubscriptionId && u.subscriptionStatus && !["canceled", "incomplete_expired"].includes(u.subscriptionStatus)) {
    try {
      await cancelSubscriptionNow(u.stripeSubscriptionId);
    } catch (e) {
      console.error("Could not cancel subscription on account deletion", e);
      return { error: "We couldn’t cancel your subscription, so your account was not deleted. Cancel it under Manage billing, then try again." };
    }
  }
  await db().delete(schema.users).where(eq(schema.users.id, user.id)); // people, sessions and tokens go with it
  await destroySession();
  redirect("/?deleted=1");
}

/* ---------- The free reading (no account) ---------- */

export type FreeReading = { error: string } | { pattern: OwnPattern; placements: Placement[]; elements: ReturnType<typeof elementReading>; chart: Chart; synthesis: Synthesis };

export async function freeReading(input: unknown): Promise<FreeReading> {
  if (!(await rateLimit("free-reading", 30, 3_600_000))) return { error: BUSY };
  const birth = birthSchema.safeParse(input);
  if (!birth.success) return { error: birth.error.issues[0]?.message ?? "Check the birth details." };
  await ensureOverrides(); // the owner's edits to the reading library
  const chart = chartFor(birth.data);
  return { pattern: ownPattern(chart), placements: placementsOf(chart), elements: elementReading(chart), chart, synthesis: chartSynthesis(chart) };
}

/* ---------- People ---------- */

async function savePersonFrom(kind: PersonKind, form: FormData): Promise<FormState | string> {
  const user = await requireUser();
  const parsed = personFromForm(form);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details." };
  try {
    // A selected Moon sign is only kept when it is one of the two the Moon was in on that local birth day.
    const data = { ...parsed.data, moonChoice: revalidateMoonChoice(parsed.data.birth, parsed.data.moonChoice) };
    return await savePerson(user.id, kind, data, String(form.get("id") ?? "") || undefined);
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function saveSelf(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  // The details page also lets a member change the name they are addressed by.
  const typed = form.get("displayName");
  const name = typeof typed === "string" ? typed.trim() : user.name;
  if (!name || name.length > 60) return { error: "Enter your name, up to 60 characters." };
  form.set("name", name);
  const r = await savePersonFrom("self", form);
  if (typeof r !== "string") return r;
  if (name !== user.name) await db().update(schema.users).set({ name }).where(eq(schema.users.id, user.id));
  revalidatePath("/app", "layout");
  redirect("/app");
}

/** A partner, past or current, or someone new: the form's status decides how they are stored. */
export async function savePartner(_: FormState, form: FormData): Promise<FormState> {
  const r = await savePersonFrom(form.get("status") === "past" ? "ex" : "match", form);
  if (typeof r !== "string") return r;
  revalidatePath("/app", "layout");
  redirect(`/app/people/${r}`);
}

export async function removePerson(form: FormData) {
  const user = await requireUser();
  await deletePerson(user.id, String(form.get("id") ?? ""));
  revalidatePath("/app", "layout");
  redirect("/app/people");
}

export async function saveWhereYouLive(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const home = homeSchema.safeParse({ place: String(form.get("place") ?? ""), lat: Number(form.get("lat") ?? NaN), lon: Number(form.get("lon") ?? NaN), tz: String(form.get("tz") ?? "") });
  if (!home.success) return { error: "Choose a place from the list." };
  try {
    await saveHome(user.id, home.data);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/app/practice");
  return { ok: `Saved. Times below are for ${home.data.place}.` };
}

/* ---------- Billing ---------- */

export async function startCheckout(form: FormData) {
  const user = await requireUser();
  if (!billingConfigured()) redirect("/pricing?billing=unavailable");
  const interval: Interval = form.get("interval") === "yearly" ? "yearly" : "monthly";
  let url: string;
  try {
    url = await checkoutUrl(user.id, interval);
  } catch (e) {
    console.error("Checkout failed", e);
    redirect("/pricing?billing=error");
  }
  redirect(url);
}

export async function openBillingPortal() {
  const user = await requireUser();
  let url: string;
  try {
    url = await portalUrl(user.id);
  } catch (e) {
    console.error("Billing portal failed", e);
    redirect("/app/account?billing=error");
  }
  redirect(url);
}
