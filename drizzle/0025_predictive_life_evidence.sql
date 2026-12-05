CREATE TABLE "predictive_life_evidence" (
  "practice_id" text NOT NULL,
  "client_id" text NOT NULL,
  "event_id" text NOT NULL,
  "sealed_evidence" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("practice_id","client_id","event_id"),
  FOREIGN KEY ("practice_id","client_id") REFERENCES "clients"("practice_id","id") ON DELETE CASCADE
);
