import { boolean, foreignKey, bigint, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/**
 * Data model.
 *
 * Accounts (practices, users, sessions, tokens) are fully relational.
 *
 * Practice records (people, clients, charts, …) share one shape:
 *   - (practice_id, id) primary key — every row belongs to exactly one practice
 *   - a few relational columns used for scoping and lookups (client_id, status)
 *   - `data`   jsonb: non-sensitive fields
 *   - `sealed` text: AES-256-GCM encrypted JSON of sensitive fields
 *     (birth data, notes, observation bodies, messages — see lib/server/records.ts)
 *
 * Records keep the same shape as the UI types in lib/data/types.ts so the
 * interface works unchanged; individual columns can be promoted out of
 * `data` as reporting or search needs grow.
 */

export const practices = pgTable("practices", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** "standard" (natal + synastry) or "premium" (all chart techniques and the timeline). Set by billing later. */
  plan: text("plan").notNull().default("standard"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    passwordHash: text("password_hash"),
    name: text("name").notNull(),
    /** owner = practitioner; client = client-portal user */
    role: text("role", { enum: ["owner", "client"] }).notNull(),
    /** For client-portal users: the client record they may see. */
    clientId: text("client_id"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    /** Encrypted TOTP secret (pending until totp_enabled_at is set). */
    totpSecret: text("totp_secret"),
    totpEnabledAt: timestamp("totp_enabled_at", { withTimezone: true }),
    /** JSON array of SHA-256 hashes of unused recovery codes. */
    recoveryCodes: text("recovery_codes"),
    /** Last accepted TOTP time step — a code can't be used twice. */
    totpLastStep: bigint("totp_last_step", { mode: "number" }),
    /** Consecutive failed sign-in attempts (password or code) and the resulting lockout. */
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    /** When they agreed (at sign-up) to emails from AstrologersDirect: account, beta, product news. */
    emailConsentAt: timestamp("email_consent_at", { withTimezone: true }),
    /** Unsubscribed from non-essential emails (account and security emails still go out). */
    emailUnsubscribedAt: timestamp("email_unsubscribed_at", { withTimezone: true }),
    /** Last time they used the app (updated at most hourly): weekly-active counts. */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    /** How many of the welcome emails (days 0, 2, 5, 10) have gone out; accounts from before the series start at 4. */
    welcomeSent: integer("welcome_sent").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email), index("users_practice_idx").on(t.practiceId)],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the session token; the raw token only lives in the cookie. */
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    userAgent: text("user_agent"),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const authTokens = pgTable(
  "auth_tokens",
  {
    /** SHA-256 of the emailed token. */
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["verify", "reset", "invite", "mfa", "login"] }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    /** Failed uses (2FA tickets and emailed sign-in codes are invalidated after a few wrong codes). */
    attempts: integer("attempts").notNull().default(0),
    /** Emailed sign-in: SHA-256 of the user id and the 6-digit code sent with the link. */
    codeHash: text("code_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("auth_tokens_user_idx").on(t.userId)],
);

/** Outgoing email log. In development (no RESEND_API_KEY) this is the only delivery. */
export const outbox = pgTable("outbox", {
  id: text("id").primaryKey(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  provider: text("provider").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const practiceSettings = pgTable("practice_settings", {
  practiceId: text("practice_id").primaryKey().references(() => practices.id, { onDelete: "cascade" }),
  practitioner: jsonb("practitioner").notNull(),
  defaults: jsonb("defaults").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

function recordTable(name: string) {
  return pgTable(
    name,
    {
      practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
      id: text("id").notNull(),
      clientId: text("client_id"),
      data: jsonb("data").notNull(),
      sealed: text("sealed"),
      /** Increments on every save; writes based on an older version are rejected (edit-conflict protection). */
      version: integer("version").notNull().default(1),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
      primaryKey({ columns: [t.practiceId, t.id] }),
      index(`${name}_client_idx`).on(t.practiceId, t.clientId),
      index(`${name}_updated_idx`).on(t.practiceId, t.updatedAt),
    ],
  );
}

export const people = recordTable("people");
export const clients = recordTable("clients");
export const charts = recordTable("charts");
export const observations = recordTable("observations");
export const consultations = recordTable("consultations");
export const tasks = recordTable("tasks");
export const readings = recordTable("readings");
export const recordings = recordTable("recordings");
export const files = recordTable("files");
export const notifications = recordTable("notifications");
export const activity = recordTable("activity");
export const portalNotifications = recordTable("portal_notifications");
export const clientWork = recordTable("client_work");
export const workResponses = recordTable("work_responses");
export const intakeRequests = recordTable("intake_requests");

/**
 * Which practices a client login can see: one row per astrologer who has
 * invited them (one portal per client, across every astrologer they see).
 * users.practiceId/clientId keep the first ("home") link for compatibility.
 */
export const clientAccess = pgTable(
  "client_access",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
    clientId: text("client_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.practiceId] }), index("client_access_client_idx").on(t.practiceId, t.clientId)],
);

/** Deleted records, so other open devices can remove them too. */
export const tombstones = pgTable(
  "tombstones",
  {
    practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
    collection: text("collection").notNull(),
    id: text("id").notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.practiceId, t.collection, t.id] }), index("tombstones_deleted_idx").on(t.practiceId, t.deletedAt)],
);

/** Server-kept history of observation text (encrypted). At most one snapshot per 10 minutes of editing. */
export const observationSnapshots = pgTable(
  "observation_snapshots",
  {
    id: text("id").primaryKey(),
    practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
    observationId: text("observation_id").notNull(),
    sealed: text("sealed").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("observation_snapshots_obs_idx").on(t.practiceId, t.observationId, t.createdAt)],
);

/** Private calendar subscription link (one per practice; the token is stored hashed). */
export const calendarFeeds = pgTable("calendar_feeds", {
  practiceId: text("practice_id").primaryKey().references(() => practices.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Consultation reminder emails already sent (so each is sent once). */
export const remindersSent = pgTable(
  "reminders_sent",
  {
    practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
    consultationId: text("consultation_id").notNull(),
    /** The consultation start the reminder was for — a rescheduled session gets a new reminder. */
    start: text("start").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.practiceId, t.consultationId, t.start] })],
);

export const RECORD_TABLES = {
  people,
  clients,
  charts,
  observations,
  consultations,
  tasks,
  readings,
  recordings,
  files,
  notifications,
  activity,
  portalNotifications,
  clientWork,
  workResponses,
  intakeRequests,
} as const;

export type Collection = keyof typeof RECORD_TABLES;

/** What the platform admin did (plan changes, practice deletions). */
export const adminEvents = pgTable("admin_events", {
  id: text("id").primaryKey(),
  adminEmail: text("admin_email").notNull(),
  action: text("action").notNull(),
  practiceId: text("practice_id").notNull(),
  detail: text("detail"),
  at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
});

/** Each practice's public booking page: its address (slug) and settings. */
export const bookingProfiles = pgTable(
  "booking_profiles",
  {
    practiceId: text("practice_id").primaryKey().references(() => practices.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    enabled: integer("enabled").notNull().default(0),
    data: jsonb("data").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("booking_profiles_slug_idx").on(t.slug)],
);

/** Short-lived claims on 15-minute blocks while a booking is made, so two people can't take the same time. */
export const bookingHolds = pgTable(
  "booking_holds",
  {
    practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
    block: text("block").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.practiceId, t.block] })],
);

/** Private links that let a client reschedule or cancel a session they booked online (only the hash is stored). */
export const bookingTokens = pgTable(
  "booking_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
    consultationId: text("consultation_id").notNull(),
    serviceId: text("service_id").notNull(),
    clientEmail: text("client_email").notNull(),
    clientName: text("client_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("booking_tokens_consultation_idx").on(t.practiceId, t.consultationId)],
);

/** Beta applications from practitioners; approved ones get a single-use sign-up link (only its hash is stored). */
export const accessRequests = pgTable(
  "access_requests",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    practice: text("practice").notNull(),
    website: text("website").notNull(),
    experience: text("experience").notNull(),
    about: text("about").notNull(),
    /** When they agreed to emails from AstrologersDirect on the request form. */
    emailConsentAt: timestamp("email_consent_at", { withTimezone: true }),
    status: text("status").notNull().default("pending"),
    inviteHash: text("invite_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: text("decided_by"),
  },
  (t) => [uniqueIndex("access_requests_email_idx").on(t.email)],
);

/** Platform-wide switches the admin can change (e.g. whether sign-up needs approval). */
export const platformSettings = pgTable("platform_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * In-app messages between a practice and one of its clients. The text is
 * encrypted at rest (sealed). Kept out of the synced record collections:
 * messages are sent and read through their own endpoints.
 */
export const messages = pgTable(
  "messages",
  {
    id: text("id").primaryKey(),
    practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
    clientId: text("client_id").notNull(),
    /** "practitioner" or "client". */
    sender: text("sender").notNull(),
    sealed: text("sealed").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [index("messages_thread_idx").on(t.practiceId, t.clientId, t.createdAt)],
);

/** Feature suggestions from practitioners ("Suggest a Feature"), read by the platform admin. */
export const featureRequests = pgTable(
  "feature_requests",
  {
    id: text("id").primaryKey(),
    practiceId: text("practice_id").references(() => practices.id, { onDelete: "set null" }),
    email: text("email").notNull(),
    name: text("name").notNull(),
    area: text("area").notNull(),
    text: text("text").notNull(),
    status: text("status").notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("feature_requests_created_idx").on(t.createdAt)],
);

/** Errors from the server and from people's browsers, grouped by fingerprint (built-in error monitoring). */
export const appErrors = pgTable(
  "app_errors",
  {
    fingerprint: text("fingerprint").primaryKey(),
    source: text("source").notNull(),
    message: text("message").notNull(),
    stack: text("stack"),
    url: text("url"),
    count: integer("count").notNull().default(1),
    firstAt: timestamp("first_at", { withTimezone: true }).defaultNow().notNull(),
    lastAt: timestamp("last_at", { withTimezone: true }).defaultNow().notNull(),
    alertedAt: timestamp("alerted_at", { withTimezone: true }),
  },
  (t) => [index("app_errors_last_idx").on(t.lastAt)],
);

/** An astrologer's Stripe account (Stripe Connect): clients' payments go straight to it. */
export const paymentAccounts = pgTable("payment_accounts", {
  practiceId: text("practice_id").primaryKey().references(() => practices.id, { onDelete: "cascade" }),
  stripeAccountId: text("stripe_account_id").notNull(),
  /** Stripe has approved the account to take card payments. */
  chargesEnabled: integer("charges_enabled").notNull().default(0),
  /** The astrologer finished Stripe's onboarding form. */
  detailsSubmitted: integer("details_submitted").notNull().default(0),
  currency: text("currency").notNull().default("usd"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("payment_accounts_stripe_idx").on(t.stripeAccountId)]);

/**
 * A payment taken when a client books. While pending, the time is held and
 * the booking details wait here (sealed) until Stripe confirms payment.
 */
export const bookingPayments = pgTable(
  "booking_payments",
  {
    id: text("id").primaryKey(),
    practiceId: text("practice_id").notNull().references(() => practices.id, { onDelete: "cascade" }),
    stripeAccountId: text("stripe_account_id").notNull(),
    checkoutSessionId: text("checkout_session_id"),
    paymentIntentId: text("payment_intent_id"),
    /** pending → paid (→ refunded / partially_refunded), or expired. */
    status: text("status").notNull(),
    amount: integer("amount").notNull(),
    refunded: integer("refunded").notNull().default(0),
    currency: text("currency").notNull(),
    serviceName: text("service_name").notNull(),
    clientName: text("client_name").notNull(),
    /** Held time (live sessions), so nobody else books it while the client pays. */
    startAt: timestamp("start_at", { withTimezone: true }),
    endAt: timestamp("end_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** The booking request while pending; then the manage-link token. Sealed. */
    sealed: text("sealed").notNull(),
    consultationId: text("consultation_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("booking_payments_session_idx").on(t.checkoutSessionId),
    index("booking_payments_practice_idx").on(t.practiceId, t.createdAt),
    index("booking_payments_consultation_idx").on(t.practiceId, t.consultationId),
  ],
);

/** Beta surveys: sign-up questions, the two-weekly check-in and the end-of-beta survey. A "Later" is a row with skipped = 1. */
export const surveyResponses = pgTable(
  "survey_responses",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    survey: text("survey").notNull(),
    answers: jsonb("answers"),
    skipped: integer("skipped").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("survey_responses_user_idx").on(t.userId, t.survey, t.createdAt), index("survey_responses_survey_idx").on(t.survey, t.createdAt)],
);

/** Separate from synced practice records: only dedicated authenticated endpoints write these permissions. */
export const predictivePracticeSettings = pgTable("predictive_practice_settings", {
  practiceId: text("practice_id").primaryKey().references(() => practices.id, { onDelete: "cascade" }),
  checkInsEnabled: boolean("check_ins_enabled").notNull().default(false),
  sharedResearchEnabled: boolean("shared_research_enabled").notNull().default(false),
  delivery: text("delivery", { enum: ["manual", "automatic"] }).notNull().default("manual"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export const predictiveClientPermissions = pgTable("predictive_client_permissions", {
  practiceId: text("practice_id").notNull(),
  clientId: text("client_id").notNull(),
  checkInsEnabled: boolean("check_ins_enabled").notNull().default(false),
  excludedFromSharedResearch: boolean("excluded_from_shared_research").notNull().default(false),
  lastScanAt: timestamp("last_scan_at", { withTimezone: true }),
  consent: text("consent", { enum: ["not-asked", "accepted", "declined", "withdrawn"] }).notNull().default("not-asked"),
  consentVersion: text("consent_version"),
  consentAt: timestamp("consent_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.practiceId, t.clientId] }),
  foreignKey({ columns: [t.practiceId, t.clientId], foreignColumns: [clients.practiceId, clients.id] }).onDelete("cascade"),
]);

/** Private client responses. No shared-research export or generic sync access. */
export const predictiveCheckIns = pgTable("predictive_check_ins", {
  practiceId: text("practice_id").notNull(),
  clientId: text("client_id").notNull(),
  id: text("id").notNull(),
  source: text("source", { enum: ["manual", "scheduled", "journal"] }).notNull(),
  stage: text("stage", { enum: ["before", "during", "after", "comparison"] }),
  status: text("status", { enum: ["pending", "completed", "skipped", "withdrawn"] }).notNull().default("pending"),
  questionnaireVersion: text("questionnaire_version").notNull(),
  availableAt: timestamp("available_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  sealedResponse: text("sealed_response"),
  /** Immutable, encrypted calculation snapshot for the initiating activation. */
  sealedTrigger: text("sealed_trigger"),
  /** Private event-date evidence, calculated independently of the initiating trigger. */
  sealedEventEvidence: text("sealed_event_evidence"),
  triggerKey: text("trigger_key"),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
}, (t) => [
  primaryKey({ columns: [t.practiceId, t.clientId, t.id] }),
  foreignKey({ columns: [t.practiceId, t.clientId], foreignColumns: [clients.practiceId, clients.id] }).onDelete("cascade"),
  index("predictive_check_ins_client_idx").on(t.practiceId, t.clientId, t.availableAt),
  uniqueIndex("predictive_check_ins_trigger_idx").on(t.practiceId, t.clientId, t.triggerKey),
]);

/** Private, versioned evidence of a dated historical event. No shared export. */
export const predictiveLifeEvidence = pgTable("predictive_life_evidence", {
  practiceId: text("practice_id").notNull(),
  clientId: text("client_id").notNull(),
  eventId: text("event_id").notNull(),
  sealedEvidence: text("sealed_evidence").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.practiceId, t.clientId, t.eventId] }),
  foreignKey({ columns: [t.practiceId, t.clientId], foreignColumns: [clients.practiceId, clients.id] }).onDelete("cascade"),
]);

/** Private, prospective expectations and their separately recorded outcome.
 * The original prediction is not overwritten by outcome assessment. */
export const predictiveExpectations = pgTable("predictive_expectations", {
  practiceId: text("practice_id").notNull(),
  clientId: text("client_id").notNull(),
  id: text("id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  windowEnd: timestamp("window_end", { withTimezone: true }).notNull(),
  sealedPrediction: text("sealed_prediction").notNull(),
  outcome: text("outcome", { enum: ["corresponded", "partial", "not-corresponded", "unknown"] }),
  sealedOutcome: text("sealed_outcome"),
  assessedAt: timestamp("assessed_at", { withTimezone: true }),
}, (t) => [
  primaryKey({ columns: [t.practiceId, t.clientId, t.id] }),
  foreignKey({ columns: [t.practiceId, t.clientId], foreignColumns: [clients.practiceId, clients.id] }).onDelete("cascade"),
]);
