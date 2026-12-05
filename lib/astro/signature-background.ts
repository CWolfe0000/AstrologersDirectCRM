import type { RecurrenceWindow } from "./signature-recurrence";

export const BACKGROUND_VERSION="background-direct-v1";
const DAY=86400000;
const dateMs=(s:string)=>Date.parse(s+"T00:00:00Z");
export interface DateExclusion {from:string;to:string}

/** A day is active if any part of a matching contact window intersects it.
 * Union durations separately; overlapping contacts never add days or hours twice.
 * The comparison period is a calendar baseline, not verified event-free time. */
export function backgroundFrequency(windows:readonly RecurrenceWindow[],from:string,to:string,exclusions:readonly DateExclusion[]){
  const low=dateMs(from),high=dateMs(to)+DAY;
  if(!Number.isFinite(low)||!Number.isFinite(high)||high<=low||high-low>366*DAY)throw new RangeError("Choose a valid range of up to 366 days.");
  const spans=exclusions.map(e=>[dateMs(e.from),dateMs(e.to)+DAY] as const).filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&b>a);
  const merged:[number,number][]=[];
  for(const [a,b] of windows.map(w=>[Date.parse(w.start),Date.parse(w.end)] as const).filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&b>=a).sort((a,b)=>a[0]-b[0])){
    const last=merged.at(-1);
    if(last&&a<=last[1])last[1]=Math.max(last[1],b);
    else merged.push([a,b]);
  }
  let eligibleDays=0,activeDays=0,activeMs=0,excludedDays=0;
  for(let d=low;d<high;d+=DAY){
    if(spans.some(([a,b])=>a<d+DAY&&b>d)){excludedDays++;continue;}
    eligibleDays++;
    let hit=false;
    for(const [a,b] of merged){
      if(a<d+DAY&&b>=d){hit=true;activeMs+=Math.max(0,Math.min(b,d+DAY)-Math.max(a,d));}
    }
    if(hit)activeDays++;
  }
  return {calendarDays:eligibleDays+excludedDays,eligibleDays,excludedDays,activeDays,
    activeHours:activeMs/3600000,dayFrequency:eligibleDays?activeDays/eligibleDays:null,
    timeFrequency:eligibleDays?activeMs/(eligibleDays*DAY):null};
}
export function descriptiveEnrichment(matches:number,total:number,baseline:number|null){
  const eventFrequency=total>0?matches/total:null;
  return {eventFrequency,enrichment:eventFrequency!==null&&baseline!==null&&baseline>0?eventFrequency/baseline:null};
}
