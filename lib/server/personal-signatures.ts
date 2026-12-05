import "server-only";
import { and, eq, desc, isNotNull } from "drizzle-orm";
import { db,schema } from "./db";
import { getRecord } from "./records";
import { calculateEventEvidence, EVENT_EVIDENCE_VERSION } from "./observation-event-evidence";
import { seal,unseal,sha256 } from "./crypto";
import { HttpError } from "./http";
import { compareSignatures, type SignatureObservation, type SignatureGroup } from "@/lib/astro/personal-signatures";
import { LIFE_EVENT_TYPES, type LifeEvent } from "@/lib/life-events";
import type { ObservationResponse } from "@/lib/predictive-observations";

type Evidence=Awaited<ReturnType<typeof calculateEventEvidence>>;
const h=schema.predictiveLifeEvidence,t=schema.predictiveCheckIns;
const exact=(e:LifeEvent)=>!e.approx&&!e.end&&!e.ongoing&&/^\d{4}-\d{2}-\d{2}$/.test(e.date);
function eventsOf(person:Record<string,unknown>|null):LifeEvent[]{
  return Array.isArray(person?.lifeEvents)?person.lifeEvents as LifeEvent[]:[];
}
async function personFor(practiceId:string,clientId:string){
  const person=await getRecord(practiceId,"people",clientId);
  const client=await getRecord(practiceId,"clients",clientId);
  if(!person||!client||person.clientId)throw new HttpError(404,"Client not found.");
  return person;
}
/** Avoid mixing rectified or differently configured natal charts or ephemeris versions. */
export function signatureCohort(e:Pick<Evidence,"version"|"engine"|"chartSettings"|"points"|"natalHouseCusps">){
  return sha256(JSON.stringify([e.version,e.engine.id,e.engine.version,e.chartSettings.zodiac,
    e.chartSettings.houseSystem,e.chartSettings.node??"true",
    e.points.filter(p=>p.layer==="natal").map(p=>[p.id,p.lon]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))),
    e.natalHouseCusps]));
}
function compatible(e:Evidence,date:string){
  return e?.version===EVENT_EVIDENCE_VERSION&&e.eventDate===date&&Array.isArray(e.points);
}
export async function captureHistoricalEvidence(practiceId:string,clientId:string,eventId:string){
  const person=await personFor(practiceId,clientId);
  const event=eventsOf(person).find(e=>e.id===eventId);
  if(!event||!exact(event))throw new HttpError(422,"Choose an existing single-day event with a known date.");
  const evidence=await calculateEventEvidence(practiceId,clientId,event.date);
  const people=schema.people;
  await db().transaction(async tx=>{
    const [current]=await tx.select().from(people).where(and(eq(people.practiceId,practiceId),eq(people.id,clientId))).for("update");
    if(!current)throw new HttpError(404,"Client not found.");
    const live=eventsOf(current.data as Record<string,unknown>).find(e=>e.id===eventId);
    if(!live||!exact(live)||live.date!==event.date)throw new HttpError(409,"The event changed while its evidence was calculated.");
    const sealedBirth=current.sealed?unseal<Record<string,unknown>>(current.sealed).birth:undefined;
    if(JSON.stringify(sealedBirth??(current.data as Record<string,unknown>).birth)!==JSON.stringify(person.birth))
      throw new HttpError(409,"Birth details changed while evidence was calculated.");
    await tx.insert(h).values({practiceId,clientId,eventId,sealedEvidence:seal(evidence)})
      .onConflictDoUpdate({target:[h.practiceId,h.clientId,h.eventId],set:{sealedEvidence:seal(evidence),createdAt:new Date()}});
  });
  return {eventId,eventDate:event.date};
}

export async function loadPersonalSignatures(practiceId:string,clientId:string,selection?:{group:SignatureGroup;left:string;right:string;cohortId?:string},requestedCohort?:string){
  const person=await personFor(practiceId,clientId);
  const events=eventsOf(person);
  const [history,observations]=await Promise.all([
    db().select().from(h).where(and(eq(h.practiceId,practiceId),eq(h.clientId,clientId))),
    db().select().from(t).where(and(eq(t.practiceId,practiceId),eq(t.clientId,clientId),eq(t.status,"completed"),isNotNull(t.sealedResponse)))
      .orderBy(desc(t.respondedAt)).limit(1001),
  ]);
  const buckets=new Map<string,{rows:SignatureObservation[];latest:number}>();
  function add(o:SignatureObservation,e:Evidence,at:Date){
    const id=signatureCohort(e),b=buckets.get(id)??{rows:[],latest:0};
    b.rows.push(o);b.latest=Math.max(b.latest,at.getTime());buckets.set(id,b);
  }
  const historyMap=new Map(history.map(row=>[row.eventId,row]));
  const historicalEvents=events.map(event=>{
    const row=historyMap.get(event.id);
    const e=row?unseal<Evidence>(row.sealedEvidence):undefined;
    const hasEvidence=!!(e&&exact(event)&&compatible(e,event.date));
    if(hasEvidence&&e&&row)add({id:event.id,date:event.date,areas:[],outlook:"",source:"historical",eventTypes:[event.type],evidence:e},e,row.createdAt);
    return {id:event.id,date:event.date,type:event.type,eligible:exact(event),hasEvidence};
  });
  let missing=0,undated=0,noChange=0;
  for(const row of observations.slice(0,1000)){
    const response=unseal<ObservationResponse>(row.sealedResponse!);
    if(response.change==="no-change"){noChange++;continue;}
    if(response.datePrecision!=="day"||!response.eventDate){undated++;continue;}
    const e=row.sealedEventEvidence?unseal<Evidence>(row.sealedEventEvidence):undefined;
    if(!e||!compatible(e,response.eventDate)){missing++;continue;}
    add({id:row.id,date:response.eventDate,areas:response.areas,outlook:response.outlook,source:row.source,evidence:e},e,row.respondedAt??row.createdAt);
  }
  const cohorts=[...buckets].map(([id,b])=>({id,records:b.rows.length,latest:new Date(b.latest).toISOString()})).sort((a,b)=>b.latest.localeCompare(a.latest)||a.id.localeCompare(b.id));
  const selected=selection?.cohortId??requestedCohort??cohorts[0]?.id;
  if(selected&&!buckets.has(selected))throw new HttpError(422,"Choose a valid evidence cohort.");
  const rows=selected?buckets.get(selected)?.rows??[]:[];
  const groups={
    area:[...new Set(rows.flatMap(o=>o.areas))].sort().map(v=>({value:v,label:v})),
    outlook:[...new Set(rows.map(o=>o.outlook).filter(Boolean))].sort().map(v=>({value:v,label:v})),
    event:[...new Set(rows.flatMap(o=>o.eventTypes??[]))].sort().map(v=>({value:v,label:LIFE_EVENT_TYPES.find(e=>e.id===v)?.label??v})),
  };
  const comparison=selection?compareSignatures(rows,selection.group,selection.left,selection.right):undefined;
  return {historicalEvents,cohorts,selected,groups,comparison,coverage:{
    savedEvidence:rows.length,otherCohorts:cohorts.reduce((n,c)=>n+c.records,0)-rows.length,
    missingObservationEvidence:missing,undatedObservations:undated,explicitNoChange:noChange,
    historyMissing:historicalEvents.filter(e=>e.eligible&&!e.hasEvidence).length,
    historyIneligible:historicalEvents.filter(e=>!e.eligible).length,
    observationLimitReached:observations.length>1000,
  }};
}
