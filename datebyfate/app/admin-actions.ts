"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions";
import type { Reading } from "@/lib/reading/context";
import { entry, readingProblem, tidy } from "@/lib/reading/library";
import { getUser } from "@/lib/server/auth";
import { isAdmin, removeOverride, saveOverride } from "@/lib/server/overrides";

const REFUSED = "You do not have access to the reading library.";

/** The signed-in admin, or null. Every action here refuses anyone else. */
async function admin() {
  const user = await getUser();
  return isAdmin(user) ? user : null;
}

/** Save the owner's edited text for one entry of the reading library. */
export async function saveReading(_: FormState, form: FormData): Promise<FormState> {
  const user = await admin();
  if (!user) return { error: REFUSED };
  const key = String(form.get("key") ?? "");
  if (!entry(key)) return { error: "That reading is not in the library." };
  const reading: Reading = tidy({ core: String(form.get("core") ?? ""), expressions: form.getAll("expression").map(String) });
  const problem = readingProblem(reading);
  if (problem) return { error: problem };
  try {
    await saveOverride(key, reading, user.email);
  } catch (err) {
    console.error("[library] Save failed.", err);
    return { error: "The text could not be saved. Nothing was changed; please try again." };
  }
  revalidatePath("/app", "layout");
  return { ok: "Saved. Members see the new text within half a minute." };
}

/** Take the edited text off, so the built-in text shows again. */
export async function restoreReading(_: FormState, form: FormData): Promise<FormState> {
  const user = await admin();
  if (!user) return { error: REFUSED };
  const key = String(form.get("key") ?? "");
  if (!entry(key)) return { error: "That reading is not in the library." };
  try {
    await removeOverride(key);
  } catch (err) {
    console.error("[library] Restore failed.", err);
    return { error: "The built-in text could not be restored. Nothing was changed; please try again." };
  }
  revalidatePath("/app", "layout");
  return { ok: "The built-in text is back." };
}
