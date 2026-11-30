import { formatDate } from "./format";
import { ABUSE_LABEL, UNFAITHFUL_LABEL, type PersonData, type PersonKind, statusOf } from "./people";

/**
 * The short facts about a relationship shown as chips on a person's page: the dates and the answers
 * the member gave on the partner form. Pure, so the same list can be built wherever it is needed.
 *
 * With `shared: true` the list is safe to show to someone other than the member: the private,
 * user-reported answers (unfaithfulness, abuse, alcohol or other substance use) are left out. The
 * member's free-text note is never part of this list. Nothing here feeds a score.
 */
export type FactsPerson = { kind: PersonKind } & Omit<PersonData, "name" | "birth">;

/** Whether the separation and divorce dates apply: a past partner the member was married to. */
export const wasMarriedPartner = (p: Pick<FactsPerson, "kind" | "status" | "married">) => statusOf(p) === "past" && p.married === true;

export function relationshipFacts(person: FactsPerson, { shared = false }: { shared?: boolean } = {}): string[] {
  const divorced = wasMarriedPartner(person);
  return [
    person.metDate && `Met ${formatDate(person.metDate)}`,
    person.startDate && `Began ${formatDate(person.startDate)}`,
    person.endDate && `Ended ${formatDate(person.endDate)}`,
    person.ending && `Ended By ${person.ending === "me" ? "You" : person.ending === "them" ? "Them" : "Both Of You"}`,
    person.livedTogether && (person.movedInDate ? `Moved In ${formatDate(person.movedInDate)}` : "Lived Together"),
    person.married && (person.marriedDate ? `Married ${formatDate(person.marriedDate)}` : "Married"),
    divorced && person.separationDate && `Separated ${formatDate(person.separationDate)}`,
    divorced && person.divorceDate && `Divorce Finalized ${formatDate(person.divorceDate)}`,
    person.onOff && "On And Off",
    !shared && person.unfaithful && person.unfaithful !== "no" && person.unfaithful !== "unsure" && `Unfaithful: ${UNFAITHFUL_LABEL[person.unfaithful]}`,
    !shared && person.abuse && person.abuse !== "no" && person.abuse !== "unsure" && `Abuse: ${ABUSE_LABEL[person.abuse].replace(/^Yes, /, "")}`,
    !shared && person.substance === "yes" && "Substance Use Caused Problems",
    person.children && "Children Together",
    person.stayedFriends === true ? "Stayed Friends" : person.stayedFriends === false ? "Not In Touch As Friends" : null,
    person.met && `First Met In ${person.met.place}`,
  ].filter((x): x is string => !!x);
}
