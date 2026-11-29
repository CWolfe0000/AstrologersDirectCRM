import type { Chart, ExtraId } from "@/lib/astro/types";
import { extraAspect, extraLons, targetLon } from "@/lib/astro/wheel";
import { EXTRA_NAMES, POINT_NAMES, houseOf, ordinal, signIndex, signName, type AspectName } from "@/lib/astro/zodiac";
import { aspectsToPoint, weigh, type Reading } from "./context";
import type { Insight } from "./own";

/**
 * Chiron, Juno and the Vertex, read for love and partnership.
 *
 * Source and honesty: NO book in this project's sources covers these three points. The Forrests'
 * "Skymates" and Sue Tompkins' "Aspects in Astrology" do not read them. Everything in this file
 * is therefore DERIVED: it is written from the standard modern meaning of each point (Chiron as a
 * sensitive place that is also a place of skill; Juno as the terms on which a person commits;
 * the Vertex as a point of encounters that feel appointed) together with the meanings of the
 * signs and houses used elsewhere in the readings. The wording is original. All of it needs the
 * owner's editorial review, and every `Reading` below is in the reading library so that it can be
 * edited from the app.
 *
 * Editorial rules kept here:
 * - Chiron is written as a place a person is tender about and skilled around NOW. Nothing is said
 *   about a childhood or a past event, because the chart does not show one.
 * - Chiron is read by house only. Its sign is shared by everyone born within several years.
 * - No point is read alone. Each card is weighed by the aspects the point makes to the planets of
 *   the same chart (`aspectsToPoint` in context.ts: 3° for Chiron and Juno, 2° and conjunction or
 *   opposition only for the Vertex). A point with no such aspect says so.
 * - Expressions run from the most constructive to the hardest, and all of them are shown.
 */

