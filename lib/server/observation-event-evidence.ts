import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db,schema } from "./db";
import { getRecord,getSettings } from "./records";
import { birthSchema,settingsSchema } from "./validation";
import { birthUtc,natalChart } from "./astro";
import { bodiesAt,swissEphemeris,SWISS_INFO,SWISS_BODIES,jdToUtc,lunationsBetween } from "./swiss";
import { DEFAULT_SETTINGS } from "@/lib/astro/meta";
import { TROPICAL_YEAR } from "@/lib/astro/techniques/directions";
import { convergenceTimeline,DEFAULT_TIMELINE_OPTIONS,TIMELINE_ASPECTS } from "@/lib/astro/timeline";
import { allMidpoints,hardContact,n360,pointsOf } from "@/lib/astro/midpoints";
import { patternsAt,type XPoint } from "@/lib/astro/cross-patterns";
import { profection } from "@/lib/astro/traditional";
import { seal,unseal } from "./crypto";
import { HttpError } from "./http";
import type { ObservationResponse } from "@/lib/predictive-observations";

export const EVENT_EVIDENCE_VERSION="event-evidence-v1";
const DAY=86400000;
const t=schema.predictiveCheckIns;
const dateAt=(ms:number)=>new Date(ms).toISOString().slice(0,10);

/** A retrospective calculation independent of what originally triggered the prompt.
 * A calendar day does not identify a precise instant; cross-layer positions below
 * are explicitly a noon UTC sample, while transit windows span the entire UTC day. */
export async function captureEventEvidence(practiceId:string,clientId:string,id:string){
  const key=and(eq(t.practiceId,practiceId),eq(t.clientId,clientId),eq(t.id,id));
  const [row]=await db().select().from(t).where(key);
  if(!row||row.status!=="completed"||!row.sealedResponse)throw new HttpError(404,"Completed observation not found.");
  if(row.sealedEventEvidence)return unseal(row.sealedEventEvidence);
  const response=unseal<ObservationResponse>(row.sealedResponse);
  if(response.change!=="changed"||response.datePrecision!=="day"||!response.eventDate)
    throw new HttpError(422,"An exact calendar day is required for this version of event evidence.");
  const evidence=await calculateEventEvidence(practiceId,clientId,response.eventDate);
  // A withdrawal or competing request must never resurrect response-derived evidence.
  const updated=await db().update(t).set({sealedEventEvidence:seal(evidence)})
    .where(and(key,eq(t.status,"completed"),eq(t.sealedResponse,row.sealedResponse),isNull(t.sealedEventEvidence)))
    .returning({id:t.id});
  if(!updated.length)throw new HttpError(409,"The observation changed; refresh before calculating.");
  return evidence;
}

