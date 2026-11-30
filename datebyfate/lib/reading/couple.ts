import type { BodyId, Chart, PointId } from "@/lib/astro/types";
import { COUPLE_ORBS, POINT_NAMES, SIGNS, aspectBetween, houseOf, ordinal, signIndex, signName, type AspectName } from "@/lib/astro/zodiac";
import { conditionOf, the, type Condition } from "./context";
import { elementNote } from "./elements";
import { extraContacts } from "./extra-points";
import type { Insight } from "./own";
import { HOUSE_OVERLAY, ORDER, TRIAD, contactForms, kindOf, type ContactKind } from "./synastry";

/**
 * Two charts read together, following Steven and Jodie Forrest, "Skymates, Volume 1": first how
 * the Sun, Moon and Ascendant of the two people connect, then the contacts between the charts
 * (strongest first: the Sun, Moon and Ascendant, then Venus and Mars, then by kind of aspect and
 * closeness), then where each person's planets fall in the other's houses.
 *
 * Every contact is given in two forms, its best case and its most challenging case, whatever the
 * aspect. Which of the two is likelier is weighed from the natal condition of the two planets it
 * joins: each one's essential dignity and the aspects it receives in its own chart (`conditionOf`
 * in context.ts). The Ascendant has no dignity, so it is weighed through its ruler.
 */

export interface CoupleReport {
  /** How the two people's Sun, Moon and Ascendant connect. */
  bedrock: string;
  /** Conjunctions: where the two charts fuse. */
  fusions: Insight[];
  flowing: Insight[];
  challenging: Insight[];
  /** Where each person's planets fall in the other's houses, grouped by house. */
  overlays: (Insight & { emphasis: boolean })[];
  /**
   * Chiron, Juno and the Vertex of each person on the other's Sun, Moon, Venus, Mars and Ascendant
   * (extra-points.ts), closest first. A separate list: these contacts take no part in the three
   * lists above, the bedrock line or the compatibility scores.
   */
  extras: Insight[];
  notes: string[];
}

const up = (w: string) => w[0]!.toUpperCase() + w.slice(1);
const WORD = { conjunction: "conjunct", opposition: "opposite", square: "square", trine: "trine", sextile: "sextile" } as const;
const SLOW = new Set<PointId>(["jupiter", "saturn", "uranus", "neptune", "pluto"]);
const ASPECT_WEIGHT = { conjunction: 2, opposition: 1.5, square: 1, trine: 0.5, sextile: 0 } as const;
const weight = (id: PointId) => (TRIAD.has(id) ? 3 : id === "venus" || id === "mars" ? 2 : 0);

type Ranked = Insight & { rank: number };

/** The natal condition of one end of a contact. The Ascendant is read through the planet that rules it. */
function endCondition(chart: Chart, id: PointId, name: string | null): Condition {
  if (id !== "asc") return conditionOf(chart, id as BodyId, { name });
  const ruler = SIGNS[signIndex(chart.houses!.asc)]!.ruler as BodyId;
  return conditionOf(chart, ruler, { name, subject: `The ruler of ${name ? `${name}’s` : "your"} Ascendant, ${the(ruler)},` });
}

const A_OR_AN = (aspect: AspectName) => (aspect === "opposition" ? "an opposition" : `a ${aspect}`);

/**
 * Which of a contact's two cases the two planets' natal conditions make likelier, in one sentence.
 * `mine` and `theirs` are the member's point and the other person's.
 */
