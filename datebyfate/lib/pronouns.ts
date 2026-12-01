/**
 * Gender and pronouns, chosen for each person on their profile and used to word every interpretation about them.
 * Where nothing was chosen (records saved before this was asked), "they" is used.
 */
export type Pronouns = "she" | "he" | "they";
export const PRONOUN_OPTIONS: { value: Pronouns; label: string }[] = [
  { value: "she", label: "Female (She/Her)" },
  { value: "he", label: "Male (He/Him)" },
  { value: "they", label: "Non-Binary (They/Them)" },
];
export interface PronounSet {
  subj: string; obj: string; poss: string; refl: string;
  /** Verb forms that agree with the subject: she is, he is, they are. */
  be: "is" | "are"; have: "has" | "have"; do: "does" | "do";
  /** Adds the third-person "s" for she and he: want → wants. */
  s: (base: string) => string;
}
const third = (base: string) => (/(s|x|z|ch|sh)$/.test(base) ? `${base}es` : /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ies` : `${base}s`);
export const isPronouns = (x: unknown): x is Pronouns => x === "she" || x === "he" || x === "they";
export function pronounSet(p?: Pronouns | null): PronounSet {
  if (p === "she") return { subj: "she", obj: "her", poss: "her", refl: "herself", be: "is", have: "has", do: "does", s: third };
  if (p === "he") return { subj: "he", obj: "him", poss: "his", refl: "himself", be: "is", have: "has", do: "does", s: third };
  return { subj: "they", obj: "them", poss: "their", refl: "themselves", be: "are", have: "have", do: "do", s: (b) => b };
}
/** The member's own pronouns are "you". */
export const YOU: PronounSet = { subj: "you", obj: "you", poss: "your", refl: "yourself", be: "are", have: "have", do: "do", s: (b) => b };
