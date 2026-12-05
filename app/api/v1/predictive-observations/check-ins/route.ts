import { z } from "zod";
import { handler, HttpError, json, readJson, requireUser } from "@/lib/server/http";
import { ownerCheckIns, scheduleManualCheckIn } from "@/lib/server/predictive-check-ins";
const input=z.object({clientId:z.string().min(1).max(200),availableAt:z.string().datetime({offset:true}),stage:z.enum(["before","during","after","comparison"])}).strict();
export const GET=handler(async(req:Request)=>{
  const user=await requireUser("owner");
  const clientId=new URL(req.url).searchParams.get("clientId");
  if(!clientId||clientId.length>200) throw new HttpError(422,"Choose a client.");
  return json({items:await ownerCheckIns(user.practiceId,clientId)});
});
export const POST=handler(async(req:Request)=>{
  const user=await requireUser("owner");
  const parsed=input.safeParse(await readJson(req,4096));
  if(!parsed.success) throw new HttpError(422,"Invalid check-in schedule.");
  const {clientId,availableAt,stage}=parsed.data;
  return json({item:await scheduleManualCheckIn(user.practiceId,clientId,new Date(availableAt),stage)},201);
});
