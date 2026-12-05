import { z } from "zod";
import { handler,HttpError,json,readJson,requireUser,rateLimit } from "@/lib/server/http";
import { requirePremium } from "@/lib/server/plan";
import { captureHistoricalEvidence,loadPersonalSignatures } from "@/lib/server/personal-signatures";
const selection=z.object({group:z.enum(["area","outlook","event"]),left:z.string().min(1).max(100),right:z.string().min(1).max(100),cohortId:z.string().length(64).optional()}).strict();
const input=z.discriminatedUnion("action",[
  z.object({action:z.literal("capture"),clientId:z.string().min(1).max(200),eventId:z.string().min(1).max(200)}).strict(),
  z.object({action:z.literal("compare"),clientId:z.string().min(1).max(200),selection}).strict(),
]);
export const GET=handler(async(req:Request)=>{
  const user=await requireUser("owner");await requirePremium(user.practiceId);
  const id=new URL(req.url).searchParams.get("clientId");
  if(!id||id.length>200)throw new HttpError(422,"Choose a client.");
  const cohort=new URL(req.url).searchParams.get("cohort")??undefined;
  if(cohort&&cohort.length!==64)throw new HttpError(422,"Invalid evidence cohort.");
  return json(await loadPersonalSignatures(user.practiceId,id,undefined,cohort));
});
export const POST=handler(async(req:Request)=>{
  const user=await requireUser("owner");await requirePremium(user.practiceId);
  rateLimit(req,"personal-signatures:"+user.id,12,60000,{global:true});
  const p=input.safeParse(await readJson(req,4096));
  if(!p.success)throw new HttpError(422,"Invalid signature request.");
  const d=p.data;
  if(d.action==="capture")return json(await captureHistoricalEvidence(user.practiceId,d.clientId,d.eventId));
  if(d.selection.left===d.selection.right)throw new HttpError(422,"Choose two different categories.");
  return json(await loadPersonalSignatures(user.practiceId,d.clientId,d.selection));
});
