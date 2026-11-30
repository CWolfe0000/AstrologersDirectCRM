/**
 * The words for timing: transits and progressions.
 *
 * The method follows Steven Forrest, "The Changing Sky". A slow planet sets a theme that lasts
 * months or years, and it can go two ways: as a teacher, with a task, or as a trickster, with a
 * trap. What matters most is which planet meets which point in your chart; the kind of aspect
 * only says how it arrives. Nothing here predicts an event: each period is a question, and the
 * outcome is a choice. Progressions (a day after birth for each year of life) are the chart's
 * own unfolding. The wording is our own.
 */

/** A slow planet in transit: its name for the period, the task ({F} = what it touches) and the trap. */
export const TRANSIT: Record<string, { name: string; theme: string; task: string; trap: string }> = {
  jupiter: {
    name: "An Opening",
    theme: "Jupiter offers a chance to stop settling for less. It is an audition more than a gift: see the better possibility, and reach for it while it is there.",
    task: "Jupiter offers a chance to stop settling for less in {F}. It is an audition more than a gift: see the better possibility, and reach for it while it is there.",
    trap: "Overconfidence: assuming it will take care of itself, or being taken in by something too good to be true.",
  },
  saturn: {
    name: "A Reality Check",
    theme: "Saturn asks you to see things as they really are, and to act on what you see. Ask what you have outgrown, make a realistic plan, and keep to it without waiting for applause.",
    task: "Saturn asks you to see {F} as it really is, and to act on what you see. Ask what you have outgrown here, make a realistic plan, and keep to it without waiting for applause.",
    trap: "Deciding you cannot win, and going rigid or giving up. The wall is high but it is not wide.",
  },
  uranus: {
    name: "A Call To Be Yourself",
    theme: "Uranus asks what in your life is truly yours, and what you took on to keep other people comfortable. An old way of doing things has burned out and has to be reinvented.",
    task: "Uranus asks what in {F} is truly yours, and what you took on to keep other people comfortable. An old way of doing this has burned out, and you are asked to reinvent it.",
    trap: "Staying with the familiar because it is practical, until the change arrives in a clumsier form than it needed to.",
  },
  neptune: {
    name: "A Time To Listen",
    theme: "Neptune softens what it touches and asks you to be still. Something that matters has drifted out of your everyday life. This is a time to reflect more than to act.",
    task: "Neptune softens {F} and asks you to be still. Something that matters has drifted out of your everyday life. This is a time to reflect more than to act.",
    trap: "Glamour and escape: idealising a person or a wish that has never been tested. Before acting on a wonderful idea, wait three days and look again.",
  },
  pluto: {
    name: "An Old Wound Surfaces",
    theme: "Pluto brings up what once hurt you, so that it can heal. You may feel pulled to replay an old drama. Feeling the pull and choosing a different ending is the work.",
    task: "Pluto brings up what once hurt you in {F}, so that it can heal. You may feel pulled to replay an old drama. Feeling the pull and choosing a different ending is the work.",
    trap: "Re-enacting it: leaving before you are left, trying to control, or giving up in cynicism.",
  },
};

/** What each slow planet brings to each point of your chart: one line, so a period can be told from the next. */
export const TRANSIT_LINE: Record<string, Record<string, string>> = {
  jupiter: {
    sun: "Look at where you have been underestimating yourself.",
    moon: "Ask what would make you feel more at home, and then ask for it.",
    venus: "Ask for more in love, and say yes to invitations.",
    mars: "Go after something you have been holding back from.",
    axis: "New people come in, or life with the person you have gets wider.",
    ruler: "An opening comes through a partner, or toward one.",
    ruler5: "An opening comes through romance, play or something you do for the joy of it.",
  },
  saturn: {
    sun: "You see what you have outgrown in how you think of yourself.",
    moon: "You find out what you really need in order to feel safe, as opposed to what you are used to.",
    venus: "An honest look at where you stand in love: commit, or stop pretending.",
    mars: "You decide whether what you want is worth the effort, and find the patience to do it properly.",
    axis: "A relationship gets defined: made real, or shown to be finished.",
    ruler: "A partner, or the question of one, asks for a grown-up answer.",
    ruler5: "You decide what you want from romance, and whether you are willing to put real effort into it.",
  },
  uranus: {
    sun: "The parts of your life that are not really yours start to chafe.",
    moon: "Your need for emotional room becomes impossible to ignore.",
    venus: "What you thought you wanted in love changes, sometimes suddenly.",
    mars: "You want to act for yourself and stop asking permission.",
    axis: "How you present yourself, or the shape of a partnership, has to be reinvented.",
    ruler: "The kind of partner you want, or the terms you want them on, is changing.",
    ruler5: "What delights you, and how you flirt and play, is changing.",
  },
  neptune: {
    sun: "Your sense of direction softens, and what once drove you matters less.",
    moon: "You are more sensitive than usual and need more quiet.",
    venus: "Longing rises, and it is easy to fall for an ideal. Check what you see against what is there.",
    mars: "Your drive ebbs, and you want what you do to mean something.",
    axis: "It is hard to see a partner, or yourself with them, clearly.",
    ruler: "Your picture of a partner blurs.",
    ruler5: "Romance takes on a dreamy tone, and it is easy to fill in what you hope for.",
  },
  pluto: {
    sun: "An old question about who you are and what your life is for comes back.",
    moon: "Feelings you had put away surface and want dealing with.",
    venus: "Old hurts in love resurface, with a pull to repeat them.",
    mars: "Anger or desire you have buried comes up with force.",
    axis: "A relationship, or the way you meet the world, changes at the root.",
    ruler: "Power and trust with a partner come into question.",
    ruler5: "The pull of attraction runs deeper, and the way you pursue pleasure and romance shows its patterns.",
  },
};

