import type { BodyId, Chart } from "@/lib/astro/types";
import { COUPLE_ORBS, NATAL_ORBS, LUMINARY_ORBS, TIGHT_ORBS, POINT_NAMES, aspectBetween, type AspectName } from "@/lib/astro/zodiac";
import { angleOf, type AngleId } from "../../context";

/**
 * DateByFate editorial synthesis, informed by Stephen Arroyo, Relationships & Life Cycles,
 * pp. 97–98 (Saturn's stabilizing/over-stabilizing function) and Chart Interpretation
 * Handbook, Moon–Saturn interchanges. Geometry and wording are DateByFate's own rules.
 * No compatibility points or bands are modified. No personal data is persisted.
 */
const PLANETS = ["sun","moon","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto"] as const;
const RECEIVERS = ["sun","moon","mercury","venus","mars"] as const;
const ANGLES: Record<AngleId,string> = {asc:"Ascendant",dsc:"Descendant",mc:"Midheaven",ic:"IC"};
const THEMES: Record<BodyId,string> = {
  sun:"creative self-expression and identity", moon:"emotional security and instinctive responses",
  mercury:"perception and communication", venus:"affection and personal values",
  mars:"desire and initiative", jupiter:"expansion and faith",
  saturn:"security through responsibility and tangible effort", uranus:"freedom and individual expression",
  neptune:"sensitivity, imagination and ideals", pluto:"intensity and the urge toward transformation",
  node:"developmental direction",
};
const exactMoon = (c:Chart) => !!c.houses || c.moonExact === true;
const usable = (c:Chart,p:BodyId) => p !== "moon" || exactMoon(c);
const word = (a:AspectName) => a === "opposition" ? "opposite" : a === "conjunction" ? "conjunct" : a;
const deg = (n:number) => n.toFixed(1)+"°";
type Contact = {planet:BodyId; aspect:AspectName; orb:number};
type NatalLink = {a:BodyId;b:BodyId;aspect:AspectName;orb:number};
type Angular = {planet:BodyId;angle:AngleId;distance:number};
export interface ConfigurationFinding {
  source:"you"|"them";
  receiver:BodyId;
  contacts:Contact[];
  natalLinks:NatalLink[];
  sourceAngles:Angular[];
  receiverAngles:Angular[];
  natalEchoes:Contact[];
  independentContacts:Contact[];
  score:number;
  title:string;
  basis:string;
  body:string;
}
const join = (xs:string[]) => xs.length < 2 ? (xs[0] ?? "") : xs.slice(0,-1).join(", ")+" and "+xs[xs.length-1];
const angular = (c:Chart, ps:readonly BodyId[]):Angular[] => ps.flatMap(planet => {
  const a = angleOf(c,planet);
  return a && usable(c,planet) ? [{planet,...a}] : [];
});
function natal(a:Chart,x:BodyId,y:BodyId) {
  if(!usable(a,x)||!usable(a,y)||x===y) return null;
  return aspectBetween(a.bodies[x].lon,a.bodies[y].lon,
    x==="sun"||x==="moon"||y==="sun"||y==="moon" ? LUMINARY_ORBS : NATAL_ORBS);
}
/** One direction at a time. An actual natal link is required, not just a shared sign.
 * Unknown-time Moons are conservatively excluded from degree-based synthesis.
 */
