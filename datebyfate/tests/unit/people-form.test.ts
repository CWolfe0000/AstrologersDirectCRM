import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { mergeEntries, KIND_GROUPS, KIND_LABEL } from "@/lib/journal";
import { type Person, SUBSTANCE_LABEL, moonChoiceFromForm, personFromForm } from "@/lib/people";
import { plainFacts } from "@/lib/reading/exes";
import { relationshipFacts, wasMarriedPartner } from "@/lib/relationship-facts";
import { chartsOf, sharedPair } from "@/lib/server/invites";

/** Everyone here is invented. */
const BASE: Record<string, string> = { name: "Robin", date: "1987-08-14", time: "", timeUnknown: "on", place: "Lakeside", lat: "41.9", lon: "-87.6", tz: "America/Chicago", status: "past" };
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...BASE, ...fields })) f.set(k, v);
  return f;
};
const saved = (fields: Record<string, string>) => {
  const r = personFromForm(form(fields));
  if (!r.success) throw new Error(r.error.issues[0]?.message);
  return r.data;
};

describe("the separation and divorce dates", () => {
  const both = { separationDate: "2019-03-02", divorceDate: "2020-11-20" };

  it("are saved for a past partner the member was married to: both, either or neither", () => {
    expect(saved({ married: "yes", ...both })).toMatchObject(both);
    expect(saved({ married: "yes", separationDate: both.separationDate })).toMatchObject({ separationDate: both.separationDate, divorceDate: null });
    expect(saved({ married: "yes", divorceDate: both.divorceDate })).toMatchObject({ separationDate: null, divorceDate: both.divorceDate });
    expect(saved({ married: "yes" })).toMatchObject({ separationDate: null, divorceDate: null });
  });

  it("are independent of each other and of the day it ended, which stays its own field", () => {
    const p = saved({ married: "yes", startDate: "2012-05-01", endDate: "2019-06-30", marriedDate: "2014-09-06", ...both });
    expect(p).toMatchObject({ endDate: "2019-06-30", marriedDate: "2014-09-06", ...both });
    // No order is imposed between them: a divorce date alone, or one before the recorded end, is accepted.
    expect(saved({ married: "yes", endDate: "2021-01-01", divorceDate: "2020-11-20" })).toMatchObject({ endDate: "2021-01-01", divorceDate: "2020-11-20" });
  });

  it("are not saved when the condition is false, even if a hidden value is posted", () => {
    expect(saved({ married: "no", ...both })).toMatchObject({ separationDate: null, divorceDate: null });
    expect(saved({ ...both })).toMatchObject({ separationDate: null, divorceDate: null }); // marriage unanswered
    expect(saved({ status: "current", married: "yes", ...both })).toMatchObject({ married: true, separationDate: null, divorceDate: null });
    expect(saved({ status: "new", married: "yes", ...both })).toMatchObject({ separationDate: null, divorceDate: null });
  });

  it("are cleared when an existing profile is edited so that the condition no longer holds", () => {
    const before = saved({ married: "yes", ...both });
    expect(before).toMatchObject(both);
    // The same record saved again from the edit form, now as a current partner: the form posts what it had.
    const after = saved({ status: "current", married: "yes", ...both });
    expect(after.separationDate).toBeNull();
    expect(after.divorceDate).toBeNull();
  });

  it("must be real dates that are not in the future", () => {
    expect(personFromForm(form({ married: "yes", separationDate: "2999-01-01" })).success).toBe(false);
    expect(personFromForm(form({ married: "yes", divorceDate: "2020-02-31" })).success).toBe(false);
  });

  it("show as facts and as dated entries only for a past partner who was married", () => {
    const person = { id: "p_1", kind: "ex", name: "Robin", status: "past", married: true, ...both } as Person;
    expect(wasMarriedPartner(person)).toBe(true);
    expect(relationshipFacts(person)).toEqual(expect.arrayContaining(["Separated 2 March 2019", "Divorce Finalized 20 November 2020"].map((s) => expect.stringContaining(s.split(" ")[0]!))));
    const facts = relationshipFacts(person).filter((f) => f.startsWith("Separated") || f.startsWith("Divorce Finalized"));
    expect(facts).toHaveLength(2);
    for (const f of facts) expect(f).not.toMatch(/(^|\s)[a-z]/); // Title Case in the source
    const entries = mergeEntries([], [person]);
    expect(entries.map((e) => [e.kind, e.date, e.title])).toEqual([["divorced", "2020-11-20", "Divorce From Robin Finalized"], ["separated", "2019-03-02", "Separated From Robin"]]);
    expect(KIND_LABEL.separated).toBe("Separated");
    expect(KIND_LABEL.divorced).toBe("Divorce Finalized");
    expect(KIND_GROUPS.find((g) => g.id === "endings")!.kinds).toContain("separated");
    // A record that carries the dates but does not meet the condition shows neither.
    for (const other of [{ ...person, married: false }, { ...person, married: null }, { ...person, kind: "match", status: "current" }] as Person[]) {
      expect(relationshipFacts(other).some((f) => f.startsWith("Separated") || f.startsWith("Divorce"))).toBe(false);
      expect(mergeEntries([], [other]).some((e) => e.kind === "separated" || e.kind === "divorced")).toBe(false);
    }
  });
});