/**
 * What the slow planets bring to each point of your chart by trine or sextile. Jupiter reads as it
 * does by any aspect (`TRANSIT_LINE`); for Saturn, Uranus, Neptune and Pluto the line says what an
 * easy contact makes possible, so that a trine is not read as a squeeze. The aspect still only
 * says how it arrives (`ARRIVES`): an easy contact asks to be used.
 */
export const TRANSIT_EASY_LINE: Record<string, Record<string, string>> = {
  saturn: {
    sun: "You can see yourself plainly and commit to a direction, and steady effort adds up.",
    moon: "You can say what you need in order to feel safe and ask for it, and being dependable comes easily.",
    venus: "A relationship can be made more solid now: say what you want from it and keep your word.",
    mars: "You can put effort into what you want and pace it well, so that it lasts.",
    axis: "You can give a partnership, or the question of one, clear terms, and a good one steadies.",
    ruler: "A partner, or the question of one, gets a grown-up answer, and it can come without a fight.",
    ruler5: "You can give romance and play real time and attention, and what you build there holds.",
  },
  uranus: {
    sun: "You can step into a more individual version of yourself, and it fits without upheaval.",
    moon: "You can ask for the emotional room you need, and the people close to you can take it in.",
    venus: "What you want in love can change in a way that feels like relief, and trying something new goes well.",
    mars: "You can act for yourself and try a new approach, and you have the nerve to follow it up.",
    axis: "How you present yourself, or the shape of a partnership, can be freshened without breaking it.",
    ruler: "You can change the terms with a partner, or look for a different kind of partner, and it comes as an opening.",
    ruler5: "A new way to flirt, play or be romantic opens up, and it is worth trying.",
  },
  neptune: {
    sun: "You can let your sense of purpose soften and take in something larger than your own plans.",
    moon: "A gentler, more intuitive tone comes into your emotional life. Rest in it, and check what you sense against what is said.",
    venus: "Tenderness and imagination come easily, and love can feel close to sacred. Keep what you see tied to what is actually there.",
    mars: "You can act from feeling and from meaning rather than from force, and give of yourself without being drained.",
    axis: "You can see a partner, or yourself with one, with more compassion, and a partnership can deepen quietly.",
    ruler: "Your picture of a partner softens in a good way, and there is room for them as they are.",
    ruler5: "Romance has a dreamlike, creative tone, and play and art can carry it. Enjoy it, and look again before you decide what it means.",
  },
  pluto: {
    sun: "You can look straight at what your life is for and take on a deeper sense of your own power, without a crisis to force it.",
    moon: "You can feel what you had put away without being flooded by it, and what comes up can be worked with.",
    venus: "Closeness can go deeper, and you can be honest about what you want and what you fear in love.",
    mars: "Desire and anger carry more force, and you can use it on purpose, in the service of what you want.",
    axis: "A relationship, or the way you meet the world, can change at the root with steadiness instead of shock.",
    ruler: "Trust and power with a partner can be talked about openly, and the relationship can be stronger for it.",
    ruler5: "The pull of attraction runs deeper, and you can follow it with your eyes open.",
  },
};

