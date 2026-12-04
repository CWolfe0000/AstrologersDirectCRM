import { Users, CircleDot, NotebookPen, Sparkles, CalendarDays, Send, LayoutPanelTop, Mic, Sprout, Orbit, Video } from "lucide-react";

/**
 * Marketing copy for each feature: why it matters first, then what it does.
 * Keep every claim true for the live product; mark anything unfinished with `status`.
 */
export type Feature = {
  id: string;
  icon: typeof Users;
  title: string;
  headline: string;
  story: string[];
  close?: string;
  points: string[];
  detail: string[];
  /** A screenshot for the few features that most benefit from one. */
  shot?: string;
  status?: string;
};

export const FEATURES: Feature[] = [
  {
    id: "charts",
    icon: CircleDot,
    title: "Professional Chart Workspace",
    headline: "The Chart Is Where the Work Begins, Not Where It Ends.",
    story: [
      "A chart holds the astronomical facts. Your experience gives them meaning.",
      "Work with natal charts, synastry, composite and Davison charts, transits, secondary progressions, solar arcs, returns, horary, electional charts and astrocartography in a workspace built for serious analysis. Every chart stays connected to the person it describes and the observations it inspired.",
    ],
    close: "Your techniques. Your settings. Your interpretation.",
    points: [
      "Natal, synastry, composite, Davison, transits, progressions, solar arcs, and solar, lunar and planetary returns",
      "Horary with a judgment panel: significators, perfection, strength and timing",
      "Traditional techniques: essential dignities, profections, firdaria and zodiacal releasing",
      "Electional search: the best times in a date range, ranked by traditional rules and the client’s chart",
      "Astrocartography: planetary lines on a world map, and the lines near any city",
      "Midpoints with a 90° dial, fixed stars and any numbered asteroid",
      "Synastry aspect grid and house overlays in both directions",
      "Calculated with Swiss Ephemeris",
    ],
    detail: ["Seven house systems; tropical or sidereal zodiac", "Choose your points, aspects and orbs", "Import charts from Solar Fire (AAF)", "Printable chart pages and shareable chart images"],
    shot: "/screenshots/chart-workspace.png",
  },
  {
    id: "timing",
    icon: Orbit,
    title: "Timing & Rectification",
    headline: "See the Whole Arc of a Life, and the Moment You’re In.",
    story: [
      "Timing is where astrology meets a client’s real decisions. It deserves tools that show the big picture and the fine detail together.",
      "Lay up to four charts in one wheel and move them through time. See every slow planet, progression and solar arc that touches a client’s angles across their whole life. And when a birth time is uncertain, test it against the events they’ve lived through.",
    ],
    close: "From a lifetime down to the hour, in one place.",
    points: [
      "The Multi-Wheel: up to four charts of any kind, moved by the hour, day, week, month or year, with every close contact and fast-planet trigger listed",
      "Life Map on every client: slow transits, progressions and solar arcs to the angles, and progressed stations, from birth to 100",
      "Convergence Timeline: transits, progressions, solar arcs and eclipses over any period, with busy periods highlighted",
      "Forecast windows and couple timing",
      "Rectification from life events: primary directions, progressions, transits and eclipses, with an Appearance Check for each candidate time",
    ],
    detail: ["Progressed stations shown on the wheel", "Rising-sign and Moon-sign guides to narrow the search", "A Technical Breakdown beside every result"],
  },
  {
    id: "clients",
    icon: Users,
    title: "Client Management",
    headline: "Know the Person, Not Just Their Birth Data.",
    story: [
      "A client is more than a name and a chart. They have a history, relationships, questions and experiences that shape every consultation.",
      "Keep their charts, associated people, appointments, notes and delivered readings in one record.",
    ],
    close: "When they return, you already know where you left off.",
    points: ["One record per client, with partners and family as associated people", "Birth-time accuracy recorded with the data", "Import your existing client list from a spreadsheet"],
    detail: ["Status, tags and search", "Portal access for each client", "Export all of your practice data at any time"],
    shot: "/screenshots/client-profile.png",
  },
  {
    id: "observations",
    icon: NotebookPen,
    title: "Notes & Observations",
    headline: "Your Experience Should Become More Valuable with Time.",
    story: [
      "Think of every interpretation you’ve made. Every pattern you’ve noticed. Every time a client came back with something that deepened your understanding of a configuration.",
      "Those observations are valuable. Save them directly to the natal, relationship or timing chart they belong to. Tag them by planet, aspect, house and theme. Find them again across your whole practice.",
    ],
    close: "What you learn today should strengthen what you understand tomorrow.",
    points: ["Autosave with full version history", "Tags for planets, aspects, houses and themes", "Search and filter across every client"],
    detail: ["Natal, relationship and timing observations kept separate", "Go from any observation to its chart or client", "Private to you, never shown to clients"],
  },
  {
    id: "ai",
    icon: Sparkles,
    title: "Intelligent Assistance",
    headline: "Artificial Intelligence Should Support Your Intelligence.",
    story: [
      "An astrologer’s value isn’t simply knowing what a configuration means. It’s knowing what matters, recognizing context, and exercising judgment.",
      "We’re building an assistant that retrieves your past observations, organizes chart information and points out connections worth exploring. Calculated facts, your own notes and generated suggestions will always be clearly labeled.",
    ],
    close: "The assistant helps you find and organize. You decide what it means.",
    points: ["Retrieves your own observations in context", "Facts, your notes and suggestions always labeled", "You decide what is kept"],
    detail: ["Not part of the beta yet: we’re building it with beta practitioners"],
    status: "Coming Soon",
  },
  {
    id: "consultations",
    icon: CalendarDays,
    title: "Consultations & Calendar",
    headline: "Every Conversation Is Part of a Larger Story.",
    story: [
      "A consultation doesn’t exist in isolation. It builds on what came before, and it creates questions, goals and work for the future.",
      "Keep each appointment connected to its charts, preparation notes, session notes and follow-up tasks.",
    ],
    close: "Spend less time preparing your systems, and more time preparing for your clients.",
    points: ["Your own booking page: clients choose a session and a time, and their record, natal chart and appointment are created for you", "Preparation and session notes on every appointment", "Follow-up tasks created from the session", "Reminder emails to clients, if you want them"],
    detail: ["Month, week and day views", "A private feed for Google, Apple or Outlook calendars", "Every past consultation in the client’s history"],
  },
  {
    id: "booking",
    icon: Video,
    title: "Booking Page & Calls",
    headline: "From First Click to First Session, Without Extra Tools.",
    story: [
      "New clients usually find you through a link in your bio. What happens next should feel as considered as your readings.",
      "Your own page shows your photo, services and hours. Clients book a time, fill in your intake form and join a private video or audio call, all without another subscription.",
    ],
    close: "One link for everything a new client needs.",
    points: [
      "A link-in-bio page with a short link at astrodirect.co and a QR code",
      "Intake forms you design, sent automatically when someone books",
      "Built-in video and audio calls: clients join from their booking link, no Zoom needed",
      "Clients reschedule or cancel themselves, within your rules",
    ],
    detail: ["Services with Live Session, Recorded Reading or Written Reading formats", "Use your own Zoom link instead if you prefer", "Instagram-ready chart images with your name and booking link"],
  },
  {
    id: "between",
    icon: Sprout,
    title: "Between Sessions",
    headline: "The Work Continues After the Session Ends.",
    story: [
      "Clients reflect, make decisions and live through the patterns you discussed. The most valuable insight often arrives between consultations.",
      "Share an assignment, a journaling prompt, a goal or a follow-up activity. Your client sees it in their portal, writes their responses, and marks it done. You see everything on their record, ready for the next session.",
    ],
    close: "Every client can feel remembered, understood and supported, even between appointments.",
    points: ["Assignments, journaling prompts, goals and follow-up activities", "Clients respond and mark work done in their portal", "You’re notified when they respond"],
    detail: ["Save drafts privately; share when you’re ready", "Link work to the consultation it came from", "Responses are encrypted and only visible to you and your client"],
    shot: "/screenshots/between-sessions.png",
  },
  {
    id: "recording",
    icon: Mic,
    title: "Recording Studio",
    headline: "Share Your Interpretation, Your Way.",
    story: [
      "Some insights are best written down. Others come alive when a client can hear your voice, or watch you work through their chart.",
      "Record audio, your webcam or your screen as you walk through the chart, right in the browser. Then save it to the client’s record, or deliver it.",
    ],
    points: ["Audio, webcam, screen, or screen and webcam", "Navigate the chart while you record", "Review, rename, save or deliver"],
    detail: ["Choose Your Microphone and Camera", "Live Microphone Level", "Planned: transcription and captions"],
  },
  {
    id: "delivery",
    icon: Send,
    title: "Reading Delivery",
    headline: "The Experience Should Reflect the Quality of Your Work.",
    story: [
      "The care you put into a reading shouldn’t end when the file is finished.",
      "Deliver written reports, audio, video or links through a private, professional experience. Add a personal message, decide whether it can be downloaded, and set when access ends.",
    ],
    close: "Give clients one reliable place to return to the work you’ve shared.",
    points: ["PDF, audio, video or a link", "Personal message, download permission and expiry", "Client Notified by Email"],
    detail: ["Draft, ready and delivered queues", "See when a reading has been opened", "Files stored privately and served only to that client"],
  },
  {
    id: "portal",
    icon: LayoutPanelTop,
    title: "Client Portal",
    headline: "A Professional Experience for the People Who Trust You.",
    story: [
      "Your clients shouldn’t have to search their inbox for the reading you sent six months ago.",
      "Give them a private, mobile-friendly place for their readings, recordings and consultation history.",
    ],
    close: "Your professional notes stay private. Their materials stay easy to find.",
    points: ["Your practice’s name and color on every page", "Messaging between you and your client", "Charts you choose to share, and a Book a Session button", "Your private notes never appear"],
    detail: ["Audio, video and documents play in the browser", "Intake forms and between-session work in one place", "Free for Your Clients"],
    shot: "/screenshots/portal.png",
  },
];
