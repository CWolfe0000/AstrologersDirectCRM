import type { NeedsInput } from "./evidence";
import { PROMPT_VERSION, SYSTEM_PROMPT, userPrompt } from "./prompt";
import { RESPONSE_JSON_SCHEMA } from "./schema";
import { validateNeeds, type Validation } from "./validate";

export const DEFAULT_MODEL = "gpt-5.5";
export interface Generated { model: string; promptVersion: string; raw: unknown; validation: Validation; attempts: number; /** What the first attempt got wrong, kept so the prompt can be tuned. */ firstProblems: Validation["problems"] }

/** Calls the OpenAI Responses API with a structured-output schema. The key is read from OPENAI_API_KEY; in the sandbox the proxy supplies it. */
async function callOpenAI(model: string, system: string, user: string): Promise<unknown> {
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY ?? "proxy-injected"}` },
    body: JSON.stringify({
      model, store: false,
      input: [{ role: "system", content: system }, { role: "user", content: user }],
      text: { format: { type: "json_schema", name: "needs_reading", strict: true, schema: RESPONSE_JSON_SCHEMA } },
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { output?: { type: string; content?: { type: string; text?: string }[] }[] };
  const text = data.output?.flatMap((o) => o.content ?? []).find((c) => c.type === "output_text")?.text;
  if (!text) throw new Error("OpenAI returned no text.");
  return JSON.parse(text);
}

/** Generates and validates; on a validation failure retries once with the problems listed. Never returns unvalidated text as ok. */
export async function generateNeeds(input: NeedsInput, model = process.env.OPENAI_MODEL || DEFAULT_MODEL): Promise<Generated> {
  let user = userPrompt(input), raw = await callOpenAI(model, SYSTEM_PROMPT, user), validation = validateNeeds(input, raw), attempts = 1;
  const firstProblems = validation.problems;
  if (!validation.ok) {
    user += `\n\nYour previous answer failed validation. Fix these problems and answer again:\n${validation.problems.map((p) => `- ${p.section} ${p.path}: ${p.message}`).join("\n")}`;
    raw = await callOpenAI(model, SYSTEM_PROMPT, user); validation = validateNeeds(input, raw); attempts = 2;
  }
  return { model, promptVersion: PROMPT_VERSION, raw, validation, attempts, firstProblems };
}