/** What each point of a chart stands for, as the object of a transit. */
export const FUNCTION: Record<string, string> = {
  sun: "your sense of who you are",
  moon: "what you need to feel at home",
  venus: "how you love and form bonds",
  mars: "your will, courage and desire",
  axis: "how you meet the world and who you choose as a partner",
  ruler: "the planet that stands for your partners",
  ruler5: "the planet that stands for your romances and your play",
  "c-sun": "what this relationship is for",
  "c-moon": "the emotional life of this relationship",
  "c-venus": "the affection between you",
  "c-asc": "how the two of you meet the world",
  "c-mc": "where this relationship is heading",
};

/** How it arrives. The aspect does not make a period good or bad. */
export const ARRIVES: Record<number, string> = {
  0: "By conjunction: the two fuse.",
  60: "By sextile: an opening that stays shut unless you move toward it.",
  90: "By square: through friction and effort.",
  120: "By trine: it flows, so act on it and do not coast.",
  180: "By opposition: through another person or outside circumstances.",
};

/** A slow planet moving through the three houses of love. {P} is the planet. */
export const HOUSE_TRANSIT: Record<number, { title: string; body: string; trap: string }> = {
  5: {
    title: "Through Your House Of Romance",
    body: "{P} is moving through your 5th house: self-expression, play and falling in love. New friends or lovers tend to turn up, light-hearted and a little unsure of themselves. Their real job is to help you drop the past and show yourself without self-consciousness.",
    trap: "Drama for its own sake, and excess.",
  },
  7: {
    title: "Through Your House Of Partnership",
    body: "{P} is moving through your 7th house: you have gone as far as you can alone. New partners appear and existing relationships are looked at afresh. The task is to see the other person clearly, not as an answer to your need, and to keep hold of yourself.",
    trap: "Depending on another person so much that you lose yourself.",
  },
  8: {
    title: "Through Your House Of Intimacy",
    body: "{P} is moving through your 8th house: what you have kept out of sight comes up, often as moodiness. Bonds are deepened and tested, and the ones that hold become part of you. Honesty is what helps.",
    trap: "Resisting and denying it until it turns into low spirits.",
  },
};

/** The progressed Moon by house: where your heart is for two or three years. */
export const PROGRESSED_MOON_HOUSE = [
  "A new cycle of about 28 years begins. Follow your instincts and try out a new way of being; do not let an outgrown past hold you. What you start now shapes decades.",
  "Can you follow through? Doubt and the feeling of being an impostor are normal here. Build your resources: money, skills, and people who back you.",
  "Confidence returns with curiosity. Talk, study, travel and make connections.",
  "Withdraw and take stock. Home, family and your roots have your attention. Cut back what is not essential.",
  "Express what you found. Play, create and recover your joy. Playmates and lovers belong to this chapter.",
  "Head down and get on with it. Skills, responsibility and humility: the quiet before partnership.",
  "Often a dramatic chapter. You bring a changed self to your closest relationships, which have to be renewed to fit who you have become. Say who you are now. New people arrive carrying something you need to hear.",
  "What you have avoided in yourself comes up. You want solitude, and you also want deep closeness. Meet that need, and remember that half the answer has to be your own.",
  "Stretch. Break your routines, travel, study. Boredom is the enemy.",
  "Your place in the world is being redefined: a new role, or a public statement about your life, which can include a commitment or the end of one.",
  "Harvest. Take the recognition, widen your circle, and choose among many openings.",
  "Let go. Something that once fed you now binds you. An ending, and a private new beginning.",
];

/** The progressed Moon by sign: the mood, and what you are learning. */
export const PROGRESSED_MOON_SIGN = [
  "You are learning courage. Stand your ground and go after what is yours, and aim your anger with care.",
  "You are learning peace. Slow down, look after your body, and let things come together.",
  "You are learning flexibility. Follow your curiosity and gather impressions without a plan.",
  "Your heart needs attention. Seek quiet and security, and turn the outside noise down.",
  "You are learning to be seen. Celebrate, play and express yourself, with a sense of humour about your ego.",
  "You notice your faults. Pick one and work on it instead of attacking yourself. Skills and preparation.",
  "The friendly Moon. You meet people and compare notes, and relationships and your effect on others have your attention.",
  "The most intense mood of the twelve. A hunger for closeness that is hard to satisfy, and things you had not faced come to the surface. Keep your perspective.",
  "Relief. You want adventure and something new, and you break routines of feeling.",
  "Time to get serious. You want to accomplish something and be respected. Guard against shutting yourself away, and talk about what you feel.",
  "You break the rules. You take your individuality back from other people’s expectations. Small tremors are better than one earthquake.",
  "A dreamy, loosening mood, with weak judgment about what is real. Reflect, and leave the commitments for later.",
];