/** Chiron by house, 1st house first. */
export const CHIRON_HOUSE: Reading[] = [
  {
    core: "With Chiron in your 1st house, the tender place is how you come across: being looked at, taking up room, making the first move. You are more aware than most people of the moment of meeting, and that awareness is also a skill. You see at a glance who feels out of place, and you know how to put them at ease.",
    expressions: [
      "You let a partner see you unprepared, and find that you are liked that way.",
      "You use your eye for unease to make someone new feel welcome within minutes.",
      "You manage the impression you make so carefully that a partner meets the manner and not the person.",
      "You hold back from showing interest because of how it might look, and the person you wanted never learns of it.",
    ],
  },
  {
    core: "With Chiron in your 2nd house, the tender place is worth: what you have, what you earn and what you bring to a partner. Questions of who pays, who gives more and whether you are enough touch you more than they touch most people. The skill that goes with it is an accurate sense of other people’s value, and you are good at making a partner feel theirs.",
    expressions: [
      "You accept a gift or a kindness without working out what you owe for it.",
      "You tell a partner plainly what you value and what you need to feel secure, money included.",
      "You give more than your share so that nobody can say you brought too little.",
      "You measure your place in a relationship by what you provide, and feel you have no place when you provide less.",
    ],
  },
  {
    core: "With Chiron in your 3rd house, the tender place is being heard: saying what you mean, being understood, being taken as intelligent. You notice every misreading and every careless word. The skill that goes with it is listening. You find the words other people cannot find for themselves, and partners talk to you more freely than they talk to anyone else.",
    expressions: [
      "You say the awkward thing in simple words and let it be imperfect.",
      "You listen until a partner has finished, and tell them back what they meant.",
      "You rehearse a difficult conversation for days and then let the moment pass.",
      "You hear a slight in a partner’s offhand remark and answer the slight, not the remark.",
    ],
  },
  {
    core: "With Chiron in your 4th house, the tender place is belonging: home, family, having somewhere that is yours. You feel the question of where you fit, and whether you may stay, more sharply than most people do. The skill that goes with it is making a home for others. People settle in your company, and a partner feels they have somewhere to come back to.",
    expressions: [
      "You build a home with a partner on your own terms and let yourself rest in it.",
      "You make a partner’s family and friends feel they belong at your table.",
      "You keep a bag half packed, in your mind at least, so that no home can be taken from you.",
      "You look after everyone under the roof and never ask who is looking after you.",
    ],
  },
  {
    core: "With Chiron in your 5th house, the tender place is being wanted for yourself: romance, play, being chosen with delight. Courtship, attention and anything you make and show feel more exposed for you than for most people. The skill that goes with it is encouragement. You draw out other people’s playfulness and talent, and you know how to make a partner feel like a pleasure to be with.",
    expressions: [
      "You flirt, play and make things in front of a partner without waiting to be sure of the applause.",
      "You delight in a partner openly and tell them exactly what you enjoy in them.",
      "You cheer on a partner’s pleasures and keep your own out of sight.",
      "You treat every lull in the romance as proof that you are no longer wanted.",
    ],
  },
  {
    core: "With Chiron in your 6th house, the tender place is being useful and getting ordinary things right: work, routines, the body and its health. Criticism of how you do things, and any sense of falling short in daily life, goes deeper with you than it looks. The skill that goes with it is practical care. You notice what someone needs before they ask, and you know how to help without making them feel small.",
    expressions: [
      "You let a partner help you with something you do badly, and accept the help.",
      "You show love through reliable daily acts and are glad when they are noticed.",
      "You hear advice about your habits or your health as a verdict on you.",
      "You work at being indispensable to a partner, and wear yourself out earning a place you already have.",
    ],
  },
  {
    core: "With Chiron in your 7th house, the tender place is partnership itself: being chosen, being met as an equal, staying. You come to one-to-one relationships more aware of what can go wrong than most people are. The skill that goes with it is understanding other people’s relationships. You see what two people are doing to each other, friends bring you their troubles, and you are often drawn to partners who are hurting or who have something to teach you.",
    expressions: [
      "You stay in the room as an equal when a relationship gets difficult, neither fixing nor fleeing.",
      "You bring your understanding of couples to your own partnership and act on what you see.",
      "You play the counsellor to a partner and keep your own needs out of the conversation.",
      "You choose people who need mending, and the mending becomes the whole relationship.",
    ],
  },
  {
    core: "With Chiron in your 8th house, the tender place is trust: intimacy, sex, shared money, and anything that can be lost. Letting someone all the way in costs you more than it seems to cost other people. The skill that goes with it is steadiness in a crisis. You can stay with someone in their worst hour, and partners tell you what they have told nobody.",
    expressions: [
      "You let a partner see what you are afraid of losing, and the closeness deepens.",
      "You stay calm and present when a partner is in trouble, and they do not forget it.",
      "You go deep into a partner’s private life while keeping your own under lock.",
      "You test a partner’s loyalty before trusting it, and the testing wears the trust away.",
    ],
  },
  {
    core: "With Chiron in your 9th house, the tender place is meaning: belief, education, knowing where life is going. Being told you are wrong, naive or uninformed stings more than you show, and so does a partner who believes differently. The skill that goes with it is helping other people find their own meaning. You ask the question that opens someone’s outlook, and you teach without preaching.",
    expressions: [
      "You hold your beliefs and a partner’s side by side and stay curious about the difference.",
      "You travel, study or explore with a partner and let it change what you think.",
      "You argue a point of principle with a partner long after the feeling behind it has been lost.",
      "You defer to a partner’s certainty and keep your own questions to yourself.",
    ],
  },
  {
    core: "With Chiron in your 10th house, the tender place is standing: achievement, reputation, being seen to succeed. Your work and your public role carry more feeling than most people would guess, and a partner’s view of your success matters a great deal to you. The skill that goes with it is guiding other people’s ambitions. You know what it costs to be visible, and you help a partner go after what they want.",
    expressions: [
      "You let a partner see the doubt behind your competence, and keep going with their support.",
      "You back a partner’s career wholeheartedly and take pride in it without envy.",
      "You put achievement ahead of the relationship because it feels safer to be respected than to be known.",
      "You measure yourself against a partner’s success, and their good news lands as a defeat.",
    ],
  },
  {
    core: "With Chiron in your 11th house, the tender place is belonging among people: friends, groups, being one of the company. You are quick to feel like the odd one out, in a partner’s circle above all. The skill that goes with it is friendship. You notice who is standing at the edge of the room, you bring people in, and you are a true friend to the person you love.",
    expressions: [
      "You join a partner’s friends as yourself and let them make up their own minds about you.",
      "You make friendship the base of your partnership and keep faith with it.",
      "You stay at the edge of every group a partner brings you into, having decided in advance that you are not wanted there.",
      "You fit yourself to a partner’s crowd and its opinions, and lose track of your own.",
    ],
  },
  {
    core: "With Chiron in your 12th house, the tender place is hidden: it shows when you are alone, tired or overwhelmed, and you often cannot name it. You take in other people’s pain easily and need more quiet than you admit. The skill that goes with it is compassion. You sense what is not being said, and a partner feels understood without having to explain.",
    expressions: [
      "You tell a partner what you need in order to recover, and take the time without apology.",
      "You offer a partner quiet company in a bad hour and ask nothing back.",
      "You disappear when you are hurting and leave a partner to guess at the reason.",
      "You carry a partner’s troubles as your own until you cannot tell whose sadness you are feeling.",
    ],
  },
];

