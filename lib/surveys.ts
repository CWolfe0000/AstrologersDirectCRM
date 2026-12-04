/** Beta surveys (the launch plan's questionnaire): one at sign-up, a check-in every two weeks, one at the end of the beta. */

export type Question =
  | { id: string; kind: "choice"; text: string; options: string[] }
  | { id: string; kind: "multi"; text: string; options: string[] }
  | { id: string; kind: "scale"; text: string; min: number; max: number; low: string; high: string }
  | { id: string; kind: "text"; text: string; optional?: boolean }
  | { id: string; kind: "price"; text: string };

export interface Survey { id: SurveyId; title: string; intro: string; minutes: number; questions: Question[] }
export type SurveyId = "signup" | "pulse" | "final";

export const SURVEYS: Record<SurveyId, Survey> = {
  signup: {
    id: "signup",
    title: "Tell Us About Your Practice",
    intro: "Seven quick questions, so we build what you actually need.",
    minutes: 3,
    questions: [
      { id: "years", kind: "choice", text: "How long have you practiced astrology professionally?", options: ["Not yet professional", "Under 1 year", "1–3 years", "4–10 years", "Over 10 years"] },
      { id: "sessions", kind: "choice", text: "How many client sessions do you give in a typical month?", options: ["0", "1–5", "6–15", "16–40", "Over 40"] },
      { id: "approaches", kind: "multi", text: "Which approaches do you use?", options: ["Modern", "Traditional or Hellenistic", "Evolutionary", "Psychological", "Vedic", "Uranian or Cosmobiology", "Horary", "Electional (Timing)", "Predictive or Forecasting", "Astrocartography or Relocation", "Relationship or Synastry", "Mundane", "Financial", "Medical", "Other"] },
      { id: "tools", kind: "multi", text: "Which tools have you used in the past?", options: ["Solar Fire", "Kepler", "Astro Gold", "Sirius", "astro.com", "TimePassages", "Calendly or Acuity", "Zoom", "Google Drive or Dropbox", "Other"] },
      { id: "spend", kind: "choice", text: "About how much do you spend a month on software for your practice?", options: ["$0", "Under $20", "$20–50", "$50–100", "Over $100"] },
      { id: "frustration", kind: "text", text: "What’s the most frustrating part of running your practice?" },
      { id: "device", kind: "choice", text: "Which device do you mostly work on?", options: ["Windows", "Mac", "iPad or tablet", "Phone"] },
    ],
  },
  pulse: {
    id: "pulse",
    title: "Quick Check-In",
    intro: "Three questions, under a minute.",
    minutes: 1,
    questions: [
      { id: "ease", kind: "scale", text: "How easy was AstrologersDirect to use these past two weeks?", min: 1, max: 5, low: "Very hard", high: "Very easy" },
      { id: "stuck", kind: "text", text: "What did you try to do that didn’t work, or took too long?", optional: true },
      { id: "next", kind: "text", text: "What one thing should we build or fix next?", optional: true },
    ],
  },
  final: {
    id: "final",
    title: "End-of-Beta Survey",
    intro: "About eight minutes. Your answers decide what we build next and what we charge.",
    minutes: 8,
    questions: [
      { id: "disappointed", kind: "choice", text: "How would you feel if you could no longer use AstrologersDirect?", options: ["Very disappointed", "Somewhat disappointed", "Not disappointed"] },
      { id: "recommend", kind: "scale", text: "How likely are you to recommend it to another astrologer?", min: 0, max: 10, low: "Not at all", high: "Extremely" },
      { id: "used", kind: "multi", text: "Which features did you use?", options: ["Client records", "Charts", "Convergence Timeline", "Forecasts", "Rectification", "Horary or elections", "Booking page", "Payments", "Built-in calls", "Recording Studio", "Reading delivery", "Client portal and messages", "Intake forms", "Between Sessions work", "Share Cards"] },
      { id: "top", kind: "text", text: "Which three features matter most to you?" },
      { id: "chartDiff", kind: "text", text: "Did any chart differ from your usual software? If so, which chart and what differed?", optional: true },
      { id: "portal", kind: "text", text: "Did your clients use the portal? What did they say?", optional: true },
      { id: "tooCheap", kind: "price", text: "At what monthly price would it be so cheap you’d doubt its quality?" },
      { id: "bargain", kind: "price", text: "At what monthly price would it feel like a bargain?" },
      { id: "expensive", kind: "price", text: "At what monthly price would it start to feel expensive, though you’d still consider it?" },
      { id: "tooExpensive", kind: "price", text: "At what monthly price would it be too expensive to consider?" },
      { id: "plan", kind: "choice", text: "Which plan would you choose?", options: ["Free", "Professional ($39/mo)", "Studio ($69/mo)", "None of these"] },
      { id: "planWhy", kind: "text", text: "Why that plan?", optional: true },
      { id: "switch", kind: "text", text: "What would make you switch completely from your current tools?", optional: true },
      { id: "quote", kind: "choice", text: "May we quote you, or thank you by name on our website?", options: ["Yes", "Yes, first name only", "No"] },
    ],
  },
};

export type Answers = Record<string, string | string[] | number>;

/** Check answers against a survey: required questions answered, values in range. Returns a message, or null when fine. */
export function checkAnswers(s: Survey, a: Answers): string | null {
  for (const q of s.questions) {
    const v = a[q.id];
    const empty = v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
    if (empty) {
      if (q.kind === "text" && q.optional) continue;
      return `Please answer: ${q.text}`;
    }
    if (q.kind === "choice" && !q.options.includes(String(v))) return `Please choose an answer for: ${q.text}`;
    if (q.kind === "multi" && (!Array.isArray(v) || v.some((x) => !q.options.includes(x)))) return `Please check your choices for: ${q.text}`;
    if (q.kind === "scale" && (typeof v !== "number" || v < q.min || v > q.max)) return `Please choose a number for: ${q.text}`;
    if (q.kind === "price" && (typeof v !== "number" || v < 0 || v > 10_000)) return `Please enter a price for: ${q.text}`;
    if (q.kind === "text" && (typeof v !== "string" || v.length > 3000)) return `Please shorten your answer to: ${q.text}`;
  }
  return null;
}
