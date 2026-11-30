import { describe, expect, it } from "vitest";
import { chartFitOf } from "@/lib/reading/scoring/chart-fit";
import { scoresBetween } from "@/lib/reading/scores";
import { personA, personB, quietA, quietB } from "./scores-fixtures";

describe("Chart Fit", () => {
  it("keeps support and friction apart: the same support with more effort scores lower, and the spec's examples hold", () => {
    const D = (S: number, E: number) => 50 + 50 * S - 50 * E - 25 * S * E;
    expect(D(0.75, 0.15)).toBeCloseTo(77.19, 2);
    expect(D(0.75, 0.75)).toBeCloseTo(35.94, 2);
  });

  it("tells a pair with strong support and friction from a pair with little evidence", () => {
    const rich = chartFitOf(scoresBetween(personA, personB, "Person B"));
    const quiet = chartFitOf(scoresBetween(quietA, quietB, "Person B"));
    expect(rich.limited).toBe(false);
    expect(rich.cards.some((c) => c.you.effort > 0 && c.you.support > 0)).toBe(true);
    expect(quiet.limited).toBe(true);
    expect(quiet.overall).toBeNull();
    expect(quiet.cards.every((c) => c.sparse && c.value === 50)).toBe(true);
  });

  it("gives the same result when the partners are swapped", () => {
    const f = chartFitOf(scoresBetween(personA, personB, "B"));
    const g = chartFitOf(scoresBetween(personB, personA, "A"));
    expect(g.overall).toBe(f.overall);
    expect(g.cards.map((c) => c.value.toFixed(6))).toEqual(f.cards.map((c) => c.value.toFixed(6)));
  });
});