/** Juno by sign, Aries first: what commitment means to a person, what they ask of a partner and what breaks faith for them. */
export const JUNO_SIGN: Reading[] = [
  {
    core: "With Juno in Aries, commitment has to leave you free to act. You want a partner with spirit who meets you head on, and you commit quickly and wholeheartedly once you have decided. What breaks faith for you is being managed or held back, and what you owe in return is room for a partner’s will as well as your own.",
    expressions: [
      "You and a partner each go after what you want and cheer the other on.",
      "You have the argument at once, in the open, and it clears the air.",
      "You decide matters that belong to both of you and call it leadership.",
      "You treat a partner’s request for consideration as a leash, and pull against it on principle.",
    ],
  },
  {
    core: "With Juno in Taurus, commitment means staying. You want a partner who is steady, physically present and as good as their word, and you give loyalty that does not waver with mood. Security, shared comforts and money handled fairly are part of the vow for you. What breaks faith is unreliability.",
    expressions: [
      "You build a life with a partner slowly and enjoy the building.",
      "You show your loyalty in touch, food, time and things done as promised.",
      "You hold to an arrangement because it is settled, well after it has stopped suiting either of you.",
      "You treat a partner as part of what you own, and resist every change they make.",
    ],
  },
  {
    core: "With Juno in Gemini, commitment has to keep talking. You want a partner who is curious, quick and interested in what you think, and you stay loyal to someone who keeps your mind awake. Variety, humour and news exchanged every day are part of the vow. What breaks faith is silence, or being shut out of a partner’s thoughts.",
    expressions: [
      "You and a partner talk about everything and are still not bored years on.",
      "You keep a partnership fresh with new subjects, plans and people.",
      "You keep one foot outside the commitment, with other options left open just in case.",
      "You say what keeps the peace today and something different tomorrow, and a partner cannot tell where you stand.",
    ],
  },
  {
    core: "With Juno in Cancer, commitment means making a family, even if it is a family of two. You want a partner who protects, remembers and comes home, and you give devoted care in return. A shared home and loyalty to each other’s kin are part of the vow. What breaks faith is coldness, or the sense that you come second to a partner’s outside life.",
    expressions: [
      "You and a partner make a home that both of you are glad to return to.",
      "You look after a partner in the ways they actually want, and let them look after you.",
      "You mother a partner and resent that the care does not come back in kind.",
      "You hold on by guilt and hurt silence when you fear a partner is drifting.",
    ],
  },
  {
    core: "With Juno in Leo, commitment means being proud of each other. You want a partner you can admire and who admires you openly, and you give warmth, generosity and fierce loyalty. Romance kept alive, and standing by each other in public, are part of the vow. What breaks faith is being ignored, mocked or passed over.",
    expressions: [
      "You celebrate a partner openly and enjoy their successes as much as your own.",
      "You keep courting the person you have committed to, with gestures and occasions.",
      "You need a partner’s admiration daily and sulk when it lapses.",
      "You compete with a partner for the centre of the room, and treat their good moment as a slight.",
    ],
  },
  {
    core: "With Juno in Virgo, commitment is shown in what is done. You want a partner who is competent, considerate and willing to work at things, and you give careful, practical devotion. Shared routines, health and a fair division of the chores are part of the vow. What breaks faith is carelessness: promises forgotten and effort not matched.",
    expressions: [
      "You and a partner improve your life together through small, steady adjustments.",
      "You notice what a partner needs and quietly see to it.",
      "You keep a running list of a partner’s shortcomings and read from it during arguments.",
      "You serve a partner past the point of fairness and then feel used.",
    ],
  },
  {
    core: "With Juno in Libra, commitment means a partnership of equals. You want a partner who is fair, courteous and willing to decide things jointly, and you give consideration and real cooperation. Being part of a pair matters a great deal to you. What breaks faith is unfairness: one person’s wishes counting for more than the other’s.",
    expressions: [
      "You and a partner reach decisions together, and both of you can live with them.",
      "You keep courtesy alive in a long relationship, in private as well as in company.",
      "You agree for the sake of harmony and keep your objection to yourself until it has soured.",
      "You keep an exact account of who gave way last, and call in the debt.",
    ],
  },
  {
    core: "With Juno in Scorpio, commitment is total. You want a partner who will go to the bottom of things with you, hide nothing and stay through the worst, and you give absolute loyalty. Sexual fidelity, shared resources and the truth told in full are part of the vow. What breaks faith is a secret, and you do not forget one.",
    expressions: [
      "You and a partner trust each other with everything, and the trust is earned on both sides.",
      "You stay through a crisis that would end a lighter bond, and come out closer.",
      "You watch a partner for signs of disloyalty and question them on what you find.",
      "You answer a betrayal, real or suspected, by withholding yourself or by getting even.",
    ],
  },
  {
    core: "With Juno in Sagittarius, commitment has to leave the horizon open. You want a partner who shares your beliefs or respects them, tells you the truth and likes to travel, in fact or in thought. You give honesty, good humour and faith in the future. What breaks faith is dishonesty, or a life together that has shrunk.",
    expressions: [
      "You and a partner keep exploring together, and the commitment is the adventure.",
      "You tell a partner the truth kindly and want the same from them.",
      "You promise more than you will deliver, in good faith, and move on to the next plan.",
      "You treat commitment as a fence and keep your freedom by never quite arriving.",
    ],
  },
  {
    core: "With Juno in Capricorn, commitment is a serious undertaking, made to last. You want a partner who is responsible, self-respecting and capable, and you give dependability, effort and loyalty over decades. Shared goals, standing in the world and duties honoured are part of the vow. What breaks faith is irresponsibility, or being made to look foolish.",
    expressions: [
      "You and a partner build something solid together, and it grows better with the years.",
      "You keep your word when it is inconvenient, and a partner knows they can count on it.",
      "You run the partnership like a business, and feeling is left off the agenda.",
      "You stay in a partnership of form for the sake of appearances, and withhold warmth as a penalty.",
    ],
  },
  {
    core: "With Juno in Aquarius, commitment has to be a friendship between two free people. You want a partner who is an individual, treats you as an equal and does not need to possess you, and you give loyalty of principle and plenty of room. An arrangement designed by the two of you, not inherited, is part of the vow. What breaks faith is possessiveness, or being told who to be.",
    expressions: [
      "You and a partner invent the terms that suit you both and keep to them.",
      "You stay friends with a partner through everything, and the friendship holds the rest together.",
      "You keep a cool distance and call it respect for a partner’s freedom.",
      "You break the rules of the partnership to prove that nobody owns you.",
    ],
  },
  {
    core: "With Juno in Pisces, commitment is devotion. You want a partner who is kind, imaginative and willing to share an inner life, and you give acceptance, forgiveness and sacrifice without counting. A sense that the bond means something beyond the two of you is part of the vow. What breaks faith is harshness, or an ideal shattered.",
    expressions: [
      "You and a partner share a tenderness and an understanding that need few words.",
      "You forgive a real fault and are forgiven in turn, and the bond is stronger for it.",
      "You give up so much for a partner that there is little of you left to be committed to.",
      "You stay loyal to the partner you imagined, and overlook what the real one is doing.",
    ],
  },
];

