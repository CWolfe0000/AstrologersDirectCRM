CREATE TABLE "predictive_practice_settings" (
  "practice_id" text PRIMARY KEY REFERENCES "practices"("id") ON DELETE CASCADE,
  "check_ins_enabled" boolean DEFAULT false NOT NULL,
  "shared_research_enabled" boolean DEFAULT false NOT NULL,
  "delivery" text DEFAULT 'manual' NOT NULL CHECK ("delivery" IN ('manual', 'automatic')),
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "predictive_client_permissions" (
  "practice_id" text NOT NULL,
  "client_id" text NOT NULL,
  "check_ins_enabled" boolean DEFAULT false NOT NULL,
  "excluded_from_shared_research" boolean DEFAULT false NOT NULL,
  "consent" text DEFAULT 'not-asked' NOT NULL CHECK ("consent" IN ('not-asked','accepted','declined','withdrawn')),
  "consent_version" text,
  "consent_at" timestamptz,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("practice_id", "client_id"),
  FOREIGN KEY ("practice_id", "client_id") REFERENCES "clients"("practice_id", "id") ON DELETE CASCADE
);
