/**
 * The reading library for a contact between two charts: the owner's draft write-ups, one per planet pair and aspect.
 * `priority` is the engine's internal grade for ranking evidence (never shown to a member); `text` is the source copy.
 * Generated from the owner's document; edit the copy there and regenerate, or edit here and bump COMPAT_VERSION.
 */
export type WriteupAspect = "conjunction" | "trine" | "sextile" | "opposition" | "square";
export const ASPECT_WRITEUPS: Record<string, Record<WriteupAspect, { priority: number; text: string }>> = {
 "sun-sun": {
  "conjunction": {
   "priority": 8,
   "text": "Shared priorities make it easier to feel recognized and to choose a direction together."
  },
  "trine": {
   "priority": 6,
   "text": "The two identities support each other without much translation."
  },
  "sextile": {
   "priority": 4,
   "text": "Common interests give each person room to take the lead."
  },
  "opposition": {
   "priority": 2,
   "text": "Opposite approaches can clarify what each person overlooks if neither has to win."
  },
  "square": {
   "priority": -5,
   "text": "Different ideas of what matters can turn ordinary decisions into contests."
  }
 },
 "sun-moon": {
  "conjunction": {
   "priority": 8,
   "text": "The Sun person's way of being feels familiar to the Moon person's emotional instincts."
  },
  "trine": {
   "priority": 7,
   "text": "The Sun person's confidence and the Moon person's care tend to reinforce each other."
  },
  "sextile": {
   "priority": 5,
   "text": "There are natural openings to connect what one wants with what the other needs."
  },
  "opposition": {
   "priority": 2,
   "text": "Each supplies something the other may seek, with a risk that needs and plans become polarized."
  },
  "square": {
   "priority": -5,
   "text": "The Sun person's choices can repeatedly collide with what helps the Moon person feel secure."
  }
 },
 "sun-axis": {
  "conjunction": {
   "priority": 7,
   "text": "The Sun person's presence is easy for the Ascendant person to recognize and respond to."
  },
  "trine": {
   "priority": 5,
   "text": "The way each shows up gives the other room to be themselves."
  },
  "sextile": {
   "priority": 4,
   "text": "First impressions can turn into practical encouragement."
  },
  "opposition": {
   "priority": 8,
   "text": "On the Descendant, the Sun person may strongly resemble what the angle owner seeks in a partner."
  },
  "square": {
   "priority": -4,
   "text": "The Sun person's self-expression can clash with the angle owner's habitual approach."
  }
 },
 "moon-moon": {
  "conjunction": {
   "priority": 8,
   "text": "Moods and everyday needs feel familiar, which can make reassurance easier to give."
  },
  "trine": {
   "priority": 7,
   "text": "Each tends to recognize what settles the other and can offer it without much prompting."
  },
  "sextile": {
   "priority": 5,
   "text": "Shared routines help both feel cared for when they make time for them."
  },
  "opposition": {
   "priority": 2,
   "text": "Different comfort strategies can complement each other if both have room."
  },
  "square": {
   "priority": -6,
   "text": "What feels soothing to one can feel intrusive or insufficient to the other."
  }
 },
 "moon-venus": {
  "conjunction": {
   "priority": 7,
   "text": "The Venus person's affection can meet the Moon person's need to feel cared for."
  },
  "trine": {
   "priority": 6,
   "text": "The Venus person tends to offer warmth in a form the Moon person can receive easily."
  },
  "sextile": {
   "priority": 5,
   "text": "Simple gestures can build emotional closeness over time."
  },
  "opposition": {
   "priority": 1,
   "text": "There can be affection on both sides even when each prefers a different form of reassurance."
  },
  "square": {
   "priority": 1,
   "text": "The wish to care is present, but one may offer affection in a form the other needs help recognizing."
  }
 },
 "moon-uranus": {
  "conjunction": {
   "priority": -2,
   "text": "Fresh energy can enliven the bond while making the Moon person unsure what to expect."
  },
  "trine": {
   "priority": 3,
   "text": "The Uranus person can make change feel freeing while the Moon person keeps a sense of connection."
  },
  "sextile": {
   "priority": 2,
   "text": "Small changes to routines can create space without disturbing emotional steadiness."
  },
  "opposition": {
   "priority": -5,
   "text": "One person may seek distance just when the other is looking for reassurance."
  },
  "square": {
   "priority": -5,
   "text": "Unexpected changes can make it hard for the Moon person to relax into a rhythm."
  }
 },
 "moon-neptune": {
  "conjunction": {
   "priority": 2,
   "text": "The Moon person can feel deeply sensed, with a risk that impressions substitute for clear answers."
  },
  "trine": {
   "priority": 4,
   "text": "The two may respond to each other's feelings with unusual gentleness."
  },
  "sextile": {
   "priority": 2,
   "text": "Creative or quiet time together can make feelings easier to notice and name."
  },
  "opposition": {
   "priority": -5,
   "text": "The Moon person may be drawn to the Neptune person's signals while struggling to tell what they mean."
  },
  "square": {
   "priority": -5,
   "text": "Ambiguous signals can lead the Moon person to fill gaps with wishes or fears."
  }
 },
 "moon-pluto": {
  "conjunction": {
   "priority": -2,
   "text": "Emotional closeness can deepen quickly, and the Moon person may feel exposed by that intensity."
  },
  "trine": {
   "priority": 4,
   "text": "The Pluto person's willingness to face difficult feelings can help the Moon person trust what they share."
  },
  "sextile": {
   "priority": 3,
   "text": "The pair can build intimacy by making room for honest, private conversations."
  },
  "opposition": {
   "priority": -5,
   "text": "A strong pull can coexist with a struggle over who decides how much to reveal."
  },
  "square": {
   "priority": -5,
   "text": "The Moon person may feel pressed to explain emotions before they are ready."
  }
 },
 "moon-jupiter": {
  "conjunction": {
   "priority": 5,
   "text": "The Jupiter person's encouragement can make the Moon person feel accepted and less alone."
  },
  "trine": {
   "priority": 5,
   "text": "Goodwill makes it easier to regain perspective after a hard moment."
  },
  "sextile": {
   "priority": 3,
   "text": "Shared humor and everyday generosity can steadily build trust."
  },
  "opposition": {
   "priority": 1,
   "text": "Enthusiasm can lift the mood even when it occasionally asks for more than one can give."
  },
  "square": {
   "priority": -2,
   "text": "Reassurance may miss the mark if optimism rushes past the Moon person's immediate concern."
  }
 },
 "moon-axis": {
  "conjunction": {
   "priority": 7,
   "text": "The Moon person's feelings and mannerisms can be easy for the Ascendant person to read."
  },
  "trine": {
   "priority": 5,
   "text": "The Moon person's habits tend to fit the angle owner's everyday rhythm."
  },
  "sextile": {
   "priority": 4,
   "text": "Regular time together gives emotional familiarity a place to grow."
  },
  "opposition": {
   "priority": 8,
   "text": "On the Descendant, the Moon person can immediately feel like someone with whom partnership comes naturally."
  },
  "square": {
   "priority": -4,
   "text": "The Moon's way of seeking comfort can clash with the angle owner's spontaneous reactions."
  }
 },
 "venus-venus": {
  "conjunction": {
   "priority": 7,
   "text": "Similar tastes and gestures can make affection easy to recognize."
  },
  "trine": {
   "priority": 6,
   "text": "Each tends to appreciate the way the other expresses enjoyment and care."
  },
  "sextile": {
   "priority": 5,
   "text": "Finding shared pleasures gives affection a dependable place to develop."
  },
  "opposition": {
   "priority": 2,
   "text": "Each can introduce the other to a style of affection they would otherwise miss."
  },
  "square": {
   "priority": -4,
   "text": "One may give exactly what they would want, while the other values a different gesture."
  }
 },
 "venus-sun": {
  "conjunction": {
   "priority": 7,
   "text": "Venus's admiration can help the Sun person feel appreciated for who they are."
  },
  "trine": {
   "priority": 6,
   "text": "Warmth and affirmation tend to come easily, including in ordinary moments."
  },
  "sextile": {
   "priority": 4,
   "text": "Shared enjoyable activities give appreciation a natural outlet."
  },
  "opposition": {
   "priority": 1,
   "text": "The bond can be affectionate while requiring real compromises about tastes and priorities."
  },
  "square": {
   "priority": -3,
   "text": "The Sun person can feel asked to perform a version of themselves that Venus will approve of."
  }
 },
 "venus-mercury": {
  "conjunction": {
   "priority": 5,
   "text": "Words, humor, and thoughtful details can become a primary way of showing affection."
  },
  "trine": {
   "priority": 4,
   "text": "The Mercury person can often put into words what Venus appreciates."
  },
  "sextile": {
   "priority": 3,
   "text": "Small remarks or messages can make care feel concrete."
  },
  "opposition": {
   "priority": -2,
   "text": "One may want to discuss what the other hoped would simply be felt."
  },
  "square": {
   "priority": -3,
   "text": "A remark intended as affection may come across as criticism or analysis."
  }
 },
 "venus-jupiter": {
  "conjunction": {
   "priority": 6,
   "text": "The partners can express fondness through generosity, pleasure, and shared enthusiasm."
  },
  "trine": {
   "priority": 5,
   "text": "Each tends to make room for what the other enjoys."
  },
  "sextile": {
   "priority": 4,
   "text": "Giving and accepting small pleasures can deepen affection without pressure."
  },
  "opposition": {
   "priority": 2,
   "text": "Enjoyment stays a strength if both can set limits on excess."
  },
  "square": {
   "priority": 1,
   "text": "The pleasure is real, though gestures can get bigger than either person can sustain."
  }
 },
 "venus-neptune": {
  "conjunction": {
   "priority": 4,
   "text": "The connection can feel tender or inspired, especially when affection is backed by clear actions."
  },
  "trine": {
   "priority": 4,
   "text": "The pair may share a sensitivity to beauty and a gentle way of expressing care."
  },
  "sextile": {
   "priority": 3,
   "text": "Creative gestures can make affection especially personal."
  },
  "opposition": {
   "priority": -4,
   "text": "A hoped-for image of the relationship can compete with what each person actually offers."
  },
  "square": {
   "priority": -5,
   "text": "Affection may become hard to read when people leave expectations or promises vague."
  }
 },
 "venus-axis": {
  "conjunction": {
   "priority": 6,
   "text": "The Venus person may be drawn to how the Ascendant person carries themselves, making affection easy to signal."
  },
  "trine": {
   "priority": 4,
   "text": "Venus's style of appreciation tends to suit the angle owner's natural manner."
  },
  "sextile": {
   "priority": 3,
   "text": "Warm first impressions can turn into affection through ordinary social time."
  },
  "opposition": {
   "priority": 7,
   "text": "On the Descendant, Venus may express qualities the angle owner readily recognizes as attractive in a partner."
  },
  "square": {
   "priority": -2,
   "text": "Attraction can be present while each person's social style makes affection harder to read."
  }
 },
 "mercury-mercury": {
  "conjunction": {
   "priority": 7,
   "text": "Their minds move in similar ways, so it may take few words to get the point."
  },
  "trine": {
   "priority": 7,
   "text": "Conversation can stay easy even when the ideas themselves are complex."
  },
  "sextile": {
   "priority": 5,
   "text": "Curiosity and regular check-ins can help the pair think clearly together."
  },
  "opposition": {
   "priority": -3,
   "text": "Each sees a side of an issue the other may miss, but the conversation can become an either-or debate."
  },
  "square": {
   "priority": -5,
   "text": "Differences in inference or pacing can create misunderstandings even when the two agree on the facts."
  }
 },
 "mercury-moon": {
  "conjunction": {
   "priority": 6,
   "text": "Mercury can give words to the Moon person's feelings and make them easier to share."
  },
  "trine": {
   "priority": 6,
   "text": "The Moon person may feel listened to without having to justify the feeling first."
  },
  "sextile": {
   "priority": 4,
   "text": "Simple questions create openings to talk about needs before they build up."
  },
  "opposition": {
   "priority": -3,
   "text": "One may reach for an explanation when the other first needs acknowledgment."
  },
  "square": {
   "priority": -5,
   "text": "The Moon person can hear analysis as dismissal, while Mercury may feel unable to get a clear answer."
  }
 },
 "mercury-sun": {
  "conjunction": {
   "priority": 5,
   "text": "Mercury's ideas can animate the Sun person's goals and give the pair a lot to talk about."
  },
  "trine": {
   "priority": 5,
   "text": "Conversation often leaves the Sun person feeling encouraged and understood."
  },
  "sextile": {
   "priority": 3,
   "text": "Speaking about plans gives both people room to develop them together."
  },
  "opposition": {
   "priority": -2,
   "text": "The Sun person may experience a difference of opinion as a challenge to their judgment."
  },
  "square": {
   "priority": -4,
   "text": "Mercury can feel unheard when the Sun takes a disagreement personally."
  }
 },
 "mercury-mars": {
  "conjunction": {
   "priority": 5,
   "text": "Mars energizes Mercury's thinking and makes exchanges lively, with a risk of rushing or interruption."
  },
  "trine": {
   "priority": 4,
   "text": "They can build ideas quickly and turn discussion into action."
  },
  "sextile": {
   "priority": 3,
   "text": "Short, candid conversations can help get stuck decisions moving."
  },
  "opposition": {
   "priority": -3,
   "text": "Debate can turn into a contest over who gets the last word."
  },
  "square": {
   "priority": -4,
   "text": "Mars may push for an answer before Mercury has finished thinking, making tone a recurrent issue."
  }
 },
 "mercury-jupiter": {
  "conjunction": {
   "priority": 5,
   "text": "Jupiter can expand Mercury's curiosity and give conversations a larger frame."
  },
  "trine": {
   "priority": 5,
   "text": "The pair tends to build on each other's ideas rather than closing them down."
  },
  "sextile": {
   "priority": 3,
   "text": "Sharing resources or learning together can keep conversation fresh."
  },
  "opposition": {
   "priority": 1,
   "text": "Differences in scale can help with perspective if both details and the big picture get heard."
  },
  "square": {
   "priority": -2,
   "text": "Confidence in the big idea can crowd out the details or the other person's objections."
  }
 },
 "mercury-saturn": {
  "conjunction": {
   "priority": -2,
   "text": "Saturn's precision can help a conversation become concrete, but Mercury may start editing every thought before speaking."
  },
  "trine": {
   "priority": 4,
   "text": "The pair can turn ideas into agreements and follow up on what they said."
  },
  "sextile": {
   "priority": 3,
   "text": "Simple structures for talking things through can make discussions more productive."
  },
  "opposition": {
   "priority": -4,
   "text": "Mercury may feel graded when Saturn intends to be careful or realistic."
  },
  "square": {
   "priority": -5,
   "text": "Repeated corrections can make Mercury reluctant to bring up unfinished thoughts."
  }
 },
 "mercury-uranus": {
  "conjunction": {
   "priority": 4,
   "text": "Conversations can generate unexpected ideas quickly, with a tendency to jump topics."
  },
  "trine": {
   "priority": 5,
   "text": "Each can make it easier for the other to question assumptions without losing the thread."
  },
  "sextile": {
   "priority": 3,
   "text": "Occasional changes of perspective can keep familiar discussions from going stale."
  },
  "opposition": {
   "priority": 1,
   "text": "The contrast can make discussion stimulating if each can finish a thought."
  },
  "square": {
   "priority": -3,
   "text": "Abrupt shifts or interruptions can make it hard to settle one issue before moving to the next."
  }
 },
 "mercury-neptune": {
  "conjunction": {
   "priority": 2,
   "text": "The two can communicate imaginatively, while implied meanings may need to be checked aloud."
  },
  "trine": {
   "priority": 3,
   "text": "Metaphor, stories, and quiet cues can convey things ordinary discussion misses."
  },
  "sextile": {
   "priority": 2,
   "text": "Creative collaboration gives ideas and impressions a shared form."
  },
  "opposition": {
   "priority": -4,
   "text": "One person may hear the hoped-for meaning rather than the words that were actually spoken."
  },
  "square": {
   "priority": -5,
   "text": "Unstated assumptions can become disagreements even when both people think they were clear."
  }
 },
 "mercury-pluto": {
  "conjunction": {
   "priority": 2,
   "text": "The pair can go quickly to the heart of a subject, though a question may feel more probing than intended."
  },
  "trine": {
   "priority": 4,
   "text": "Deep discussions are possible without pressing for disclosure before the other is ready."
  },
  "sextile": {
   "priority": 3,
   "text": "Patient questions can help both name issues they usually leave untouched."
  },
  "opposition": {
   "priority": -4,
   "text": "Talking can polarize into pressing for answers and defending the right to privacy."
  },
  "square": {
   "priority": -5,
   "text": "Intensity may make a disagreement feel like a contest over whose account is allowed to stand."
  }
 },
 "venus-mars": {
  "conjunction": {
   "priority": 8,
   "text": "One person's style of affection readily meets the other's pursuit, creating a direct spark."
  },
  "trine": {
   "priority": 7,
   "text": "Desire and affection usually run at a pace both can respond to comfortably."
  },
  "sextile": {
   "priority": 5,
   "text": "Flirtation and shared activity can help attraction develop naturally."
  },
  "opposition": {
   "priority": 4,
   "text": "Opposing styles can make the attraction vivid while leaving each with different expectations about who initiates."
  },
  "square": {
   "priority": 3,
   "text": "The friction can create spark, even when timing, pace, or the expression of desire need negotiation."
  }
 },
 "venus-uranus": {
  "conjunction": {
   "priority": 4,
   "text": "The attraction can feel immediate and refreshing, with room needed for spontaneity."
  },
  "trine": {
   "priority": 4,
   "text": "Surprise and individuality can keep desire lively without constantly unsettling the bond."
  },
  "sextile": {
   "priority": 3,
   "text": "Trying new things together can give attraction room to grow."
  },
  "opposition": {
   "priority": 2,
   "text": "There can be a strong spark alongside different appetites for closeness and independence."
  },
  "square": {
   "priority": 1,
   "text": "Excitement may come in bursts, especially when one expects consistency and the other wants freedom."
  }
 },
 "sun-mars": {
  "conjunction": {
   "priority": 4,
   "text": "Mars can energize the Sun person and create lively attraction or competitive momentum."
  },
  "trine": {
   "priority": 5,
   "text": "They tend to enjoy doing things together and can spur each other on."
  },
  "sextile": {
   "priority": 3,
   "text": "Joint projects and physical activity give the attraction a practical outlet."
  },
  "opposition": {
   "priority": 2,
   "text": "The push and pull can be compelling, though each may want to set the pace."
  },
  "square": {
   "priority": -3,
   "text": "Drive can turn into irritation when each treats initiative as something they must defend."
  }
 },
 "moon-mars": {
  "conjunction": {
   "priority": -1,
   "text": "Mars can stir an immediate response in the Moon person, whose need for softness may be easy to miss."
  },
  "trine": {
   "priority": 4,
   "text": "Energy and responsiveness can work together when both notice the other's timing."
  },
  "sextile": {
   "priority": 3,
   "text": "Play and small acts of initiative can help attraction feel comfortable."
  },
  "opposition": {
   "priority": -3,
   "text": "Physical momentum may pull against the Moon person's need to settle first."
  },
  "square": {
   "priority": -4,
   "text": "The Mars person's direct approach can feel abrupt when the Moon person needs room to respond."
  }
 },
 "mars-mars": {
  "conjunction": {
   "priority": -2,
   "text": "A similar pace can create immediate momentum and competition over who leads."
  },
  "trine": {
   "priority": 5,
   "text": "They tend to have a workable shared rhythm for effort, play, and pursuit."
  },
  "sextile": {
   "priority": 3,
   "text": "Shared activities can help the pair coordinate their energy."
  },
  "opposition": {
   "priority": -3,
   "text": "Opposite styles can feel sexually compelling but make initiative or pacing harder to share."
  },
  "square": {
   "priority": -5,
   "text": "The two may repeatedly push against each other when both want to determine the next move."
  }
 },
 "mars-axis": {
  "conjunction": {
   "priority": 5,
   "text": "Mars can stir immediate physical interest through how the Ascendant person moves and responds."
  },
  "trine": {
   "priority": 3,
   "text": "Mars's initiative tends to feel energizing in the angle owner's company."
  },
  "sextile": {
   "priority": 2,
   "text": "Activity together can bring attraction into focus."
  },
  "opposition": {
   "priority": 5,
   "text": "On the Descendant, Mars can feel compelling as a partner, with pace and assertiveness worth discussing."
  },
  "square": {
   "priority": -2,
   "text": "Mars's directness can put pressure on how the Ascendant person naturally approaches contact."
  }
 },
 "venus-pluto": {
  "conjunction": {
   "priority": 3,
   "text": "Affection can feel unusually absorbing, with a need for room to keep one's own preferences."
  },
  "trine": {
   "priority": 4,
   "text": "The partners can explore depth and desire while respecting each other's pace."
  },
  "sextile": {
   "priority": 2,
   "text": "Trust can grow through small experiences of honest attraction."
  },
  "opposition": {
   "priority": 2,
   "text": "Desire can be strong even when each person wants a different degree of involvement."
  },
  "square": {
   "priority": -2,
   "text": "The pull may be intense while expectations about access, attention, or privacy become difficult to negotiate."
  }
 },
 "mars-pluto": {
  "conjunction": {
   "priority": 2,
   "text": "The pair can spark considerable drive and desire, and it helps when both have a say over the pace."
  },
  "trine": {
   "priority": 4,
   "text": "Shared intensity can fuel sustained effort and attraction without a constant struggle over direction."
  },
  "sextile": {
   "priority": 2,
   "text": "Focused activity can give the charge somewhere constructive to go."
  },
  "opposition": {
   "priority": -2,
   "text": "Initiative may become a push and pull over who sets the terms."
  },
  "square": {
   "priority": -4,
   "text": "Sexual or competitive energy can become hard to enjoy when one feels pressed or overruled."
  }
 },
 "saturn-moon": {
  "conjunction": {
   "priority": 2,
   "text": "The Saturn person may provide dependability while making the Moon person work harder to ask for comfort."
  },
  "trine": {
   "priority": 6,
   "text": "Reliability can help the Moon person trust that care will be there over time."
  },
  "sextile": {
   "priority": 4,
   "text": "Steady small gestures can create a sense that both will follow through."
  },
  "opposition": {
   "priority": 0,
   "text": "Saturn can provide continuity, yet the Moon person may sometimes feel evaluated. Independent reassurance to that Moon can make the stability more usable."
  },
  "square": {
   "priority": -3,
   "text": "The need for predictability can collide with emotional needs when Saturn responds to vulnerability mainly with rules."
  }
 },
 "saturn-sun": {
  "conjunction": {
   "priority": 3,
   "text": "The Sun person's aims can gain structure, with a risk of feeling that approval has to be earned."
  },
  "trine": {
   "priority": 6,
   "text": "Saturn's follow-through can help the Sun person build what matters to them."
  },
  "sextile": {
   "priority": 4,
   "text": "Concrete planning can turn shared intentions into durable commitments."
  },
  "opposition": {
   "priority": -2,
   "text": "A sense of duty can hold the pair's attention while leaving the Sun person feeling opposed or assessed."
  },
  "square": {
   "priority": -4,
   "text": "Repeated resistance or correction can make shared commitments feel harder to sustain."
  }
 },
 "saturn-venus": {
  "conjunction": {
   "priority": 3,
   "text": "Affection can gain continuity when Saturn keeps showing up and Venus still feels appreciated."
  },
  "trine": {
   "priority": 6,
   "text": "Commitment can reinforce affection through consistent attention and practical support."
  },
  "sextile": {
   "priority": 4,
   "text": "Small, repeatable promises can give affection a secure rhythm."
  },
  "opposition": {
   "priority": -3,
   "text": "A strong commitment theme can coexist with affection that sometimes feels withheld."
  },
  "square": {
   "priority": -4,
   "text": "Expressions of affection may feel conditional when standards and timing are hard to agree on."
  }
 },
 "saturn-axis": {
  "conjunction": {
   "priority": 3,
   "text": "Saturn can take the bond seriously while the angle owner feels responsibility more immediately."
  },
  "trine": {
   "priority": 5,
   "text": "Reliability can fit the angle owner's expectations of how partnership is built."
  },
  "sextile": {
   "priority": 3,
   "text": "Practical agreements can make it easier to keep showing up over time."
  },
  "opposition": {
   "priority": 5,
   "text": "On the Descendant, Saturn can add weight and a sense of obligation to the partnership."
  },
  "square": {
   "priority": -4,
   "text": "The angle owner may feel their way of entering relationships repeatedly meets resistance or conditions."
  }
 },
 "saturn-ruler7": {
  "conjunction": {
   "priority": 3,
   "text": "Saturn can give form to what the ruler owner seeks in partnership, along with additional obligations."
  },
  "trine": {
   "priority": 5,
   "text": "The ruler owner's partnership goals can find a steady practical ally."
  },
  "sextile": {
   "priority": 3,
   "text": "Shared planning can help the relationship move from intention to action."
  },
  "opposition": {
   "priority": -2,
   "text": "Partnership needs and the Saturn person's expectations can pull in opposite directions."
  },
  "square": {
   "priority": -4,
   "text": "Different expectations of duty can make commitment feel more like a negotiation than a source of support."
  }
 },
 "axis-axis": {
  "conjunction": {
   "priority": 4,
   "text": "Life rhythms and first reactions can feel familiar, though both may bring the same blind spots."
  },
  "trine": {
   "priority": 5,
   "text": "The pair's natural ways of moving through daily life tend to fit."
  },
  "sextile": {
   "priority": 3,
   "text": "Small shared routines can make it easier to spend time together."
  },
  "opposition": {
   "priority": 3,
   "text": "Opposite approaches may complement each other if each respects the other's pace."
  },
  "square": {
   "priority": -4,
   "text": "Ordinary choices about how to start things or use time can repeatedly put them at odds."
  }
 }
};