describe("the alcohol or other substance use question", () => {
  it("is unanswered by default", () => {
    expect(saved({}).substance).toBeNull();
    expect(saved({ substance: "" }).substance).toBeNull();
  });

  it("saves each of the four answers, Prefer Not To Say included", () => {
    expect(SUBSTANCE_LABEL).toEqual({ yes: "Yes", no: "No", unsure: "Not Sure", "prefer-not": "Prefer Not To Say" });
    for (const answer of Object.keys(SUBSTANCE_LABEL)) expect(saved({ substance: answer }).substance).toBe(answer);
    expect(personFromForm(form({ substance: "sometimes" })).success).toBe(false);
  });

  it("is shown to the owner only when the answer is yes, and never in the shared list", () => {
    const person = (substance: string | null) => ({ id: "p_1", kind: "ex", name: "Robin", status: "past", substance, unfaithful: "them", abuse: "toward-me", onOff: true, metDate: "2011-02-03" }) as Person;
    expect(relationshipFacts(person("yes"))).toContain("Substance Use Caused Problems");
    for (const quiet of ["no", "unsure", "prefer-not", null]) expect(relationshipFacts(person(quiet)).join(" ")).not.toMatch(/substance/i);
    const shared = relationshipFacts(person("yes"), { shared: true });
    expect(shared.join(" ")).not.toMatch(/substance|unfaithful|abuse/i);
    expect(shared).toContain("On And Off");
    expect(shared.some((f) => f.startsWith("Met "))).toBe(true);
    // The owner's list still has all three.
    expect(relationshipFacts(person("yes")).join(" ")).toMatch(/Unfaithful: They Were.*Abuse: Toward Me.*Substance Use Caused Problems/);
  });

  it("is counted plainly for the owner, among the relationships answered yes or no", () => {
    const ex = (name: string, substance: "yes" | "no" | "unsure" | "prefer-not" | null) => ({ name, birthDate: "1986-01-01", substance });
    const line = (exes: ReturnType<typeof ex>[]) => plainFacts("1987-08-14", exes).find((l) => /substance/i.test(l));
    expect(line([ex("Robin", "yes"), ex("Sam", "no"), ex("Jo", "prefer-not"), ex("Kit", "unsure")])).toBe("Alcohol or other substance use caused problems in 1 of 2.");
    expect(line([ex("Robin", "no"), ex("Sam", "no")])).toBe("Alcohol or other substance use caused no problems in any of the 2 you answered for.");
    expect(line([ex("Robin", "yes"), ex("Sam", "prefer-not")])).toBeUndefined();
    expect(line([ex("Robin", null), ex("Sam", null)])).toBeUndefined();
  });
});

