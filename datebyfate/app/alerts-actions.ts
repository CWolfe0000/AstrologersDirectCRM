"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions";
import { setAlertsEnabled } from "@/lib/server/alerts";
import { requireUser } from "@/lib/server/auth";

/** The Email Alerts switch on the account page. */
export async function saveAlerts(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const on = form.get("alerts") === "on";
  if (on && !user.premium) return { error: "Email alerts are for subscribers." };
  await setAlertsEnabled(user.id, on);
  revalidatePath("/app/account");
  return { ok: on ? "Email alerts are on." : "Email alerts are off." };
}
