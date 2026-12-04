import { describe, expect, it } from "vitest";
import { BODIES, type BodyId, type Chart } from "@/lib/astro/types";
import { configurationFindings } from "@/lib/reading/compat/rules/configuration-synthesis";

function chart(lons: Partial<Record<BodyId,number>>, angles: {asc:number;mc:number}|null):Chart {
  const bodies=Object.fromEntries(BODIES.map(p=>[p,{lon:lons[p]??15,speed:1}])) as Chart["bodies"];
  return {bodies,houses:angles?{...angles,cusps:Array.from({length:12},(_,i)=>(angles.asc+i*30)%360)}:null,moonSignCertain:true,utc:"2000-01-01T00:00:00Z"};
}
// Artificial longitudes, not member charts or birth information.
const a=()=>chart({moon:40,saturn:220,neptune:222,pluto:160},{asc:310,mc:221});
const b=()=>chart({moon:42,saturn:321,pluto:324},{asc:320,mc:230});
const special=(x:Chart,y:Chart,source:"you"|"them")=>configurationFindings(x,y,"Partner").find(f=>f.source===source&&f.receiver==="moon"&&f.title==="Emotional Security, Responsibility And Sensitivity");

describe("Directional configuration synthesis",()=>{
  it("connects a natal Saturn–Neptune conjunction to the same receiving Moon",()=>{
    const f=special(a(),b(),"you")!;
    expect(f).toBeDefined();
    expect(f.contacts).toEqual(expect.arrayContaining([expect.objectContaining({planet:"saturn",aspect:"opposition"}),expect.objectContaining({planet:"neptune",aspect:"opposition"})]));
    expect(f.natalLinks).toEqual(expect.arrayContaining([expect.objectContaining({a:"saturn",b:"neptune",aspect:"conjunction"})]));
    expect(f.natalEchoes.map(x=>x.planet)).toEqual(expect.arrayContaining(["saturn","neptune"]));
    expect(f.sourceAngles).toEqual(expect.arrayContaining([expect.objectContaining({planet:"saturn",angle:"mc"}),expect.objectContaining({planet:"neptune",angle:"mc"})]));
    expect(f.receiverAngles).toEqual(expect.arrayContaining([expect.objectContaining({planet:"saturn",angle:"asc"}),expect.objectContaining({planet:"pluto",angle:"asc"})]));
    expect(f.body).toContain("supportive Moon-to-Moon");
    expect(f.body).toContain("supportive Pluto contact");
    expect(f.body).toContain("does not by itself determine");
  });
  it("reverses ownership rather than attributing the source pattern to the receiver",()=>{
    const f=special(b(),a(),"them")!;
    expect(f).toBeDefined();
    expect(f.body).toContain("Partner’s Saturn and Neptune");
    expect(f.body).toContain("your Moon");
  });
  it("does not assert angles or degree-based Moon contacts when the birth time is unknown",()=>{
    expect(special(a(),{...b(),houses:null,moonExact:false},"you")).toBeUndefined();
    const f=special({...a(),houses:null,moonExact:false},b(),"you")!;
    expect(f.sourceAngles).toEqual([]);
    expect(f.natalEchoes).toEqual([]);
    expect(f.body).not.toContain("supportive Moon-to-Moon");
    expect(f.body).not.toContain("angular emphasis");
  });
  it("does not call unrelated natal planets a single configuration",()=>{
    const x=chart({saturn:132,neptune:162},{asc:310,mc:221});
    const y=chart({moon:42},{asc:320,mc:230});
    const fs=configurationFindings(x,y,"Partner").filter(f=>f.source==="you"&&f.receiver==="moon");
    expect(fs.some(f=>f.contacts.some(c=>c.planet==="saturn")&&f.contacts.some(c=>c.planet==="neptune"))).toBe(false);
  });
});
