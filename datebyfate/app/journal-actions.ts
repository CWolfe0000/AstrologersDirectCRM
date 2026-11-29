"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions";
import { journalFromForm } from "@/lib/journal";
import { requireUser } from "@/lib/server/auth";
import { addEntry, deleteEntry, updateEntry } from "@/lib/server/journal";

const refresh = () => {
  revalidatePath("/app/journal");
  revalidatePath("/app/timeline");
};

/** Adds an entry to the member's journal, or saves a change to one of theirs (the form carries its id). */
export async function saveJournalEntry(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = journalFromForm(form);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the entry and try again." };
  const id = typeof form.get("id") === "string" ? (form.get("id") as string) : "";
  try {
    if (id) await updateEntry(user.id, id, parsed.data);
    else await addEntry(user.id, parsed.data);
  } catch (e) {
    return { error: (e as Error).message };
  }
  refresh();
  return { ok: id ? "Saved." : "Added to your journal." };
}

export async function removeJournalEntry(form: FormData) {
  const user = await requireUser();
  await deleteEntry(user.id, String(form.get("id") ?? ""));
  refresh();
}
