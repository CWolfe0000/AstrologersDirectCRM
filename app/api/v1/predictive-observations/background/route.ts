import {z} from "zod";
import {handler,HttpError,json,readJson,requireUser,rateLimit} from "@/lib/server/http";
import {requirePremium} from "@/lib/server/plan";
import {scanBackground} from "@/lib/server/signature-background";
const input=z.object({clientId:z.string().min(1).max(200),selection:z.object({
 group:z.enum(["area","outlook","event"]),left:z.string().min(1).max(100),right:z.string().min(1).max(100),
 cohortId:z.string().length(64),featureKey:z.string().min(1).max(500),
 from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).strict()}).strict();
export const POST=handler(async(req:Request)=>{
 const user=await requireUser("owner");await requirePremium(user.practiceId);
 rateLimit(req,"signature-background:"+user.id,6,60000,{global:true});
 const p=input.safeParse(await readJson(req,4096));
 if(!p.success||p.data.selection.left===p.data.selection.right)throw new HttpError(422,"Invalid background research selection.");
 return json(await scanBackground(user.practiceId,p.data.clientId,p.data.selection));
});
