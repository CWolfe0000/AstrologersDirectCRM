import type { BodyId, Chart } from "@/lib/astro/types";
import { separation } from "@/lib/astro/spherical";
import { POINT_NAMES, norm360, type AspectName } from "@/lib/astro/zodiac";
import { SETTINGS } from "./settings";
import { POINT_FUNCTION } from "./text";

/**
 * The Fated card: why a connection may feel familiar, striking or significant.
 *
 * It lists the close contacts of four kinds between two charts: one person's Vertex, South Node or
 * North Node on the other's Sun, Moon, Venus, Mars or Ascendant–Descendant axis (conjunction or
 * opposition within 2°), and one person's Pluto on the same points (conjunction, square or
 * opposition within 2°). An axis is counted once: a planet on the South Node is also opposite the
 * North Node, and it is listed as the first. The nodes are mean nodes, worked out from the birth
 * moment. The Vertex and the Ascendant need a birth time, and so does a Moon contact this close.
 *
 * Nothing here is part of the compatibility scores: the card describes, it does not add or subtract.
 */

export type SignatureKind = "vertex" | "south-node" | "north-node" | "pluto";

export interface FatedSignature {
  kind: SignatureKind;
  /** Whose Vertex, node or Pluto it is. */
  owner: "you" | "them";
  /** "Sam’s Venus Conjunct Your South Node", in Title Case. */
  title: string;
  /** One plain sentence. */
  meaning: string;
  /** The point of the owner ("Vertex", "South Node", "North Node", "Pluto") and of the other person ("Venus", "Descendant"). */
  point: string;
  target: string;
  aspect: AspectName;
  orb: number;
  /** "conjunction, 0.4° from exact" */
  basis: string;
}

export interface Fated {
  /** "No Close Signature", "One Close Signature" or "Several Reinforcing Signatures". */
  label: string;
  subtitle: string;
  /** A sentence on what was found. */
  summary: string;
  signatures: FatedSignature[];
}

export const FATED_SUBTITLE = "Why this connection may feel familiar, striking, or significant.";

/**
 * The mean lunar node (the mean ascending node of the Moon's orbit) for a moment, in degrees of
 * ecliptic longitude: Meeus, "Astronomical Algorithms", ch. 47.
 */
export function meanNode(ms: number): number {
  const t = (ms / 86400000 + 2440587.5 - 2451545) / 36525;
  return norm360(125.0445479 - 1934.1362891 * t + 0.0020754 * t * t + (t * t * t) / 467441 - (t * t * t * t) / 60616000);
}

/** The North Node used on this card: the mean node for the chart's moment, or the chart's stored node when it has no moment. */
export function nodeOf(chart: Chart): number {
  const ms = Date.parse(chart.utc);
  return SETTINGS.fated.node === "mean" && !Number.isNaN(ms) ? meanNode(ms) : chart.bodies.node.lon;
}

const WORD: Record<AspectName, string> = { conjunction: "Conjunct", opposition: "Opposite", square: "Square", trine: "Trine", sextile: "Sextile" };

