import { z } from "zod";
import { handler,HttpError,json,readJson,requireUser,rateLimit } from "@/lib/server/http";
import { requirePremium } from "@/lib/server/plan";
import { registerExpectation,listExpectations,assessExpectation } from "@/lib/server/predictive-expectations";
const clientId=z.string().min(1).max(200);
const input=z.discriminatedUnion("action",[
 z.object({action:z.literal("register"),clientId,token:z.string().min(1).max(1000000),interpretation:z.string().trim().min(1).max(3000)}).strict(),
 z.object({action:z.literal("assess"),clientId,id:z.string().min(1).max(200),outcome:z.enum(["corresponded","partial","not-corresponded","unknown"]),notes:z.string().trim().min(1).max(3000)}).strict(),
]);
export const GET=handler(async(req:Request)=>{
 const user=await requireUser("owner");await requirePremium(user.practiceId);
 const p=clientId.safeParse(new URL(req.url).searchParams.get("clientId"));
 if(!p.success)throw new HttpError(422,"Choose a client.");
 return json(await listExpectations(user.practiceId,p.data));
});
export const POST=handler(async(req:Request)=>{
 const user=await requireUser("owner");await requirePremium(user.practiceId);
 rateLimit(req,"predictive-expectations:"+user.id,12,60000,{global:true});
 const p=input.safeParse(await readJson(req,1100000));
 if(!p.success)throw new HttpError(422,"Invalid expectation request.");
 const d=p.data;
 return json(d.action==="register"?await registerExpectation(user.practiceId,d.clientId,d.token,d.interpretation):await assessExpectation(user.practiceId,d.clientId,d.id,d.outcome,d.notes));
});