/** Juno by house, 1st house first: the part of life in which commitment is lived, and which a partnership has to honour. */
export const JUNO_HOUSE: Reading[] = [
  {
    core: "With Juno in your 1st house, commitment is part of who you are. You present yourself as a partner, people take you for one, and being in a committed relationship changes how you carry yourself. You need a partnership in which you stay recognisably yourself.",
    expressions: [
      "You bring your whole character into a partnership and are loved for it.",
      "You take the lead in committing and are clear about what you are offering.",
      "You shape your looks and manner to what a partner seems to want.",
      "You feel like half a person when unattached, and commit in order to fill the gap.",
    ],
  },
  {
    core: "With Juno in your 2nd house, commitment is tied to money, possessions and what you value. A partnership is real for you when resources are shared fairly and the two of you want the same things from life. You need a partner whose values you respect, and financial trust is part of fidelity for you.",
    expressions: [
      "You and a partner agree on what matters and put your money behind it together.",
      "You are generous within a partnership and can also receive.",
      "You judge a partner’s commitment by what they spend on you or contribute.",
      "You use money to hold a partner, or let money hold you.",
    ],
  },
  {
    core: "With Juno in your 3rd house, commitment is lived in conversation and in the ordinary traffic of the day. A partnership is real for you when you talk constantly, share errands and news, and can think aloud together. You need a partner who answers, and whose mind you enjoy.",
    expressions: [
      "You and a partner talk every day about everything, and never run out.",
      "You settle differences by discussing them early and in plain words.",
      "You talk about the relationship in place of living it.",
      "You take a partner’s silence for disloyalty and fill it with questions.",
    ],
  },
  {
    core: "With Juno in your 4th house, commitment means home. A partnership is real for you once there is a shared roof, a private life and a place in each other’s families. You need a partner who wants to put down roots with you, and the home is where your loyalty shows.",
    expressions: [
      "You and a partner make a home that shelters you both, and guard its privacy.",
      "You honour a partner’s family ties and are given the same in return.",
      "You make the household the whole of the partnership, and the two of you become its staff.",
      "You hold a partner to the customs of the home you came from, and treat them as the only right way.",
    ],
  },
  {
    core: "With Juno in your 5th house, commitment has to stay a romance. A partnership is real for you when there is still courtship, play and pleasure in it, and children or creative work may be central to the bond. You need a partner who keeps choosing you and says so.",
    expressions: [
      "You and a partner keep courting each other long after you have committed.",
      "You make things together, children or projects, and the making binds you.",
      "You lose interest in a commitment when it becomes ordinary.",
      "You look for the thrill of being courted outside the partnership.",
    ],
  },
  {
    core: "With Juno in your 6th house, commitment is lived in daily routine and in work. A partnership is real for you when you share the chores, look after each other’s health and are useful to each other. You may meet a partner through work or work alongside one, and reliability is your proof of love.",
    expressions: [
      "You and a partner run your days as a good team, and both of you feel the benefit.",
      "You care for a partner in illness and strain, and are cared for in turn.",
      "You let duties fill the time until the two of you are colleagues.",
      "You become the one who serves, and the partnership rests on your labour.",
    ],
  },
  {
    core: "With Juno in your 7th house, commitment is in its own house: the house of partnership. One-to-one relationship is central to your life, you take the agreement seriously in letter and in spirit, and you expect the same. You need an acknowledged, equal partner, and you are at your best in a pair.",
    expressions: [
      "You commit fully to one person and work at the partnership as an equal.",
      "You negotiate fairly and keep the agreements you make.",
      "You stay in a partnership for the sake of being partnered.",
      "You hold a partner to every clause of the bargain and prosecute each breach.",
    ],
  },
  {
    core: "With Juno in your 8th house, commitment means merging: sex, money, secrets and trust held in common. A partnership is real for you when nothing is held back and each of you has a stake in the other’s resources. You need a partner who can bear intensity, and fidelity matters to you in the fullest sense.",
    expressions: [
      "You and a partner trust each other with your bodies, your money and your fears.",
      "You go through a loss or a crisis together and come out bound more closely.",
      "You keep control of the shared money or the shared secrets as security against betrayal.",
      "You are consumed by a partner, or consume them, and neither of you can step back.",
    ],
  },
  {
    core: "With Juno in your 9th house, commitment is tied to belief and to a wider world. A partnership is real for you when you share a philosophy, travel or study together, and keep growing. You may commit to someone from another country, culture or faith, and you need a partner who enlarges your view.",
    expressions: [
      "You and a partner share a view of life and keep widening it together.",
      "You learn from the differences in each other’s background and are richer for them.",
      "You hold a partner to your beliefs and call their disagreement disloyalty.",
      "You are always about to leave for somewhere, and the commitment waits at home.",
    ],
  },
  {
    core: "With Juno in your 10th house, commitment is public. A partnership is real for you when it is acknowledged in the world, and your partner affects your career and standing as you affect theirs. You need a partner you are proud to be seen with, and you take the responsibilities of a partnership seriously.",
    expressions: [
      "You and a partner back each other’s ambitions and rise together.",
      "You honour your commitment in public and in private alike.",
      "You choose or keep a partner for what the match does for your position.",
      "You give your working life the loyalty that you promised to a person.",
    ],
  },
  {
    core: "With Juno in your 11th house, commitment grows out of friendship. A partnership is real for you when your partner is also your friend, shares your hopes and has a place among your people. You need a partner who supports your aims and whom your friends respect.",
    expressions: [
      "You and a partner are true friends, with shared hopes that you work toward.",
      "You bring a partner into your circle and gain theirs.",
      "You give friends and causes the time that the partnership needs.",
      "You keep a partner at a friend’s distance and avoid the closer claim.",
    ],
  },
  {
    core: "With Juno in your 12th house, commitment has a private, inward side that other people do not see. A partnership is real for you when it includes solitude shared, sacrifices made quietly and an understanding that needs no audience. You need a partner you can retreat with, and your loyalty often goes unspoken.",
    expressions: [
      "You and a partner share a quiet, private bond that restores you both.",
      "You give to a partner without display and without keeping count.",
      "You keep a commitment secret, or commit to someone who is not free to commit back.",
      "You sacrifice yourself for a partner and tell nobody, the partner included, what it costs.",
    ],
  },
];

