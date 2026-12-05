import { z } from "zod";
import { handler,HttpError,json,readJson,requireUser,rateLimit } from "@/lib/server/http";
import { requirePremium } from "@/lib/server/plan";
import { captureEventEvidence } from "@/lib/server/observation-event-evidence";
const input=z.object({clientId:z.string().min(1).max(200),id:z.string().min(1).max(200)}).strict();
export const POST=handler(async(req:Request)=>{
  const user=await requireUser("owner");
  await requirePremium(user.practiceId);
  rateLimit(req,"observation-event-evidence:"+user.id,8,60000,{global:true});
  const parsed=input.safeParse(await readJson(req,4096));
  if(!parsed.success)throw new HttpError(422,"Invalid observation request.");
  return json({evidence:await captureEventEvidence(user.practiceId,parsed.data.clientId,parsed.data.id)});
});
