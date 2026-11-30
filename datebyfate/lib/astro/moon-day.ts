import type { AspectClass, Chart, ChartMoon, MoonChoice } from "./types";
import { type AspectName, type Orbs, SIGNS, aspectBetween, norm360, signIndex } from "./zodiac";
import { offsetMs } from "../timezones";

/**
 * The Moon across one local birth day, for a birth with no recorded time. Everything here is pure:
 * the ephemeris is passed in as a function (lib/server/moon-day.ts binds the real one), so the
 * rules can be tested with a made-up Moon.
 *
 * The Moon crosses a sign in a little over two days, so a local day holds one sign or two. When it
 * holds two, the member may choose one; the choice narrows the possible time of birth to that
 * sign's part of the day, which still leaves an interval of degrees, never a single position.
 */

/** A stretch of the local day the Moon spent in one sign. `toMs` is exclusive. */
export interface MoonSpan {
  sign: number;
  fromMs: number;
  toMs: number;
  fromLon: number;
  toLon: number;
}

export interface MoonDay {
  /** The local start of the birth date and the next local start of day, as instants. */
  startMs: number;
  endMs: number;
  /** In order of occurrence. One entry when the Moon stayed in one sign. */
  spans: MoonSpan[];
  /**
   * False when the local day could not be determined (no birthplace zone): the spans then cover
   * every place on Earth for that date, and no definitive choice may be offered from them.
   */
  zoneKnown: boolean;
}

const SECOND = 1000;
const STEP = 12 * 3_600_000; // the Moon needs two days for a sign, so twelve hours hold one ingress at most

/**
 * The signs the Moon is in between two instants, with each change of sign found by bisection to the
 * second (the resolution of the ephemeris call).
 */
export function moonDay(moonLon: (ms: number) => number, startMs: number, endMs: number, zoneKnown = true): MoonDay {
  const last = endMs - SECOND; // the day is half-open: the first second of the next day belongs to it
  const spans: MoonSpan[] = [];
  let from = startMs;
  let sign = signIndex(moonLon(startMs));
  for (let a = startMs; a < last; a += STEP) {
    const b = Math.min(a + STEP, last);
    if (signIndex(moonLon(b)) === sign) continue;
    let lo = a, hi = b; // sign(lo) is the old sign, sign(hi) the new one
    while (hi - lo > SECOND) {
      const mid = lo + Math.floor((hi - lo) / 2 / SECOND) * SECOND;
      if (signIndex(moonLon(mid)) === sign) lo = mid;
      else hi = mid;
    }
    spans.push({ sign, fromMs: from, toMs: hi, fromLon: moonLon(from), toLon: moonLon(hi) });
    from = hi;
    sign = signIndex(moonLon(hi));
  }
  spans.push({ sign, fromMs: from, toMs: endMs, fromLon: moonLon(from), toLon: moonLon(endMs) });
  return { startMs, endMs, spans, zoneKnown };
}

/** The instant the Moon changed sign during a two-sign day, at full precision; null otherwise. */
export const ingressOf = (day: MoonDay) => (day.spans.length === 2 ? day.spans[1]!.fromMs : null);

/* ---------- The member's choice ---------- */

/**
 * The part of the day a saved choice stands for, or null when the choice does not apply: nothing
 * chosen, "I’m Not Sure", a day the Moon spent in one sign, a day that could not be determined, a
 * sign the Moon was not in that day, or a choice made for a different birth date or zone.
 */
export function chosenSpan(day: MoonDay, choice: MoonChoice | null | undefined, birth: { date: string; tz: string }): MoonSpan | null {
  if (!choice || choice.sign === null || !day.zoneKnown || day.spans.length !== 2) return null;
  if (choice.date !== birth.date || choice.tz !== birth.tz) return null;
  return day.spans.find((s) => s.sign === choice.sign) ?? null;
}

/**
 * The choice as it should be saved for these birth details: kept when it still applies (including
 * "I’m Not Sure" on a two-sign day), dropped otherwise. A known birth time always drops it.
 */
export function keptChoice(day: MoonDay | null, choice: MoonChoice | null | undefined, birth: { date: string; time: string | null; tz: string }): MoonChoice | null {
  if (!choice || birth.time || !day || !day.zoneKnown || day.spans.length !== 2) return null;
  if (choice.sign !== null && !day.spans.some((s) => s.sign === choice.sign)) return null;
  return { sign: choice.sign, date: birth.date, tz: birth.tz };
}

