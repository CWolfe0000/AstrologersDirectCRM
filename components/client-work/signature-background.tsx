"use client";
import * as React from "react";
import {api} from "@/lib/api";
import {Button} from "@/components/ui/button";
import type {SignatureGroup,SignatureMatch} from "@/lib/astro/personal-signatures";
import {SCANNABLE_KINDS} from "@/lib/astro/signature-recurrence";
type Coverage={calendarDays:number;eligibleDays:number;excludedDays:number;activeDays:number;activeHours:number;dayFrequency:number|null;timeFrequency:number|null};
type Result={feature:SignatureMatch;calendar:Coverage;background:Coverage;comparison:{eventFrequency:number|null;enrichment:number|null};from:string;to:string;limitations:string[]};
const field="block w-full rounded-lg border border-line bg-surface p-2 text-[14px]";
const pct=(x:number|null)=>x===null?"Not available":(100*x).toFixed(1)+"%";
const date=(d:number)=>new Date(d).toISOString().slice(0,10);
export function SignatureBackgroundPanel({clientId,cohortId,group,left,right,features}:{clientId:string;cohortId:string;group:SignatureGroup;left:string;right:string;features:SignatureMatch[]}){
 const available=features.filter(f=>f.matches>=2&&SCANNABLE_KINDS.includes(f.kind));
 const [selected,setSelected]=React.useState(available[0]?.key??"");
 const [from,setFrom]=React.useState(()=>date(Date.now()-365*86400000));
 const [to,setTo]=React.useState(()=>date(Date.now()-86400000));
 const [data,setData]=React.useState<Result|null>(null);
 const [busy,setBusy]=React.useState(false);
 const [error,setError]=React.useState("");
 const featureKey=available.some(f=>f.key===selected)?selected:available[0]?.key??"";
 async function run(){
  setBusy(true);setError("");setData(null);
  try{setData(await api<Result>("/api/v1/predictive-observations/background",{body:{clientId,selection:{group,left,right,cohortId,featureKey,from,to}}}));}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <section className="space-y-3 rounded-lg border border-line p-3">
 <h4 className="font-medium">Background Frequency &amp; Relative Enrichment</h4>
 <p className="text-muted">Compare a recurring direct feature against a historical calendar period. Known event dates and boundaries are excluded with a seven-day buffer. Undocumented days are not confirmed non-events.</p>
 {!available.length?<p className="text-muted">At least two documented dates supporting a direct feature are required.</p>:<>
 <label className="block">Historical Feature<select className={field} disabled={busy} value={featureKey} onChange={e=>{setSelected(e.target.value);setData(null);}}>{available.map(f=><option key={f.key} value={f.key}>{f.label} · {f.matches}/{f.total}</option>)}</select></label>
 <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><label>From<input className={field} type="date" value={from} disabled={busy} onChange={e=>{setFrom(e.target.value);setData(null);}}/></label><label>To<input className={field} type="date" value={to} disabled={busy} onChange={e=>{setTo(e.target.value);setData(null);}}/></label></div>
 <Button size="sm" disabled={busy||!featureKey||!from||!to||from>to} onClick={()=>void run()}>{busy?"Calculating…":"Calculate Background Frequency"}</Button>
 </>}
 {error&&<p role="alert">{error}</p>}
 {data&&<div className="space-y-3">
 <p className="font-medium">{data.feature.label}</p>
 <p className="text-muted">{data.from} – {data.to} · {data.background.eligibleDays} eligible calendar days · {data.background.excludedDays} excluded days</p>
 <div className="grid gap-2 sm:grid-cols-3">
 <div className="rounded-lg border border-line p-3"><p className="text-muted">Event-Date Frequency</p><p className="text-xl font-medium">{pct(data.comparison.eventFrequency)}</p><p>{data.feature.matches}/{data.feature.total} dates</p></div>
 <div className="rounded-lg border border-line p-3"><p className="text-muted">Background-Day Frequency</p><p className="text-xl font-medium">{pct(data.background.dayFrequency)}</p><p>{data.background.activeDays}/{data.background.eligibleDays} days</p></div>
 <div className="rounded-lg border border-line p-3"><p className="text-muted">Descriptive Enrichment</p><p className="text-xl font-medium">{data.comparison.enrichment===null?"Not available":data.comparison.enrichment.toFixed(2)+"×"}</p></div>
 </div>
 <p>Time in orb: {data.background.activeHours.toFixed(1)} hours ({pct(data.background.timeFrequency)} of eligible time).</p>
 <p className="text-muted">Unfiltered calendar frequency: {pct(data.calendar.dayFrequency)}. A high background frequency reduces the distinctiveness of a historical match. These are descriptive measures, not predictive probabilities.</p>
 <details><summary className="cursor-pointer">Research Limitations</summary>{data.limitations.map(l=><p className="text-muted mt-1" key={l}>{l}</p>)}</details>
 </div>}
 </section>;
}
