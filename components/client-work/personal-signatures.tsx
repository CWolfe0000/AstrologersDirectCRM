"use client";
import * as React from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { lifeEventLabel } from "@/lib/life-events";
import type { SignatureGroup,SignatureFeatureKind,compareSignatures } from "@/lib/astro/personal-signatures";

import { SignatureRecurrencePanel,PredictiveExpectationsPanel } from "./signature-recurrence";
import { SignatureBackgroundPanel } from "./signature-background";

type Choice={value:string;label:string};
type Comparison=ReturnType<typeof compareSignatures>;
type Data={
  historicalEvents:{id:string;date:string;type:string;eligible:boolean;hasEvidence:boolean}[];
  cohorts:{id:string;records:number;latest:string}[];selected?:string;
  groups:Record<SignatureGroup,Choice[]>;comparison?:Comparison;
  coverage:{savedEvidence:number;otherCohorts:number;missingObservationEvidence:number;undatedObservations:number;explicitNoChange:number;historyMissing:number;historyIneligible:number;observationLimitReached:boolean};
};
const url="/api/v1/predictive-observations/signatures";
const field="block w-full rounded-lg border border-line bg-surface p-2 text-[14px]";
const kinds:Record<SignatureFeatureKind,string>={"planet-pair":"Planetary Combinations","natal-target":"Natal Targets","direct-contact":"Direct Aspects","midpoint-axis":"Midpoint Axes","midpoint-picture":"Midpoint Pictures",geometry:"Geometric Patterns","time-lord":"Annual Time Lords"};