/** The Vertex: one reading, whatever its sign or house. It is a point that speaks through what touches it. */
export const VERTEX: Reading = {
  core: "The Vertex is a calculated point in the western half of the chart, not a planet. Many astrologers read it as a place of encounters that feel appointed: meetings you did not arrange and that turn out to matter. On its own it says little. It speaks when a planet of yours sits on it or opposite it, and above all when another person’s planet lands on it.",
  expressions: [
    "You recognise a meeting that matters when it comes, and give it your attention.",
    "You look back on a chance encounter and see that a chapter of your life began there.",
    "You wait for a fated meeting to arrive and pass over the people already in front of you.",
    "You read every strong first impression as destiny, and commit before you know the person.",
  ],
};

const up = (w: string) => w[0]!.toUpperCase() + w.slice(1);

/**
 * The "Chiron, Juno And The Vertex" cards of a person's own reading. Chiron by house and the
 * Vertex need a birth time; Juno by sign is always there. Each is weighed by the aspects the point
 * makes in this chart.
 */
export function ownExtras(chart: Chart): Insight[] {
  const e = chart.extra;
  if (!e) return [];
  const h = chart.houses;
  const out: Insight[] = [];
  const card = (title: string, reading: Reading, point: ExtraId, where: string): Insight => {
    const w = weigh(reading, aspectsToPoint(chart, point));
    return { title, body: w.body, expressions: w.expressions, lean: w.lean, basis: `${where}; ${w.basis}`, glyph: { extra: point, sign: signIndex(e[point]!.lon) } };
  };
  const place = (point: ExtraId) => `${EXTRA_NAMES[point]} in ${signName(e[point]!.lon)}${h ? `, ${ordinal(houseOf(e[point]!.lon, h.cusps))} house` : ""}`;
  if (h) {
    const house = houseOf(e.chiron.lon, h.cusps);
    out.push(card(`Chiron In Your ${ordinal(house)} House`, CHIRON_HOUSE[house - 1]!, "chiron", place("chiron")));
  }
  out.push(card(`Juno In ${signName(e.juno.lon)}`, JUNO_SIGN[signIndex(e.juno.lon)]!, "juno", place("juno")));
  if (h) {
    const house = houseOf(e.juno.lon, h.cusps);
    out.push(card(`Juno In Your ${ordinal(house)} House`, JUNO_HOUSE[house - 1]!, "juno", place("juno")));
  }
  if (h && e.vertex) out.push(card(`The Vertex In ${signName(e.vertex.lon)}, Your ${ordinal(houseOf(e.vertex.lon, h.cusps))} House`, VERTEX, "vertex", place("vertex")));
  return out;
}

