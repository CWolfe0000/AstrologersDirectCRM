"use client";

import { useActionState } from "react";
import { saveAlerts } from "@/app/alerts-actions";
import { Notice, Submit } from "./forms";

/** Turns email alerts on or off (account page). */
export function AlertsForm({ on }: { on: boolean }) {
  const [state, action] = useActionState(saveAlerts, undefined);
  return (
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="alerts" value={on ? "off" : "on"} />
      <Notice state={state} />
      <Submit className={on ? "btn-ghost" : "btn-primary"}>{on ? "Turn Alerts Off" : "Turn Alerts On"}</Submit>
    </form>
  );
}