/** The `moon` of a chart cast without a birth time. */
export function moonOfDay(day: MoonDay, chosen: MoonSpan | null): ChartMoon {
  const first = day.spans[0]!, final = day.spans[day.spans.length - 1]!;
  const possible = day.spans.map((s) => s.sign);
  const ingress = ingressOf(day);
  const across = chosen ?? { fromMs: first.fromMs, toMs: final.toMs, fromLon: first.fromLon, toLon: final.toLon };
  return {
    source: chosen ? "selected" : day.spans.length === 1 ? "calculated" : "uncertain",
    sign: chosen ? chosen.sign : day.spans.length === 1 ? first.sign : null,
    possible,
    from: across.fromLon,
    to: across.toLon,
    day: { from: first.fromLon, to: final.toLon },
    fromUtc: new Date(across.fromMs).toISOString(),
    toUtc: new Date(across.toMs).toISOString(),
    ...(ingress === null ? {} : { ingress: new Date(ingress).toISOString() }),
  };
}

/* ---------- Reading a chart's Moon ---------- */

/**
 * Whether the Moon's SIGN can be read: calculated from the birth data or selected by the member.
 * Use this, not `moonSignCertain`, for sign-level interpretation (sign, element, ruler). Anything
 * that depends on the Moon's degree keeps using `moonSignCertain` or `moonAspectAcross`.
 */
export const moonSignKnown = (chart: Chart) => (chart.moon ? chart.moon.sign !== null : chart.moonSignCertain);

/** The Moon sign to read at sign level (0 Aries … 11 Pisces), or null when it is uncertain. */
export const moonSignOf = (chart: Chart) => (chart.moon ? chart.moon.sign : chart.moonSignCertain ? signIndex(chart.bodies.moon.lon) : null);

export const SELECTED_MOON_LABEL = "Selected Moon Sign · Birth Time Unknown";
export const UNKNOWN_TIME_LABEL = "Birth Time Unknown";

/** The line to show beside a chart's Moon sign: where the sign comes from. Null with a birth time. */
export function moonSourceLabel(chart: Chart): string | null {
  if (chart.houses || !chart.moon) return null;
  return chart.moon.source === "selected" ? SELECTED_MOON_LABEL : chart.moon.source === "calculated" ? UNKNOWN_TIME_LABEL : "Moon Sign Uncertain · Birth Time Unknown";
}

/* ---------- Degree-dependent aspects across the interval ---------- */

/** A stretch of the zodiac a point may occupy, running forward from `from` to `to`. A known point has `from === to`. */
export interface Arc {
  from: number;
  to: number;
}

/** The degrees a chart's Moon may occupy. A chart with no Moon interval (the composite, the sky) gives its one position. */
export const moonArc = (chart: Chart): Arc => (chart.moon ? { from: chart.moon.from, to: chart.moon.to } : { from: chart.bodies.moon.lon, to: chart.bodies.moon.lon });

export interface AspectAcross {
  name: AspectName;
  cls: AspectClass;
  /** The closest and widest the aspect gets anywhere in the interval. There is no single orb to quote. */
  minOrb: number;
  maxOrb: number;
}

const SAMPLES = 16;
const along = (arc: Arc | number): number[] => {
  if (typeof arc === "number") return [arc];
  const length = norm360(arc.to - arc.from);
  if (length === 0) return [arc.from];
  return Array.from({ length: SAMPLES + 1 }, (_, i) => norm360(arc.from + (length * i) / SAMPLES));
};

/**
 * The aspect between two points when one or both are only known to lie in an interval: returned
 * only if the SAME aspect is within orb for every position in the interval(s), with the range of
 * orbs it takes. Null when it fails anywhere. No orb is ever taken from noon or from a midpoint.
 */
