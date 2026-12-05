/** Exploratory, within-client signature summaries. Counts are descriptive,
 * not independent confirmations, event probabilities or validated predictions. */
export const SIGNATURE_VERSION="personal-signature-v1";
export type SignatureFeatureKind="planet-pair"|"natal-target"|"direct-contact"|"midpoint-axis"|"midpoint-picture"|"geometry"|"time-lord";
export interface SignatureFeature {key:string;kind:SignatureFeatureKind;label:string}
export interface SignatureEvidence {
  eventDate:string;version:string;
  activeContacts:{technique:string;source:string;target:string;aspect:string}[];
  midpointContacts:{point:{key:string;id?:string};midpoint:{a:string;b:string};aspect:string;orb:number}[];
  patterns:{kind:string;keys:string[];maxOrb:number}[];
  profection:{lord:string;house:number};
}
export interface SignatureObservation {
  id:string;date:string;areas:string[];outlook:string;source:"manual"|"scheduled"|"journal"|"historical";
  eventTypes?:string[];evidence:SignatureEvidence;
}
const name=(s:string)=>s.replace(/(^|[- ])([a-z])/g,(_,a,b)=>a+b.toUpperCase());
const normLayer=(layer:string,body:string)=>body==="sun"&&(layer==="progressed"||layer==="solar-arc")?"directed-sun":layer;
const pair=(a:string,b:string)=>[a,b].sort();
export function signatureFeatures(e:SignatureEvidence):SignatureFeature[]{
  const out=new Map<string,SignatureFeature>();
  function add(kind:SignatureFeatureKind,parts:string[],label:string){
    const key=JSON.stringify([kind,...parts]);out.set(key,{kind,key,label});
  }
  for(const c of e.activeContacts){
    if(!["transit","progressed","solar-arc"].includes(c.technique))continue;
    const [a,b]=pair(c.source,c.target);
    add("planet-pair",[a!,b!],name(a!)+"–"+name(b!));
    add("natal-target",[c.target],"Natal "+name(c.target));
    const layer=normLayer(c.technique,c.source);
    add("direct-contact",[layer,c.source,c.aspect,c.target],name(layer)+" "+name(c.source)+" "+c.aspect+" natal "+name(c.target));
  }
  for(const c of e.midpointContacts){
    const [a,b]=pair(c.midpoint.a,c.midpoint.b);
    const [layer,body]=c.point.key.split(":");
    if(!layer||!body)continue;
    add("midpoint-axis",[a!,b!],name(a!)+"/"+name(b!)+" Midpoint");
    // The midpoint is one axis; hard contacts are one picture, not separate votes.
    add("midpoint-picture",[normLayer(layer,body),body,a!,b!],name(normLayer(layer,body))+" "+name(body)+" = "+name(a!)+"/"+name(b!));
  }
  for(const p of e.patterns){
    const keys=p.keys.map(k=>{const [l,b]=k.split(":");return b?normLayer(l!,b)+":"+b:k;}).sort();
    add("geometry",[p.kind,...keys],p.kind+" · "+keys.map(name).join(", "));
  }
  add("time-lord",[e.profection.lord],"Annual Time Lord: "+name(e.profection.lord));
  return [...out.values()];
}
export interface SignatureMatch extends SignatureFeature {
  matches:number;total:number;otherMatches:number;otherTotal:number;
  supportDates:string[];otherDates:string[];
  sourceCounts:Record<string,number>;
}
export type SignatureGroup="area"|"outlook"|"event";
function membership(o:SignatureObservation,group:SignatureGroup,label:string){
  if(group==="area")return o.areas.includes(label);
  if(group==="outlook")return o.outlook===label;
  return !!o.eventTypes?.includes(label);
}
/** Merge overlapping reports conservatively by calendar date within each
 * comparison. A date appearing in both groups is ambiguous and excluded. */
export function compareSignatures(observations:readonly SignatureObservation[],group:SignatureGroup,left:string,right:string){
  if(left===right)throw new RangeError("Choose two different categories.");
  const leftDays=new Map<string,{features:Map<string,SignatureFeature>;sources:Set<string>}>();
  const rightDays=new Map<string,{features:Map<string,SignatureFeature>;sources:Set<string>}>();
  for(const o of observations){
    if(o.evidence.eventDate!==o.date)continue;
    const features=signatureFeatures(o.evidence);
    for(const [label,days] of [[left,leftDays],[right,rightDays]] as const){
      const eligible=group==="area"?o.areas.length>0:group==="outlook"?!!o.outlook:!!o.eventTypes?.length;
      const matches=label==="__other__"?eligible&&!membership(o,group,left):membership(o,group,label);
      if(!matches)continue;
      const day=days.get(o.date)??{features:new Map<string,SignatureFeature>(),sources:new Set<string>()};
      for(const f of features)day.features.set(f.key,f);
      day.sources.add(o.source);days.set(o.date,day);
    }
  }
  const overlap=[...leftDays.keys()].filter(d=>rightDays.has(d));
  for(const d of overlap){leftDays.delete(d);rightDays.delete(d);}
  const all=new Map<string,SignatureFeature>();
  for(const days of [leftDays,rightDays])for(const d of days.values())for(const f of d.features.values())all.set(f.key,f);
  const results:SignatureMatch[]=[];
  for(const f of all.values()){
    const l=[...leftDays].filter(([,d])=>d.features.has(f.key));
    const r=[...rightDays].filter(([,d])=>d.features.has(f.key));
    if(l.length<2&&r.length<2)continue;
    const sourceCounts:Record<string,number>={};
    for(const [,d] of l)for(const s of d.sources)sourceCounts[s]=(sourceCounts[s]??0)+1;
    results.push({...f,matches:l.length,total:leftDays.size,otherMatches:r.length,otherTotal:rightDays.size,
      supportDates:l.map(([d])=>d).sort(),otherDates:r.map(([d])=>d).sort(),sourceCounts});
  }
  const diff=(f:SignatureMatch)=>f.total&&f.otherTotal?Math.abs(f.matches/f.total-f.otherMatches/f.otherTotal):0;
  results.sort((a,b)=>diff(b)-diff(a)||Math.max(b.matches,b.otherMatches)-Math.max(a.matches,a.otherMatches)||a.key.localeCompare(b.key));
  return {version:SIGNATURE_VERSION,left,right,group,leftTotal:leftDays.size,rightTotal:rightDays.size,excludedOverlapDates:overlap.sort(),features:results,
    limitations:["Counts are unique reported calendar dates, not independent life chapters.",
      "Other documented dates are not non-event controls.",
      "Only observations with saved comparable evidence are included; missing evidence is not a non-event.",
      "Comparison is between documented experiences, not randomly sampled background days.",
      "Midpoints and geometric patterns are noon-UTC samples; direct contacts cover the UTC day.",
      "Feature families can describe the same geometry and must not be summed as independent confirmations.",
      "No statistical validation or future event probability is implied."]};
}
