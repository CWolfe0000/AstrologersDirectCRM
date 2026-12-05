"use client";
import * as React from "react";
import { api } from "@/lib/api";
import { DATA_MODE } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { OBSERVATION_AREAS, OBSERVATION_PROMPT as prompt, validObservationResponse, type ObservationArea, type ObservationResponse, type ObservationStage } from "@/lib/predictive-observations";

type TriggerDetails={candidate:{version:string;target:string;start:string;end:string;peak:string;evidence:{id:string;technique:string;source:string;target:string;aspect:string;utc:string}[]};calculatedAt:string;engine:{name?:string;version:string;verified:boolean}};
type Item={id:string;status:string;source:string;stage?:ObservationStage;availableAt:string;respondedAt?:string;response?:ObservationResponse;trigger?:TriggerDetails;notifiedAt?:string;hasEventEvidence?:boolean};
type Practice={id:string;name:string;items:Item[]};
const portalUrl="/api/v1/portal/predictive-observations/check-ins";
const ownerUrl="/api/v1/predictive-observations/check-ins";
const field="block w-full rounded-lg border border-line bg-surface p-2 text-[14px]";
function ResponseSummary({item}:{item:Item}) {
  const r=item.response;
  return <div className="space-y-1 text-[13px]">
    <p className="font-medium">{r ? r.change==="no-change" ? "No Significant Changes Reported" : r.areas.join(", ") : item.status==="pending"?"Awaiting Response":item.status==="skipped"?"Skipped":"Withdrawn"}</p>
    {r?.change==="changed" && <p className="text-muted">{r.significance}/10 · {r.outlook}{r.eventDate ? " · "+r.eventDate+" ("+r.datePrecision+")":""}</p>}
    {r?.notes && <p className="whitespace-pre-wrap break-words">{r.notes}</p>}
  </div>;
}
function Questionnaire({journal,onSave,onCancel}:{journal:boolean;onSave:(r:ObservationResponse)=>Promise<void>;onCancel:()=>void}) {
  const [change,setChange]=React.useState<"changed"|"no-change"| "">(journal?"changed":"");
  const [areas,setAreas]=React.useState<ObservationArea[]>([]);
  const [significance,setSignificance]=React.useState(5);
  const [outlook,setOutlook]=React.useState<"supportive"|"challenging"|"mixed">("mixed");
  const [date,setDate]=React.useState("");
  const [precision,setPrecision]=React.useState<"day"|"month"|"approximate">("day");
  const [notes,setNotes]=React.useState("");
  const [busy,setBusy]=React.useState(false);
  const [error,setError]=React.useState("");
  async function submit(e:React.FormEvent) {
    e.preventDefault();
    if(!change)return;
    const r:ObservationResponse=change==="no-change"?{change,areas:[],significance:0,outlook:"uneventful",notes}:{change,areas,significance,outlook,notes,...(date?{eventDate:date,datePrecision:precision}:{})};
    if(!validObservationResponse(r)){setError("Please choose at least one life area and complete the required questions.");return;}
    setBusy(true);setError("");
    try{await onSave(r);}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="space-y-4 rounded-lg border border-line p-4 text-[14px]">
    <fieldset disabled={busy} className="space-y-4">
      <p>{prompt.intro}</p>
      {!journal && <fieldset className="space-y-2"><legend>{prompt.change}</legend>
        <label className="flex gap-2"><input type="radio" checked={change==="changed"} onChange={()=>setChange("changed")}/>Yes</label>
        <label className="flex gap-2"><input type="radio" checked={change==="no-change"} onChange={()=>setChange("no-change")}/>No significant changes</label>
      </fieldset>}
      {change==="changed" && <>
        <fieldset className="space-y-2"><legend>{prompt.areas}</legend>{OBSERVATION_AREAS.map(a=><label key={a} className="flex gap-2"><input type="checkbox" checked={areas.includes(a)} onChange={e=>setAreas(old=>e.target.checked?[...old,a]:old.filter(x=>x!==a))}/>{a}</label>)}</fieldset>
        <label className="block">{prompt.significance} ({significance}/10)<input className="block w-full" type="range" min="1" max="10" value={significance} onChange={e=>setSignificance(Number(e.target.value))}/></label>
        <label className="block">{prompt.outlook}<select className={field} value={outlook} onChange={e=>setOutlook(e.target.value as typeof outlook)}><option value="mixed">Mixed</option><option value="supportive">Supportive</option><option value="challenging">Challenging</option></select></label>
        <label className="block">{prompt.date}<input type="date" className={field} value={date} onChange={e=>setDate(e.target.value)}/></label>
        {date && <label className="block">Date Precision<select className={field} value={precision} onChange={e=>setPrecision(e.target.value as typeof precision)}><option value="day">Exact Day</option><option value="month">Approximate Month</option><option value="approximate">Approximate Date</option></select></label>}
      </>}
      <label className="block">{prompt.notes}<textarea className={field} rows={4} maxLength={3000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
      <p className="text-muted">Your response is shared privately with the selected astrologer, not the shared research database.</p>
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!change||busy}>Submit Response</Button><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button></div>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  </form>;
}

export function PortalCheckIns({filter=""}:{filter?:string}) {
  const [practices,setPractices]=React.useState<Practice[]>([]);
  const [message,setMessage]=React.useState("");
  const [active,setActive]=React.useState("");
  const [busy,setBusy]=React.useState(false);
  const [ready,setReady]=React.useState(false);
  async function load(){const d=await api<{practices:Practice[]}>(portalUrl);setPractices(d.practices);setReady(true);}
  React.useEffect(()=>{if(DATA_MODE==="server")load().catch(e=>setMessage(e.message));},[]);
  async function action(body:unknown){setBusy(true);setMessage("");try{await api(portalUrl,{body});setActive("");await load();}catch(e){setMessage((e as Error).message);throw e;}finally{setBusy(false);}}
  if(DATA_MODE!=="server")return null;
  return <Card>
    <CardHeader title="Personal Check-Ins & Life Journal" description="Share experiences with your astrologer. You can skip any check-in."/>
    <CardBody className="space-y-4">
      {!ready && !message && <p className="text-muted">Loading…</p>}
      {practices.filter(p=>!filter||p.id===filter).map(p=><section key={p.id} className="space-y-3">
        <h3 className="font-medium">{p.name}</h3>
        <Button size="sm" disabled={busy} onClick={()=>setActive("journal:"+p.id)}>New Journal Entry</Button>
        {active==="journal:"+p.id && <Questionnaire journal onCancel={()=>setActive("")} onSave={response=>action({action:"journal",practice:p.id,response})}/>}
        {p.items.map(item=><div key={item.id} className="space-y-2 rounded-lg border border-line p-3">
          <p className="text-[12px] text-muted">{item.source==="journal"?"Journal Entry":"Personal Check-In"} · {new Date(item.availableAt).toLocaleDateString()}</p>
          <ResponseSummary item={item}/>
          {item.status==="pending" && <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={()=>setActive(item.id)}>Respond</Button><Button size="sm" variant="secondary" disabled={busy} onClick={()=>action({action:"skip",id:item.id}).catch(()=>{})}>Skip</Button></div>}
          {active===item.id && <Questionnaire journal={false} onCancel={()=>setActive("")} onSave={response=>action({action:"respond",id:item.id,response})}/>}
          {item.status==="completed" && <Button size="sm" variant="secondary" disabled={busy} onClick={()=>{if(window.confirm("Withdraw this response? Its contents will be deleted."))action({action:"withdraw",id:item.id}).catch(()=>{});}}>Withdraw Response</Button>}
        </div>)}
      </section>)}
      <p role="status" className="text-muted">{message}</p>
    </CardBody>
  </Card>;
}

import { PersonalSignaturesPanel } from "./personal-signatures";

type EventEvidence={eventDate:string;sampledAt:string;dayBasis:string;version:string;activeContacts:{id:string;technique:string;source:string;target:string;aspect:string}[];midpointContacts:{point:{key:string};midpoint:{a:string;b:string};aspect:string;orb:number}[];patterns:{kind:string;keys:string[];maxOrb:number}[];profection:{house:number;lord:string};limitations:string[]};
function EventEvidencePanel({clientId,item}:{clientId:string;item:Item}){
  const [data,setData]=React.useState<EventEvidence|null>(null);
  const [busy,setBusy]=React.useState(false);
  const [error,setError]=React.useState("");
  async function load(){
    setBusy(true);setError("");
    try{const r=await api<{evidence:EventEvidence}>("/api/v1/predictive-observations/event-evidence",{body:{clientId,id:item.id}});setData(r.evidence);}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  if(item.status!=="completed"||item.response?.change!=="changed")return null;
  if(item.response.datePrecision!=="day"||!item.response.eventDate)return <p className="text-[12px] text-muted">A reported calendar day is required for an event-date calculation.</p>;
  return <div className="mt-3 border-t border-line pt-3 text-[13px] space-y-2">
    <Button size="sm" variant="secondary" disabled={busy} onClick={load}>{busy?"Calculating…":data||item.hasEventEvidence?"View Event-Date Evidence":"Calculate Event-Date Evidence"}</Button>
    {error&&<p role="alert">{error}</p>}
    {data&&<div className="space-y-3">
      <p className="font-medium">Event Date: {data.eventDate}</p>
      <p className="text-muted">{data.dayBasis} · Geometry sampled {data.sampledAt}</p>
      <p>Annual Profection: House {data.profection.house} · {data.profection.lord}</p>
      <details><summary className="cursor-pointer font-medium">Active Natal Contacts ({data.activeContacts.length})</summary>{data.activeContacts.map(c=><p key={c.id}>{c.technique} {c.source} {c.aspect} natal {c.target}</p>)}</details>
      <details><summary className="cursor-pointer font-medium">Natal Midpoint Contacts ({data.midpointContacts.length})</summary>{data.midpointContacts.map((c,i)=><p key={i}>{c.point.key} {c.aspect} {c.midpoint.a}/{c.midpoint.b} · {c.orb.toFixed(2)}°</p>)}</details>
      <details><summary className="cursor-pointer font-medium">Cross-Layer Patterns ({data.patterns.length})</summary>{data.patterns.map((p,i)=><p key={i}>{p.kind}: {p.keys.join(", ")} · {p.maxOrb.toFixed(2)}° max orb</p>)}</details>
      <details><summary className="cursor-pointer font-medium">Calculation Limitations</summary>{data.limitations.map(l=><p key={l} className="text-muted">{l}</p>)}</details>
    </div>}
  </div>;
}

export function PractitionerCheckIns({clientId}:{clientId:string}) {
  const [items,setItems]=React.useState<Item[]>([]);
  const [when,setWhen]=React.useState("");
  const [stage,setStage]=React.useState<ObservationStage>("during");
  const [busy,setBusy]=React.useState(false);
  const [message,setMessage]=React.useState("");
  const [ready,setReady]=React.useState(false);
  React.useEffect(()=>{
    if(DATA_MODE!=="server")return;
    let live=true;setReady(false);setItems([]);setMessage("");
    api<{items:Item[]}>(ownerUrl+"?clientId="+encodeURIComponent(clientId)).then(r=>{if(live){setItems(r.items);setReady(true);}}).catch(e=>{if(live)setMessage(e.message);});
    return()=>{live=false;};
  },[clientId]);
  async function schedule(e:React.FormEvent){
    e.preventDefault();setBusy(true);setMessage("");
    try{
      const availableAt=when?new Date(when).toISOString():new Date().toISOString();
      const r=await api<{item:Item}>(ownerUrl,{body:{clientId,stage,availableAt}});
      setItems(old=>[r.item,...old]);setWhen("");setMessage("Check-in scheduled in the client portal.");
    }catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
  }
  if(DATA_MODE!=="server")return null;
  return <Card>
    <CardHeader title="Predictive Observations" description="Schedule neutral check-ins and review your client's original responses."/>
    <CardBody className="space-y-4">
      <form onSubmit={schedule} className="space-y-3 text-[14px]">
        <label className="block">Available From (Leave Blank for Now)<input type="datetime-local" className={field} value={when} onChange={e=>setWhen(e.target.value)}/></label>
        <label className="block">Observation Stage<select className={field} value={stage} onChange={e=>setStage(e.target.value as ObservationStage)}><option value="before">Before Activation</option><option value="during">During Activation</option><option value="after">After Activation</option><option value="comparison">Comparison Period</option></select></label>
        <p className="text-muted">The stage is private to your practice. Both parties must enable check-ins. This schedules portal availability, not an email or push notification.</p>
        <Button type="submit" disabled={!ready||busy}>Schedule Check-In</Button>
      </form>
      <p role="status" className="text-muted">{message||(!ready?"Loading…":"")}</p>
      <PersonalSignaturesPanel key={clientId} clientId={clientId}/>
      {items.map(item=><div className="space-y-1 rounded-lg border border-line p-3" key={item.id}><p className="text-[12px] text-muted">{item.source==="journal"?"Journal Entry":item.stage+" · Check-In"} · {new Date(item.availableAt).toLocaleString()}</p><ResponseSummary item={item}/>
      {item.trigger && <details className="mt-3 border-t border-line pt-2 text-[13px]">
        <summary className="cursor-pointer font-medium">Calculated Trigger Evidence</summary>
        <p className="mt-2 text-muted">Shared natal target: {item.trigger.candidate.target} · {item.trigger.candidate.version}</p>
        <p className="text-muted">Swiss Ephemeris {item.trigger.engine.version} · {item.trigger.engine.verified ? "Reference-checked" : "Not yet reference-checked"}</p>
        {item.trigger.candidate.evidence.map((e,i)=><p className="mt-1" key={e.id+":"+i}>{e.technique} {e.source} {e.aspect} natal {e.target} · {new Date(e.utc).toLocaleString()}</p>)}
        <p className="mt-2 text-muted">{item.notifiedAt?"Portal notification sent "+new Date(item.notifiedAt).toLocaleString():"No portal notification sent yet."}</p>
      </details>}
      <EventEvidencePanel clientId={clientId} item={item}/></div>)}
    </CardBody>
  </Card>;
}
