"use client";
import * as React from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { DATA_MODE } from "@/lib/utils";
import { DEFAULT_PRACTICE_OBSERVATION_SETTINGS, type PracticeObservationSettings, type ConsentState } from "@/lib/predictive-observations";

const ownerUrl = "/api/v1/predictive-observations/settings";
const portalUrl = "/api/v1/portal/predictive-observations/permissions";

export function PredictiveObservationSettings() {
  const [settings, setSettings] = React.useState<PracticeObservationSettings>({...DEFAULT_PRACTICE_OBSERVATION_SETTINGS});
  const [ready, setReady] = React.useState(false);
  const [automationAvailable, setAutomationAvailable] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  React.useEffect(() => {
    if (DATA_MODE !== "server") return;
    let live = true;
    api<{settings: PracticeObservationSettings; automationAvailable: boolean}>(ownerUrl)
      .then(r => { if (live) {setSettings(r.settings); setAutomationAvailable(r.automationAvailable); setReady(true);} })
      .catch(e => {if (live) setMessage(e.message);});
    return () => {live = false;};
  }, []);
  async function save() {
    setBusy(true); setMessage("");
    try { await api(ownerUrl, {method: "PUT", body: settings}); setMessage("Settings saved."); }
    catch(e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }
  return <Card>
    <CardHeader title="Predictive Observation & Research" description="Choose whether your practice participates in predictive observation and future shared research." />
    <CardBody className="space-y-4 text-[14px]">
      {DATA_MODE !== "server" ? <p>Available in a signed-in practice.</p> : <>
      <fieldset disabled={!ready || busy} className="space-y-4">
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1" checked={settings.checkInsEnabled} onChange={e => setSettings(s => ({...s, checkInsEnabled:e.target.checked}))}/><span>Enable Client Check-Ins<br/><span className="text-muted">Clients must also enable check-ins. Manually scheduled check-ins appear in the client portal.</span></span></label>
        <label className="block">Delivery Preference<select className="mt-1 block w-full rounded border border-line bg-surface p-2" value={settings.delivery} onChange={e => setSettings(s => ({...s, delivery:e.target.value as PracticeObservationSettings["delivery"]}))}><option value="manual">Require My Approval</option><option value="automatic" disabled={!automationAvailable}>Automatic Portal Delivery{automationAvailable ? "" : " (Pilot Disabled)"}</option></select></label>
        <p className="text-muted">{automationAvailable ? "Premium practices can automatically schedule neutral portal check-ins. The pilot uses a 14-day shared-target rule, with no more than one automatic check-in per seven days." : "Automatic delivery is disabled until the scheduling pilot is verified. You can still schedule check-ins manually."}</p>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1" checked={settings.sharedResearchEnabled} onChange={e => setSettings(s => ({...s, sharedResearchEnabled:e.target.checked}))}/><span>Allow Future Shared Research<br/><span className="text-muted">Client permission is also required. No data is currently contributed. Turning this off does not affect private analysis.</span></span></label>
        <Button type="button" disabled={!ready || busy} onClick={save}>Save Settings</Button>
      </fieldset>
      <p role="status" className="text-muted">{message || (!ready ? "Loading settings…" : "")}</p>
      </>}
    </CardBody>
  </Card>;
}

type PortalPermission = {practice:string; name:string; checkInsEnabled:boolean; consent:ConsentState; consentVersion:string|null};
export function PortalPredictiveObservationSettings() {
  const [rows,setRows] = React.useState<PortalPermission[]>([]);
  const [busy,setBusy] = React.useState(false);
  const [message,setMessage] = React.useState("");
  async function load() {
    const data = await api<{practices:PortalPermission[]}>(portalUrl);
    setRows(data.practices);
  }
  React.useEffect(() => { if (DATA_MODE === "server") load().catch(e => setMessage(e.message)); }, []);
  async function save(row:PortalPermission, checkInsEnabled:boolean, research:"unchanged"|"declined"|"withdrawn") {
    setBusy(true); setMessage("");
    try {
      await api(portalUrl,{method:"PUT",body:{practice:row.practice,checkInsEnabled,research}});
      await load(); setMessage("Your preferences have been saved.");
    } catch(e) {setMessage((e as Error).message);}
    finally {setBusy(false);}
  }
  if (DATA_MODE !== "server") return null;
  return <Card>
    <CardHeader title="Personal Check-Ins & Research" description="Manage preferences separately for each astrologer." />
    <CardBody className="space-y-4 text-[14px]">
      <p>Check-ins are optional and separate from research. Private responses are intended for you and your astrologer. Shared research is not yet active; you can decline now without affecting your care or portal access.</p>
      {rows.map(row => <fieldset key={row.practice} disabled={busy} className="space-y-3 rounded-lg border border-line p-4">
        <legend className="px-1 font-medium">{row.name}</legend>
        <label className="flex gap-3 items-start"><input type="checkbox" className="mt-1" checked={row.checkInsEnabled} onChange={e => save(row,e.target.checked,"unchanged")}/><span>Allow Personal Check-Ins</span></label>
        <p className="text-muted">Research preference: {row.consent === "accepted" ? "Previously accepted" : row.consent === "declined" || row.consent === "withdrawn" ? "Not participating" : "Not participating — no consent given"}.</p>
        <Button type="button" variant="secondary" disabled={busy || row.consent === "declined" || row.consent === "withdrawn"} onClick={() => save(row,row.checkInsEnabled,row.consent === "accepted" ? "withdrawn" : "declined")}>Decline Shared Research</Button>
      </fieldset>)}
      <p role="status" className="text-muted">{message}</p>
    </CardBody>
  </Card>;
}
