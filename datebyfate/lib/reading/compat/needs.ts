import type { BodyId, Chart } from "@/lib/astro/types";
import { POINT_NAMES, SIGNS, elementOf, houseOf, ordinal, signIndex, signName } from "@/lib/astro/zodiac";
import { moonSignKnown } from "@/lib/astro/moon-day";
import { aspectsOf, type NatalAspect } from "../own";
import { pronounSet, type Pronouns } from "@/lib/pronouns";

/**
 * Relationship Needs: what each person brings to a relationship, read from their own chart alone, so the same profile is
 * reused with every partner. Rows and themes are chosen by explicit rules and rendered from prewritten copy; the same chart
 * always gives the same profile. Draft copy, for the owner's review.
 */
export const NEEDS_VERSION = "1.0.0-draft";

export type NeedRowId = "home" | "affection" | "desire" | "partner" | "stress";
export interface NeedRow {
  id: NeedRowId;
  /** Title Case. */
  title: string;
  synthesis: string;
  /** The "Why This Shows Up" evidence, one finding per line. */
  why: string[];
  /** True when missing or uncertain birth data materially limits the row. */
  limited: boolean;
  /** Ids of the recurring themes this row draws on. */
  themes: string[];
}
export interface NeedTheme { id: string; title: string; sentence: string; evidence: string[] }
export interface NeedsProfile { version: string; name: string; rows: NeedRow[]; themes: NeedTheme[]; trace: string[] }

const ROW_TITLES_THEY: Record<NeedRowId, string> = {
  home: "What Feels Like Home", affection: "How They Give And Receive Affection", desire: "How They Express Desire",
  partner: "What They Look For In A Partner", stress: "What Gets Sensitive Under Stress",
};

/** Copy tables, in zodiac order, Aries first. {obj} is "you" or "them"; the verbs are agreed by the voice helper. */
const MOON_HOME = [
  "action, honesty and room to react quickly, with calm coming once feelings have been said out loud",
  "steadiness, physical comfort and predictable routines",
  "talking things through and a lively, flexible home life",
  "closeness, tenderness and feeling looked after",
  "warmth, appreciation and being met with loyalty",
  "order, being useful and quiet, practical care",
  "harmony, fairness and a peaceful shared space",
  "emotional depth, privacy and trust that has been proven",
  "freedom, honesty and room to roam",
  "stability, reliability and feeling respected",
  "space to be an individual, with friendship at the core",
  "gentleness, quiet time and feeling emotionally understood",
];
const VENUS_CARE = [
  "direct, enthusiastic gestures and being chosen openly",
  "touch, steady presence and tangible comforts",
  "words, playfulness and curiosity about each other",
  "nurturing and feeling emotionally held",
  "warm generosity, admiration and grand gestures",
  "practical help, attention to detail and being of service",
  "gracious, balanced attention and shared beauty",
  "loyalty, intensity and complete commitment",
  "shared adventure, honesty and generosity",
  "commitment shown through dependable actions",
  "friendship, loyalty and respect for independence",
  "tenderness, devotion and sensing what the other feels",
];
const MARS_PURSUE = [
  "directly, quickly and openly",
  "slowly, steadily and sensually",
  "through banter, curiosity and variety",
  "indirectly and protectively, circling in before moving closer",
  "confidently, with warmth and a sense of occasion",
  "carefully, through attentive and practical gestures",
  "charmingly and diplomatically, preferring to be invited",
  "intensely and with focus, keeping desire close until sure",
  "boldly and playfully, with an appetite for adventure",
  "deliberately and patiently, building toward it",
  "unpredictably and with some detachment, drawn to the unusual",
  "by drifting closer, led by mood and imagination",
];
const DESCENDANT_SEEKS = [
  "bold, decisive partners who go first",
  "steady, grounded partners",
  "quick, curious partners who keep things light",
  "warm, protective partners who make {obj} feel looked after",
  "confident, expressive partners with presence",
  "capable, practical partners who get things right",
  "graceful, agreeable partners who put {obj} at ease",
  "intense, private partners with depth",
  "free-spirited, optimistic partners who think big",
  "mature, accomplished partners who offer structure",
  "independent, unconventional partners who do not crowd {obj}",
  "gentle, sensitive, imaginative partners",
];
const IN_SEVENTH_SHORT: Partial<Record<BodyId, string>> = {
  sun: "partnership is central to identity",
  moon: "emotional safety in a partner",
  mercury: "a partner who is also someone to talk to",
  venus: "ease with partnership, and a pull toward harmony",
  mars: "assertive partners, with passion and conflict arriving together",
  jupiter: "partners who widen the life they live",
  saturn: "seriousness about commitment, deepening with time",
  uranus: "independent partners and more freedom than most arrangements allow",
  neptune: "an idealizing, sensitive view of partners, where seeing clearly takes deliberate effort",
  pluto: "depth, with questions of trust and power arising early",
};
const RULER7_HOUSE = [
  "partnership is bound up with identity", "partnership is tied to security and what is valued", "partners are often met close to home, through conversation or study",
  "partnership is tied to home and family", "partnership starts as romance and play", "a relationship becomes real through shared everyday routines",
  "partnership stands on its own as a central part of life", "partnership goes quickly into intimacy, trust and shared resources", "partners often come from another background or through travel and learning",
  "partnership is tied to work and public standing", "partnership grows out of friendship", "partnership has a private or hidden side",
];
const STRESS_STYLE: Record<string, string> = {
  fire: "reacting quickly and directly, then cooling off",
  earth: "withdrawing into routine and self-reliance",
  air: "analyzing, talking it through or stepping back mentally",
  water: "absorbing the feeling, and either withdrawing or reaching for closeness",
};
/** The row titles in the voice of the profile: "You" for the member, "They" for a partner. */
const rowTitles = (you: boolean): Record<NeedRowId, string> => (you ? Object.fromEntries(Object.entries(ROW_TITLES_THEY).map(([k, t]) => [k, t.replace("They", "You")])) as Record<NeedRowId, string> : ROW_TITLES_THEY);
const PERSONAL: BodyId[] = ["sun", "moon", "mercury", "venus", "mars"];

