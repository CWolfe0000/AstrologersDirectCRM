import "server-only";
import { and,eq,desc,isNull,lte } from "drizzle-orm";
import { db,schema } from "./db";
import { sha256,seal,unseal } from "./crypto";
import { HttpError } from "./http";
import type { RecurrenceWindow } from "@/lib/astro/signature-recurrence";
const t=schema.predictiveExpectations;
type Outcome="corresponded"|"partial"|"not-corresponded"|"unknown";
interface Registration {purpose:string;practiceId:string;clientId:string;issuedAt:string;window:RecurrenceWindow;feature:{key:string;kind:string;label:string};version:string;engine:unknown;cohortId:string;group:string;category:string}
const key=(practiceId:string,clientId:string)=>and(eq(t.practiceId,practiceId),eq(t.clientId,clientId));
async function checkClient(practiceId:string,clientId:string){
  const [c]=await db().select({id:schema.clients.id}).from(schema.clients).where(and(eq(schema.clients.practiceId,practiceId),eq(schema.clients.id,clientId)));
  if(!c)throw new HttpError(404,"Client not found.");
}
export async function registerExpectation(practiceId:string,clientId:string,token:string,interpretation:string){
  await checkClient(practiceId,clientId);
  let p:Registration;
  try{p=unseal<Registration>(token);}catch{throw new HttpError(422,"Invalid registration token. Rescan the feature.");}
  const now=new Date(),issued=Date.parse(p.issuedAt),start=new Date(p.window?.start),end=new Date(p.window?.end);
  if(p.purpose!=="signature-expectation-v1"||p.practiceId!==practiceId||p.clientId!==clientId||
    !Number.isFinite(issued)||issued>now.getTime()||now.getTime()-issued>15*60000||
    !Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||start<=now||end<start||
    p.window.startOpen||p.window.endOpen)throw new HttpError(422,"The window must be fully in the future. Rescan if the token has expired.");
  const id="pex_"+sha256(token).slice(0,32);
  // Preserve only the prospective calculation and practitioner's own statement.
  // No historical dates, source observation IDs or notes are copied.
  const inserted=await db().insert(t).values({practiceId,clientId,id,createdAt:now,windowStart:start,windowEnd:end,
    sealedPrediction:seal({interpretation,window:p.window,feature:p.feature,methodology:p.version,engine:p.engine,cohortId:p.cohortId,group:p.group,category:p.category})}).onConflictDoNothing().returning({id:t.id});
  if(!inserted.length)throw new HttpError(409,"This registration was already saved.");
  return {id};
}
export async function listExpectations(practiceId:string,clientId:string){
  await checkClient(practiceId,clientId);
  const rows=await db().select().from(t).where(key(practiceId,clientId)).orderBy(desc(t.createdAt)).limit(201);
  return {items:rows.slice(0,200).map(r=>({id:r.id,createdAt:r.createdAt.toISOString(),windowStart:r.windowStart.toISOString(),windowEnd:r.windowEnd.toISOString(),
    prediction:unseal(r.sealedPrediction),outcome:r.outcome,assessment:r.sealedOutcome?unseal(r.sealedOutcome):null,assessedAt:r.assessedAt?.toISOString()})),truncated:rows.length>200};
}
export async function assessExpectation(practiceId:string,clientId:string,id:string,outcome:Outcome,notes:string){
  const now=new Date();
  const rows=await db().update(t).set({outcome,sealedOutcome:seal({notes}),assessedAt:now})
    .where(and(key(practiceId,clientId),eq(t.id,id),isNull(t.outcome),lte(t.windowEnd,now))).returning({id:t.id});
  if(!rows.length)throw new HttpError(409,"The expectation was not found, is already assessed, or has not ended.");
  return {id};
}