/** Progressed Venus, your evolving relationships, meeting a point in your birth chart. Two or three years each. */
export const PROGRESSED_VENUS: Record<string, string> = {
  sun: "You are sending out a signal, and you draw in the people you have real business with: lovers, partners, friends and rivals. Meetings can feel fated. Watch for falling for an image, or agreeing so completely that nothing is exchanged.",
  moon: "A deep wish to form, or renew, a lasting bond of the family kind. Commitments are common. You need ordinary closeness with people who know you well.",
  mercury: "You are learning to talk with people and to listen. The way you speak is what builds or blocks closeness now.",
  venus: "You feel attractive and your circle grows. The risk is charm without substance: romances that leave you wondering what they were about. Let people see you plainly.",
  mars: "Desire and tenderness are trying to work together. You want strong, direct feeling. Tensions that have simmered in a relationship can come out: clear the air, and root out the comfortable bargains that kill passion.",
  jupiter: "Why have you been settling for so little? Ask for what you want and take a chance. Be wary of what looks too good to be true.",
  saturn: "Your way of loving is taking on commitment and maturity. You face the sober reality of a promise, or see that one cannot work. Whatever patterns you settle into now, you carry forward.",
  uranus: "You have paid too much in freedom for stability and approval. You need room to be yourself with the people you love. Ask for it, and be ready to bargain.",
  neptune: "A longing for a deeper, almost sacred closeness. You can mistake that hunger for the need for someone new, and you can miss the ordinary human being in a new love.",
  pluto: "Time to look at the hurt, untrusting part of yourself. You are ready to love more honestly, and first you have to feel the old injuries. What you do not look at, you act out.",
  asc: "One of the most dramatic. You meet people who change things, very often in love. You have reached a point only another person can help you past, so openness is everything.",
};

/** Other progressed planets meeting your natal Venus or Moon (The Changing Sky, chs. 8 and 10). */
export const PROGRESSED_OTHER: Record<string, { title: string; body: string }> = {
  "sun-venus": { title: "A Time Of Meetings", body: "Your evolving identity meets your Venus. Meetings that feel fated are likely, and you need the help of one or two people you feel equal to. Take social risks. The people involved are either brand new or old ties renewed." },
  "sun-moon": { title: "Decisions Of The Heart", body: "Your evolving identity meets your Moon. Questions of the heart come up: where to live, whether to be in this relationship, a milestone with a partner. Trust your instinct." },
  "mars-venus": { title: "Stirring The Pot", body: "Your evolving courage meets your Venus. You want more direct, wholehearted contact with the people who matter, and the polite habits that keep the peace start to chafe. Go for real renewal, and do not use more force than you need." },
  "asc-venus": { title: "Ready To Meet Someone", body: "Your evolving way of meeting the world reaches your Venus. This is among the strongest signs of meeting people who matter to you, and you come across as warmer and more attractive. It still depends on you taking the first step." },
  "mars-moon": { title: "Under Pressure", body: "Your evolving courage meets your Moon. You are edgy and carrying a load that needs releasing. Decide for yourself what gives, before something gives for you." },
};

/** Turning points every life shares, by age. */
export const LIFE_CYCLE: Record<string, { title: string; body: string }> = {
  "saturn-0": { title: "Your Saturn Return", body: "Saturn returns to where it was when you were born, about every 29 years. It marks the step from one stage of life to the next and is a time of commitment, in love as elsewhere: a bargain between what you dreamed and what is real. Everything else this year is read in its light." },
  "uranus-180": { title: "Your Uranus Opposition", body: "Uranus stands opposite its place at your birth, around the age of 42. It is the most telling of the mid-life turning points: you ask whether your life is really yours. A relationship that belongs only to your younger self comes under strain, and one that is yours gets room to change." },
  "neptune-90": { title: "Your Neptune Square", body: "Neptune squares its place at your birth, around 41. It is a question of faith and meaning that runs into the Uranus opposition. What you believed love was for is up for review." },
  "jupiter-0": { title: "Your Jupiter Return", body: "Jupiter returns to its place at your birth, every 12 years. It is a chance offered, and a short one. Ask where you have been settling for too little." },
};

/** Fast planets as triggers: they do not make a theme, they set a slow one off on a particular day. */
export const TRIGGER: Record<string, string> = {
  mars: "A day for the difficult conversation and for acting. If you hold it in, it comes out sideways.",
  venus: "A day when help comes through another person. Be open to it, and rest.",
  sun: "A day when this is in the spotlight, for you and for others.",
  mercury: "A day when new information arrives, or the right words do.",
};
