import "server-only";
import { and, asc, eq, gte, isNull, lt, lte, or, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { getRecord, getSettings } from "./records";
import { birthSchema, settingsSchema } from "./validation";
import { birthUtc, natalChart } from "./astro";
import { SWISS_INFO, swissEphemeris } from "./swiss";
import { DEFAULT_SETTINGS } from "@/lib/astro/meta";
import { convergenceTimeline, DEFAULT_TIMELINE_OPTIONS, type TimelineOptions } from "@/lib/astro/timeline";
import { observationCandidates } from "@/lib/astro/observation-candidates";
import { scheduleAutomaticCheckIns, notifyAutomaticCheckIn, type TriggerSnapshot } from "./predictive-check-ins";

const DAY=86_400_000;
const p=schema.predictivePracticeSettings,c=schema.predictiveClientPermissions,t=schema.predictiveCheckIns;
const ymd=(ms:number)=>new Date(ms).toISOString().slice(0,10);

/** Calculate from authenticated practice records, not browser-supplied aspects.
 * The fixed research orbs and horizon are part of the provisional pilot.
 * No interpretation, chart data or research contribution leaves the practice. */
export async function calculateObservationTriggers(practiceId:string,clientId:string,now:Date):Promise<TriggerSnapshot[]>{
  const [person,record,settingsRow]=await Promise.all([
    getRecord(practiceId,"people",clientId),getRecord(practiceId,"clients",clientId),getSettings(practiceId),
  ]);
  if(!person||person.clientId||!record||record.portalAccess!=="active"||record.status==="archived"||record.status==="inactive")return [];
  const birth=birthSchema.safeParse(person.birth);
  if(!birth.success||birth.data.timeAccuracy!=="exact"||birth.data.date>ymd(now.getTime()))return [];
  const settings=settingsSchema.safeParse(settingsRow?.defaults??DEFAULT_SETTINGS);
  if(!settings.success)return [];
  const s=settings.data;
  const natal=natalChart(birth.data,s);
  if(natal.houseFallback)return [];
  const options:TimelineOptions={
    ...DEFAULT_TIMELINE_OPTIONS,
    transits:s.timeline?.transits??true,
    progressions:s.timeline?.progressions??true,
    solarArcs:s.timeline?.solarArcs??true,
    lunations:false,
    transitBodies:(s.timeline?.transitBodies??DEFAULT_TIMELINE_OPTIONS.transitBodies).filter(x=>["mars","jupiter","saturn","uranus","neptune","pluto"].includes(x)),
    aspects:(s.timeline?.aspects??DEFAULT_TIMELINE_OPTIONS.aspects).filter(x=>["conjunction","opposition","square","trine","sextile"].includes(x)),
    orbs:{transit:1,directed:1,lunation:3,eclipse:5},
  };
  if(!options.aspects.length)return [];
  const from=ymd(now.getTime()),to=ymd(now.getTime()+45*DAY);
  const timeline=await convergenceTimeline({
    natal:{birthUtc:birthUtc(birth.data),bodies:natal.bodies.map(b=>({id:b.id,lon:b.lon})),asc:natal.asc,mc:natal.mc,cusps:natal.cusps},
    from,to,eph:swissEphemeris(s.zodiac,s.node),options,
  });
  const candidates=observationCandidates(timeline.contacts,now.toISOString(),new Date(now.getTime()+45*DAY).toISOString());
  return candidates.map(candidate=>{
    const ids=new Set(candidate.evidence.map(e=>e.id));
    return {candidate,calculatedAt:now.toISOString(),engine:SWISS_INFO,chartSettings:s,timelineOptions:options,
      natalTarget:timeline.natal.find(x=>x.id===candidate.target),contacts:timeline.contacts.filter(x=>ids.has(x.id))};
  });
}

/** A bounded, opt-in job. Claim each scan before calculation so overlapping
 * hourly invocations do not scan the same client. Failed scans retry next day.
 * The off-by-default deployment switch prevents legacy preferences from
 * silently starting the pilot. */
export async function runPredictiveObservationJob(now=new Date()){
  if(process.env.PREDICTIVE_OBSERVATION_AUTOMATION!=="enabled")return {enabled:false,scanned:0,scheduled:0,notified:0,failed:0};
  const cutoff=new Date(now.getTime()-DAY);
  const due=await db().select({practiceId:c.practiceId,clientId:c.clientId}).from(c)
    .innerJoin(p,eq(p.practiceId,c.practiceId))
    .innerJoin(schema.practices,eq(schema.practices.id,c.practiceId))
    .innerJoin(schema.clients,and(eq(schema.clients.practiceId,c.practiceId),eq(schema.clients.id,c.clientId)))
    .where(and(eq(c.checkInsEnabled,true),eq(p.checkInsEnabled,true),eq(p.delivery,"automatic"),
      eq(schema.practices.plan,"premium"),
      sql`${schema.clients.data}->>'portalAccess' = 'active'`,
      sql`${schema.clients.data}->>'status' NOT IN ('archived','inactive')`,
      or(isNull(c.lastScanAt),lt(c.lastScanAt,cutoff))))
    .orderBy(sql`${c.lastScanAt} ASC NULLS FIRST`,asc(c.practiceId),asc(c.clientId)).limit(2);
  let scanned=0,scheduled=0,notified=0,failed=0;
  for(const row of due){
    const claimed=await db().update(c).set({lastScanAt:now}).where(and(eq(c.practiceId,row.practiceId),eq(c.clientId,row.clientId),
      eq(c.checkInsEnabled,true),or(isNull(c.lastScanAt),lt(c.lastScanAt,cutoff)))).returning({id:c.clientId});
    if(!claimed.length)continue;
    try{
      const triggers=await calculateObservationTriggers(row.practiceId,row.clientId,now);
      scheduled+=await scheduleAutomaticCheckIns(row.practiceId,row.clientId,triggers,now);
      scanned++;
    }catch{
      // Never log birth data or private observations in job errors.
      failed++;
    }
  }
  const ready=await db().select({practiceId:t.practiceId,clientId:t.clientId,id:t.id}).from(t)
    .innerJoin(c,and(eq(c.practiceId,t.practiceId),eq(c.clientId,t.clientId)))
    .innerJoin(p,eq(p.practiceId,t.practiceId))
    .innerJoin(schema.practices,eq(schema.practices.id,t.practiceId))
    .where(and(eq(t.source,"scheduled"),eq(t.status,"pending"),isNull(t.notifiedAt),
      eq(c.checkInsEnabled,true),eq(p.checkInsEnabled,true),eq(p.delivery,"automatic"),eq(schema.practices.plan,"premium"),
      lte(t.availableAt,now),gte(t.availableAt,new Date(now.getTime()-7*DAY))))
    .orderBy(asc(t.availableAt)).limit(50);
  for(const row of ready){
    try{if(await notifyAutomaticCheckIn(row.practiceId,row.clientId,row.id,now))notified++;}
    catch{failed++;}
  }
  return {enabled:true,scanned,scheduled,notified,failed};
}