export function PersonalSignaturesPanel({clientId}:{clientId:string}){
  const [data,setData]=React.useState<Data|null>(null);
  const [group,setGroup]=React.useState<SignatureGroup>("event");
  const [left,setLeft]=React.useState("");
  const [right,setRight]=React.useState("");
  const [kind,setKind]=React.useState<SignatureFeatureKind>("planet-pair");
  const [busy,setBusy]=React.useState(false);
  const [message,setMessage]=React.useState("");
  const [open,setOpen]=React.useState(false);
  function accept(d:Data,g:SignatureGroup){
    setData(d);setLeft(d.groups[g][0]?.value??"");setRight(d.groups[g][1]?.value??"__other__");
  }
  async function load(cohort?:string){
    setBusy(true);setMessage("");
    try{accept(await api<Data>(url+"?clientId="+encodeURIComponent(clientId)+(cohort?"&cohort="+encodeURIComponent(cohort):"")),group);}
    catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
  }
  async function capture(id:string){
    setBusy(true);setMessage("");
    try{await api(url,{body:{action:"capture",clientId,eventId:id}});
      accept(await api<Data>(url+"?clientId="+encodeURIComponent(clientId)),group);setMessage("Historical evidence saved.");}
    catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
  }
  async function compare(){
    setBusy(true);setMessage("");
    try{setData(await api<Data>(url,{body:{action:"compare",clientId,selection:{group,left,right,cohortId:data?.selected}}}));}
    catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
  }
  const result=data?.comparison;
  const features=result?.features.filter(f=>f.kind===kind)??[];
  const label=(value:string)=>value==="__other__"?"Other Documented Dates":data?.groups[group].find(c=>c.value===value)?.label??value;
  return <section className="rounded-lg border border-line p-4 space-y-3 text-[14px]">
    <h3 className="font-medium">Personal Predictive Signatures</h3>
    <p className="text-muted">Compare recurring astrological features within this client's documented experiences. This is exploratory research, not an event forecast.</p>
    <Button size="sm" variant="secondary" disabled={busy} onClick={()=>{setOpen(true);void load();}}>{busy?"Working…":open?"Refresh Evidence":"Open Signature Research"}</Button>
    {message&&<p role="status">{message}</p>}
    {open&&<PredictiveExpectationsPanel key={clientId} clientId={clientId}/>}
    {open&&data&&<>
      <p className="text-muted">{data.coverage.savedEvidence} saved evidence records in this cohort · {data.coverage.historyMissing} historical events and {data.coverage.missingObservationEvidence} check-ins await evidence · {data.coverage.undatedObservations+data.coverage.historyIneligible} imprecise or ineligible dates · {data.coverage.explicitNoChange} explicit no-change reports (not analyzed here).</p>
      {data.coverage.observationLimitReached&&<p className="text-muted">This initial view is limited to the latest 1,000 completed observations.</p>}
      {data.cohorts.length>1&&<label className="block">Evidence Cohort<select className={field} value={data.selected??""} disabled={busy} onChange={e=>void load(e.target.value)}>{data.cohorts.map((c,i)=><option value={c.id} key={c.id}>Cohort {i+1} · {c.records} records · {c.latest.slice(0,10)}</option>)}</select><span className="text-muted">Different natal calculations or engine versions are not combined.</span></label>}
      <details><summary className="cursor-pointer font-medium">Historical Life Events ({data.historicalEvents.length})</summary>
        <div className="space-y-2 mt-2">{data.historicalEvents.map(e=><div key={e.id} className="flex flex-wrap gap-2 justify-between items-center border-b border-line py-2">
          <span>{lifeEventLabel(e.type)} · {e.date}<br/><span className="text-muted text-[12px]">{!e.eligible?"Exact single-day event required":e.hasEvidence?"Evidence saved":"Not calculated"}</span></span>
          {e.eligible&&<Button size="sm" variant="secondary" disabled={busy} onClick={()=>void capture(e.id)}>{e.hasEvidence?"Recalculate":"Calculate Evidence"}</Button>}
        </div>)}</div>
      </details>
      <label className="block">Compare By<select className={field} value={group} disabled={busy} onChange={e=>{const g=e.target.value as SignatureGroup;setGroup(g);accept({...data,comparison:undefined},g);}}><option value="event">Life Event Category</option><option value="area">Reported Life Area</option><option value="outlook">Reported Experience</option></select></label>
      {data.groups[group].length<1?<p className="text-muted">At least one category with calculated evidence is needed.</p>:<>
        <div className="grid gap-2 sm:grid-cols-2">
          <label>First Category<select className={field} value={left} onChange={e=>{setLeft(e.target.value);setData({...data,comparison:undefined});}}>{data.groups[group].map(c=><option value={c.value} key={c.value}>{c.label}</option>)}</select></label>
          <label>Second Category<select className={field} value={right} onChange={e=>{setRight(e.target.value);setData({...data,comparison:undefined});}}><option value="__other__">Other Documented Dates</option>{data.groups[group].map(c=><option value={c.value} key={c.value}>{c.label}</option>)}</select></label>
        </div>
        <Button size="sm" disabled={busy||!left||!right||left===right} onClick={()=>void compare()}>Compare Signatures</Button>
      </>}
      {result&&<>
        <p className="font-medium">{label(result.left)}: {result.leftTotal} dates · {label(result.right)}: {result.rightTotal} dates</p>
        {!!result.excludedOverlapDates.length&&<p className="text-muted">{result.excludedOverlapDates.length} overlapping dates excluded from comparison.</p>}
        <label className="block">Feature Family<select className={field} value={kind} onChange={e=>setKind(e.target.value as SignatureFeatureKind)}>{Object.entries(kinds).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
        {!features.length&&<p className="text-muted">No feature in this family recurs on at least two dates in either category.</p>}
        {features.slice(0,50).map(f=><details className="border-b border-line py-2" key={f.key}><summary className="cursor-pointer">{f.label} · {f.matches}/{f.total} vs {f.otherTotal?f.otherMatches+"/"+f.otherTotal:"Not available"}</summary><p className="text-muted">{label(result.left)}: {f.supportDates.join(", ")||"None"}</p><p className="text-muted">{label(result.right)}: {f.otherDates.join(", ")||"None"}</p></details>)}
        {features.length>50&&<p className="text-muted">Showing the first 50 of {features.length} recurring features in this family.</p>}
        {data.selected&&<SignatureBackgroundPanel key={["baseline",data.selected,result.group,result.left,result.right].join(":")} clientId={clientId} cohortId={data.selected} group={result.group} left={result.left} right={result.right} features={result.features}/>}
        {data.selected&&<SignatureRecurrencePanel key={[data.selected,result.group,result.left,result.right].join(":")} clientId={clientId} cohortId={data.selected} group={result.group} left={result.left} right={result.right} features={result.features}/>}
        <details><summary className="cursor-pointer">Research Limitations</summary>{result.limitations.map(l=><p className="text-muted mt-1" key={l}>{l}</p>)}</details>
      </>}
    </>}
  </section>;
}