function likelierCase(mine: Condition, theirs: Condition, yid: PointId, tid: PointId, name: string, aspect: AspectName, kind: ContactKind): { sentence: string; likelier: NonNullable<Insight["likelier"]> } {
  const you = { side: "your", point: `your ${POINT_NAMES[yid]}`, c: mine }, they = { side: `${name}’s`, point: `${name}’s ${POINT_NAMES[tid]}`, c: theirs };
  if (mine.strained && theirs.strained) return { likelier: "challenging", sentence: "Both work under strain in their own charts, so the challenging form is the likelier one from both sides, and the best case has to be worked for." };
  if (mine.strong && theirs.strong) return { likelier: "best", sentence: "Both work well in their own charts, so the best case is the likelier one from both sides." };
  const strained = mine.strained ? you : theirs.strained ? they : null;
  const strong = mine.strong ? you : theirs.strong ? they : null;
  const side = (x: { side: string }) => (x.side === "your" ? "Your" : x.side[0]!.toUpperCase() + x.side.slice(1));
  if (strained && strong && kind !== "challenging") return { likelier: "best", sentence: `${side(strained)} natal condition explains how this contact is received there: it can speak directly to the need that condition describes, and ${strong.point}, working well in its own chart, steadies it.` };
  if (strained && strong) return { likelier: "both", sentence: `So the challenging form is the likelier one from ${strained.side} side, and ${strong.point}, working well in its own chart, is what steadies it.` };
  if (strained && kind !== "challenging") {
    // A contact that is not hard is not called the harder one because of a placement: the natal condition explains how it is received.
    return { likelier: "best", sentence: `${strained.side === "your" ? "Your" : strained.side[0]!.toUpperCase() + strained.side.slice(1)} natal condition explains how this contact is received there: it can speak directly to the need that condition describes.` };
  }
  if (strained) {
    const other = strained === you ? they : you;
    return { likelier: "challenging", sentence: `So the challenging form is the likelier one from ${strained.side} side, and ${other.point} neither adds to that nor steadies it.` };
  }
  if (strong) {
    const other = strong === you ? they : you;
    return { likelier: "best", sentence: `So the best case comes most readily from ${strong.side} side, and ${other.point} neither adds to that nor works against it.` };
  }
  const decides = kind === "conjunction" ? "a conjunction shows both forms" : kind === "flowing" ? `${A_OR_AN(aspect)} favours the best case` : `${A_OR_AN(aspect)} favours the challenging form until the friction is worked with`;
  return { likelier: kind === "conjunction" ? "both" : kind === "flowing" ? "best" : "challenging", sentence: `Neither is tipped far either way in its own chart, so the aspect itself decides: ${decides}.` };
}

