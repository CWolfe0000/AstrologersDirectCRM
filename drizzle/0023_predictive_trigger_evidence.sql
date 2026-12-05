ALTER TABLE "predictive_client_permissions" ADD COLUMN "last_scan_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "predictive_check_ins" ADD COLUMN "sealed_trigger" text, ADD COLUMN "trigger_key" text, ADD COLUMN "notified_at" timestamptz;
--> statement-breakpoint
CREATE UNIQUE INDEX "predictive_check_ins_trigger_idx" ON "predictive_check_ins" ("practice_id","client_id","trigger_key");
