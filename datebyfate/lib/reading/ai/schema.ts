import { z } from "zod";
import { NEEDS_SECTIONS } from "./evidence";

const expression = z.object({ text: z.string().min(1), evidence_ids: z.array(z.string()).min(1) });
export const interpretationSchema = z.object({ constructive: expression, under_pressure: expression });
export const responseSchema = z.object({
  sections: z.array(z.object({ section_id: z.string(), interpretations: z.array(interpretationSchema) })),
});
export type AiResponse = z.infer<typeof responseSchema>;

/** The same contract as JSON Schema, for the provider's structured-output mode. */
export const RESPONSE_JSON_SCHEMA = {
  type: "object", additionalProperties: false, required: ["sections"],
  properties: {
    sections: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["section_id", "interpretations"],
        properties: {
          section_id: { type: "string", enum: NEEDS_SECTIONS.map((s) => s.id) },
          interpretations: {
            type: "array",
            items: {
              type: "object", additionalProperties: false, required: ["constructive", "under_pressure"],
              properties: {
                constructive: { $ref: "#/$defs/expr" },
                under_pressure: { $ref: "#/$defs/expr" },
              },
            },
          },
        },
      },
    },
  },
  $defs: { expr: { type: "object", additionalProperties: false, required: ["text", "evidence_ids"], properties: { text: { type: "string" }, evidence_ids: { type: "array", items: { type: "string" } } } } },
} as const;
