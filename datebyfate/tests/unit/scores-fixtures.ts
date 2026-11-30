import type { BodyId, Chart, ChartMoon } from "@/lib/astro/types";

/**
 * Synthetic charts for the scoring tests. Nobody's birth data: every longitude and cusp below was
 * chosen by hand to produce one piece of geometry, and the two people are "Person A" and "Person B".
 */

export const at = (sign: number, degrees: number, minutes = 0) => sign * 30 + degrees + minutes / 60;
const ORDER: BodyId[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "node"];

export interface Spec {
  /** Longitudes in the order Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto, North Node. */
  bodies: Partial<Record<BodyId, number>>;
  /** The Ascendant and the twelve cusps; omit both for a chart with no birth time. */
  asc?: number;
  cusps?: number[];
  juno?: number;
  vertex?: number;
  utc?: string;
}

/**
 * A chart with every body bunched between 6° and 21° of Aries, spaced so that no pair the composite
 * rules read is within 3°. Two such charts 30° apart make no contact of any kind with each other.
 */
const QUIET: Record<BodyId, number> = { sun: 6, jupiter: 6.5, uranus: 7, node: 9, moon: 11, mercury: 11.5, neptune: 14, venus: 16, pluto: 18, mars: 20, saturn: 21 };
/** Houses in which both bunches fall in the 2nd, which no overlay rule reads, with the angles clear of both. */
const QUIET_CUSPS = [300, 358, 60, 85, 100, 110, 120, 140, 240, 265, 280, 290];

export function chart(spec: Spec): Chart {
  const lon = { ...QUIET, ...spec.bodies };
  const timed = spec.asc !== undefined;
  const cusps = spec.cusps ?? (timed ? Array.from({ length: 12 }, (_, i) => (spec.asc! + i * 30) % 360) : undefined);
  return {
    bodies: Object.fromEntries(ORDER.map((id) => [id, { lon: lon[id], speed: id === "moon" ? 13 : 1 }])) as Chart["bodies"],
    houses: timed ? { cusps: cusps!, asc: spec.asc!, mc: cusps![9]! } : null,
    moonSignCertain: true,
    extra: { chiron: { lon: 0.5, speed: 0 }, juno: { lon: spec.juno ?? 0.5, speed: 0 }, ...(timed && spec.vertex !== undefined ? { vertex: { lon: spec.vertex } } : {}) },
    utc: spec.utc ?? "",
  };
}

/**
 * The reference pair. Person A: Aries rising, Capricorn on the Midheaven with Saturn in the 10th
 * house, a Cancer Moon opposite Saturn and Neptune, Pluto in the 7th house, Juno in Leo in the 5th.
 * Person B: Libra rising with Saturn close to the Ascendant, a Cancer Moon, Venus in Aquarius,
 * Mars square Uranus.
 *
 * Between them: the two Moons 3°24′ apart in Cancer; A's Saturn opposite B's Moon at 0°17′ and A's
 * Neptune opposite it at 0°53′; A's Juno opposite B's Venus at 0°28′; B's Saturn 5°25′ from A's
 * Descendant and B's Pluto 0°44′ from it; A's Mercury 0°11′ from B's Mars and square B's Uranus at
 * 0°22′; A's Mars square B's Venus at 5°40′, Gemini to Aquarius; the composite Venus square the
 * composite Saturn at 0°05′; A's Venus in B's 5th house and B's Venus in A's 11th. No Vertex or
 * node of either is within 2° of the other's Sun, Moon, Venus, Mars or Ascendant–Descendant axis.
 */
const B_MOON = at(3, 20);
const B_SATURN = at(6, 14, 47);
const A_DSC = B_SATURN - (5 + 25 / 60);
const B_VENUS = at(10, 24, 30);
const A_MERCURY = at(0, 2);
export const personA = chart({
  asc: A_DSC - 180,
  cusps: [A_DSC - 180, 40, 72, 100, 128, 158, A_DSC, 220, 252, 280, 308, 338],
  bodies: {
    // Venus is placed so that the composite Venus falls 90°05′ from the composite Saturn.
    sun: at(11, 5), moon: B_MOON + 3.4, mercury: A_MERCURY, venus: at(11, 10, 10), mars: B_VENUS + 90 + 5 + 40 / 60 - 360, jupiter: at(2, 3),
    saturn: B_MOON + 180 - 17 / 60, uranus: at(9, 5), neptune: B_MOON + 180 + 53 / 60, pluto: at(7, 3), node: at(2, 20),
  },
  juno: B_VENUS - 180 + 28 / 60,
  vertex: at(5, 10),
});
export const personB = chart({
  asc: at(6, 12),
  bodies: {
    sun: at(10, 18), moon: B_MOON, mercury: at(10, 11), venus: B_VENUS, mars: A_MERCURY + 11 / 60, jupiter: at(5, 0),
    saturn: B_SATURN, uranus: A_MERCURY - 90 + 22 / 60 + 360, neptune: at(9, 10), pluto: A_DSC + 44 / 60, node: at(8, 10),
  },
  juno: at(1, 0),
  vertex: at(1, 10),
});