interface Voice { you: boolean; name: string; subj: string; poss: string; obj: string; Subj: string }
const voice = (you: boolean, name: string, pronouns?: Pronouns | null): Voice => ({ you, name, subj: you ? "you" : name, Subj: you ? "You" : name, poss: you ? "your" : `${name}’s`, obj: you ? "you" : pronounSet(pronouns).obj });
/** Verb agreement for one voice: "you settle", "Sam settles". */
const agree = (v: Voice, base: string, third: string) => (v.you ? base : third);
const fill = (v: Voice, s: string) => s.replaceAll("{obj}", v.obj);

const hardAspect = (a: NatalAspect) => a.hard && a.tight;

/** The recurring themes: each needs two independent findings, or one close one, to be named. */
function themesOf(chart: Chart): NeedTheme[] {
  const b = chart.bodies, h = chart.houses;
  const moonOk = !!h || !!chart.moonExact || chart.moonSignCertain;
  const aspects = aspectsOf(chart);
  const asp = (x: BodyId, y: BodyId, only?: "hard" | "soft") => aspects.find((a) => ((a.x === x && a.y === y) || (a.x === y && a.y === x)) && (only === "hard" ? a.hard : only === "soft" ? !a.hard : true));
  const sign = (id: BodyId) => signIndex(b[id].lon);
  const house = (id: BodyId) => (h ? houseOf(b[id].lon, h.cusps) : null);
  const label = (a: NatalAspect) => `${a.label}, ${a.orb.toFixed(1)}° from exact`;
  const out: NeedTheme[] = [];
  const add = (id: string, title: string, sentence: string, ev: (string | null | false | undefined)[], closeCount = 0) => {
    const evidence = ev.filter((x): x is string => !!x);
    if (evidence.length >= 2 || (evidence.length === 1 && closeCount > 0)) out.push({ id, title, sentence, evidence });
  };
  const inWater = (id: BodyId) => elementOf(b[id].lon) === "water";

  const moonNep = moonOk ? asp("moon", "neptune") : undefined;
  add("tenderness", "Tenderness And Attunement", "Feeling emotionally attuned, and knowing the care is mutual, matters a great deal.", [
    moonOk && sign("moon") === 3 && `Moon in ${signName(b.moon.lon)}`,
    moonNep && label(moonNep),
    sign("venus") === 11 && `Venus in Pisces${house("venus") === 12 ? ", 12th house" : ""}`,
    house("venus") === 12 && sign("venus") !== 11 && "Venus in the 12th house",
    moonOk && inWater("moon") && inWater("venus") && sign("moon") !== 3 && "Moon and Venus both in water signs",
  ], moonNep && moonNep.tight ? 1 : 0);

  const plutoMoon = moonOk ? asp("pluto", "moon") : undefined, plutoVenus = asp("pluto", "venus");
  add("depth", "Depth In Partnership", "A need for depth, trust and emotional honesty in partnership.", [
    house("pluto") === 7 && `Pluto in the 7th house, in ${signName(b.pluto.lon)}`,
    h && signIndex(h.asc + 180) === 7 && "Scorpio on the Descendant",
    plutoMoon && plutoMoon.tight && label(plutoMoon),
    plutoVenus && plutoVenus.tight && label(plutoVenus),
    h && (SIGNS[signIndex(h.asc + 180)]!.ruler as string) === "pluto" && "Pluto rules the Descendant",
  ], 0);

  const moonSat = moonOk ? asp("moon", "saturn", "hard") : undefined, venusSat = asp("venus", "saturn", "hard");
  add("reassurance", "Sensitivity Around Reassurance", "A specific sensitivity around feeling adequate, and around needing to hear that things are all right.", [
    moonSat && label(moonSat), venusSat && label(venusSat), moonNep && moonNep.hard && label(moonNep),
  ], moonSat && moonSat.tight ? 1 : 0);

  const uranusMoon = moonOk ? asp("moon", "uranus") : undefined, uranusVenus = asp("venus", "uranus");
  add("space", "Independence And Space", "A need for room to be an individual inside a relationship.", [
    moonOk && sign("moon") === 10 && "Moon in Aquarius", sign("venus") === 10 && "Venus in Aquarius", house("uranus") === 7 && "Uranus in the 7th house",
    uranusMoon && uranusMoon.tight && label(uranusMoon), uranusVenus && uranusVenus.tight && label(uranusVenus),
  ], 0);

  const venusSatEasy = asp("venus", "saturn", "soft");
  add("steadiness", "Steadiness And Security", "A need for steadiness, and care shown through dependable actions.", [
    moonOk && [1, 9].includes(sign("moon")) && `Moon in ${signName(b.moon.lon)}`, [1, 9].includes(sign("venus")) && `Venus in ${signName(b.venus.lon)}`,
    house("saturn") === 7 && "Saturn in the 7th house", venusSatEasy && label(venusSatEasy),
  ], 0);
  return out;
}