/** Shared retrospective calculation for documented dates, not just check-in responses. */
export async function calculateEventEvidence(practiceId:string,clientId:string,eventDate:string){
  const day=Date.parse(eventDate+"T00:00:00Z");
  if(!Number.isFinite(day)||dateAt(day)!==eventDate||day>Date.now()+DAY)throw new HttpError(422,"Invalid reported date.");
  const [person,settingsRow]=await Promise.all([getRecord(practiceId,"people",clientId),getSettings(practiceId)]);
  const birth=birthSchema.safeParse(person?.birth);
  if(!birth.success||birth.data.timeAccuracy!=="exact"||birth.data.date>eventDate)
    throw new HttpError(422,"An exact birth time and a date on or after birth are required.");
  const settings=settingsSchema.safeParse(settingsRow?.defaults??DEFAULT_SETTINGS);
  if(!settings.success)throw new HttpError(422,"Check your chart settings.");
  // Use the standard bodies irrespective of display preferences.
  const s={...settings.data,bodies:[...SWISS_BODIES]};
  const natal=natalChart(birth.data,s);
  if(natal.houseFallback)throw new HttpError(422,"The selected house system is unavailable at this birthplace.");
  const bUtc=birthUtc(birth.data);
  const noon=new Date(day+DAY/2).toISOString();
  const z={zodiac:s.zodiac,node:s.node,bodies:SWISS_BODIES};
  const pb=bodiesAt(new Date(Date.parse(bUtc)+(Date.parse(noon)-Date.parse(bUtc))/TROPICAL_YEAR).toISOString(),z);
  const tb=bodiesAt(noon,z);
  const ns=natal.bodies.find(p=>p.id==="sun");
  if(!ns||!pb.sun)throw new HttpError(422,"Solar arc unavailable.");
  const arc=n360(pb.sun.lon-ns.lon);
  const natalPoints=[...natal.bodies.map(p=>({id:p.id,lon:p.lon})),{id:"asc",lon:natal.asc},{id:"mc",lon:natal.mc}];
  const points:XPoint[]=[];
  for(const p of natalPoints){
    points.push({key:"natal:"+p.id,layer:"natal",id:p.id,lon:p.lon});
    if(p.id!=="sun")points.push({key:"solar-arc:"+p.id,layer:"solar-arc",id:p.id,lon:n360(p.lon+arc)});
  }
  for(const body of SWISS_BODIES){
    if(pb[body])points.push({key:"progressed:"+body,layer:"progressed",id:body,lon:pb[body]!.lon});
    if(tb[body])points.push({key:"transit:"+body,layer:"transit",id:body,lon:tb[body]!.lon});
  }
  const byKey=new Map(points.map(p=>[p.key,p]));
  const patterns=patternsAt(points,1).filter(p=>new Set(p.keys.map(k=>byKey.get(k)!.layer)).size>1);
  const natalMidpoints=allMidpoints(pointsOf(natal));
  const midpointContacts=points.filter(p=>p.layer!=="natal").flatMap(p=>natalMidpoints.flatMap(m=>{
    const c=hardContact(p.lon,m.lon,1);
    if(!c||(["semisquare","sesquiquadrate"].includes(c.aspect)&&c.orb>0.5))return [];
    return [{point:p,midpoint:m,...c}];
  }));
  // Every natal contact across the reported day plus a seven-day margin.
  const from=dateAt(day-7*DAY),to=dateAt(day+7*DAY);
  const options={...DEFAULT_TIMELINE_OPTIONS,transitBodies:[...SWISS_BODIES],progressedBodies:[...SWISS_BODIES],
    aspects:TIMELINE_ASPECTS.map(a=>a.id),orbs:{transit:1,directed:1,lunation:3,eclipse:5}};
  const eclipses=lunationsBetween(from+"T00:00:00Z",new Date(day+8*DAY).toISOString())
    .filter(l=>l.eclipse).map(l=>({utc:jdToUtc(l.jd),label:l.eclipse!}));
  const timeline=await convergenceTimeline({natal:{birthUtc:bUtc,bodies:natal.bodies,asc:natal.asc,mc:natal.mc,cusps:natal.cusps},
    from,to,eph:swissEphemeris(s.zodiac,s.node),options,eclipses});
  const activeContacts=timeline.contacts.filter(c=>c.windows.some(w=>Date.parse(w.start)<day+DAY&&Date.parse(w.end)>=day)||
    c.events?.some(e=>Date.parse(e.utc)>=day&&Date.parse(e.utc)<day+DAY));
  const age=Number(eventDate.slice(0,4))-Number(birth.data.date.slice(0,4))-
    Number(eventDate.slice(5)<birth.data.date.slice(5));
  const evidence={version:EVENT_EVIDENCE_VERSION,engine:SWISS_INFO,eventDate,calculatedAt:new Date().toISOString(),
    sampledAt:noon,datePrecision:"day",dayBasis:"UTC (event time and zone not supplied)",
    chartSettings:s,options,points,natalHouseCusps:natal.cusps,profection:profection(natal.asc,age),
    activeContacts,nearbyContacts:timeline.contacts,midpointContacts,patterns,
    limitations:["Cross-layer geometry and midpoint contacts are sampled at noon UTC, not continuous day-wide detections.",
      "The progressed Sun represents the mathematically equivalent true solar arc Sun.",
      "Only natal midpoint targets are included; no independent evidence counts are assigned to overlapping patterns.",
      "Annual profection uses the reported calendar birthday; timing of the event is unknown."]};
  return evidence;
}
