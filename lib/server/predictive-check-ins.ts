import "server-only";
import { and, desc, eq, gte, lte, ne, isNull } from "drizzle-orm";
import { db, schema } from "./db";
import { newId, seal, unseal, sha256 } from "./crypto";
import { HttpError } from "./http";
import type { ObservationCandidate } from "@/lib/astro/observation-candidates";
import { OBSERVATION_VERSION, validObservationResponse, type ObservationResponse, type ObservationStage } from "@/lib/predictive-observations";

const t = schema.predictiveCheckIns;
type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];
type Row = typeof t.$inferSelect;
const key = (practiceId:string, clientId:string) => and(eq(t.practiceId,practiceId),eq(t.clientId,clientId));
function view(row:Row, owner:boolean) {
  const response = row.sealedResponse ? unseal<ObservationResponse>(row.sealedResponse) : undefined;
  return {
    id: row.id, practiceId: row.practiceId, status: row.status,
    source: row.source, questionnaireVersion: row.questionnaireVersion,
    availableAt: row.availableAt.toISOString(), createdAt: row.createdAt.toISOString(),
    respondedAt: row.respondedAt?.toISOString(), response,
    ...(owner ? {stage:row.stage, notifiedAt:row.notifiedAt?.toISOString(),
      trigger:row.sealedTrigger ? unseal<TriggerSnapshot>(row.sealedTrigger) : undefined,
      hasEventEvidence:!!row.sealedEventEvidence} : {}),
  };
}

/** Lock permissions in a consistent order so concurrent edits cannot bypass send checks. */
async function allowed(tx:Tx, practiceId:string, clientId:string, automatic=false) {
  const p = schema.predictivePracticeSettings, c = schema.predictiveClientPermissions;
  const [practice] = await tx.select().from(p).where(eq(p.practiceId,practiceId)).for("update");
  const [client] = await tx.select().from(c).where(and(eq(c.practiceId,practiceId),eq(c.clientId,clientId))).for("update");
  return practice?.checkInsEnabled === true && client?.checkInsEnabled === true &&
    (!automatic || practice.delivery === "automatic");
}
async function automaticAvailable(tx:Tx,practiceId:string,clientId:string) {
  if(process.env.PREDICTIVE_OBSERVATION_AUTOMATION!=="enabled" || !await allowed(tx,practiceId,clientId,true))return false;
  const [plan]=await tx.select({plan:schema.practices.plan}).from(schema.practices).where(eq(schema.practices.id,practiceId));
  return plan?.plan==="premium";
}
async function assertPortalLink(tx:Tx,userId:string,practiceId:string,clientId:string) {
  const a = schema.clientAccess;
  const [link] = await tx.select().from(a).where(and(eq(a.userId,userId),eq(a.practiceId,practiceId),eq(a.clientId,clientId))).for("update");
  if (!link) throw new HttpError(404,"Not found.");
}
function responseInput(raw:unknown):ObservationResponse {
  if (!validObservationResponse(raw)) throw new HttpError(422,"Please check your answers.");
  // Explicit allowlist: never persist unexpected fields supplied by the caller.
  const {change,areas,significance,outlook,eventDate,datePrecision,notes} = raw;
  return {change,areas,significance,outlook,eventDate,datePrecision,notes};
}