export function aspectAcross(a: Arc | number, b: Arc | number, orbs: Orbs): AspectAcross | null {
  let out = null as AspectAcross | null;
  for (const x of along(a))
    for (const y of along(b)) {
      const asp = aspectBetween(x, y, orbs);
      if (!asp || (out && asp.name !== out.name)) return null;
      out = out ? { ...out, minOrb: Math.min(out.minOrb, asp.orb), maxOrb: Math.max(out.maxOrb, asp.orb) } : { name: asp.name, cls: asp.cls, minOrb: asp.orb, maxOrb: asp.orb };
    }
  // An exact pass inside the interval falls between samples: the closest approach is then zero.
  if (out && typeof a !== "number" && typeof b === "number" && crossesExact(a, b, out.name)) out.minOrb = 0;
  if (out && typeof b !== "number" && typeof a === "number" && crossesExact(b, a, out.name)) out.minOrb = 0;
  return out;
}

const ANGLE: Record<AspectName, number> = { conjunction: 0, sextile: 60, square: 90, trine: 120, opposition: 180 };
function crossesExact(arc: Arc, point: number, name: AspectName) {
  const length = norm360(arc.to - arc.from);
  return [ANGLE[name], -ANGLE[name]].some((angle) => norm360(point + angle - arc.from) <= length);
}

export interface MoonAspect extends AspectAcross {
  /**
   * "exact": the Moon's degree is known (birth time). "whole-day": no birth time, and the aspect
   * holds for the whole local day. "selected": it holds across the chosen sign's part of the day
   * only, so it must be shown as conditional on that choice.
   */
  basis: "exact" | "whole-day" | "selected";
}

export const CONDITIONAL_ASPECT_LABEL = "Conditional On The Selected Moon Sign";

/**
 * A degree-dependent aspect of this chart's Moon to another point (a longitude, or another chart's
 * Moon interval from `moonArc`): the aspect when it holds across everything the Moon may be, null
 * otherwise. With a selected sign the result is marked `basis: "selected"`; label it with
 * CONDITIONAL_ASPECT_LABEL and quote the orb range, not one orb.
 */
export function moonAspectAcross(chart: Chart, other: Arc | number, orbs: Orbs): MoonAspect | null {
  const found = aspectAcross(moonArc(chart), other, orbs);
  if (!found) return null;
  return { ...found, basis: chart.houses || !chart.moon || chart.moon.from === chart.moon.to ? "exact" : chart.moon.source === "selected" ? "selected" : "whole-day" };
}

/* ---------- What the form shows ---------- */

/**
 * What each Moon sign needs in love, to help someone choose between two signs when they only
 * remember roughly when the birth was. These are the same definitions the readings use: the themes
 * follow Steven and Jodie Forrest, "Skymates", Volume 1 (the Moon by sign), stated plainly and at
 * full strength, with the wording our own. Written about "the heart" so one line serves the
 * member's own form and a partner's. Sentence case: this is running text.
 */
export const MOON_SIGN_ABOUT: string[] = [
  "The heart trusts whoever meets its fire without flinching. Anger shown directly is an act of trust, loyalty is instinctive, and the feelings need adventure to stay well.",
  "The heart is fed by touch, creature comforts and unhurried quiet. The need to touch and be touched is high, and animals, plants and nature at home steady it.",
  "Communication is the core need, light banter included: talk itself is what makes this heart feel connected. Fresh shared experiences feed the bond, and a busy, slightly chaotic household feels like home.",
  "The tender core is deeply hidden, often behind a quite different outward manner, and takes a long time to reach. This heart nurtures by nature and needs a warm, enclosing home to settle in.",
  "The heart needs applause and is shy about asking for it. It needs a partner in the front row, visibly enjoying what it creates, and a home to be proud of.",
  "A constant discontent runs through this heart, and it is either petty worry or the drive that builds a life with care. Closeness depends on free-flowing talk, trust shows as shared self-doubt, and home is run as a tight ship.",
  "The heart needs courtesy, gentleness and beauty around it, and treats intimacy as an art. A crude or careless remark puts it off at once, and even the state of a room changes how it feels.",
  "The heart hungers for honesty that keeps deepening, and without it every relationship is unsatisfying. It goes down into itself and turns distant at intervals, and needs a partner who respects that rhythm and is fully present on its return.",
  "The heart needs not to need. It has to feel that a partner is freely chosen, keeps its practical self-sufficiency, and wants a colourful, unconventional home life.",
  "The inner weather is solitude, which is not loneliness. This heart needs time alone and large projects of its own, an orderly home, and a partner content to be loved without being strictly needed.",
  "The heart needs breathing room, and short separations heal it. It has to know who it is apart from everyone’s expectations before it commits, and needs a partner whose own idea of a relationship is unconventional.",
  "The heart wants a merging of spirits, in quiet and in physical love, and home has to be a sanctuary. It brings great gentleness, and has to ask for what it wants and lead a partner into depth.",
];