/** `you` is the member, `them` the other person. */
export function fatedBetween(you: Chart, them: Chart, name: string): Fated {
  const f = SETTINGS.fated;
  const found: FatedSignature[] = [];
  const side = (owner: Chart, other: Chart, ownerIsYou: boolean) => {
    const who = ownerIsYou ? ("you" as const) : ("them" as const);
    const A = ownerIsYou ? "Your" : `${name}’s`, a = ownerIsYou ? "your" : `${name}’s`, ownerSubj = ownerIsYou ? "you" : name;
    const B = ownerIsYou ? `${name}’s` : "Your", b = ownerIsYou ? `${name}’s` : "your";
    // The other person's points. The Moon within 2° needs their birth time, and so does the Ascendant.
    const targets: { id: string; name: string; lon: number }[] = [];
    for (const id of f.targets) {
      if (id === "asc") {
        if (other.houses) targets.push({ id: "asc", name: "Ascendant", lon: other.houses.asc }, { id: "dsc", name: "Descendant", lon: other.houses.asc + 180 });
      } else if (id !== "moon" || other.houses) targets.push({ id, name: POINT_NAMES[id], lon: other.bodies[id as BodyId].lon });
    }
    const push = (kind: SignatureKind, pointName: string, t: { id: string; name: string }, aspect: AspectName, orb: number, meaning: string) =>
      found.push({ kind, owner: who, point: pointName, target: t.name, aspect, orb, basis: `${aspect}, ${orb.toFixed(1)}° from exact`, meaning, title: `${B} ${t.name} ${WORD[aspect]} ${A} ${pointName}` });
    const fn = (t: { id: string }) => POINT_FUNCTION[t.id]!;

    // The nodal axis, counted once: whichever end the point is on.
    const north = nodeOf(owner);
    for (const t of targets) {
      const sep = separation(north, t.lon);
      // The Descendant on one end is the Ascendant on the other: the axis is listed by the Ascendant.
      if (t.id === "dsc") continue;
      const onNorth = sep <= f.orb, onSouth = 180 - sep <= f.orb;
      if (!onNorth && !onSouth) continue;
      const orb = onNorth ? sep : 180 - sep;
      const along = t.id === "asc" ? ` ${B} Descendant is on the other end of the same axis, and the two are one contact.` : "";
      if (onSouth) push("south-node", "South Node", t, "conjunction", orb, `${B} ${t.name} is on ${a} South Node, which can suggest familiarity: ${b} ${fn(t)} can feel already known to ${ownerSubj}, so ease comes quickly and old habits can come with it.${along}`);
      else push("north-node", "North Node", t, "conjunction", orb, `${B} ${t.name} is on ${a} North Node, which can suggest a turning point: ${b} ${fn(t)} points toward what ${ownerSubj} ${ownerIsYou ? "are" : "is"} growing into, and that can feel like a stretch as well as a pull.${along}`);
    }

    // The Vertex, with a birth time only. Either end of its axis is one contact.
    const vertex = owner.extra?.vertex;
    if (vertex && owner.houses)
      for (const t of targets) {
        if (t.id === "dsc") continue;
        const sep = separation(vertex.lon, t.lon);
        const conj = sep <= f.orb, opp = 180 - sep <= f.orb;
        if (!conj && !opp) continue;
        const along = t.id === "asc" ? ` ${B} Descendant is on the other end of the same axis, and the two are one contact.` : "";
        push("vertex", "Vertex", t, conj ? "conjunction" : "opposition", conj ? sep : 180 - sep, `${B} ${t.name} is ${conj ? "on" : "opposite"} ${a} Vertex, which can describe a sense of recognition: ${b} ${fn(t)} can strike ${ownerSubj} as significant from the first meeting${conj ? "" : ", from the far end of the same axis"}. It says the meeting is felt, not how it turns out.${along}`);
      }

    // Pluto, as context about intensity. A square to the Ascendant is a square to the whole axis, listed once.
    const pluto = owner.bodies.pluto.lon;
    for (const t of targets) {
      const sep = separation(pluto, t.lon);
      const hit = ([["conjunction", 0], ["square", 90], ["opposition", 180]] as const).find(([, angle]) => Math.abs(sep - angle) <= f.plutoOrb);
      if (!hit) continue;
      // On the axis, an opposition to one end is a conjunction with the other, and a square is shared by both ends.
      if ((t.id === "asc" || t.id === "dsc") && hit[0] === "opposition") continue;
      if (t.id === "dsc" && hit[0] === "square") continue;
      const axisSquare = t.id === "asc" && hit[0] === "square";
      const target = axisSquare ? { id: "asc", name: "Ascendant–Descendant Axis" } : t;
      push("pluto", "Pluto", target, hit[0], Math.abs(sep - hit[1]), `${A} Pluto is ${hit[0] === "conjunction" ? "on" : hit[0] === "square" ? "square" : "opposite"} ${b} ${axisSquare ? "Ascendant–Descendant axis" : t.name}, which adds context about intensity: ${b} ${fn(t)} ${t.id === "venus" || t.id === "dsc" ? "is" : "are"} met with depth and insistence, so trust and who sets the terms carry more weight here.`);
    }
  };
  side(you, them, true);
  side(them, you, false);
  const signatures = found.sort((p, q) => p.orb - q.orb || p.title.localeCompare(q.title));
  const n = signatures.length;
  const kinds = (k: SignatureKind) => signatures.filter((s) => s.kind === k).length;
  const parts = [kinds("vertex") && `${kinds("vertex")} to the Vertex`, kinds("south-node") && `${kinds("south-node")} to the South Node`, kinds("north-node") && `${kinds("north-node")} to the North Node`, kinds("pluto") && `${kinds("pluto")} from Pluto`].filter(Boolean) as string[];
  const untimed = !you.houses || !them.houses;
  const limits = untimed ? ` ${!you.houses && !them.houses ? "Neither birth time is known" : !you.houses ? "Your birth time is not known" : `${name}’s birth time is not known`}, so the Vertex, the Ascendant and the Moon of that chart could not be checked.` : "";
  return {
    label: n === 0 ? "No Close Signature" : n === 1 ? "One Close Signature" : "Several Reinforcing Signatures",
    subtitle: FATED_SUBTITLE,
    summary:
      (n === 0
        ? "None of these contacts is within orb between your two charts: no Vertex or lunar node of one of you falls within 2° of the other’s Sun, Moon, Venus, Mars or relationship axis, and neither Pluto is within 2° of them."
        : `${n === 1 ? "One contact is" : `${n} contacts are`} within 2°: ${parts.join(", ").replace(/, ([^,]*)$/, " and $1")}.${n > 1 ? " Where several point the same way, they reinforce each other." : ""}`) +
      limits +
      " This card stands outside the compatibility scores: nothing on it adds to or takes from any of them.",
    signatures,
  };
}