const sentenceList = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** @param you true when this profile is the signed-in member's own; the voice changes, the findings do not. */
export function needsProfile(chart: Chart, name: string, you: boolean, pronouns?: Pronouns | null): NeedsProfile {
  const v = voice(you, name, pronouns);
  const ROW_TITLES = rowTitles(you);
  const b = chart.bodies, h = chart.houses;
  const themes = themesOf(chart);
  const aspects = aspectsOf(chart);
  const trace: string[] = [];
  const themeIds = (...ids: string[]) => themes.filter((t) => ids.includes(t.id));
  const text = (a: NatalAspect) => (you ? a.you : a.them);
  const closeAspects = (pred: (a: NatalAspect) => boolean, n: number) => aspects.filter((a) => a.tight && pred(a)).sort((p, q) => p.orb - q.orb || p.key.localeCompare(q.key)).slice(0, n);
  const rows: NeedRow[] = [];

  /* --- Home --- */
  {
    const known = moonSignKnown(chart);
    const why: string[] = [];
    let synthesis: string;
    if (known) {
      const i = signIndex(b.moon.lon);
      why.push(`Moon in ${SIGNS[i]!.name}${h ? `, ${ordinal(houseOf(b.moon.lon, h.cusps))} house` : ""}.`);
      synthesis = `${v.Subj} ${agree(v, "settle", "settles")} through ${MOON_HOME[i]}.`;
      for (const a of closeAspects((x) => (x.x === "moon" || x.y === "moon") && !hardAspect(x), 3)) why.push(`${a.label}, ${a.orb.toFixed(1)}° from exact: ${text(a)}`);
    } else {
      const spans = chart.moon?.possible ?? [];
      why.push(`The Moon changed sign on the day of birth, so both possibilities are shown: ${spans.map((s) => SIGNS[s]!.name).join(" or ")}.`);
      synthesis = `Limited evidence: the Moon could be in ${sentenceList(spans.map((s) => SIGNS[s]!.name))}, so ${v.poss} sense of home depends on birth time. ${spans.map((s) => `If ${SIGNS[s]!.name}, ${v.subj} ${agree(v, "settle", "settles")} through ${MOON_HOME[s]}.`).join(" ")}`;
    }
    if (h) {
      const fourth = (["sun", "moon", "venus", "mars", "jupiter", "saturn"] as BodyId[]).filter((p) => houseOf(b[p].lon, h.cusps) === 4);
      why.push(`IC in ${signName(h.mc + 180)}${fourth.length ? `; ${sentenceList(fourth.map((p) => POINT_NAMES[p]))} in the 4th house` : ""}.`);
    }
    // Each theme is told once, in the row it belongs to: steadiness here, tenderness and space under affection, depth under partner, reassurance under stress.
    const t = themeIds("steadiness");
    if (known && t.length) synthesis += ` ${t.map((x) => x.sentence).join(" ")}`;
    rows.push({ id: "home", title: ROW_TITLES.home, synthesis, why: [...why, ...t.flatMap((x) => x.evidence.map((e) => `${x.title}: ${e}.`))], limited: !known, themes: t.map((x) => x.id) });
  }

  /* --- Affection --- */
  {
    const vi = signIndex(b.venus.lon);
    const why = [`Venus in ${SIGNS[vi]!.name}${h ? `, ${ordinal(houseOf(b.venus.lon, h.cusps))} house` : ""}.`];
    let synthesis = `${v.Subj} ${agree(v, "show", "shows")} care, and ${agree(v, "feel", "feels")} loved, through ${VENUS_CARE[vi]}.`;
    if (moonSignKnown(chart)) { why.push(`Moon in ${signName(b.moon.lon)}: ${v.poss} emotional needs sit alongside this (see ${ROW_TITLES.home}).`); }
    for (const a of closeAspects((x) => (x.x === "venus" || x.y === "venus") && !hardAspect(x), 3)) why.push(`${a.label}, ${a.orb.toFixed(1)}° from exact: ${text(a)}`);
    const t = themeIds("tenderness", "space");
    if (t.length) synthesis += ` ${t.map((x) => x.sentence).join(" ")}`;
    rows.push({ id: "affection", title: ROW_TITLES.affection, synthesis, why: [...why, ...t.flatMap((x) => x.evidence.map((e) => `${x.title}: ${e}.`))], limited: false, themes: t.map((x) => x.id) });
  }

  /* --- Desire --- */
  {
    const vi = signIndex(b.venus.lon), mi = signIndex(b.mars.lon);
    const why = [`Venus in ${SIGNS[vi]!.name}, Mars in ${SIGNS[mi]!.name}${h ? ` (Mars in the ${ordinal(houseOf(b.mars.lon, h.cusps))} house)` : ""}.`];
    const fifth = h ? (["sun", "moon", "venus", "mars", "jupiter"] as BodyId[]).filter((p) => houseOf(b[p].lon, h.cusps) === 5) : [];
    if (fifth.length) why.push(`${sentenceList(fifth.map((p) => POINT_NAMES[p]))} in the 5th house.`);
    const vm = aspects.find((a) => (a.x === "venus" && a.y === "mars") || (a.x === "mars" && a.y === "venus"));
    if (vm) why.push(`${vm.label}, ${vm.orb.toFixed(1)}° from exact: ${text(vm)}`);
    for (const a of closeAspects((x) => (x.x === "mars" || x.y === "mars") && !((x.x === "venus" && x.y === "mars") || (x.x === "mars" && x.y === "venus")), 2)) why.push(`${a.label}, ${a.orb.toFixed(1)}° from exact: ${text(a)}`);
    rows.push({ id: "desire", title: ROW_TITLES.desire, synthesis: `${v.Subj} ${agree(v, "are", "is")} drawn in by ${VENUS_CARE[vi]}, and ${agree(v, "pursue", "pursues")} ${MARS_PURSUE[mi]}.${fifth.length ? ` With ${sentenceList(fifth.map((p) => POINT_NAMES[p]))} in the 5th house, romance and play are a named part of how ${v.subj} ${agree(v, "want", "wants")} it to feel.` : ""}`, why, limited: false, themes: [] });
  }

  /* --- Partner --- */
  {
    if (!h) rows.push({ id: "partner", title: ROW_TITLES.partner, synthesis: "Limited evidence: the Descendant, the 7th house and its ruler need a birth time.", why: ["No birth time, so the Descendant and the 7th house cannot be placed."], limited: true, themes: [] });
    else {
      const di = signIndex(h.asc + 180), ruler = SIGNS[di]!.ruler as BodyId, rh = houseOf(b[ruler].lon, h.cusps);
      const inSeventh = (["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"] as BodyId[]).filter((p) => houseOf(b[p].lon, h.cusps) === 7);
      const why = [`Descendant in ${SIGNS[di]!.name}.`, `${POINT_NAMES[ruler]}, ruler of the 7th house, in ${signName(b[ruler].lon)}, ${ordinal(rh)} house.`];
      let synthesis = `${v.Subj} ${agree(v, "are", "is")} drawn to ${fill(v, DESCENDANT_SEEKS[di]!)}, and ${agree(v, "expect", "expects")} that ${RULER7_HOUSE[rh - 1]}.`;
      for (const p of inSeventh) why.push(`${POINT_NAMES[p]} in the 7th house: ${IN_SEVENTH_SHORT[p]}.`);
      if (inSeventh.length) synthesis += ` With ${sentenceList(inSeventh.map((p) => POINT_NAMES[p]))} in the 7th house, partnership also carries ${sentenceList(inSeventh.map((p) => IN_SEVENTH_SHORT[p]!))}.`;
      for (const a of closeAspects((x) => (x.x === ruler || x.y === ruler) && !hardAspect(x), 2)) why.push(`${a.label}, ${a.orb.toFixed(1)}° from exact (aspect to the 7th-house ruler): ${text(a)}`);
      const t = themeIds("depth");
      if (t.length) synthesis += ` ${t.map((x) => x.sentence).join(" ")}`;
      rows.push({ id: "partner", title: ROW_TITLES.partner, synthesis, why: [...why, ...t.flatMap((x) => x.evidence.map((e) => `${x.title}: ${e}.`))], limited: false, themes: t.map((x) => x.id) });
    }
  }

  /* --- Stress --- */
  {
    const ruler = h ? (SIGNS[signIndex(h.asc)]!.ruler as BodyId) : null;
    const pts = new Set<BodyId>([...PERSONAL.filter((p) => p !== "moon" || moonSignKnown(chart) || !!h), ...(ruler ? [ruler] : [])]);
    const reassurance = themes.some((t) => t.id === "reassurance" || t.id === "tenderness");
    // An aspect that belongs to a recurring theme leads; otherwise the closest hard aspect does.
    const inTheme = (x: NatalAspect) => reassurance && ((x.x === "moon" || x.y === "moon") && (x.x === "saturn" || x.y === "saturn" || x.x === "neptune" || x.y === "neptune"));
    const hard = aspects.filter((x) => x.tight && hardAspect(x) && (pts.has(x.x) || pts.has(x.y))).sort((p, q) => Number(!inTheme(p)) - Number(!inTheme(q)) || p.orb - q.orb || p.key.localeCompare(q.key)).slice(0, 3);
    const why: string[] = [];
    let synthesis: string;
    if (!hard.length) synthesis = `No close hard aspect to a personal planet${ruler ? " or the chart ruler" : ""} stands out, so no single sensitivity leads.`;
    else {
      const first = hard[0]!, planet = pts.has(first.x) ? first.x : first.y;
      const style = STRESS_STYLE[elementOf(b[planet].lon)]!;
      const firstSentence = (t: string) => t.slice(0, t.indexOf(". ") + 1 || t.length);
      synthesis = `${first.label}: ${firstSentence(text(first))} Under stress, with ${POINT_NAMES[planet]} in ${signName(b[planet].lon)}, this tends toward ${style}.`;
      for (const a of hard) why.push(`${a.label}, ${a.orb.toFixed(1)}° from exact: ${text(a)}`);
      if (ruler && (first.x === ruler || first.y === ruler)) why.push(`${POINT_NAMES[ruler]} is the chart ruler (${signName(h!.asc)} rising).`);
    }
    const t = themeIds("reassurance");
    if (t.length && hard.length) synthesis += ` ${t.map((x) => x.sentence).join(" ")}`;
    rows.push({ id: "stress", title: ROW_TITLES.stress, synthesis, why: [...why, ...t.flatMap((x) => x.evidence.map((e) => `${x.title}: ${e}.`))], limited: !moonSignKnown(chart) && !h, themes: t.map((x) => x.id) });
  }

  // Each finding is shown once in the profile: a theme line that repeats a placement or aspect already listed is dropped.
  const listed: string[] = [];
  for (const r of rows) {
    r.why = r.why.filter((line) => {
      const theme = themes.find((t) => line.startsWith(`${t.title}: `));
      if (theme) {
        const ev = line.slice(theme.title.length + 2).replace(/\.$/, "");
        const key = ev.replace(/,.*$/, "").trim();
        if (listed.some((l) => l.startsWith(key))) return false;
        listed.push(ev);
        return true;
      }
      listed.push(line);
      return true;
    });
  }
  trace.push(`Themes found: ${themes.map((t) => `${t.title} (${t.evidence.length} findings)`).join("; ") || "none"}.`);
  return { version: NEEDS_VERSION, name: you ? "You" : name, rows, themes, trace };
}
