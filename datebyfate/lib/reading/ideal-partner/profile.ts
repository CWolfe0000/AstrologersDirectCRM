/** Evidence-linked relationship needs and illustrative profiles. Research only. */
import type { BodyId, Chart, PointId } from "@/lib/astro/types";
import { POINT_NAMES, signName, aspectBetween, NATAL_ORBS, LUMINARY_ORBS } from "@/lib/astro/zodiac";
import { AREA_TITLES } from "../scoring/settings";
import { BOUNDARY_TITLE, type ResearchArea } from "../scoring/research-v3";
import { aspectsTo, dignityBasis, angleOf } from "../context";
import { ownPattern } from "../own";
import { CANDIDATE_POINTS, natalEvidence, scanDegreeBands, PRIORITIES, PREFERENCE_AREAS, type Preferences, type CandidatePoint, type DegreeBand, type Contact } from "./reverse";

export const PROFILE_VERSION = "0.2.0-research";
const AREAS: readonly ResearchArea[] = ["identity","emotional","love","intellectual","physical","lasting","boundaries"];
const title = (id: ResearchArea) => id==="boundaries"?BOUNDARY_TITLE:AREA_TITLES[id];
const PLAN: Record<ResearchArea,{points:PointId[];houses:number[];roles:string[];need:string;offer:string;defensive:string;observe:string}> = {
  identity:{points:["sun","asc"],houses:[1,7],roles:["Chart Ruler","House 7 Ruler"],need:"Room to express your individuality while being recognized as a partner.",offer:"A sense of direction, self-expression and the possibility of encouraging a partner's individuality.",defensive:"Differences in identity may become a contest over whose direction matters.",observe:"Can both people pursue their own goals and make decisions together?"},
  emotional:{points:["moon","saturn","neptune","uranus","pluto","mc"],houses:[4],roles:["Moon Dispositor","House 4 Ruler"],need:"Emotional responsiveness that respects your need for security without demanding that either person suppress their feelings.",offer:"The possibility of emotional receptivity, care and an awareness of a partner's inner experience.",defensive:"Under pressure, reassurance and self-protection may compete, making it difficult to express what is needed.",observe:"Does each person respond to vulnerability consistently and without criticism or dismissal?"},
  love:{points:["venus","sun","moon"],houses:[5,7],roles:["Venus Dispositor","House 5 Ruler","House 7 Ruler"],need:"Affection that is recognizable to you and compatible with the other person's way of giving love.",offer:"Affection, appreciation and a personal way of expressing shared values.",defensive:"Affection may become conditional, idealized or tied too closely to being reassured.",observe:"Do both people feel appreciated in the ways they actually prefer?"},
  intellectual:{points:["mercury","moon","mars","saturn","uranus","neptune","pluto"],houses:[],roles:["Mercury Dispositor"],need:"Conversation in which differences of perception can be explored without either person having to surrender their viewpoint.",offer:"Your way of communicating, interpreting experiences and engaging with another person's ideas.",defensive:"A disagreement may become a struggle to be understood, to be right or to avoid further discussion.",observe:"Can the two people disagree, listen and repair misunderstandings without pressure?"},
  physical:{points:["mars","venus","pluto","neptune"],houses:[5,8],roles:["Mars Dispositor","House 5 Ruler","House 8 Ruler"],need:"Desire and physical closeness that can coexist with emotional intimacy, consent and individual agency.",offer:"Initiative, physical affection and the potential to engage with a partner's desires.",defensive:"Excitement or pursuit may crowd out attention to another person's pace or boundaries.",observe:"Are consent, preferences and changes of mind respected in practice?"},
  lasting:{points:["saturn","venus","moon","jupiter"],houses:[4,7],roles:["House 4 Ruler","House 7 Ruler"],need:"Consistency and shared responsibility compatible with both people's chosen commitments.",offer:"The possibility of loyalty, accountability and contributing to a sustainable shared life.",defensive:"Duty or fear of loss may become confused with devotion; commitment alone does not establish satisfaction.",observe:"Do actions match promises, and are commitments freely chosen by both people?"},
  boundaries:{points:["pluto","mars","saturn","uranus","asc"],houses:[1,7],roles:["Chart Ruler","House 7 Ruler"],need:"Closeness that leaves room for independent judgment, personal authority and mutually respected limits.",offer:"The potential to respect difference, engage deeply and support another person's autonomy.",defensive:"Intensity or pressure may displace mutual influence with a contest over control.",observe:"Can each person say no, retain independent relationships and disagree without retaliation?"},
};
type Natal = ReturnType<typeof natalEvidence>[number];
export interface NeedEvidence {
  point: Natal;
  dignity: string | null;
  angle: ReturnType<typeof angleOf>;
  sect: "in-sect"|"out-of-sect"|null;
}
export interface NatalLink { a:PointId; b:PointId; aspect:string; orb:number; }
export interface NeedArea {
  id:ResearchArea; title:string; needs:string; contribution:string; defensive:string; observation:string;
  evidence:NeedEvidence[]; links:NatalLink[];
  existingReading: string | null; coverage:"available"|"partial";
}
export interface NeedsProfile { version:string; areas:NeedArea[]; priorities:Preferences; notes:string[] }
function validatedPreferences(input:Preferences):Preferences {
  return Object.fromEntries(PRIORITIES.flatMap(p=>{
    const v=input[p];return v==="essential"||v==="preferred"||v==="unimportant"?[[p,v]]:[];
  })) as Preferences;
}
function isBody(id:PointId):id is BodyId {return id!=="asc"&&id!=="dsc"&&id!=="mc";}
const lunar = (id:PointId)=>id==="sun"||id==="moon";
function label(p:Natal) {
  return POINT_NAMES[p.id]+" in "+signName(p.lon)+(p.house?" (House "+p.house+")":"");
}
function linkText(l:NatalLink) {return POINT_NAMES[l.a]+" "+l.aspect+" "+POINT_NAMES[l.b]+" ("+l.orb.toFixed(1)+"°)";}
const coreFor:Partial<Record<ResearchArea,PointId>>={identity:"sun",emotional:"moon",love:"venus",physical:"mars"};
export function relationshipNeeds(chart:Chart, preferences:Preferences={}):NeedsProfile {
  const natal=natalEvidence(chart);
  const existing=ownPattern(chart);
  const moonExact=!!chart.houses||!!chart.moonExact;
  const areas=AREAS.map((id):NeedArea=>{
    const plan=PLAN[id];
    const selected=natal.filter(p=>plan.points.includes(p.id)||(p.house!==null&&plan.houses.includes(p.house))||p.roles.some(r=>plan.roles.includes(r)));
    const ids=new Set(selected.map(p=>p.id));
    const links:NatalLink[]=[];
    // Include all aspects to the focal evidence, not merely a curated pair.
    for(let i=0;i<natal.length;i++)for(let j=i+1;j<natal.length;j++){
      const a=natal[i]!,b=natal[j]!;
      if(!ids.has(a.id)&&!ids.has(b.id))continue;
      if(!isBody(a.id)||!isBody(b.id))continue;
      const hit=aspectBetween(a.lon,b.lon,lunar(a.id)||lunar(b.id)?LUMINARY_ORBS:NATAL_ORBS);
      if(hit)links.push({a:a.id,b:b.id,aspect:hit.name,orb:hit.orb});
    }
    links.sort((a,b)=>a.orb-b.orb);
    const evidence=selected.map((point):NeedEvidence=>{
      const ctx=isBody(point.id)?aspectsTo(chart,point.id):null;
      return {point,dignity:ctx?dignityBasis(ctx.dignity)||null:null,angle:isBody(point.id)?angleOf(chart,point.id):null,
        sect:chart.houses&&ctx?.sect?(ctx.sect.inSect?"in-sect":"out-of-sect"):null};
    });
    const core=coreFor[id];
    const reading=core&&(core!=="moon"||moonExact)?existing.core.find(i=>i.glyph?.planet===core)?.body??null:null;
    const focal=selected.filter(p=>plan.points.includes(p.id)).slice(0,3).map(label);
    const basis=focal.length?" The starting evidence is "+focal.join(", ")+".":"";
    const network=links.slice(0,2).map(linkText);
    const context=network.length?" Consider these together with "+network.join(" and ")+", rather than reading either in isolation.":"";
    return {id,title:title(id),needs:plan.need+basis+context,contribution:plan.offer,defensive:plan.defensive,observation:plan.observe,evidence,links,existingReading:reading,
      coverage:chart.houses&&moonExact?"available":"partial"};
  });
  return {version:PROFILE_VERSION,areas,priorities:validatedPreferences(preferences),notes:[
    "These are symbolic possibilities, not conclusions about needs, behavior or maturity. Confirm them against experience.",
    ...(!chart.houses?["Birth time unavailable: houses, angles and sect are excluded."]:[]),
    ...(!moonExact?["Uncertain Moon degrees are excluded from the research model."]:[]),
  ]};
}
export const PROFILE_SETTINGS={maxProfiles:5,maxAlternatives:3,criticalAreas:["emotional","intellectual","boundaries"] as ResearchArea[]};
const ANCHORS: {id:ResearchArea;point:CandidatePoint;name:string}[]=[
  {id:"emotional",point:"moon",name:"The Emotional Companion"},
  {id:"love",point:"venus",name:"The Affectionate Companion"},
  {id:"intellectual",point:"mercury",name:"The Intellectual Companion"},
  {id:"lasting",point:"saturn",name:"The Steady Companion"},
  {id:"identity",point:"sun",name:"The Individuality-Supporting Companion"},
  {id:"physical",point:"mars",name:"The Active Companion"},
];
// Preference emphasis determines display order, not the underlying geometry.
function preferenceRank(area:ResearchArea,p:Preferences){
  const matches=PRIORITIES.filter(k=>PREFERENCE_AREAS[k].includes(area));
  return matches.some(k=>p[k]==="essential")?2:matches.some(k=>p[k]==="preferred")?1:0;
}
const relates=(c:Contact,area:ResearchArea)=>c.areas.includes(area)||PLAN[area].points.includes(c.natal.id)||c.natal.roles.some(r=>PLAN[area].roles.includes(r));
function criticalTension(b:DegreeBand){
  return b.representative.configurations.some(c=>c.kind==="opposition-t-square")||
    b.representative.challenging.some(c=>PROFILE_SETTINGS.criticalAreas.some(a=>relates(c,a)))||
    b.representative.contextDependent.some(c=>["pluto","saturn","mars"].includes(c.natal.id)||["pluto","saturn","mars"].includes(c.candidate));
}
function qualifying(b:DegreeBand,area:ResearchArea){return b.representative.constructive.some(c=>relates(c,area));}
function compare(a:DegreeBand,b:DegreeBand,area:ResearchArea){
  // Lexicographic research order; chemistry never compensates for critical tension.
  const vector=(x:DegreeBand)=>{
    const e=x.representative;
    const relevant=e.constructive.filter(c=>relates(c,area));
    const outlet=e.configurations.some(c=>c.kind==="opposition-outlet");
    return [Number(criticalTension(x)),e.challenging.length,Number(!outlet),-relevant.length,Math.min(...relevant.map(c=>c.orb),999)];
  };
  const av=vector(a),bv=vector(b);
  for(let i=0;i<av.length;i++)if(av[i]!==bv[i])return av[i]!-bv[i]!;
  return a.representative.longitude-b.representative.longitude;
}
export interface IllustrativeProfile {
  kind:"illustrative-profile"; title:string; emphasis:ResearchArea; anchor:CandidatePoint;
  alternatives:DegreeBand[]; whatTheyMayOffer:string; whatYouMayOffer:string; considerations:string;
  reciprocalStatus:"planetary-functions-only"; verified:false;
}
export function illustrativeProfiles(chart:Chart,preferences:Preferences={},max=PROFILE_SETTINGS.maxProfiles):IllustrativeProfile[]{
  const prefs=validatedPreferences(preferences);
  const order=[...ANCHORS].sort((a,b)=>preferenceRank(b.id,prefs)-preferenceRank(a.id,prefs));
  const profiles:IllustrativeProfile[]=[];
  for(const a of order){
    const bands=scanDegreeBands(chart,a.point).filter(b=>qualifying(b,a.id)).sort((x,y)=>compare(x,y,a.id));
    // Each profile is a theme anchored to a single candidate planet. Distinct
    // sign alternatives are not combined into a natal chart.
    const alternatives:DegreeBand[]=[];
    for(const b of bands){if(alternatives.some(x=>x.sign===b.sign))continue;alternatives.push(b);if(alternatives.length===PROFILE_SETTINGS.maxAlternatives)break;}
    const first=alternatives[0];
    if(!first)continue;
    const e=first.representative;
    const c=e.constructive.filter(x=>relates(x,a.id)).sort((x,y)=>x.orb-y.orb)[0]!;
    profiles.push({kind:"illustrative-profile",title:a.name,emphasis:a.id,anchor:a.point,alternatives,
      whatTheyMayOffer:"The candidate's "+POINT_NAMES[a.point]+" ("+c.partnerFunction+") could interact with your "+POINT_NAMES[c.natal.id]+" ("+c.userFunction+") through a "+c.aspect+".",
      whatYouMayOffer:"In the other direction, your "+POINT_NAMES[c.natal.id]+" represents "+c.userFunction+", which may complement their "+c.partnerFunction+". Their full chart is needed to assess what they actually need.",
      considerations:criticalTension(first)?"The leading placement also has potentially difficult or ambiguous contacts. Explore them before treating the configuration as complementary.":"No critical tension was identified by this limited scan; this does not establish overall compatibility.",
      reciprocalStatus:"planetary-functions-only",verified:false});
    if(profiles.length>=Math.max(0,Math.min(max,PROFILE_SETTINGS.maxProfiles)))break;
  }
  return max<=0?[]:profiles;
}
export function idealPartnerResearch(chart:Chart,preferences:Preferences={}){
  const needs=relationshipNeeds(chart,preferences);
  return {version:PROFILE_VERSION,needs,profiles:illustrativeProfiles(chart,needs.priorities),
    // Scan only one endpoint of the relationship axis; the other is its opposite.
    candidatePoints:CANDIDATE_POINTS.filter(p=>p!=="dsc"),status:"research-only" as const};
}
