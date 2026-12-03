/**
 * Multi-wheel contacts: every aspect between the rings (up to four charts of
 * any kind) within a tight orb, and the moments a fast transiting planet sets
 * something important off.
 */
import { ASPECTS, computeAspects, type AspectId, type BodyId, type ChartPoints, type ChartSettings } from "./index";

export type RingKind = "natal" | "transits" | "progressed" | "solar-arc" | "solar-return" | "lunar-return" | "composite" | "davison";
export interface Ring { key: string; kind: RingKind; label: string; color: string; points: ChartPoints; personId?: string }
export interface Contact {
  from: { ring: number; id: BodyId };
  to: { ring: number; id: BodyId };
  type: AspectId;
  orb: number;
  applying: boolean;
}
export interface Trigger { contact: number; reason: string }

/** Fast planets: a transit of one lasts hours (the Moon) to days (Sun through Mars). */
export const FAST: BodyId[] = ["moon", "sun", "mercury", "venus", "mars"];
const SLOW_SELF: BodyId[] = ["jupiter", "saturn", "uranus", "neptune", "pluto", "node", "southnode", "chiron", "ceres", "pallas", "juno", "vesta", "lilith"];
const ANGLE: BodyId[] = ["asc", "mc"];
/** Rings whose angles are real (the transiting sky borrows the inner chart's). */
const hasAngles = (r: Ring) => r.kind !== "transits";

export const pointKey = (ring: number, id: BodyId) => `${ring}:${id}`;

/** All contacts between pairs of rings within `orb`, tightest first. */
export function ringContacts(rings: Ring[], settings: ChartSettings, orb: number, aspects: AspectId[]): Contact[] {
  const s: ChartSettings = { ...settings, aspects, orbs: Object.fromEntries(aspects.map((a) => [a, orb])) };
  const out: Contact[] = [];
  for (let i = 0; i < rings.length; i++)
    for (let j = i + 1; j < rings.length; j++) {
      const inner = rings[i]!, outer = rings[j]!;
      for (const a of computeAspects(inner.points, s, outer.points, { outerAngles: hasAngles(outer) })) {
        // The inner chart's own angles only when it has real ones.
        if (!hasAngles(inner) && ANGLE.includes(a.b)) continue;
        // A slow body barely moves by progression or direction: "progressed Pluto on natal Pluto" is always true, so it isn't news.
        const samePerson = inner.personId && inner.personId === outer.personId;
        if (samePerson && a.a === a.b && SLOW_SELF.includes(a.a) && outer.kind !== "transits" && inner.kind !== "transits") continue;
        out.push({ from: { ring: j, id: a.a }, to: { ring: i, id: a.b }, type: a.type, orb: a.orb, applying: a.applying });
      }
    }
  return out.sort((x, y) => x.orb - y.orb);
}

/**
 * A fast transiting planet is a trigger when the point it touches matters right
 * now: an angle, a point that a slower contact is already working on, or one
 * end of a tight aspect within the inner chart.
 */
export function findTriggers(rings: Ring[], contacts: Contact[], settings: ChartSettings, name: (ring: number, id: BodyId) => string): Trigger[] {
  const isFast = (p: Contact["from"]) => rings[p.ring]?.kind === "transits" && FAST.includes(p.id);
  const inner = rings[0];
  const innerTight = inner ? computeAspects(inner.points, { ...settings, aspects: ["conjunction", "opposition", "square", "trine", "sextile"], orbs: { conjunction: 1, opposition: 1, square: 1, trine: 1, sextile: 1 } }) : [];
  const out: Trigger[] = [];
  contacts.forEach((c, idx) => {
    const fast = isFast(c.from) ? c.from : isFast(c.to) ? c.to : null;
    if (!fast) return;
    const target = fast === c.from ? c.to : c.from;
    if (isFast(target)) return;
    if (ANGLE.includes(target.id)) {
      out.push({ contact: idx, reason: `on ${name(target.ring, target.id)}` });
      return;
    }
    const slow = contacts.find((d, k) => k !== idx && ((d.from.ring === target.ring && d.from.id === target.id && !isFast(d.to)) || (d.to.ring === target.ring && d.to.id === target.id && !isFast(d.from))));
    if (slow) {
      const other = slow.from.ring === target.ring && slow.from.id === target.id ? slow.to : slow.from;
      out.push({ contact: idx, reason: `sets off ${name(other.ring, other.id)} ${ASPECTS[slow.type].name.toLowerCase()} ${name(target.ring, target.id)}` });
      return;
    }
    if (target.ring === 0) {
      const t = innerTight.find((a) => a.a === target.id || a.b === target.id);
      if (t) out.push({ contact: idx, reason: `sets off ${name(0, t.a)} ${ASPECTS[t.type].name.toLowerCase()} ${name(0, t.b)}` });
    }
  });
  return out;
}
