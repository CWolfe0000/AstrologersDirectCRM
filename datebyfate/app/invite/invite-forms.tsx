"use client";

import { useActionState, useState } from "react";
import { createInviteLink, saveInviteBirth } from "@/app/invite-actions";
import { BirthFields } from "@/components/birth-fields";
import { Notice, Submit } from "@/components/forms";
import type { Birth } from "@/lib/astro/types";

/** Member side: makes a link and shows it once, with a button to copy it. */
export function CreateInvite({ personId, name }: { personId: string; name: string }) {
  const [state, action] = useActionState(createInviteLink, undefined);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!state?.link) return;
    try {
      await navigator.clipboard.writeText(state.link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="space-y-4">
      <form action={action} onSubmit={() => setCopied(false)}>
        <input type="hidden" name="personId" value={personId} />
        <Submit>{state?.link ? "Create Another Link" : "Create Invite Link"}</Submit>
      </form>
      {state?.error && <Notice state={{ error: state.error }} />}
      {state?.link && (
        <div className="rounded-xl border border-accent-200 bg-accent-50 p-4">
          <label className="label" htmlFor="invite-link">Invite Link For {name}</label>
          <div className="flex flex-wrap gap-2">
            <input id="invite-link" readOnly value={state.link} className="input min-w-0 flex-1" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn-dark" onClick={copy}>{copied ? "Copied" : "Copy Link"}</button>
          </div>
          <p className="mt-2 text-sm text-ink-2" role="status">Copy it now. For safety the link is not kept and cannot be shown again; if you lose it, create another.</p>
        </div>
      )}
    </div>
  );
}

/** Public side: the invited person's own birth details. */
export function InviteBirthForm({ token, initial, answered }: { token: string; initial: Birth; answered: boolean }) {
  const [state, action] = useActionState(saveInviteBirth, undefined);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="token" value={token} />
      <BirthFields who="you" initial={initial} />
      <Notice state={state} />
      <Submit>{answered ? "Save My Details" : "Save And See The Report"}</Submit>
    </form>
  );
}
