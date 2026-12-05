import "server-only";
import { getRecord,getSettings } from "./records";
import { birthSchema,settingsSchema } from "./validation";
import { birthUtc,natalChart } from "./astro";
import { SWISS_BODIES,SWISS_INFO,swissEphemeris } from "./swiss";
import { DEFAULT_SETTINGS } from "@/lib/astro/meta";
import { convergenceTimeline,DEFAULT_TIMELINE_OPTIONS,TIMELINE_ASPECTS } from "@/lib/astro/timeline";
import { recurrenceWindows,SCANNABLE_KINDS,RECURRENCE_VERSION } from "@/lib/astro/signature-recurrence";
import { loadPersonalSignatures,signatureCohort } from "./personal-signatures";
import { EVENT_EVIDENCE_VERSION } from "./observation-event-evidence";
import type { SignatureGroup } from "@/lib/astro/personal-signatures";
import { HttpError } from "./http";
import { seal } from "./crypto";
import type { XPoint } from "@/lib/astro/cross-patterns";
const DAY=86400000;
export interface RecurrenceSelection {group:SignatureGroup;left:string;right:string;cohortId:string;featureKey:string;days:number}
export async function scanPersonalRecurrence(practiceId:string,clientId:string,selection:RecurrenceSelection,now=new Date()){
  const {comparison}=await loadPersonalSignatures(practiceId,clientId,selection);
  const feature=comparison?.features.find(f=>f.key===selection.featureKey&&f.matches>=2);
  if(!feature||!SCANNABLE_KINDS.includes(feature.kind))throw new HttpError(422,"Choose a recurring direct-contact feature supported by at least two dates in the first category.");
  const [person,settingsRow]=await Promise.all([getRecord(practiceId,"people",clientId),getSettings(practiceId)]);
  const birth=birthSchema.safeParse(person?.birth),settings=settingsSchema.safeParse(settingsRow?.defaults??DEFAULT_SETTINGS);
  if(!birth.success||birth.data.timeAccuracy!=="exact"||!settings.success)throw new HttpError(422,"An exact birth time and valid chart settings are required.");
  const s={...settings.data,bodies:[...SWISS_BODIES]};
  const natal=natalChart(birth.data,s);
  if(natal.houseFallback)throw new HttpError(422,"The selected house system is unavailable at this birthplace.");
  const points:XPoint[]=[...natal.bodies.map(p=>({key:"natal:"+p.id,layer:"natal" as const,id:p.id,lon:p.lon})),
    {key:"natal:asc",layer:"natal",id:"asc",lon:natal.asc},{key:"natal:mc",layer:"natal",id:"mc",lon:natal.mc}];
  const current=signatureCohort({version:EVENT_EVIDENCE_VERSION,engine:SWISS_INFO,chartSettings:s,points,natalHouseCusps:natal.cusps});
  if(current!==selection.cohortId)throw new HttpError(409,"The current natal chart or engine differs from this historical evidence cohort. Recalculate historical evidence before scanning.");
  if(!Number.isInteger(selection.days)||selection.days<30||selection.days>366)throw new HttpError(422,"Choose a horizon of 30 to 366 days.");
  const from=now.toISOString().slice(0,10),to=new Date(now.getTime()+selection.days*DAY).toISOString().slice(0,10);
  const end=new Date(now.getTime()+selection.days*DAY).toISOString();
  const options={...DEFAULT_TIMELINE_OPTIONS,lunations:false,transitBodies:[...SWISS_BODIES],progressedBodies:[...SWISS_BODIES],aspects:TIMELINE_ASPECTS.map(a=>a.id),orbs:{transit:1,directed:1,lunation:3,eclipse:5}};
  const timeline=await convergenceTimeline({natal:{birthUtc:birthUtc(birth.data),bodies:natal.bodies,asc:natal.asc,mc:natal.mc,cusps:natal.cusps},
    from,to,eph:swissEphemeris(s.zodiac,s.node),options});
  const windows=recurrenceWindows(feature,timeline.contacts,now.toISOString(),end).map(window=>({
    ...window,
    // Tokens authorize only this practice/client and preserve the server-calculated window.
    // Do not copy historic observation dates into prospective records.
    registrationToken:!window.startOpen&&!window.endOpen&&Date.parse(window.start)>now.getTime() ? seal({
      purpose:"signature-expectation-v1",practiceId,clientId,issuedAt:now.toISOString(),
      feature:{key:feature.key,kind:feature.kind,label:feature.label},version:RECURRENCE_VERSION,
      engine:SWISS_INFO,cohortId:current,window,
      group:selection.group,category:selection.left,
    }):undefined,
  }));
  return {version:RECURRENCE_VERSION,engine:SWISS_INFO,cohortId:current,from:now.toISOString(),to:end,feature,
    windows,
    limitations:["Recurring direct-contact features only. Midpoint, geometry and time-lord recurrence are not scanned in this version.",
      "Contact windows use a one-degree orb and the historical feature definition. Overlapping contacts are merged, not counted as independent confirmations.",
      "A window that begins or ends outside the scan range is clipped.",
      "Historical matches are descriptive. This is not a forecast of a particular event."]};
}