export async function ownerCheckIns(practiceId:string,clientId:string) {
  const client = schema.clients;
  const [record] = await db().select({id:client.id}).from(client).where(and(eq(client.practiceId,practiceId),eq(client.id,clientId)));
  if (!record) throw new HttpError(404,"Client not found.");
  return (await db().select().from(t).where(key(practiceId,clientId)).orderBy(desc(t.availableAt)).limit(200)).map(row=>view(row,true));
}
export async function scheduleManualCheckIn(practiceId:string,clientId:string,availableAt:Date,stage:ObservationStage) {
  const now = new Date();
  if (!Number.isFinite(availableAt.getTime()) || availableAt.getTime() < now.getTime()-60_000 || availableAt.getTime()>now.getTime()+365*86400000)
    throw new HttpError(422,"Choose a time within the next year.");
  return db().transaction(async tx=>{
    if (!await allowed(tx,practiceId,clientId)) throw new HttpError(409,"Both you and your client must enable check-ins.");
    const c = schema.clients;
    const [client] = await tx.select().from(c).where(and(eq(c.practiceId,practiceId),eq(c.id,clientId))).for("update");
    const data = client?.data as {status?:string;portalAccess?:string}|undefined;
    if (!data || data.status==="archived" || data.portalAccess!=="active") throw new HttpError(409,"The client needs active portal access.");
    const a=schema.clientAccess;
    const [link]=await tx.select().from(a).where(and(eq(a.practiceId,practiceId),eq(a.clientId,clientId))).limit(1);
    if (!link) throw new HttpError(409,"The client needs active portal access.");
    // Manual requests closer than 48 hours are consolidated by the practitioner.
    const [near] = await tx.select({id:t.id}).from(t).where(and(key(practiceId,clientId),ne(t.source,"journal"),ne(t.status,"withdrawn"),
      gte(t.availableAt,new Date(availableAt.getTime()-48*3600000)),lte(t.availableAt,new Date(availableAt.getTime()+48*3600000)))).limit(1);
    if (near) throw new HttpError(409,"A check-in already exists within 48 hours of that time.");
    const [row]=await tx.insert(t).values({practiceId,clientId,id:newId("pci"),source:"manual",stage,status:"pending",availableAt,questionnaireVersion:OBSERVATION_VERSION}).returning();
    return view(row!,true);
  });
}
export async function portalCheckIns(userId:string,practiceId:string,clientId:string) {
  return db().transaction(async tx=>{
    const canReceive=await allowed(tx,practiceId,clientId);
    await assertPortalLink(tx,userId,practiceId,clientId);
    const now=new Date();
    const auto=canReceive && await automaticAvailable(tx,practiceId,clientId);
    const rows=await tx.select().from(t).where(and(key(practiceId,clientId),lte(t.availableAt,now))).orderBy(desc(t.availableAt)).limit(200);
    return rows.filter(row=>row.status!=="pending" || (canReceive && (row.source!=="scheduled" || auto))).map(row=>view(row,false));
  });
}
export async function submitCheckIn(userId:string,practiceId:string,clientId:string,id:string,action:"respond"|"skip"|"withdraw",raw?:unknown) {
  const response=action==="respond"?responseInput(raw):undefined;
  return db().transaction(async tx=>{
    const canReceive=await allowed(tx,practiceId,clientId);
    await assertPortalLink(tx,userId,practiceId,clientId);
    const [row]=await tx.select().from(t).where(and(key(practiceId,clientId),eq(t.id,id))).for("update");
    if (!row || row.availableAt>new Date()) throw new HttpError(404,"Check-in not found.");
    if (action==="withdraw") {
      if (row.status==="withdrawn") return;
      await tx.update(t).set({status:"withdrawn",sealedResponse:null,sealedEventEvidence:null,respondedAt:new Date()}).where(and(key(practiceId,clientId),eq(t.id,id)));
      return;
    }
    if (action==="respond" && (!canReceive || (row.source==="scheduled" && !await automaticAvailable(tx,practiceId,clientId)))) throw new HttpError(409,"Check-ins are paused.");
    if (row.status!=="pending") throw new HttpError(409,"This check-in has already been answered or closed.");
    await tx.update(t).set({status:action==="respond"?"completed":"skipped",sealedResponse:response?seal(response):null,respondedAt:new Date()}).where(and(key(practiceId,clientId),eq(t.id,id)));
  });
}
/** Voluntary entries are not treated as randomly sampled observations. */
export async function createJournalEntry(userId:string,practiceId:string,clientId:string,raw:unknown) {
  const response=responseInput(raw);
  if (response.change!=="changed") throw new HttpError(422,"Please describe a development for your journal.");
  return db().transaction(async tx=>{
    await assertPortalLink(tx,userId,practiceId,clientId);
    const now=new Date();
    const [row]=await tx.insert(t).values({practiceId,clientId,id:newId("pje"),source:"journal",status:"completed",availableAt:now,respondedAt:now,questionnaireVersion:OBSERVATION_VERSION,sealedResponse:seal(response)}).returning();
    return view(row!,false);
  });
}

export interface TriggerSnapshot {
  candidate: ObservationCandidate;
  calculatedAt: string;
  engine: {id:string;version:string;verified:boolean};
  chartSettings: unknown;
  timelineOptions: unknown;
  natalTarget?: {id:string;lon:number;house:number|null;key:boolean};
  contacts: unknown[];
}

