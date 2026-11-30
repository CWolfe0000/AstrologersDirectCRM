import type { BodyId, Chart } from "@/lib/astro/types";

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

/** Far from everything: 3° of each sign in turn, which makes no aspect closer than 30° apart by itself only when overridden with care. */
const QUIET: Record<BodyId, number> = { sun: 3, moon: 48, mercury: 14, venus: 71, mars: 126, jupiter: 160, saturn: 205, uranus: 228, neptune: 262, pluto: 296, node: 331 };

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
 * The reference pair. Person A: Aries rising, Capricorn on the Midheaven with Saturn beside it, a
 * Cancer Moon opposite Saturn and Neptune, Pluto in the 7th house, Juno in Leo in the 5th.
 * Person B: Libra rising with Saturn close to the Ascendant, a Cancer Moon, Venus in Aquarius,
 * Mars square Uranus.
 *
 * Between them: the two Moons 3°24′ apart in Cancer; A's Saturn opposite B's Moon at 0°17′ and A's
 * Neptune opposite it at 0°53′; A's Juno opposite B's Venus at 0°28′; B's Saturn 5°25′ from A's
 * Descendant and B's Pluto 0°44′ from it; A's Mercury 0°11′ from B's Mars and square B's Uranus at
 * 0°22′; A's Mars square B's Venus at 5°40′, Gemini to Aquarius; the composite Venus square the
 * composite Saturn at 0°05′; A's Venus in B's 5th house and B's Venus in A's 11th.
 */
const B_MOON = at(3, 13, 37);
const A_DSC = at(6, 19, 5);
const B_VENUS = at(10, 26);
const B_MARS = at(11, 20, 11);
export const personA = chart({
  asc: A_DSC - 180,
  cusps: [A_DSC - 180, 49, 79, 105, 130, 160, A_DSC, 229, 259, 285, 310, 340],
  bodies: {
    sun: at(11, 22), moon: B_MOON - 3.4, mercury: at(11, 20), venus: at(11, 12), mars: B_VENUS + 90 + 5 + 40 / 60 - 360, jupiter: at(2, 5),
    saturn: B_MOON + 180 - 17 / 60, uranus: at(9, 5), neptune: B_MOON + 180 + 53 / 60, pluto: at(7, 3), node: at(2, 20),
  },
  juno: B_VENUS - 180 + 28 / 60,
  vertex: at(5, 10),
});
export const personB = chart({
  asc: at(6, 27),
  bodies: {
    sun: at(10, 5), moon: B_MOON, mercury: at(10, 0), venus: B_VENUS, mars: B_MARS, jupiter: at(5, 0),
    // The composite Saturn has to sit 90°05′ from the composite Venus: that fixes this Saturn, 5°25′ past A's Descendant.
    saturn: A_DSC + 5 + 25 / 60, uranus: B_MARS - 90 + 11 / 60 + 22 / 60 - 11 / 60 - 11 / 60, neptune: at(9, 0), pluto: A_DSC + 44 / 60, node: at(8, 10),
  },
  juno: at(1, 0),
  vertex: at(1, 10),
});