/* ---------- Between two charts ---------- */

export type ContactTarget = "sun" | "moon" | "venus" | "mars" | "asc";
export const CONTACT_TARGETS: ContactTarget[] = ["sun", "moon", "venus", "mars", "asc"];

/**
 * One person's Chiron, Juno or Vertex on the other's Sun, Moon, Venus, Mars or Ascendant.
 * Keys: "<point>-<target>". Chiron and Juno: [conjunction, trine or sextile; square or opposition].
 * The Vertex counts by conjunction only, so it has one text.
 *
 * {A}/{a} is the owner of the point and {B}/{b} the owner of the planet, as a possessive
 * ("Your"/"your" or "Sam’s"), exactly as in synastry.ts. Derived, like the rest of this file.
 */
export const EXTRA_CONTACTS: Record<string, [string, string] | [string]> = {
  "chiron-sun": [
    "{B} Sun shines straight onto the place where {a} Chiron is most tender, and in {b} company that place is easier to show. {A} Chiron in turn understands {b} character with unusual accuracy and little judgment.",
    "{B} ordinary confidence presses on {a} tender place without meaning to, and {a} Chiron can answer by correcting or advising. It needs {b} Sun to notice the effect, and {a} Chiron to say plainly what stings.",
  ],
  "chiron-moon": [
    "{B} Moon’s care reaches {a} tender place, and {a} Chiron knows how to be with {b} moods without trying to fix them. Comfort passes in both directions.",
    "{B} moods and needs land on {a} sorest place, and {a} Chiron’s reactions unsettle {b} sense of safety. Each can be hurt by something the other did not intend, so it has to be named early and gently.",
  ],
  "chiron-venus": [
    "{B} affection lands exactly where {a} Chiron is least sure of its welcome, and is taken in. {A} Chiron in return treats {b} way of loving with rare tact.",
    "{B} Venus’s affection, tastes or attention to other people touch {a} tender place, and {a} Chiron can pull back or turn teacher. The attraction is real. It needs reassurance given in plain words.",
  ],
  "chiron-mars": [
    "{B} Mars gives {a} Chiron nerve: in {b} company the tender place becomes something to act on, not something to guard. {A} Chiron shows {b} Mars where force helps and where it hurts.",
    "{B} Mars’s directness, anger or desire strikes {a} tender place, and {a} Chiron’s flinch or criticism provokes {b} Mars further. Slow the exchange down: neither is attacking on purpose.",
  ],
  "chiron-asc": [
    "{B} manner puts {a} Chiron at ease from the first meeting, and {a} Chiron sees past {b} style to the person. Each feels accepted on sight.",
    "Something in {b} manner touches {a} tender place each time you meet, and {a} Chiron’s sensitivity can make {b} side self-conscious. It is a matter of style more than of substance, and it eases once it is said.",
  ],
  "juno-sun": [
    "{B} Sun is the kind of person {a} Juno can picture committing to: {b} character matches what {a} Juno means by a partner. {B} Sun in turn feels chosen and backed.",
    "{B} Sun is drawn into {a} idea of commitment and does not fit it neatly. Expectations about loyalty, roles and who decides have to be spoken, or each quietly feels short-changed.",
  ],
  "juno-moon": [
    "{B} emotional needs and {a} idea of a committed partnership agree, so living together, or planning to, comes naturally. {B} Moon feels safe with {a} promises.",
    "What makes {b} Moon feel safe and what {a} Juno expects of a committed partner pull apart. Small matters of habit and home turn into questions of loyalty unless the expectations are said aloud.",
  ],
  "juno-venus": [
    "{B} way of loving is what {a} Juno wants to commit to, so affection and loyalty point the same way. This contact favours making things official.",
    "{B} Venus attracts {a} Juno and also unsettles it: {b} tastes, flirtation or need for pleasure test {a} sense of what is fair between partners. Jealousy is the risk, and clear agreements are the remedy.",
  ],
  "juno-mars": [
    "{B} drive and desire serve {a} idea of partnership: {b} Mars acts for the two of you, and {a} Juno gives that energy something to be loyal to.",
    "{B} Mars pushes against {a} terms for a partnership, and {a} Juno answers by holding {b} side to account. The arguments are about fairness and who gets their way. Settle the terms once, in a calm hour.",
  ],
  "juno-asc": [
    "{B} manner and presence fit {a} picture of a partner, so the two of you look and feel like a couple early. {B} side feels claimed, in the good sense.",
    "{B} style does not match the partner {a} Juno had in mind, and {b} side can feel measured against a standard. Say what the standard is, and whether it still matters.",
  ],
  "vertex-sun": ["{B} Sun falls on {a} Vertex, a point many astrologers read as a meeting that feels appointed. {B} character arrives in {a} life with a sense of occasion, and the meeting tends to be remembered as a turning point, whatever comes of it."],
  "vertex-moon": ["{B} Moon falls on {a} Vertex: the meeting is felt before it is understood. {B} feelings and care reach {a} side as if they had been expected, and the bond can feel familiar at once."],
  "vertex-venus": ["{B} Venus falls on {a} Vertex: an attraction that feels arranged by something outside the two of you. {B} affection marks a chapter in {a} life. It says that the meeting matters, not that it lasts."],
  "vertex-mars": ["{B} Mars falls on {a} Vertex: {b} desire or challenge arrives with force and changes the course of things for {a} side. The pull is strong and the start is sudden, so pace is the thing to watch."],
  "vertex-asc": ["{B} Ascendant falls on {a} Vertex: {b} arrival in person is the event. The first meeting is vivid for {a} side, and {b} manner is hard to forget."],
};

