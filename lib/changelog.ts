/** What's New: recent releases, newest first. Each item is something the app does now. */
export interface Release { date: string; title: string; items: string[] }

export const CHANGELOG: Release[] = [
  {
    date: "2026-12-03",
    title: "The Multi-Wheel, Rebuilt",
    items: [
      "Put up to four charts in one wheel: natal, transits, progressions, solar arcs, returns, composite or Davison, for anyone in your practice.",
      "Step forward or back by the hour, day, week, month or year, or press play and watch the sky move.",
      "Close Contacts lists the tightest connections between the charts and highlights them on the wheel.",
      "Triggers Now shows when a fast planet, from the Moon to Mars, sets off an angle or a contact that’s already building.",
      "See when a progressed planet turns retrograde or direct, marked on the wheel and listed in its own card.",
    ],
  },
  {
    date: "2026-12-03",
    title: "A Life Map for Every Client",
    items: [
      "Each client profile now has a Life Map: the big turning points of a whole life, from birth to age 100, in one short list ordered by age.",
      "It shows Saturn, Uranus, Neptune and Pluto crossing the chart’s angles, progressed and solar arc planets reaching them, and progressed planets changing direction.",
      "Today is marked, so you can see at a glance what has happened and what is coming.",
    ],
  },
  {
    date: "2026-12-03",
    title: "Rectification You Can Check",
    items: [
      "Fairer scoring: a once-in-a-lifetime timing (like a solar arc reaching an angle) now counts fully for just one event, so a single contact can’t explain two events years apart.",
      "If you haven’t chosen a rising sign, the results suggest doing so, since it narrows the search a great deal.",
      "An Appearance Check for each likely birth time: the rising sign, planets near the Ascendant, its ruler and the signs to look for in your client’s looks and manner.",
    ],
  },
  {
    date: "2026-12-03",
    title: "Short Links for Your Booking Page",
    items: [
      "Share your booking page with a short astrodirect.co link, a QR code or a ready-made Link in Bio card.",
    ],
  },
  {
    date: "2026-11-24",
    title: "Rectification, the Tebbs Way",
    items: [
      "Natal aspect hooks: the chart’s tight hard-aspect networks, which angles set off at major events, now count extra.",
      "Mark how hard each life event hit (Major Loss or Crisis, Significant, Milestone); losses and crises weigh most.",
      "Events confirmed by directions, progressions and transits together score higher.",
      "Slow transits are checked across the weeks or months they’re felt, with retrograde repeat passes counted.",
      "Solar eclipses before each event, the Moon hour by hour with its dwad, and a flag for times that swap the angles.",
      "An evidence meter for how many events, and how many hard ones, you’ve entered.",
    ],
  },
  {
    date: "2026-11-22",
    title: "Your Page, Your Setup, Your Formats",
    items: [
      "Share Cards: Instagram-ready images from a client’s chart (Big Three, chart wheel) or today’s sky (Moon phase, this week’s aspects), with your name and booking link.",
      "Full asteroid catalog: add any numbered asteroid to your charts by name or number, with positions from NASA JPL.",
      "Session formats: Live Session, Recorded Reading (audio or video) and Written Reading, each with its own instructions for clients. Recorded and written readings get a ready-by date instead of a time slot.",
      "A link-in-bio public profile: your photo, links, services and bio, at astrologersdirect.com/your-name.",
      "A guided setup for new practices: profile, services, intake forms, hours and your page in five steps.",
      "Search engines can list your page if you choose.",
      "Suggest a Feature, right from the app.",
      "Clearer multi-wheel, with the degrees of the angles shown.",
    ],
  },
  {
    date: "2026-11-20",
    title: "Intake Forms and the Client Portal",
    items: [
      "Intake forms: as many as you like, from ready-made starters, with optional life events (single dates or periods). Link a form to a service and it goes out when someone books.",
      "Life events show on the Convergence Timeline and feed Rectification.",
      "Invite imported clients to their portal in one go.",
      "Messaging between you and your clients, shared charts in the portal, and a Book a Session button.",
      "The Convergence Timeline judges each contact on its whole pass; solar arcs show as a single pass with time-based phases.",
      "A detailed, colorful chart wheel, with your own colors if you like.",
      "Forecast windows, couple timing, midpoints and fixed stars.",
    ],
  },
  {
    date: "2026-11-19",
    title: "Rectification, Horary and Traditional Techniques",
    items: [
      "Birth-time rectification from life events, with primary directions and birth circumstances.",
      "Horary judgment: significators, perfection, strength, timing and an outcome log.",
      "Traditional techniques on natal charts, natal promise by house, returns, Davison charts and chart import from Solar Fire (AAF).",
      "A Technical Breakdown beside every interpretation.",
    ],
  },
  {
    date: "2026-11-18",
    title: "Online Booking and the Private Beta",
    items: [
      "Online booking: services, hours and rules, with self-service reschedule and cancel links.",
      "Electional astrology, horary charts and astrocartography.",
      "The Convergence Timeline’s Client Activation overview.",
    ],
  },
];
