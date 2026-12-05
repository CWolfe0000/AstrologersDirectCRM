import type { TimelineContact, TimelineTechnique } from "./timeline";

/** Provisional, deliberately conservative scheduling candidate rule.
 * This is temporal/planetary convergence only, not geometric or midpoint analysis.
 * No client notifications are sent here. */
export const OBSERVATION_TRIGGER_VERSION = "temporal-shared-target-v1";
const DAY=86_400_000;
type ExactContact = {id:string; technique:TimelineTechnique; source:string; target:string; aspect:string; utc:string; ms:number; independentKey:string};
export interface ObservationCandidate {
  version:typeof OBSERVATION_TRIGGER_VERSION;
  target:string;
  start:string;
  end:string;
  peak:string;
  evidence: {id:string;technique:TimelineTechnique;source:string;target:string;aspect:string;utc:string}[];
}
function independentKey(c:TimelineContact) {
  // The existing timeline uses true solar arc. Its directed Sun and
  // secondary progressed Sun are the same longitude, not independent evidence.
  const technique=c.source==="sun"&&(c.technique==="solar-arc"||c.technique==="progressed")?"directed-sun":c.technique;
  return [technique,c.source,c.target,c.aspect].join(":");
}
export function observationCandidates(contacts:readonly TimelineContact[],from:string,to:string):ObservationCandidate[] {
  const low=Date.parse(from), high=Date.parse(to);
  if(!Number.isFinite(low)||!Number.isFinite(high)||low>high)return [];
  const byTarget=new Map<string,ExactContact[]>();
  for(const c of contacts){
    if(c.technique!=="solar-arc"&&c.technique!=="progressed"&&c.technique!=="transit")continue;
    // Exclude fast-only timing noise in the initial scheduling rule.
    if(c.technique==="transit"&&!["jupiter","saturn","uranus","neptune","pluto","mars"].includes(c.source))continue;
    for(const w of c.windows)for(const hit of w.exacts){
      const ms=Date.parse(hit.utc);
      if(!Number.isFinite(ms)||ms<low||ms>high)continue;
      const list=byTarget.get(c.target)??[];
      list.push({id:c.id,technique:c.technique,source:c.source,target:c.target,aspect:c.aspect,utc:hit.utc,ms,independentKey:independentKey(c)});
      byTarget.set(c.target,list);
    }
  }
  const candidates:ObservationCandidate[]=[];
  for(const [target,hits] of byTarget){
    hits.sort((a,b)=>a.ms-b.ms||a.id.localeCompare(b.id));
    for(let i=0;i<hits.length;){
      const first=hits[i]!;
      const unique=new Map<string,ExactContact>();
      let j=i;
      for(;j<hits.length&&hits[j]!.ms-first.ms<=14*DAY;j++){
        const hit=hits[j]!;
        if(!unique.has(hit.independentKey))unique.set(hit.independentKey,hit);
      }
      const events=[...unique.values()];
      const techniques=new Set(events.filter(e=>!e.independentKey.startsWith("directed-sun:")).map(e=>e.technique));
      // The shared directed Sun does not establish diversity between directed techniques.
      if(techniques.has("transit")&&events.some(e=>e.independentKey.startsWith("directed-sun:"))) {
        techniques.add("solar-arc");
      }
      if(events.length<2||techniques.size<2){i++;continue;}
      // A repeated pass or duplicated mathematical description does not add votes.
      const firstEvent=events[0]!,lastEvent=events[events.length-1]!;
      const middle=(firstEvent.ms+lastEvent.ms)/2;
      const peak=events.reduce((a,b)=>Math.abs(a.ms-middle)<=Math.abs(b.ms-middle)?a:b);
      candidates.push({version:OBSERVATION_TRIGGER_VERSION,target,start:firstEvent.utc,end:lastEvent.utc,peak:peak.utc,
        evidence:events.map(({id,technique,source,target,aspect,utc})=>({id,technique,source,target,aspect,utc}))});
      i=j;
    }
  }
  return candidates.sort((a,b)=>Date.parse(a.peak)-Date.parse(b.peak)||a.target.localeCompare(b.target));
}