/** Two charts with no contact between them at all: nothing scores, and nothing is a signature. */
export const quietA = chart({ asc: 300, cusps: QUIET_CUSPS, bodies: {}, juno: 13, vertex: 15 });
export const quietB = chart({ asc: 300, cusps: QUIET_CUSPS, bodies: Object.fromEntries(Object.entries(QUIET).map(([id, lon]) => [id, lon + 30])), juno: 43, vertex: 45 });

/** The same chart with some bodies moved. */
export function move(c: Chart, bodies: Partial<Record<BodyId, number>>, extra: { juno?: number; vertex?: number } = {}): Chart {
  return {
    ...c,
    bodies: { ...c.bodies, ...Object.fromEntries(Object.entries(bodies).map(([id, lon]) => [id, { lon: lon!, speed: id === "moon" ? 13 : 1 }])) },
    extra: { ...c.extra!, ...(extra.juno !== undefined ? { juno: { lon: extra.juno, speed: 0 } } : {}), ...(extra.vertex !== undefined ? { vertex: { lon: extra.vertex } } : {}) },
  };
}

/** The same chart turned through `k` degrees: every aspect and house is kept, and the signs change. */
export function rotate(c: Chart, k: number): Chart {
  const turn = (lon: number) => (lon + k + 360) % 360;
  return {
    ...c,
    bodies: Object.fromEntries(Object.entries(c.bodies).map(([id, b]) => [id, { ...b, lon: turn(b.lon) }])) as Chart["bodies"],
    houses: c.houses ? { cusps: c.houses.cusps.map(turn), asc: turn(c.houses.asc), mc: turn(c.houses.mc) } : null,
    extra: c.extra ? { chiron: { ...c.extra.chiron, lon: turn(c.extra.chiron.lon) }, juno: { ...c.extra.juno, lon: turn(c.extra.juno.lon) }, ...(c.extra.vertex ? { vertex: { lon: turn(c.extra.vertex.lon) } } : {}) } : undefined,
  };
}

/**
 * The same chart with no birth time: no houses, no angles, no Vertex, and a Moon that is known only as
 * an interval, the way `chartFor` gives it, over a local birth day. `span` is how far the Moon
 * travelled before and after its listed position that day (a real day is about 13° in all). The
 * interval is the whole day, so it is also `moon.day`.
 */
export function untimed(c: Chart, span: [number, number] = [-6.5, 6.5]): Chart {
  const lon = c.bodies.moon.lon;
  const from = (lon + span[0] + 360) % 360, to = (lon + span[1] + 360) % 360;
  const sign = (x: number) => Math.floor(x / 30) % 12;
  const possible = sign(from) === sign(to) ? [sign(from)] : [sign(from), sign(to)];
  const moon: ChartMoon = { source: possible.length === 1 ? "calculated" : "uncertain", sign: possible.length === 1 ? possible[0]! : null, possible, from, to, day: { from, to }, fromUtc: "", toUtc: "" };
  return { ...c, houses: null, moonSignCertain: possible.length === 1, moon, extra: c.extra ? { chiron: c.extra.chiron, juno: c.extra.juno } : undefined };
}

/**
 * An untimed chart whose member selected one of the two Moon signs of the day: the Moon is then
 * known to lie in `narrow` (the sign's part of the day, inside the whole-day interval `span`), and
 * the whole day is kept as `moon.day`, which is what every comparable score reads.
 */
export function selectedMoon(c: Chart, narrow: [number, number], span: [number, number] = [-6.5, 6.5]): Chart {
  const whole = untimed(c, span);
  const lon = c.bodies.moon.lon;
  const from = (lon + narrow[0] + 360) % 360, to = (lon + narrow[1] + 360) % 360;
  const sign = Math.floor(from / 30) % 12;
  return { ...whole, moonSignCertain: false, moon: { ...whole.moon!, source: "selected", sign, possible: [sign, (sign + 1) % 12], from, to } };
}
