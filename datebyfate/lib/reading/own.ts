import type { BodyId, Chart, ExtraId } from "@/lib/astro/types";
import { moonSignKnown } from "@/lib/astro/moon-day";
import { LUMINARY_ORBS, NATAL_ORBS, TIGHT_ORBS, POINT_NAMES, SIGNS, aspectBetween, houseOf, ordinal, signIndex, signName, type AspectName } from "@/lib/astro/zodiac";
import { delta } from "@/lib/astro/spherical";
import { SIGN_MANNER, aspectsTo, dignityBasis, weigh, type Reading } from "./context";
import { HOUSE_LOVE, MARS_LOVE, MOON_LOVE, RISING_LOVE, SUN_LOVE, VENUS_LOVE } from "./natal-love";
import { NODES_HOUSE_LOVE, NODES_SIGN_LOVE } from "./natal-nodes";
import { ownExtras } from "./extra-points";
import { ownStellium, stelliumOf } from "./stellium";
import { DESCENDANT, DYNAMICS, KIND_NOTE, type Dynamic, RULER_HOUSE, VENUS_HEADLINES } from "./text";

/**
 * What to draw at the head of an insight card, so a page can be scanned by symbol: a planet and the
 * sign it is in, or two planets and the aspect between them. Every field is optional.
 */
export interface InsightGlyph {
  planet?: BodyId | "asc" | "node";
  /** Chiron, Juno or the Vertex, in place of `planet`. */
  extra?: ExtraId;
  /** 0 Aries … 11 Pisces. */
  sign?: number;
  /** The other end of a contact or aspect between two bodies. */
  second?: BodyId | "asc" | ExtraId;
  aspect?: AspectName;
}

export interface Insight {
  title: string;
  body: string;
  /** Several forms the placement takes, most constructive first. */
  expressions?: string[];
  /** Which way this chart's aspects lean it. */
  lean?: string;
  /** The chart factor the text is based on. */
  basis: string;
  /** The symbols that stand for this insight. */
  glyph?: InsightGlyph;
  /**
   * Set on a contact between two charts: `expressions` then holds exactly two entries, the best
   * case and the most challenging case, and a card shows both without a click.
   */
  cases?: boolean;
  /** On a contact: which of the two cases the natal condition of the two planets makes likelier. */
  likelier?: "best" | "challenging" | "both";
}

/** Titles are written about a third person; in a person's own reading they speak to them. */
export const ownTitle = (name: string) => name.replace(/^Their /, "Your ").replace(/ They /g, " You ").replace(/ Their /g, " Your ");

export interface OwnPattern {
  headline: { name: string; line: string };
  core: Insight[];
  /** Needs a birth time. */
  drawnTo: Insight[];
  /** Planets in houses 4 to 8, the houses of intimacy. Needs a birth time. */
  arc: { house: number; meaning: string; items: Insight[] }[];
  dynamics: Insight[];
  /** The nodal axis by sign and, with a birth time, by house. */
  nodes: Insight[];
  /** Chiron by house, Juno by sign and house, and the Vertex (extra-points.ts). Absent on a chart without them. */
  extras?: Insight[];
  /** Three or more personal planets in one sign. */
  stellium: Insight | null;
  notes: string[];
}

export interface NatalAspect {
  /** Key into DYNAMICS, e.g. "venus-saturn". */
  key: string;
  x: BodyId;
  y: BodyId;
  dynamic: Dynamic;
  /** "Venus square Saturn" */
  label: string;
  /** The kind of aspect. */
  aspect: AspectName;
  orb: number;
  /** Close enough to be central; wider aspects are background. */
  tight: boolean;
  /** The difficult form of the dynamic. */
  hard: boolean;
  name: string;
  /** The reading said to the member, and about someone else. */
  you: string;
  them: string;
}

/** The aspects in one chart that make relationship dynamics. */
export function aspectsOf(chart: Chart): NatalAspect[] {
  const out: NatalAspect[] = [];
  for (const [key, d] of Object.entries(DYNAMICS)) {
    const [x, y] = key.split("-") as [BodyId, BodyId];
    // Without a birth time the Moon can be 6° either way: too loose for aspects.
    if (!chart.houses && !chart.moonExact && (x === "moon" || y === "moon")) continue;
    const luminary = x === "sun" || x === "moon" || y === "sun" || y === "moon";
    const asp = aspectBetween(chart.bodies[x].lon, chart.bodies[y].lon, luminary ? LUMINARY_ORBS : NATAL_ORBS);
    if (!asp) continue;
    const conj = asp.name === "conjunction";
    const hard = (conj ? d.conj : asp.cls) === "hard";
    const kind = KIND_NOTE[asp.name]!;
    const slower = POINT_NAMES[y];
    // The kind of aspect is spelled out for the difficult form, where it changes how the pair is lived.
    const add = (text: string, note: string) => (hard || asp.name === "trine" ? `${text} ${note.replace("{S}", slower)}` : text);
    out.push({
      key, x, y, dynamic: d, orb: asp.orb, hard, aspect: asp.name,
      label: `${POINT_NAMES[x]} ${asp.name} ${POINT_NAMES[y]}`,
      tight: asp.orb <= TIGHT_ORBS[asp.name],
      name: (conj && d.conjName) || (hard ? d.name : d.easyName),
      you: add((conj && d.conjYou) || (hard ? d.hard : d.flowing), kind.you),
      them: add((conj && d.conjThem) || (hard ? d.them : d.themEasy), kind.them),
    });
  }
  return out;
}