/** The automatic scheduler is deliberately separate from manual check-ins.
 * Permissions and the premium plan are rechecked after calculation, before inserting. */
export async function scheduleAutomaticCheckIns(practiceId:string,clientId:string,triggers:TriggerSnapshot[],now:Date) {
  return db().transaction(async tx=>{
    if (!await allowed(tx,practiceId,clientId,true)) return 0;
    const [plan]=await tx.select({plan:schema.practices.plan}).from(schema.practices).where(eq(schema.practices.id,practiceId)).for("update");
    if(plan?.plan!=="premium")return 0;
    const c=schema.clients;
    const [client]=await tx.select().from(c).where(and(eq(c.practiceId,practiceId),eq(c.id,clientId))).for("update");
    const data=client?.data as {status?:string;portalAccess?:string}|undefined;
    if(!data||data.status==="archived"||data.status==="inactive"||data.portalAccess!=="active")return 0;
    const a=schema.clientAccess;
    const [link]=await tx.select().from(a).where(and(eq(a.practiceId,practiceId),eq(a.clientId,clientId))).limit(1);
    if(!link)return 0;
    let count=0;
    for(const trigger of triggers){
      const {candidate}=trigger;
      const availableAt=new Date(candidate.peak);
      if(!Number.isFinite(availableAt.getTime())||availableAt<now)continue;
      // Exact times can vary slightly across overlapping scan intervals. Day-level
      // canonicalization plus spacing prevents repeated prompts for one episode.
      const triggerKey=sha256(JSON.stringify([candidate.version,candidate.target,
        candidate.evidence.map(e=>[e.id,e.utc.slice(0,10)].join(":")).sort()]));
      const [near]=await tx.select({id:t.id}).from(t).where(and(key(practiceId,clientId),ne(t.source,"journal"),
        gte(t.availableAt,new Date(availableAt.getTime()-7*86400000)),lte(t.availableAt,new Date(availableAt.getTime()+7*86400000)))).limit(1);
      if(near)continue;
      const rows=await tx.insert(t).values({practiceId,clientId,id:newId("pci"),source:"scheduled",stage:"during",
        status:"pending",availableAt,questionnaireVersion:OBSERVATION_VERSION,triggerKey,sealedTrigger:seal(trigger)})
        .onConflictDoNothing().returning({id:t.id});
      count+=rows.length;
    }
    return count;
  });
}

/** In-portal notification, atomically claimed with the check-in. No email or astrological details. */
export async function notifyAutomaticCheckIn(practiceId:string,clientId:string,id:string,now:Date) {
  return db().transaction(async tx=>{
    if(!await allowed(tx,practiceId,clientId,true))return false;
    const [plan]=await tx.select({plan:schema.practices.plan}).from(schema.practices).where(eq(schema.practices.id,practiceId)).for("update");
    if(plan?.plan!=="premium")return false;
    const c=schema.clients;
    const [client]=await tx.select().from(c).where(and(eq(c.practiceId,practiceId),eq(c.id,clientId))).for("update");
    const data=client?.data as {status?:string;portalAccess?:string}|undefined;
    if(!data||data.status==="archived"||data.status==="inactive"||data.portalAccess!=="active")return false;
    const a=schema.clientAccess;
    const [link]=await tx.select().from(a).where(and(eq(a.practiceId,practiceId),eq(a.clientId,clientId))).limit(1);
    if(!link)return false;
    const claimed=await tx.update(t).set({notifiedAt:now}).where(and(key(practiceId,clientId),eq(t.id,id),
      eq(t.source,"scheduled"),eq(t.status,"pending"),isNull(t.notifiedAt),lte(t.availableAt,now),
      gte(t.availableAt,new Date(now.getTime()-7*86400000)))).returning({id:t.id});
    if(!claimed.length)return false;
    const notificationId=newId("pn");
    await tx.insert(schema.portalNotifications).values({practiceId,clientId,id:notificationId,
      data:{id:notificationId,clientId,title:"Your Personal Check-In",body:"Take a moment to reflect on your recent experiences, whenever you are ready.",
        at:now.toISOString(),read:false,href:"/portal/work"}});
    return true;
  });
}
