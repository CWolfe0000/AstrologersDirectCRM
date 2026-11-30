import { it } from "vitest";
import { scoresBetween, fatedBetween } from "@/lib/reading/scores";
import { personA, personB } from "./scores-fixtures";
it("debug", () => {
  const s = scoresBetween(personA, personB, "Person B");
  console.log(s.overall, s.band, "\n", s.synthesis, "\n", s.changed.map((f) => f.label + " " + f.points));
  for (const a of s.areas) {
    console.log(`\n== ${a.title} ${a.score} ${a.band} | ${a.facets.map((f) => f.label + " " + f.points).join(" | ")} | adj ${a.adjustments}\n${a.synthesis}\n caps: ${a.caps.join(" / ")}\n ctx: ${a.context.join(" / ")}\n hl: ${a.highlights.join(" / ")}`);
    for (const f of a.factors) console.log(`  [${f.layer}/${f.role}] ${f.label} :: +${f.support} ${f.effort}${f.effortAfter !== undefined ? "→" + f.effortAfter : ""} (${f.experiencedBy})\n      ${f.note}`);
  }
  console.log(JSON.stringify(fatedBetween(personA, personB, "Person B"), null, 1));
  console.log(JSON.stringify(s.coverage), s.notes);
});
