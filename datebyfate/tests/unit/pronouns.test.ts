import { describe, expect, it } from "vitest";
import { PRONOUN_OPTIONS, pronounSet } from "@/lib/pronouns";
import { personFromForm } from "@/lib/people";

describe("gender and pronouns", () => {
  it("offers female, male and non-binary, with she, he and they", () => {
    expect(PRONOUN_OPTIONS.map((o) => [o.value, o.label])).toEqual([["she", "Female (She/Her)"], ["he", "Male (He/Him)"], ["they", "Non-Binary (They/Them)"]]);
  });
  it("agrees the verbs", () => {
    expect(pronounSet("she")).toMatchObject({ subj: "she", obj: "her", poss: "her", be: "is", have: "has" });
    expect(pronounSet("he").s("want")).toBe("wants");
    expect(pronounSet("they").s("want")).toBe("want");
    expect(pronounSet(null).subj).toBe("they");
  });
  it("is required when a person is saved, and kept when chosen", () => {
    const form = (pronouns?: string) => { const f = new FormData(); f.set("name", "Person B"); f.set("date", "1990-05-05"); f.set("time", "12:00"); f.set("place", "Boise, ID"); f.set("lat", "43.6"); f.set("lon", "-116.2"); f.set("tz", "America/Boise"); if (pronouns) f.set("pronouns", pronouns); return f; };
    expect(personFromForm(form()).success).toBe(false);
    const ok = personFromForm(form("she"));
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.pronouns).toBe("she");
    expect(personFromForm(form("other")).success).toBe(false);
  });
});