describe("what never reaches a shared report or an invitation", () => {
  const SECRETS = ["substance", "prefer-not", "separationDate", "divorceDate", "2019-03-02", "2020-11-20", "moonChoice", "unfaithful", "abuse", "PRIVATE NOTE"];
  const self = { id: "p_self", kind: "self", name: "Sam Example", birth: { date: "1990-06-15", time: "09:40", place: "Lakeside", lat: 41.9, lon: -87.6, tz: "America/Chicago" }, moonChoice: null } as Person;
  const person = {
    id: "p_them", kind: "ex", name: "Robin", status: "past", birth: { date: "1987-08-14", time: null, place: "Lakeside", lat: 41.9, lon: -87.6, tz: "America/Chicago" },
    married: true, separationDate: "2019-03-02", divorceDate: "2020-11-20", substance: "yes", unfaithful: "them", abuse: "toward-me", notes: "PRIVATE NOTE",
    moonChoice: { sign: 1, date: "1987-08-14", tz: "America/Chicago" },
  } as Person;

  it("the shared pair carries the two births and nothing the member reported", () => {
    const pair = sharedPair("Sam Example", self, person, { expiresAt: new Date("2030-01-01T00:00:00Z"), answeredAt: null });
    const json = JSON.stringify(pair);
    for (const secret of SECRETS) expect(json).not.toContain(secret);
    expect(Object.keys(pair).sort()).toEqual(["answered", "expiresAt", "invited", "inviter", "member", "metLat"]);
    expect(Object.keys(pair.invited)).toEqual(["birth"]);
    expect(Object.keys(pair.invited.birth).sort()).toEqual(["date", "lat", "lon", "place", "time", "tz"]);
    // The charts a guest's report is built from come from those births alone: the member's Moon choice is not applied.
    expect(chartsOf(pair).you.moon).toMatchObject({ source: "uncertain", sign: null });
  });

  it("the report and the invitation code never read a private answer", () => {
    const source = (file: string) => readFileSync(path.resolve(__dirname, "../..", file), "utf8");
    for (const file of ["components/report.tsx", "lib/server/invites.ts", "app/invite/[token]/page.tsx", "app/invite/invite-forms.tsx"])
      for (const field of ["substance", "unfaithful", "abuse", "separationDate", "divorceDate", "notes", "relationshipFacts"]) expect(source(file), `${file} mentions ${field}`).not.toMatch(new RegExp(`\\b${field}\\b`));
  });

  it("no score reads it either", () => {
    const source = readFileSync(path.resolve(__dirname, "../../lib/reading/scores.ts"), "utf8");
    expect(source).not.toMatch(/substance|PersonData|lib\/people/);
  });
});

describe("the Moon choice field of a birth form", () => {
  const birth = { date: "1987-08-14", time: null, tz: "America/Chicago" };
  const field = (moonSign?: string) => {
    const f = new FormData();
    if (moonSign !== undefined) f.set("moonSign", moonSign);
    return f;
  };

  it("is nothing by default, a sign, or I’m Not Sure", () => {
    expect(moonChoiceFromForm(field(), birth)).toBeNull();
    expect(moonChoiceFromForm(field(""), birth)).toBeNull();
    expect(moonChoiceFromForm(field("1"), birth)).toEqual({ sign: 1, date: "1987-08-14", tz: "America/Chicago" });
    expect(moonChoiceFromForm(field("11"), birth)).toEqual({ sign: 11, date: "1987-08-14", tz: "America/Chicago" });
    expect(moonChoiceFromForm(field("unsure"), birth)).toEqual({ sign: null, date: "1987-08-14", tz: "America/Chicago" });
    for (const bad of ["12", "-1", "1.5", "leo", "01"]) expect(moonChoiceFromForm(field(bad), birth)).toBeNull();
  });

  it("is kept apart from the recorded birth details", () => {
    const p = saved({ moonSign: "1" });
    expect(p.moonChoice).toEqual({ sign: 1, date: "1987-08-14", tz: "America/Chicago" });
    expect(Object.keys(p.birth).sort()).toEqual(["date", "lat", "lon", "place", "time", "tz"]);
    expect(p.birth.time).toBeNull();
  });

  it("is dropped when a birth time is given", () => {
    expect(moonChoiceFromForm(field("1"), { ...birth, time: "09:00" })).toBeNull();
    const f = form({ moonSign: "1", time: "09:00" });
    f.delete("timeUnknown");
    const r = personFromForm(f);
    expect(r.success && r.data.birth.time).toBe("09:00");
    expect(r.success && r.data.moonChoice).toBeNull();
  });

  it("follows the birth date it is saved with", () => {
    expect(saved({ moonSign: "1", date: "1990-04-01" }).moonChoice).toEqual({ sign: 1, date: "1990-04-01", tz: "America/Chicago" });
  });
});