/** `you` is the member, `them` the other person. */
export function coupleReport(you: Chart, them: Chart, name: string): CoupleReport {
  const notes: string[] = [];
  const points = (c: Chart): [PointId, number][] => {
    const out: [PointId, number][] = ORDER.filter((id) => id !== "asc" && (id !== "moon" || c.houses)).map((id) => [id, c.bodies[id as BodyId].lon]);
    if (c.houses) out.push(["asc", c.houses.asc]);
    return out;
  };
  if (!you.houses || !them.houses) notes.push(`${!you.houses ? "Your" : `${name}’s`} birth time is unknown, so the Moon, rising sign and houses are left out for that chart.`);

  const lists: Record<"conjunction" | "flowing" | "challenging", Ranked[]> = { conjunction: [], flowing: [], challenging: [] };
  let triadLinks = 0;
  for (const [yid, ylon] of points(you))
    for (const [tid, tlon] of points(them)) {
      // Slow planet to slow planet belongs to everyone of a similar age, except Saturn with Saturn.
      if (SLOW.has(yid) && SLOW.has(tid) && !(yid === "saturn" && tid === "saturn")) continue;
      const asp = aspectBetween(ylon, tlon, COUPLE_ORBS);
      if (!asp) continue;
      if (TRIAD.has(yid) && TRIAD.has(tid)) triadLinks++;
      const kind = kindOf(asp.name);
      const text = contactForms(yid, tid, asp.name, name);
      const note = elementNote(asp.name, ylon, tlon);
      // Each end of the contact as it stands in its own chart: its dignity and the aspects it receives there.
      const mine = endCondition(you, yid, null), theirs = endCondition(them, tid, name);
      const verdict = likelierCase(mine, theirs, yid, tid, name, asp.name, kind);
      // The hard form is shown only when the chart gives a specific reason: a hard aspect, or both ends under natal strain.
      const hardReason = kind === "challenging" || (mine.strained && theirs.strained);
      const moons = yid === "moon" && tid === "moon" && asp.name === "conjunction";
      const same = signName(ylon) === signName(tlon);
      // The Moon conjunction is the rapport. The member's own hard natal aspects to that Moon are the vulnerability, and only they open a second box.
      const felt = moons ? (["saturn", "neptune", "pluto", "uranus", "mars"] as const).flatMap((b) => { const x = aspectBetween(you.bodies.moon.lon, you.bodies[b].lon, COUPLE_ORBS); return x && (x.name === "opposition" || x.name === "square") && x.orb <= 4 ? [{ b, orb: x.orb }] : []; }).sort((p, q) => p.orb - q.orb).slice(0, 2) : [];
      const unsure = moons && mine.strained && felt.length ? `When You Feel Unsure: You and ${name} may understand each other’s feelings easily. When your ${felt.map((x) => `Moon–${POINT_NAMES[x.b]}`).join(" and ")} sensitivity is stirred, you may still worry about where you stand or hesitate to ask for reassurance. The emotional familiarity between you can help here. You might say, “I’m feeling a little unsure today. Can you tell me how you’re feeling about us?”` : null;
      lists[kind].push({
        title: moons ? "You Recognize Each Other’s Feelings" : `${name}’s ${POINT_NAMES[tid]} ${up(WORD[asp.name])} Your ${POINT_NAMES[yid]}`,
        body: moons ? `With ${same ? `both Moons in ${signName(ylon)} and` : "your Moons"} about ${asp.orb.toFixed(1)}° apart, you may recognize when the other person needs tenderness or reassurance. This is one of the ways you can help each other feel understood.` : note ? `${text.what} ${note}` : text.what,
        expressions: moons && unsure ? [text.best, unsure] : hardReason ? [text.best, text.hard] : [text.best],
        cases: true,
        // In the order of the title: their point, then yours, then which case that makes likelier.
        lean: `${theirs.sentence} ${mine.sentence} ${verdict.sentence}`,
        likelier: verdict.likelier,
        basis: [`${asp.name}, ${asp.orb.toFixed(1)}° from exact`, theirs.basis, mine.basis].filter(Boolean).join("; "),
        // In the order of the title: their point, the aspect, your point.
        glyph: { planet: tid as BodyId | "asc", second: yid as BodyId | "asc", aspect: asp.name },
        // Higher is more important: the planets involved, then the kind of aspect, then closeness.
        // Natal strain is a tie-breaker only: 0.01 for each end that works under strain.
        rank: weight(yid) + weight(tid) + ASPECT_WEIGHT[asp.name] + (text.sourced ? 1 : 0) - asp.orb * 0.6 + 0.01 * (Number(mine.strained) + Number(theirs.strained)),
      });
    }
  const top = (xs: Ranked[]) => xs.sort((a, b) => b.rank - a.rank).slice(0, 6).map(({ rank: _rank, ...insight }) => insight);

  // Sun, Moon and Ascendant by sign as well: a link by sign still counts, more weakly.
  const triad = (c: Chart) => points(c).filter(([id]) => TRIAD.has(id));
  let bySign = 0;
  for (const [, a] of triad(you)) for (const [, b] of triad(them)) if ([0, 2, 3, 4, 6, 8, 9, 10].includes((signIndex(a) - signIndex(b) + 12) % 12)) bySign++;
  const bedrock =
    triadLinks > 0
      ? `Your Sun, Moon and rising signs are linked by ${triadLinks === 1 ? "one close aspect" : `${triadLinks} close aspects`}${bySign > triadLinks ? `, and by ${bySign} links of sign` : ""}. These are the bedrock of a bond: they are what lets two people recognise each other.`
      : bySign > 0
        ? `Your Sun, Moon and rising signs are linked by sign (${bySign} ${bySign === 1 ? "link" : "links"}) but by no close aspect. The recognition between you is there, and quieter.`
        : "Nothing links your Sun, Moon and rising signs to each other. A bond like this tends to last only with a good deal of space and separate lives, unless other contacts carry it.";

  const overlays: CoupleReport["overlays"] = [];
  const lay = (owner: Chart, into: Chart, ownerLabel: string, intoLabel: string) => {
    if (!into.houses) return;
    const byHouse = new Map<number, string[]>();
    const placed: [string, number | undefined][] = [["Sun", owner.bodies.sun.lon], ["Moon", owner.houses ? owner.bodies.moon.lon : undefined], ["Ascendant", owner.houses?.asc], ["Venus", owner.bodies.venus.lon], ["Mars", owner.bodies.mars.lon]];
    for (const [label, lon] of placed) {
      if (lon === undefined) continue;
      const n = houseOf(lon, into.houses.cusps);
      byHouse.set(n, [...(byHouse.get(n) ?? []), label]);
    }
    for (const [n, labels] of [...byHouse].sort((a, b) => b[1].length - a[1].length || a[0] - b[0]))
      overlays.push({ title: `${ownerLabel} ${labels.join(", ").replace(/, ([^,]*)$/, " And $1")} In ${up(intoLabel)} ${ordinal(n)} House`, body: HOUSE_OVERLAY[n - 1]!.core, expressions: HOUSE_OVERLAY[n - 1]!.expressions, basis: `${labels.length} of five points`, emphasis: labels.length >= 3 });
  };
  lay(them, you, `${name}’s`, "your");
  lay(you, them, "Your", `${name}’s`);

  return { bedrock, fusions: top(lists.conjunction), flowing: top(lists.flowing), challenging: top(lists.challenging), overlays, extras: extraContacts(you, them, name), notes };
}
