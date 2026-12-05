import { z } from "zod";
import { handler, HttpError, json, readJson, requireUser, rateLimit } from "@/lib/server/http";
import { linksFor, resolveScoped, scope } from "@/lib/server/clientaccess";
import { createJournalEntry, portalCheckIns, submitCheckIn } from "@/lib/server/predictive-check-ins";
import { db, schema } from "@/lib/server/db";
import { eq } from "drizzle-orm";
const input=z.discriminatedUnion("action",[
  z.object({action:z.literal("journal"),practice:z.string().min(1).max(200),response:z.unknown()}).strict(),
  z.object({action:z.literal("respond"),id:z.string().min(1).max(400),response:z.unknown()}).strict(),
  z.object({action:z.literal("skip"),id:z.string().min(1).max(400)}).strict(),
  z.object({action:z.literal("withdraw"),id:z.string().min(1).max(400)}).strict(),
]);
export const GET=handler(async()=>{
  const user=await requireUser("client");
  const links=await linksFor(user.id);
  const practices=await Promise.all(links.map(async link=>{
    const [p]=await db().select({name:schema.practices.name}).from(schema.practices).where(eq(schema.practices.id,link.practiceId));
    const items=await portalCheckIns(user.id,link.practiceId,link.clientId);
    return {id:link.practiceId,name:p?.name??"Your astrologer",items:items.map(item=>({...item,id:scope(link.practiceId,item.id)}))};
  }));
  return json({practices});
});
export const POST=handler(async(req:Request)=>{
  const user=await requireUser("client");
  rateLimit(req,"predictive-check-ins:"+user.id,30,60000,{global:true});
  const parsed=input.safeParse(await readJson(req,24000));
  if(!parsed.success) throw new HttpError(422,"Invalid check-in response.");
  const data=parsed.data;
  if(data.action==="journal"){
    const {practiceId,clientId}=await resolveScoped(user,data.practice+"~journal");
    await createJournalEntry(user.id,practiceId,clientId,data.response);
  } else {
    const {practiceId,clientId,id}=await resolveScoped(user,data.id);
    await submitCheckIn(user.id,practiceId,clientId,id,data.action,data.action==="respond"?data.response:undefined);
  }
  return json({saved:true});
});