export function configurationFindings(you:Chart, them:Chart, name:string):ConfigurationFinding[] {
  const out:ConfigurationFinding[]=[];
  for(const direction of ["you","them"] as const) {
    const source=direction==="you"?you:them, receiver=direction==="you"?them:you;
    const sp=direction==="you"?"your":name+"’s", rp=direction==="you"?name+"’s":"your";
    const SP=sp==="your"?"Your":sp;
    const RP=rp==="your"?"Your":rp;
    for(const target of RECEIVERS) {
      if(!usable(receiver,target)) continue;
      const all:Contact[]=PLANETS.flatMap(planet=>{
        if(!usable(source,planet)) return [];
        const x=aspectBetween(source.bodies[planet].lon,receiver.bodies[target].lon,COUPLE_ORBS);
        return x?[{planet,aspect:x.name,orb:x.orb}]:[];
      });
      const links:NatalLink[]=[];
      for(let i=0;i<all.length;i++) for(let j=i+1;j<all.length;j++){
        const a=all[i]!.planet,b=all[j]!.planet,x=natal(source,a,b);
        if(x && x.orb <= TIGHT_ORBS[x.name]) links.push({a,b,aspect:x.name,orb:x.orb});
      }
      // Connected components prevent unrelated clusters being presented as a single natal pattern.
      const seen=new Set<BodyId>();
      for(const c of all){
        if(seen.has(c.planet)||!links.some(l=>l.a===c.planet||l.b===c.planet)) continue;
        const group=new Set<BodyId>([c.planet]);
        let changed=true;
        while(changed){
          const n=group.size;
          for(const l of links) if(group.has(l.a)||group.has(l.b)){group.add(l.a);group.add(l.b);}
          changed=group.size!==n;
        }
        group.forEach(p=>seen.add(p));
        const contacts=all.filter(x=>group.has(x.planet)).sort((a,b)=>a.orb-b.orb);
        const natalLinks=links.filter(l=>group.has(l.a)&&group.has(l.b));
        // A broad contact may add context, but two tightly linked interaspects must anchor a leading configuration.
        const close = new Set(contacts.filter(x=>x.orb<=TIGHT_ORBS[x.aspect]).map(x=>x.planet));
        if(!natalLinks.some(l=>close.has(l.a)&&close.has(l.b))) continue;
        const sourceAngles=angular(source,[...group]);
        // Report matching planetary familiarity and relevant angular Saturn/Pluto, not inferred acceptance.
        const receiverAngles=angular(receiver,[...new Set<BodyId>([...group,"saturn","pluto"])]);
        const natalEchoes=contacts.filter(x=>natal(source,x.planet,target)?.name===x.aspect);
        const independentContacts=all.filter(x=>!group.has(x.planet));
        const moonRapport=target==="moon"&&all.some(x=>x.planet==="moon"&&["conjunction","trine","sextile"].includes(x.aspect));
        const plutoSupport=target==="moon"?all.find(x=>x.planet==="pluto"&&["trine","sextile"].includes(x.aspect)):undefined;
        const sat=contacts.find(x=>x.planet==="saturn"), nep=contacts.find(x=>x.planet==="neptune");
        const satNep=natalLinks.some(l=>[l.a,l.b].includes("saturn")&&[l.a,l.b].includes("neptune")&&l.aspect==="conjunction");
        const special=target==="moon"&&satNep&&sat&&nep&&sat.aspect===nep.aspect&&["opposition","square"].includes(sat.aspect);
        const contactBasis=contacts.map(x=>sp+" "+POINT_NAMES[x.planet]+" "+word(x.aspect)+" "+rp+" "+POINT_NAMES[target]+" ("+deg(x.orb)+")");
        const linkBasis=natalLinks.map(l=>sp+" natal "+POINT_NAMES[l.a]+" "+word(l.aspect)+" "+POINT_NAMES[l.b]+" ("+deg(l.orb)+")");
        const angleBasis=[...sourceAngles.map(a=>sp+" "+POINT_NAMES[a.planet]+" on "+ANGLES[a.angle]+" ("+deg(a.distance)+")"),...receiverAngles.map(a=>rp+" "+POINT_NAMES[a.planet]+" on "+ANGLES[a.angle]+" ("+deg(a.distance)+")")];
        const body:string[]=[];
        if(special){
          body.push(SP+" Saturn and Neptune form a natal conjunction and both form "+(sat.aspect==="opposition"?"oppositions":"squares")+" to "+rp+" Moon. The need to give tangible form to ideals and compassion can therefore become closely involved with the other person's emotional security. Practical care and emotional receptivity may reinforce each other, while an excessive sense of responsibility or uncertainty about what the other person needs can complicate that interchange.");
          body.push(direction==="you" ? "You may experience the other person’s instinctive emotional responses as an invitation to express your sensitivity through tangible support. They may appreciate both your dependability and your emotional receptivity, although the two may not always be expressed in ways they readily understand." : "The other person may experience your instinctive emotional responses as an invitation to express their sensitivity through tangible support. You may appreciate both their dependability and their emotional receptivity, although the two may not always be expressed in ways you readily understand.");
        } else {
          body.push(SP+" "+join(contacts.map(x=>POINT_NAMES[x.planet]))+" are linked within the natal chart and each makes an aspect to "+rp+" "+POINT_NAMES[target]+". These interchanges are connected: "+join(contacts.map(x=>THEMES[x.planet]))+" meet the other person's "+THEMES[target]+". Their combined expression matters more than treating each contact as unrelated.");
        }
        if(natalEchoes.length>=2) body.push("The same aspects to "+POINT_NAMES[target]+" also exist in "+sp+" own chart. This relationship may bring a familiar natal interchange into interpersonal experience.");
        if(moonRapport) body.push("The independent supportive Moon-to-Moon contact provides a basis for familiarity in instinctive responses and emotional needs. It does not remove the more demanding contacts, but may give both people another way to relate to them.");
        if(special&&plutoSupport) body.push("The supportive Pluto contact to the same Moon adds a further potential for emotional depth and increased awareness of underlying feelings. This is a distinct contact, not a promise of intimacy.");
        if(sourceAngles.length) body.push("The angular emphasis of "+join(sourceAngles.map(a=>sp+" "+POINT_NAMES[a.planet]+" on the "+ANGLES[a.angle]))+" makes these energies particularly prominent in the natal chart.");
        const sharedAngular=receiverAngles.filter(a=>group.has(a.planet));
        if(sharedAngular.length) body.push(RP+" angular "+join(sharedAngular.map(a=>POINT_NAMES[a.planet]))+" suggests that some of these same planetary functions are already prominent in that chart. Familiarity with an energy does not by itself determine whether its expression will feel supportive or restrictive.");
        const otherAngular=receiverAngles.filter(a=>!group.has(a.planet));
        if(otherAngular.length) body.push("Other prominent energies in the receiving chart include "+join(otherAngular.map(a=>POINT_NAMES[a.planet]+" on the "+ANGLES[a.angle]))+". These are natal context, not additional interaspects.");
        const score=(special?6:0)+contacts.length*2+sourceAngles.length+sharedAngular.length+natalEchoes.length+ (target==="moon"||target==="sun"?1:0)+contacts.reduce((s,x)=>s+Math.max(0,1-x.orb/7),0);
        out.push({source:direction,receiver:target,contacts,natalLinks,sourceAngles,receiverAngles,natalEchoes,independentContacts,score,
          title:special?"Emotional Security, Responsibility And Sensitivity":POINT_NAMES[target]+" And The Shared Natal Configuration",
          basis:[...contactBasis,...linkBasis,...angleBasis,...natalEchoes.map(x=>sp+" natal "+POINT_NAMES[x.planet]+" "+word(x.aspect)+" "+POINT_NAMES[target]),...all.filter(x=>(moonRapport&&x.planet==="moon")||(special&&x===plutoSupport)).filter(x=>!group.has(x.planet)).map(x=>sp+" "+POINT_NAMES[x.planet]+" "+word(x.aspect)+" "+rp+" Moon ("+deg(x.orb)+")")].join("; "),
          body:body.join(" ")});
      }
    }
  }
  return out.sort((a,b)=>b.score-a.score||a.source.localeCompare(b.source)||a.receiver.localeCompare(b.receiver));
}