const WORD: Record<AspectName, string> = { conjunction: "conjunct", opposition: "opposite", square: "square", trine: "trine", sextile: "sextile" };
const FUSION = " As a conjunction this is the strongest form of the contact, and its harder side can show as well.";

/**
 * Chiron, Juno and the Vertex between two charts, closest first. Each of one person's points is
 * measured against the other's Sun, Moon, Venus, Mars and Ascendant: Chiron and Juno by the five
 * major aspects within 3°, the Vertex by conjunction within 2°. Both directions are read.
 * `you` is the member, `name` the other person's name.
 */
export function extraContacts(you: Chart, them: Chart, name: string): Insight[] {
  const found: (Insight & { orb: number })[] = [];
  const side = (owner: Chart, other: Chart, ownerIsYou: boolean) => {
    const A = ownerIsYou ? "Your" : `${name}’s`, a = ownerIsYou ? "your" : `${name}’s`;
    const B = ownerIsYou ? `${name}’s` : "Your", b = ownerIsYou ? `${name}’s` : "your";
    const fill = (t: string) => t.replaceAll("{A}", A).replaceAll("{a}", a).replaceAll("{B}", B).replaceAll("{b}", b);
    for (const [point, lon] of extraLons(owner))
      for (const target of CONTACT_TARGETS) {
        const tlon = targetLon(other, target);
        if (tlon === undefined) continue;
        const asp = extraAspect(point, lon, tlon);
        // Between two charts the Vertex is read by conjunction alone.
        if (!asp || (point === "vertex" && asp.name !== "conjunction")) continue;
        const texts = EXTRA_CONTACTS[`${point}-${target}`]!;
        const challenging = asp.name === "square" || asp.name === "opposition";
        const body = fill(texts[challenging && texts.length > 1 ? 1 : 0]!) + (asp.name === "conjunction" && point !== "vertex" ? FUSION : "");
        found.push({
          // In the order of the couple report's titles: their point, the aspect, your point.
          title: ownerIsYou ? `${name}’s ${POINT_NAMES[target]} ${up(WORD[asp.name])} Your ${EXTRA_NAMES[point]}` : `${name}’s ${EXTRA_NAMES[point]} ${up(WORD[asp.name])} Your ${POINT_NAMES[target]}`,
          body,
          basis: `${asp.name}, ${asp.orb.toFixed(1)}° from exact`,
          glyph: ownerIsYou ? { planet: target, second: point, aspect: asp.name } : { extra: point, second: target, aspect: asp.name },
          orb: asp.orb,
        });
      }
  };
  side(you, them, true);
  side(them, you, false);
  return found.sort((p, q) => p.orb - q.orb).map(({ title, body, basis, glyph }) => ({ title, body, basis, glyph }));
}