/** "Venus square Saturn, 2.1° from exact, close" */
export const aspectBasis = (a: NatalAspect) => `${a.label}, ${a.orb.toFixed(1)}° from exact, ${a.tight ? "close" : "wide"}`;

const firstSentence = (s: string) => s.slice(0, s.indexOf(". ") + 1 || s.length);

/** Your own relationship pattern, from your birth chart alone. */
export function ownPattern(chart: Chart): OwnPattern {
  const b = chart.bodies;
  const h = chart.houses;
  const notes: string[] = [];
  const place = (id: BodyId) => `${POINT_NAMES[id]} in ${signName(b[id].lon)}${h ? `, ${ordinal(houseOf(b[id].lon, h.cusps))} house` : ""}`;

  // Each placement is weighed by the planet's essential dignity and the aspects it makes in this chart (context.ts).
  const placed = (title: string, reading: Reading, id: BodyId, note = ""): Insight => {
    const w = weigh(reading, aspectsTo(chart, id));
    return { title, body: w.body, expressions: w.expressions, lean: w.lean, basis: `${place(id)}${note}${w.dignity ? `, ${w.dignity}` : ""}; ${w.basis}`, glyph: { planet: id, sign: signIndex(b[id].lon) } };
  };
  const core: Insight[] = [
    placed("Who You Are In Love", SUN_LOVE[signIndex(b.sun.lon)]!, "sun"),
    placed("What Your Heart Needs", MOON_LOVE[signIndex(b.moon.lon)]!, "moon", moonSignKnown(chart) ? (chart.moon?.source === "selected" ? " (the Moon sign you selected; birth time unknown)" : "") : " (uncertain without a birth time)"),
    placed("How You Love", VENUS_LOVE[signIndex(b.venus.lon)]!, "venus"),
    placed("What You Go After", MARS_LOVE[signIndex(b.mars.lon)]!, "mars"),
  ];
  if (h) {
    // The rising sign is read through its ruler: where that planet is, its dignity there, and the aspects it makes.
    const rising = RISING_LOVE[signIndex(h.asc)]!;
    const ruler = SIGNS[signIndex(h.asc)]!.ruler as BodyId;
    const ctx = aspectsTo(chart, ruler);
    const through = `Your chart ruler, ${POINT_NAMES[ruler]}, is in ${signName(b[ruler].lon)}, so this comes out ${SIGN_MANNER[signIndex(b[ruler].lon)]}.`;
    const onAsc = (Object.keys(b) as BodyId[]).filter((id) => id !== "node" && Math.abs(delta(h.asc, b[id].lon)) <= 8).map((id) => POINT_NAMES[id]);
    core.splice(2, 0, {
      title: "How You Come Across",
      body: `${rising.core} ${through}`,
      expressions: rising.expressions,
      lean: weigh(rising, ctx, "your chart", `your chart ruler, ${POINT_NAMES[ruler]},`).lean,
      basis: `${signName(h.asc)} rising; ${place(ruler)}${dignityBasis(ctx.dignity) ? `, ${dignityBasis(ctx.dignity)}` : ""}${ctx.hard.length ? `, under pressure from ${ctx.hard.join(", ")}` : ctx.flowing.length ? `, supported by ${ctx.flowing.join(", ")}` : ""}${onAsc.length ? `; ${onAsc.join(", ")} rising` : ""}`,
      glyph: { planet: "asc", sign: signIndex(h.asc) },
    });
  }
  if (!moonSignKnown(chart)) notes.push("The Moon changed sign on the day you were born, so your Moon sign depends on your birth time. Until a sign is chosen on your details page, the reading above uses noon.");
  else if (chart.moon?.source === "selected") notes.push("Your birth time is unknown and the Moon changed sign that day. The reading uses the Moon sign you selected; aspects to the Moon are left out unless they hold for that whole part of the day.");

  const drawnTo: Insight[] = [];
  if (h) {
    const dsc = signIndex(h.asc + 180);
    drawnTo.push({ title: "Who You Are Drawn To", body: DESCENDANT[dsc]!, basis: `Descendant in ${SIGNS[dsc]!.name}`, glyph: { sign: dsc } });
    const ruler = SIGNS[dsc]!.ruler;
    const rulerHouse = houseOf(b[ruler].lon, h.cusps);
    drawnTo.push({
      title: "Where Partnership Leads",
      body: RULER_HOUSE[rulerHouse - 1]!,
      basis: `${POINT_NAMES[ruler]}, ruler of your 7th house, in your ${ordinal(rulerHouse)} house`,
      glyph: { planet: ruler, sign: signIndex(b[ruler].lon) },
    });
  } else {
    notes.push("Without a birth time we can’t work out your rising sign or houses, so the section on who you are drawn to is missing. Add your birth time to see it.");
  }

  // The arc of intimacy: every planet in houses 4 to 8.
  const arc: OwnPattern["arc"] = [];
  if (h)
    for (const house of [4, 5, 6, 7, 8] as const) {
      const items: Insight[] = [];
      for (const key of Object.keys(HOUSE_LOVE[house].planets) as (keyof (typeof HOUSE_LOVE)[4]["planets"])[]) {
        // The nodes have their own section (natal-nodes.ts), so they are not repeated here.
        if (key === "node" || key === "southnode") continue;
        const lon = b[key].lon;
        const name = POINT_NAMES[key];
        if (houseOf(lon, h.cusps) !== house) continue;
        const reading = HOUSE_LOVE[house].planets[key];
        const w = weigh(reading, aspectsTo(chart, key));
        items.push({ title: `${name} In Your ${ordinal(house)} House`, body: w.body, expressions: w.expressions, lean: w.lean, basis: `${name} in ${signName(lon)}, ${ordinal(house)} house${w.dignity ? `, ${w.dignity}` : ""}${w.basis ? `; ${w.basis}` : ""}`, glyph: { planet: key, sign: signIndex(lon) } });
      }
      if (items.length) arc.push({ house, meaning: HOUSE_LOVE[house].meaning, items });
    }

  const found: (Insight & { orb: number; hard: boolean })[] = aspectsOf(chart).map((a) => ({ title: ownTitle(a.name), body: a.you, basis: aspectBasis(a), glyph: { planet: a.x, second: a.y, aspect: a.aspect }, orb: a.orb, hard: a.hard }));
  found.sort((p, q) => p.orb - q.orb);
  const dynamics = found.map(({ title, body, basis, glyph }) => ({ title, body, basis, glyph }));

  // The headline stays with the pairs it has always been chosen from. A Mercury pair (how you talk
  // and listen) is listed among the dynamics but does not become the name of the whole pattern:
  // whether it should is the owner's decision. Dropping the Mercury test below is all it takes.
  const lead = found.find((f) => f.hard && f.glyph?.planet !== "mercury" && f.glyph?.second !== "mercury") ?? null;
  const headline = lead
    ? { name: lead.title, line: firstSentence(lead.body) }
    : { name: VENUS_HEADLINES[signIndex(b.venus.lon)]!, line: firstSentence(VENUS_LOVE[signIndex(b.venus.lon)]!.core) };

  // The nodal axis: what you fall back on in love (South Node) and what love asks you to develop (North Node).
  const south = (b.node.lon + 180) % 360;
  const nodeSign = NODES_SIGN_LOVE[signIndex(south)]!;
  const nodes: Insight[] = [{ title: `North Node In ${signName(b.node.lon)}, South Node In ${signName(south)}`, body: nodeSign.core, expressions: nodeSign.expressions, basis: "Your nodal axis by sign", glyph: { planet: "node", sign: signIndex(b.node.lon) } }];
  if (h) {
    const sh = houseOf(south, h.cusps), nh = houseOf(b.node.lon, h.cusps);
    const r = NODES_HOUSE_LOVE[sh - 1]!;
    nodes.push({ title: `North Node In Your ${ordinal(nh)} House, South Node In Your ${ordinal(sh)}`, body: r.core, expressions: r.expressions, basis: "Your nodal axis by house", glyph: { planet: "node", sign: signIndex(b.node.lon) } });
  }

  // The stellium's text is written in stellium.ts; its sign is the symbol for it.
  const cluster = ownStellium(chart);
  const stellium = cluster ? { ...cluster, glyph: { sign: stelliumOf(chart)!.sign } } : null;

  // Chiron, Juno and the Vertex: derived readings, each weighed by the point's own aspects.
  const extras = ownExtras(chart);

  return { headline, core, drawnTo, arc, dynamics, nodes, ...(extras.length ? { extras } : {}), stellium, notes };
}

export type Placement = { point: string; sign: string };

/** The headline placements, for the strip above a reading. */
export function placementsOf(chart: Chart): Placement[] {
  const out = (["sun", "moon", "venus", "mars"] as const).map((id) => ({ point: POINT_NAMES[id], sign: signName(chart.bodies[id].lon) + (id === "moon" && !moonSignKnown(chart) ? "?" : "") }));
  if (chart.houses) out.push({ point: "Rising", sign: signName(chart.houses.asc) });
  return out;
}
