CREATE TABLE "predictive_expectations" (
  "practice_id" text NOT NULL,
  "client_id" text NOT NULL,
  "id" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "window_start" timestamptz NOT NULL,
  "window_end" timestamptz NOT NULL,
  "sealed_prediction" text NOT NULL,
  "outcome" text CHECK ("outcome" IN ('corresponded','partial','not-corresponded','unknown')),
  "sealed_outcome" text,
  "assessed_at" timestamptz,
  PRIMARY KEY ("practice_id","client_id","id"),
  FOREIGN KEY ("practice_id","client_id") REFERENCES "clients"("practice_id","id") ON DELETE CASCADE,
  CHECK ("window_end">="window_start"),
  CHECK ("window_start">"created_at"),
  CHECK (("outcome" IS NULL AND "assessed_at" IS NULL AND "sealed_outcome" IS NULL) OR
         ("outcome" IS NOT NULL AND "assessed_at" IS NOT NULL AND "sealed_outcome" IS NOT NULL))
);
