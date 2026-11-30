import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-chrome";

export const metadata: Metadata = { title: "How It Works", description: "What DateByFate calculates, where the words come from, how the scores and romance windows are worked out, and how the pattern across your partners is checked against chance." };

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-10 text-2xl font-semibold">{children}</h2>;
const P = ({ children }: { children: React.ReactNode }) => <p className="mt-3 text-ink-2">{children}</p>;

export default function Method() {
  return (
    <>
      <SiteHeader />
      <main className="container max-w-3xl py-14">
        <p className="eyebrow">How It Works</p>
        <h1 className="mt-2 text-4xl font-semibold sm:text-5xl">What DateByFate Does, Exactly</h1>
        <P>Every reading is produced by fixed rules from a calculated chart. The same birth details always give the same reading, and each paragraph names the chart factor it comes from.</P>

        <H>The Charts</H>
        <P>Planet positions come from the Swiss Ephemeris, the standard used by professional astrology software. We use the tropical zodiac, Placidus houses and the traditional sign rulers. A birthplace gives us the time zone and its history, so daylight saving time is handled for you.</P>
        <P>If a birth time is unknown we calculate for noon, leave out the rising sign and houses, and leave out anything that depends on the Moon’s exact position, which moves about 13° a day.</P>

        <H>Your Own Pattern</H>
        <P>Your reading starts with your Sun, Moon, rising sign, Venus and Mars in love, and with every planet in your 4th to 8th houses, the houses of intimacy. These follow Steven and Jodie Forrest’s <em>Skymates</em>. It then reads the close aspects your Sun, Moon, Venus and Mars make to each other and to Jupiter, Saturn, Uranus, Neptune and Pluto, which are your recurring dynamics. The readings of your Descendant sign and of the ruler of your 7th house are our own. The wording throughout is our own.</P>
        <P>Your rising sign is read through its ruler: where that planet is and the aspects it makes. The lunar nodes are read by sign and by house, as what you fall back on in love and what love asks you to grow into. The method is the Forrests’; the individual node readings are derived from it and are not taken from a book.</P>

        <H>Several Expressions, Weighed By Aspect</H>
        <P>No placement is read alone, and none is watered down. Each reading has a core, which says what the placement is and needs, and three or four expressions: forms the same placement takes in real lives, from the most constructive to the hardest. All of them are shown.</P>
        <P>The aspects that planet actually makes in the chart then say which way it leans. Each aspect is weighted by how close it is to exact, by the nature of the other planet (Saturn, Pluto, Mars, Uranus and Neptune press harder; Jupiter and Venus support more), and by that planet’s standing: whether it rules the chart or the Sun sign, or sits within 8° of an angle. A conjunction of the Sun with Venus or Jupiter always counts as support. The weights are our own.</P>

        <P>Each planet’s essential dignity is weighed with its aspects. We use the traditional scheme for the Sun through Saturn: a planet works well in the sign it rules and in the sign of its exaltation, and against the grain in the signs of its detriment and fall. Uranus, Neptune and Pluto have no dignity in that scheme and are given none. A dignity counts about as much as one aspect of middling closeness, so a planet in its fall with only a wide sextile still leans toward the harder end, and a close aspect from a heavy planet outweighs the sign. The numbers are our own, and each reading names the dignity it used.</P>

        <H>The Short Version</H>
        <P>Every chart and every pair opens with a synthesis: the three to six factors that run it, ranked, and a few paragraphs that connect them. For one person the candidates are the chart ruler, any planet within 8° of an angle, the closest aspects among the Sun, Moon, Venus and Mars and from the outer planets to them, a stellium, a marked imbalance of the elements, and the ruler of the 7th house. For a pair they are the links between your Suns, Moons and rising signs, the closest contacts either way, the elements, the highest and lowest score, and the difficult aspect in either chart that the other person sets off most closely. The ranking rules and the connecting sentences are our own.</P>

        <H>The Elements</H>
        <P>The element readings follow the approach Stephen Arroyo set out in <em>Astrology, Psychology, and the Four Elements</em>. Each element is a kind of energy a person is attuned to. Your balance counts the Sun most, then the Moon, rising sign and Mars, then Venus and Mercury, then Jupiter and Saturn, with extra weight for the planets that rule your rising sign and your Sun sign. Uranus, Neptune and Pluto describe a generation and are not counted. Two people are compared first by each one’s Sun and Moon against the other’s Sun and Moon, which matters most for lasting love, then by Venus and Mars, then planet by planet. The same element is the closest harmony, fire with air and earth with water come next, and other mixes take energy, though friction can be productive. The wording throughout is our own.</P>

        <H>The Aspects</H>
        <P>Aspects are read in the way Sue Tompkins sets out in <em>Aspects in Astrology</em>: first by the two planets involved, then by the kind of aspect. A conjunction is unity, the strongest contact. An opposition is a polarity, often lived out through the other person. A square is a challenge that pushes for action. A trine is ease, and a sextile is an opportunity that takes a little effort. Within one chart we use her working orbs: 8° for the conjunction, opposition, square and trine and 4° for the sextile, with 2° more when the Sun or Moon is involved. Each aspect is marked close or wide, because the close ones are central and the wide ones only confirm. This applies to each person’s own chart: yours, and the chart of each person you add. Each kind of aspect normally joins signs of particular elements, so when one falls across a sign boundary and the elements are different, the reading says so. The wording throughout is our own.</P>
        <P>The aspects of Mercury to the other planets are read as dynamics too: how you talk, listen and think with a partner. These are written from the standard meanings of the planets, not from a particular book. Quincunxes (150°), semi-squares (45°) and sesquiquadrates (135°) are listed in the tables and drawn on the wheels as dotted lines, with orbs of 3° and 2°. They are shown for reference and do not feed the weighing or the scores.</P>
        <P>T-squares, grand trines, grand crosses and yods are detected and drawn on the wheel as shapes, each with a short reading of our own.</P>

        <H>Chiron, Juno And The Vertex</H>
        <P>Chiron and Juno are calculated for every chart, and the Vertex when the birth time is known. Chiron is read by house, Juno by sign and by house, with orbs of 3° for Chiron and Juno and 2° for the Vertex. Between two charts we read their contacts to the other person’s Sun, Moon, Venus, Mars and rising sign. None of the books this site follows covers these three points: every one of these readings is our own and is marked as derived.</P>

        <H>The Pattern Across Your Partners</H>
        <P>Each partner is reduced to a list of signatures: the signs of their Sun, Moon, Venus and Mars, the houses of your chart their planets fall in, and every aspect between their planets and yours. There are several hundred possible signatures.</P>
        <P>A signature that turns up in at least half of your partners is a candidate. Then comes the check. We build a comparison group of 500 random birth dates from the same years your partners were born, and measure how often each signature appears in that group against your chart. Using the same years matters: slow planets stay in one place for a long time, so everyone of a similar age shares those contacts with you, and they are not a pattern.</P>
        <P>A repeat is shown only if it would happen by coincidence less than one time in ten for that signature. We then draw 300 random groups of the same size as yours from the comparison group and count how many repeats they show. That number is on the page next to yours. With two partners the two numbers are usually close, and the page says so. The picture gets sharper with each partner you add.</P>

        <H>Two Charts Together</H>
        <P>The contacts between two charts follow Steven and Jodie Forrest’s <em>Skymates</em>. Every contact runs both ways. The planets say what is at stake and the aspect sets the tone: sextiles and trines flow, squares and oppositions challenge, and a conjunction is a fusion, the strongest of all. No contact is good or bad in itself. They are listed with the Sun, Moon and rising sign first, then Venus and Mars, using orbs of 7° and 5° for the sextile. We also show where each person’s Sun, Moon, rising sign, Venus and Mars fall in the other’s houses. Each house is read with several expressions. The readings for the 4th, 8th and 12th houses draw on Stephen Arroyo’s account of the water houses in <em>Astrology, Karma and Transformation</em>; the other nine use the standard meaning of the house with the Forrests’ themes. Contacts with the lunar nodes are left out, as the Forrests do not read them this way. A stellium, three or more personal planets in one sign, is read as Diane Eddington describes in <em>Star Synastry</em>: where it lands in the other person’s chart, and whether they have a planet in the same sign. The wording is our own.</P>

        <P>Each contact is given twice over, in its best case and in its most challenging case, whatever the aspect: an easy aspect has a way of going wrong and a hard one has something it produces when it is worked with. The contact is then weighed by the natal condition of both planets, meaning each one’s essential dignity and the aspects it receives in its own chart. A Moon in its detriment that is squared by its own Pluto brings that strain into every contact it makes, and the card says so and says from whose side the challenging case is likelier. The rising sign has no dignity, so it is weighed through its ruler.</P>

        <H>Compatibility Scores</H>
        <P>Stephen Arroyo compares two charts planet by planet through the elements and describes levels of harmony. He gives no numbers. The scores are built on his comparison and add the aspects your planets actually make to each other; the numbers and the weights are our own.</P>
        <P>There are six areas, each from 0 to 100: Core Harmony (Sun and Moon), Emotional Compatibility (the Moon), Love Language (Venus), Intellectual Compatibility (Mercury), Physical Compatibility (Mars and Venus, where any aspect between them counts as a charge) and Staying Power (one person’s Saturn in aspect to the other’s Sun, Moon, Venus or rising sign). Each card lists every link it was built from. The overall score is a weighted average with Core Harmony counting most.</P>
        <P>The values are set so that two charts picked at random score about 57 overall, and eight pairs in ten fall between 49 and 66. A score says where a pair is in tune and where the work is. It is not a verdict on a person or on what will happen.</P>

        <H>The Relationship’s Own Chart</H>
        <P>The composite chart follows Steven and Jodie Forrest’s <em>Skymates, Volume Two</em>. Each planet is the midpoint of your two planets, and the houses are cast from the midpoint of your two Midheavens for the place you first met, which needs both birth times. We read its lunar nodes, its Sun, Moon and rising sign, its Venus, Mars and Saturn, and the other planets by house. No placement is a verdict on the relationship. Two further readings follow Robert Hand’s <em>Planets in Composite</em>: a house that holds four or more planets, and the aspects to the composite Sun and Moon. If you do not give a place of first meeting, we use the average of your two birth latitudes. The wording throughout is our own.</P>

        <H>Triggers</H>
        <P>Each person is also read alone. A difficult aspect in someone’s chart, such as Venus square Saturn, is theirs whoever they are with. We then check whether the other person has a planet within 3° or 4° of either end of it, by conjunction, square or opposition. If so, that person sets it off. A planet in trine or sextile to either end eases it instead, and if nothing touches it, it stays quiet in this relationship. The supportive aspects in each chart are read the same way: the other person’s planets on them, or in trine or sextile to them, bring that strength out. You see all of this in both directions, and across past partners, being set off, eased or brought out in the same place again and again counts as a repeat.</P>

        <H>Timing</H>
        <P>The calendar follows Steven Forrest’s method in <em>The Changing Sky</em>. Jupiter, Saturn, Uranus, Neptune and Pluto set themes that last months or years, and each can go two ways, so every period comes with a task and a trap. What matters is which planet meets which point in your chart; the kind of aspect only says how it arrives. We use his orbs (5° for Jupiter, 3.5° for Saturn, 3° for Uranus, 2° for Neptune and Pluto), so the retrograde passes of one transit fall within one period, with the exact dates listed. The calendar also gives your progressed Moon, which marks the chapter you are in, your progressed Venus, and the slow planets moving through your 5th, 7th and 8th houses. It marks the turning points that come to everyone at a certain age, such as the Saturn return, and for the coming six weeks it lists the days when a fast planet sets a slow theme off. Nothing in it predicts an event. Timing the ruler of your 7th house, and transits to a couple’s composite chart, are our own additions. The wording throughout is our own.</P>

        <H>The Timeline And Romance Windows</H>
        <P>The timeline sets three techniques side by side, month by month, for you or anyone you have added. Transits are the slow planets meeting the relationship points of the birth chart: the Sun, Moon, Venus, Mars, the Ascendant and Descendant, and the rulers of the 5th and 7th houses. Secondary progressions move the chart a day for each year of life; we read the progressed Sun, Venus and Mars within 1° of a natal point and the progressed Moon’s contacts and its passage through the 5th and 7th houses. Solar arcs move every point forward by the distance the progressed Sun has travelled, about a degree a year, and are read within 1°.</P>
        <P>Progressions and solar arcs last a year or two and set the background. A transit is the timer. A romance window opens when a strong transit to those points is at its peak while a progression or a solar arc points the same way, and it is marked ideal when both do. Which contacts count as favouring love, and this convergence rule, are our own. A window marks a period that favours love. It does not predict a meeting or an event.</P>

        <H>The Journal</H>
        <P>You can log what actually happened, by date. Each entry is set against the transits, progressions and solar arcs in force that day, and once there are a few entries the page counts which factors were present at your beginnings and at your endings. A handful of dates proves nothing; the count becomes more telling as you add to it.</P>

        <H>Planetary Practice</H>
        <P>The Practice page gives the planetary day and hours for where you live. The planetary day runs from sunrise to sunrise. Daylight is divided into twelve equal hours and the night into twelve more, the first hour after sunrise belongs to the planet of the weekday, and the rest follow in the traditional order: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon. This, the pairing of one planet’s hour with another planet’s day, and the colours and scents follow Jason Miller’s <em>Advanced Planetary Magic</em> and Dykes and Gibson’s <em>Astrological Magic</em>.</P>
        <P>The page gives what each hour is used for on each day, all forty-nine pairings from Miller’s book, including those for attraction, influence and wrath, in our own words. Those books work with the seven visible planets and do not tie a practice to a birth chart, so matching a short practice to each difficult aspect in your chart is our own addition. The everyday advice beside each practice follows Donna Cunningham’s <em>An Astrological Guide to Self-Awareness</em>, in our own words.</P>
        <P>Planetary magic is a traditional spiritual practice, described for personal use and entertainment. We make no claim that any working will have an effect, and you are responsible for how you use it.</P>

        <H>What This Is Not</H>
        <P>Astrology has not been shown to predict behaviour, and nothing here tells you what a person will do or whether a relationship will last. Use it the way you would use a good question from a friend: as a prompt to look at your own history. If you are in a relationship that frightens you, please talk to someone you trust or a local support service.</P>

        <Link href="/reading" className="btn-primary mt-10">Get Your Free Pattern</Link>
      </main>
    </>
  );
}
