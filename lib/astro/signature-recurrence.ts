import type { TimelineContact } from "./timeline";
import type { SignatureFeatureKind, SignatureMatch } from "./personal-signatures";

export const RECURRENCE_VERSION="personal-recurrence-v1";
export const SCANNABLE_KINDS:SignatureFeatureKind[]=["planet-pair","natal-target","direct-contact"];
export interface RecurrenceContact {
  id:string;technique:string;source:string;aspect:string;target:string;
  start:string;end:string;startOpen:boolean;endOpen:boolean;exacts:string[];
}
export interface RecurrenceWindow {
  start:string;end:string;startOpen:boolean;endOpen:boolean;contacts:RecurrenceContact[];
}
export function directFeatureKeys(c:Pick<TimelineContact,"technique"|"source"|"target"|"aspect">){
  if(!["transit","progressed","solar-arc"].includes(c.technique))return [];
  const layer=c.source==="sun"&&["progressed","solar-arc"].includes(c.technique)?"directed-sun":c.technique;
  return [JSON.stringify(["planet-pair",...[c.source,c.target].sort()]),
    JSON.stringify(["natal-target",c.target]),JSON.stringify(["direct-contact",layer,c.source,c.aspect,c.target])];
}
/** Union only actually overlapping intervals. Do not bridge gaps or interpret recurrence as an event prediction. */
export function recurrenceWindows(feature:Pick<SignatureMatch,"key"|"kind">,contacts:readonly TimelineContact[],from:string,to:string):RecurrenceWindow[]{
  const low=Date.parse(from),high=Date.parse(to);
  if(!SCANNABLE_KINDS.includes(feature.kind)||!Number.isFinite(low)||!Number.isFinite(high)||low>=high)return [];
  const parts:RecurrenceContact[]=[];
  for(const c of contacts){
    if(!directFeatureKeys(c).includes(feature.key))continue;
    for(const w of c.windows){
      const a=Date.parse(w.start),b=Date.parse(w.end);
      if(!Number.isFinite(a)||!Number.isFinite(b)||b<a||a>=high||b<low)continue;
      const start=Math.max(a,low),end=Math.min(b,high);
      parts.push({id:c.id,technique:c.technique,source:c.source,aspect:c.aspect,target:c.target,
        start:new Date(start).toISOString(),end:new Date(end).toISOString(),
        startOpen:w.startOpen||a<low,endOpen:w.endOpen||b>high,
        exacts:w.exacts.filter(e=>Date.parse(e.utc)>=start&&Date.parse(e.utc)<=end&&Date.parse(e.utc)<high).map(e=>e.utc)});
    }
  }
  parts.sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)||Date.parse(a.end)-Date.parse(b.end)||a.id.localeCompare(b.id));
  const out:RecurrenceWindow[]=[];
  for(const p of parts){
    const prev=out.at(-1);
    if(!prev||Date.parse(p.start)>Date.parse(prev.end)){
      out.push({start:p.start,end:p.end,startOpen:p.startOpen,endOpen:p.endOpen,contacts:[p]});continue;
    }
    if(p.start===prev.start)prev.startOpen||=p.startOpen;
    if(Date.parse(p.end)>Date.parse(prev.end)){prev.end=p.end;prev.endOpen=p.endOpen;}
    else if(p.end===prev.end)prev.endOpen||=p.endOpen;
    if(!prev.contacts.some(c=>c.id===p.id&&c.start===p.start&&c.end===p.end))prev.contacts.push(p);
  }
  return out;
}
