"use client";
import * as React from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { SignatureGroup,SignatureMatch } from "@/lib/astro/personal-signatures";
import type { RecurrenceWindow } from "@/lib/astro/signature-recurrence";
const recurrenceUrl="/api/v1/predictive-observations/recurrence";
const expectationsUrl="/api/v1/predictive-observations/expectations";
const field="block w-full rounded-lg border border-line bg-surface p-2 text-[14px]";
type Window=RecurrenceWindow&{registrationToken?:string};
type Scan={feature:SignatureMatch;windows:Window[];limitations:string[];from:string;to:string};
type Outcome="corresponded"|"partial"|"not-corresponded"|"unknown";
const outcomes:Record<Outcome,string>={corresponded:"Corresponded",partial:"Partially Corresponded","not-corresponded":"Did Not Correspond",unknown:"Outcome Unknown"};
type Expectation={id:string;createdAt:string;windowStart:string;windowEnd:string;prediction:{interpretation:string;feature:{label:string}};outcome:Outcome|null;assessment:{notes:string}|null;assessedAt?:string};
const fmt=(d:string)=>new Date(d).toLocaleString();
export function SignatureRecurrencePanel({clientId,cohortId,group,left,right,features}:{clientId:string;cohortId:string;group:SignatureGroup;left:string;right:string;features:SignatureMatch[]}){
 const available=features.filter(f=>f.matches>=2&&["planet-pair","natal-target","direct-contact"].includes(f.kind));
 const [selected,setSelected]=React.useState(available[0]?.key??"");
 const [days,setDays]=React.useState(90);
 const [scan,setScan]=React.useState<Scan|null>(null);
 const [active,setActive]=React.useState<number|null>(null);
 const [interpretation,setInterpretation]=React.useState("");
 const [busy,setBusy]=React.useState(false);
 const [message,setMessage]=React.useState("");
 const featureKey=available.some(f=>f.key===selected)?selected:available[0]?.key??"";
 async function run(){
   setBusy(true);setMessage("");setScan(null);setActive(null);setInterpretation("");
   try{setScan(await api<Scan>(recurrenceUrl,{body:{clientId,selection:{group,left,right,cohortId,featureKey,days}}}));}
   catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
 }
 async function register(w:Window){
   if(!w.registrationToken||!interpretation.trim())return;
   setBusy(true);setMessage("");
   try{await api(expectationsUrl,{body:{action:"register",clientId,token:w.registrationToken,interpretation}});
     setActive(null);setInterpretation("");setMessage("Expectation registered. The original interpretation is preserved.");}
   catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
 }
 return <section className="space-y-3 rounded-lg border border-line p-3">
   <h4 className="font-medium">Upcoming Signature Recurrences</h4>
   <p className="text-muted">Find future windows for a historical feature from the first comparison category. The initial scan supports direct aspects, natal targets and planetary pairs only.</p>
   {available.length===0?<p className="text-muted">At least two historical dates supporting a direct feature are required.</p>:<>
     <label className="block">Historical Feature<select className={field} disabled={busy} value={featureKey} onChange={e=>{setSelected(e.target.value);setScan(null);setActive(null);}}>{available.map(f=><option key={f.key} value={f.key}>{f.label} · {f.matches}/{f.total}</option>)}</select></label>
     <label className="block">Scan Horizon<select className={field} disabled={busy} value={days} onChange={e=>{setDays(Number(e.target.value));setScan(null);setActive(null);}}>{[30,90,180,365].map(d=><option value={d} key={d}>{d} Days</option>)}</select></label>
     <Button size="sm" disabled={busy||!featureKey} onClick={()=>void run()}>{busy?"Working…":"Scan Future Recurrences"}</Button>
   </>}
   {message&&<p role="status">{message}</p>}
   {scan&&<>
     <p className="font-medium">{scan.feature.label} · {scan.windows.length} upcoming windows</p>
     <p className="text-muted">Previously present on {scan.feature.matches} of {scan.feature.total} selected dates. This is not an event probability.</p>
     {scan.windows.length===0&&<p>No matching contacts within this horizon.</p>}
     {scan.windows.map((w,i)=><div className="space-y-2 rounded-lg border border-line p-3" key={w.start+":"+i}>
       <p>{w.startOpen?"Already active · ":""}{fmt(w.start)} – {fmt(w.end)}{w.endOpen?" · Continues beyond scan":""}</p>
       <details><summary className="cursor-pointer">Supporting Contacts ({w.contacts.length})</summary>{w.contacts.map((c,j)=><div key={c.id+":"+j} className="mt-2 text-muted"><p>{c.technique} {c.source} {c.aspect} natal {c.target}</p><p>{fmt(c.start)} – {fmt(c.end)}</p>{c.exacts.map((t,k)=><p key={k}>Exact: {fmt(t)}</p>)}</div>)}</details>
       {w.registrationToken&&active!==i&&<Button size="sm" variant="secondary" disabled={busy} onClick={()=>{setActive(i);setInterpretation("");}}>Register Expectation</Button>}
       {active===i&&<div className="space-y-2"><label className="block">Anticipated Experience<textarea className={field} rows={4} maxLength={3000} value={interpretation} onChange={e=>setInterpretation(e.target.value)} placeholder="Describe a specific, observable expectation before the window begins."/></label><p className="text-muted">The original statement cannot be edited. Registration expires 15 minutes after scanning.</p><Button size="sm" disabled={busy||!interpretation.trim()} onClick={()=>void register(w)}>Save Prospective Expectation</Button></div>}
     </div>)}
     <details><summary>Calculation Limitations</summary>{scan.limitations.map(l=><p className="text-muted" key={l}>{l}</p>)}</details>
   </>}
 </section>;
}
export function PredictiveExpectationsPanel({clientId}:{clientId:string}){
 const [items,setItems]=React.useState<Expectation[]|null>(null);
 const [busy,setBusy]=React.useState(false);
 const [message,setMessage]=React.useState("");
 const [active,setActive]=React.useState("");
 const [outcome,setOutcome]=React.useState<Outcome>("unknown");
 const [notes,setNotes]=React.useState("");
 async function load(){
   setBusy(true);setMessage("");
   try{const d=await api<{items:Expectation[];truncated:boolean}>(expectationsUrl+"?clientId="+encodeURIComponent(clientId));setItems(d.items);if(d.truncated)setMessage("Showing the most recent 200 expectations.");}
   catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
 }
 async function assess(id:string){
   setBusy(true);setMessage("");
   try{await api(expectationsUrl,{body:{action:"assess",clientId,id,outcome,notes}});setActive("");setNotes("");await load();setMessage("Outcome recorded separately from the original expectation.");}
   catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
 }
 return <section className="space-y-3 rounded-lg border border-line p-3"><h4 className="font-medium">Prospective Prediction Ledger</h4><p className="text-muted">Review predictions registered before a future window. Outcomes are entered after the window closes; no response is not evidence of failure.</p>
   <Button size="sm" variant="secondary" disabled={busy} onClick={()=>void load()}>{items?"Refresh Ledger":"Open Ledger"}</Button>
   {message&&<p role="status">{message}</p>}
   {items?.length===0&&<p className="text-muted">No registered expectations yet.</p>}
   {items?.map(item=><div className="space-y-2 rounded-lg border border-line p-3" key={item.id}><p className="font-medium">{item.prediction.feature.label}</p><p className="text-muted">Registered {fmt(item.createdAt)} · Window {fmt(item.windowStart)} – {fmt(item.windowEnd)}</p><p className="whitespace-pre-wrap">{item.prediction.interpretation}</p>
     {item.outcome?<><p className="font-medium">{outcomes[item.outcome]}</p><p className="whitespace-pre-wrap">{item.assessment?.notes}</p></>:Date.parse(item.windowEnd)<=Date.now()?<Button size="sm" disabled={busy} variant="secondary" onClick={()=>{setActive(item.id);setOutcome("unknown");setNotes("");}}>Record Outcome</Button>:<p className="text-muted">Awaiting End of Window</p>}
     {active===item.id&&<div className="space-y-2"><label className="block">Outcome<select className={field} value={outcome} onChange={e=>setOutcome(e.target.value as Outcome)}>{Object.entries(outcomes).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label><label className="block">Evidence / Notes<textarea className={field} rows={3} maxLength={3000} value={notes} onChange={e=>setNotes(e.target.value)}/></label><Button size="sm" disabled={busy||!notes.trim()} onClick={()=>void assess(item.id)}>Save Outcome</Button></div>}
   </div>)}
 </section>;
}
