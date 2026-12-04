import { jsonb, index, integer, pgTable, text, timestamp, uniqueIndex, boolean } from "drizzle-orm/pg-core";

/**
 * Data model. Birth data and names of the people a member adds are sensitive
 * (and mostly belong to third parties), so they live in `sealed`:
 * AES-256-GCM encrypted JSON (lib/server/crypto.ts).
 */

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    /** Billing state, mirrored from Stripe by the webhook (lib/server/billing.ts). */
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    /** Stripe subscription status: active, trialing, past_due, canceled, … */
    subscriptionStatus: text("subscription_status"),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    /** Complimentary access set by `npm run plan` (staff, testers); not touched by Stripe. */
    compPremium: boolean("comp_premium").notNull().default(false),
    /** Email alerts: when a romance window opens and when a major transit is exact (lib/server/alerts.ts). */
    alertsEmail: boolean("alerts_email").notNull().default(false),
    /** The last day an alert run covered for this member, so nothing is sent twice. */
    alertedThrough: timestamp("alerted_through", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email), index("users_stripe_customer_idx").on(t.stripeCustomerId)],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the session token; the raw token only lives in the cookie. */
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** Single-use emailed tokens (password reset). */
export const authTokens = pgTable("auth_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["reset", "email"] }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

/**
 * The member themself ("self", at most one), past partners ("ex") and people
 * they are seeing or considering ("match").
 */
export const people = pgTable(
  "people",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["self", "ex", "match"] }).notNull(),
    /** Encrypted PersonData (lib/people.ts). */
    sealed: text("sealed").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("people_user_idx").on(t.userId)],
);

/** Emails, kept when no provider is configured (development) and as a delivery log otherwise. */
export const outbox = pgTable("outbox", {
  id: text("id").primaryKey(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  provider: text("provider").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Stripe webhook events already handled (deliveries can repeat). */
export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * The member's journal: what actually happened, by date (met, moved in, a fight, an ending, anything).
 * Shown on the timeline against the transits, progressions and solar arcs of the day. The date, kind,
 * note and the person it concerns are in `sealed` (encrypted JSON, lib/journal.ts).
 */
export const journal = pgTable(
  "journal",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    sealed: text("sealed").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("journal_user_idx").on(t.userId)],
);

/**
 * A link a member sends to someone in their People list. Whoever opens it can enter that person's own
 * birth details and read the shared report for the two of them, without an account.
 */
export const invites = pgTable(
  "invites",
  {
    /** SHA-256 of the token; the raw token only lives in the link. */
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** When the invited person last saved their details through the link. */
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("invites_user_idx").on(t.userId), index("invites_person_idx").on(t.personId)],
);

/**
 * The owner's edits to the reading library. A row replaces the built-in text of one reading
 * (key, e.g. "natal.venus.sign.11" or "composite.pluto.house.7"); deleting the row restores it.
 */
export const readingOverrides = pgTable("reading_overrides", {
  key: text("key").primaryKey(),
  core: text("core").notNull(),
  /** JSON array of strings. */
  expressions: text("expressions").notNull(),
  updatedBy: text("updated_by").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Original editorial content, independent of individual member charts. Drafts are never member-facing. */
export const interpretationLibrary = pgTable("interpretation_library", {
  key: text("key").primaryKey(),
  technique: text("technique").notNull(),
  planetA: text("planet_a").notNull(),
  planetB: text("planet_b").notNull(),
  aspect: text("aspect").notNull(),
  title: text("title").notNull(),
  content: jsonb("content").notNull(),
  themes: jsonb("themes").notNull(),
  sources: jsonb("sources").notNull(),
  version: integer("version").notNull().default(1),
  status: text("status", { enum: ["draft", "reviewed", "published"] }).notNull().default("draft"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
