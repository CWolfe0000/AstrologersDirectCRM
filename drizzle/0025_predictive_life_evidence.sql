CREATE TABLE "predictive_life_evidence" (
  "practice_id" text NOT NULL,
  "client_id" text NOT NULL,
  "event_id" text NOT NULL,
  "sealed_evidence" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("practice_id","client_id","event_id"),
  FOREIGN KEY ("practice_id","client_id") REFERENCES "clients"("practice_id","id") ON DELETE CASCADE
);
--> statement-breakpoint
-- Erase derived historical evidence when its source event disappears or changes date/precision.
CREATE FUNCTION "purge_changed_predictive_life_evidence"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM predictive_life_evidence WHERE practice_id = OLD.practice_id AND client_id = OLD.id;
    RETURN OLD;
  END IF;
  IF OLD.data->'lifeEvents' IS DISTINCT FROM NEW.data->'lifeEvents' THEN
    DELETE FROM predictive_life_evidence h WHERE h.practice_id = OLD.practice_id AND h.client_id = OLD.id
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(OLD.data->'lifeEvents','[]'::jsonb)) AS o
        JOIN jsonb_array_elements(COALESCE(NEW.data->'lifeEvents','[]'::jsonb)) AS n
          ON o->>'id'=n->>'id' AND o->>'date'=n->>'date'
        WHERE n->>'id'=h.event_id AND COALESCE(n->>'approx','false')='false'
          AND COALESCE(n->>'ongoing','false')='false' AND n->>'end' IS NULL
      );
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "purge_predictive_life_evidence_on_event_change"
AFTER UPDATE OF data OR DELETE ON "people" FOR EACH ROW
EXECUTE FUNCTION "purge_changed_predictive_life_evidence"();
