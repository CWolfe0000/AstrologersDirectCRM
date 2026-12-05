import "server-only";
import { and,eq,isNotNull } from "drizzle-orm";
import { db,schema } from "./db";
import { getRecord,getSettings } from "./records";
import { birthSchema,settingsSchema } from "./validation";
import { birthUtc,natalChart } from "./astro";
import { SWISS_BODIES,SWISS_INFO,swissEphemeris } from "./swiss";
import { DEFAULT_SETTINGS } from "@/lib/astro/meta";
import { convergenceTimeline,DEFAULT_TIMELINE_OPTIONS,TIMELINE_ASPECTS } from "@/lib/astro/timeline";
import { recurrenceWindows,SCANNABLE_KINDS } from "@/lib/astro/signature-recurrence";
import { backgroundFrequency,descriptiveEnrichment,BACKGROUND_VERSION,type DateExclusion } from "@/lib/astro/signature-background";
import { loadPersonalSignatures,signatureCohort } from "./personal-signatures";
import { EVENT_EVIDENCE_VERSION } from "./observation-event-evidence";
import type { SignatureGroup } from "@/lib/astro/personal-signatures";
import type { XPoint } from "@/lib/astro/cross-patterns";
import type { LifeEvent } from "@/lib/life-events";
import type { ObservationResponse } from "@/lib/predictive-observations";
import { unseal } from "./crypto";
import { HttpError } from "./http";

const DAY=86400000;
const ymd=(ms:number)=>new Date(ms).toISOString().slice(0,10);
function validDate(date:string){
 const ms=Date.parse(date+"T00:00:00Z");
 return /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(ms)&&ymd(ms)===date;
}
function exclusion(date:string,approx:boolean):DateExclusion|undefined{
 if(!validDate(date))return;
 const ms=Date.parse(date+"T00:00:00Z");
 if(!approx)return {from:ymd(ms-7*DAY),to:ymd(ms+7*DAY)};
 const first=Date.parse(date.slice(0,7)+"-01T00:00:00Z");
 const next=new Date(first);next.setUTCMonth(next.getUTCMonth()+1);
 return {from:ymd(first-7*DAY),to:ymd(next.getTime()-DAY+7*DAY)};
}
export interface BackgroundSelection {group:SignatureGroup;left:string;right:string;cohortId:string;featureKey:string;from:string;to:string}
export async function scanBackground(practiceId:string,clientId:string,selection:BackgroundSelection,now=new Date()){
 const {from,to}=selection;
 if(!validDate(from)||!validDate(to)||from>to||to>=ymd(now.getTime())||
    Date.parse(to)-Date.parse(from)>365*DAY)throw new HttpError(422,"Choose a completed calendar period of up to 366 days.");
 const data=await loadPersonalSignatures(practiceId,clientId,selection);
 const feature=data.comparison?.features.find(f=>f.key===selection.featureKey&&f.matches>=2);
 if(!feature||!SCANNABLE_KINDS.includes(feature.kind))throw new HttpError(422,"Choose a direct-contact feature supported on at least two dates in the first category.");
 const [person,settingsRow,observations]=await Promise.all([
   getRecord(practiceId,"people",clientId),getSettings(practiceId),
   db().select({sealed:schema.predictiveCheckIns.sealedResponse}).from(schema.predictiveCheckIns)
     .where(and(eq(schema.predictiveCheckIns.practiceId,practiceId),eq(schema.predictiveCheckIns.clientId,clientId),eq(schema.predictiveCheckIns.status,"completed"),isNotNull(schema.predictiveCheckIns.sealedResponse))),
 ]);
 const birth=birthSchema.safeParse(person?.birth),settings=settingsSchema.safeParse(settingsRow?.defaults??DEFAULT_SETTINGS);
 if(!birth.success||birth.data.timeAccuracy!=="exact"||!settings.success||from<birth.data.date)throw new HttpError(422,"An exact birth time, valid chart settings and a period after birth are required.");
 const s={...settings.data,bodies:[...SWISS_BODIES]};
 const natal=natalChart(birth.data,s);
 if(natal.houseFallback)throw new HttpError(422,"The selected house system is unavailable at this birthplace.");
 const points:XPoint[]=[...natal.bodies.map(p=>({key:"natal:"+p.id,layer:"natal" as const,id:p.id,lon:p.lon})),
   {key:"natal:asc",layer:"natal",id:"asc",lon:natal.asc},{key:"natal:mc",layer:"natal",id:"mc",lon:natal.mc}];
 const current=signatureCohort({version:EVENT_EVIDENCE_VERSION,engine:SWISS_INFO,chartSettings:s,points,natalHouseCusps:natal.cusps});
 if(current!==selection.cohortId)throw new HttpError(409,"Current natal chart or engine differs from the historical evidence. Recalculate first.");
 const exclusions:DateExclusion[]=[];
 function add(date:string,approx:boolean){const span=exclusion(date,approx);if(span)exclusions.push(span);}
 for(const e of Array.isArray(person?.lifeEvents)?person.lifeEvents as LifeEvent[]:[]){
   add(e.date,!!e.approx);if(e.end)add(e.end,!!e.approx);
 }
 for(const o of observations){
   if(!o.sealed)continue;
   const response=unseal<ObservationResponse>(o.sealed);
   if(response.change==="changed"&&response.eventDate)add(response.eventDate,response.datePrecision!=="day");
 }
 // Historical evidence dates are always excluded even if the source list is incomplete.
 for(const date of [...feature.supportDates,...feature.otherDates])add(date,false);
 const options={...DEFAULT_TIMELINE_OPTIONS,lunations:false,transitBodies:[...SWISS_BODIES],progressedBodies:[...SWISS_BODIES],
   aspects:TIMELINE_ASPECTS.map(a=>a.id),orbs:{transit:1,directed:1,lunation:3,eclipse:5}};
 const timeline=await convergenceTimeline({natal:{birthUtc:birthUtc(birth.data),bodies:natal.bodies,asc:natal.asc,mc:natal.mc,cusps:natal.cusps},
   from,to,eph:swissEphemeris(s.zodiac,s.node),options});
 const windows=recurrenceWindows(feature,timeline.contacts,from+"T00:00:00Z",new Date(Date.parse(to+"T00:00:00Z")+DAY).toISOString());
 const calendar=backgroundFrequency(windows,from,to,[]);
 const background=backgroundFrequency(windows,from,to,exclusions);
 const comparison=descriptiveEnrichment(feature.matches,feature.total,background.dayFrequency);
 return {version:BACKGROUND_VERSION,engine:SWISS_INFO,cohortId:current,from,to,feature,calendar,background,comparison,
   limitations:["The baseline is the selected calendar period, not verified non-event days.",
     "Excludes known event dates and reported period boundaries plus seven days either side; imprecise dates exclude their recorded month plus seven days.",
     "Long life periods are not removed wholesale, and unreported events may remain in the baseline.",
     "Historical matches can come from outside the selected baseline interval. The ratio is descriptive, not an event probability or a significance test.",
     "Only direct natal-contact feature families are supported; midpoint and geometric baselines remain separate future work.",
     "A zero baseline or no eligible days produces no enrichment ratio; long overlapping contacts are counted by their union."]};
}