export interface MoonOption {
  sign: number;
  /** "Cancer Moon" */
  name: string;
  /** "Before 2:18 PM" / "From 2:18 PM"; null on a one-sign day. */
  when: string | null;
  /** "Cancer Moon · Before 2:18 PM", or "Cancer Moon · Birth Time Unknown" on a one-sign day. */
  label: string;
  about: string;
}

export interface MoonDayView {
  /** "needs-place": the local day cannot be determined yet, so no definitive sign or choice is offered. */
  status: "one" | "two" | "needs-place";
  options: MoonOption[];
  /** The change time alone, in the birthplace's clock time: "2:18 PM". */
  changeTime: string | null;
  /** The full-precision instant of the change (ISO). */
  changeAt: string | null;
  /** The zone the change time is given in: "PDT, UTC−7". */
  zone: string | null;
}

export const NOT_SURE_LABEL = "I’m Not Sure";

/** "UTC−7", "UTC+5:30", "UTC" for the offset of `zone` at an instant. */
export function utcOffsetLabel(zone: string, at: number) {
  const minutes = Math.round(offsetMs(zone, at) / 60_000);
  if (minutes === 0) return "UTC";
  const abs = Math.abs(minutes), h = Math.floor(abs / 60), m = abs % 60;
  return `UTC${minutes < 0 ? "−" : "+"}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

/** The zone's own short name at an instant ("PDT", "CET"), or null when the runtime only has an offset for it. */
function zoneAbbreviation(zone: string, at: number) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" }).formatToParts(new Date(at)).find((p) => p.type === "timeZoneName")?.value ?? "";
  return /^[A-Z]{2,5}$/.test(name) && name !== "GMT" && name !== "UTC" ? name : null;
}

/** Clock time in `zone`, to the minute (rounded down, so it never names the next day): "2:18 PM". */
export function localClock(zone: string, at: number) {
  const wall = new Date(at + offsetMs(zone, at));
  const h = wall.getUTCHours(), m = wall.getUTCMinutes();
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * What the form shows for a birth with no time. The change time is always given on the clocks of
 * the birthplace on the birth date (`zone` is the birthplace's zone, with its history), whatever
 * zone the person looking at it is in. On a day the clocks changed, each option also carries the
 * zone's name or offset at the moment of the change, because a clock time alone could then be read
 * two ways.
 */
export function viewMoonDay(day: MoonDay, zone: string): MoonDayView {
  const ingress = ingressOf(day);
  if (!day.zoneKnown || day.spans.length > 2) return { status: "needs-place", options: [], changeTime: null, changeAt: null, zone: null };
  const name = (sign: number) => `${SIGNS[sign]!.name} Moon`;
  if (ingress === null) {
    const sign = day.spans[0]!.sign;
    return { status: "one", options: [{ sign, name: name(sign), when: null, label: `${name(sign)} · ${UNKNOWN_TIME_LABEL}`, about: MOON_SIGN_ABOUT[sign]! }], changeTime: null, changeAt: null, zone: null };
  }
  const offset = utcOffsetLabel(zone, ingress);
  const abbreviation = zoneAbbreviation(zone, ingress);
  const clocksChanged = offsetMs(zone, day.startMs) !== offsetMs(zone, day.endMs - SECOND);
  const changeTime = localClock(zone, ingress);
  const shown = clocksChanged ? `${changeTime} ${abbreviation ?? offset}` : changeTime;
  const options = day.spans.map((s, i) => {
    const when = `${i === 0 ? "Before" : "From"} ${shown}`;
    return { sign: s.sign, name: name(s.sign), when, label: `${name(s.sign)} · ${when}`, about: MOON_SIGN_ABOUT[s.sign]! };
  });
  return { status: "two", options, changeTime, changeAt: new Date(ingress).toISOString(), zone: abbreviation ? `${abbreviation}, ${offset}` : offset };
}
