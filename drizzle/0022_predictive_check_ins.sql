CREATE TABLE "predictive_check_ins" (
  "practice_id" text NOT NULL,
  "client_id" text NOT NULL,
  "id" text NOT NULL,
  "source" text NOT NULL CHECK ("source" IN ('manual','scheduled','journal')),
  "stage" text CHECK ("stage" IN ('before','during','after','comparison')),
  "status" text DEFAULT 'pending' NOT NULL CHECK ("status" IN ('pending','completed','skipped','withdrawn')),
  "questionnaire_version" text NOT NULL,
  "available_at" timestamptz NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "responded_at" timestamptz,
  "sealed_response" text,
  PRIMARY KEY ("practice_id","client_id","id"),
  FOREIGN KEY ("practice_id","client_id") REFERENCES "clients"("practice_id","id") ON DELETE CASCADE,
  CHECK (("status" = 'completed') = ("sealed_response" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX "predictive_check_ins_client_idx" ON "predictive_check_ins" ("practice_id","client_id","available_at");
