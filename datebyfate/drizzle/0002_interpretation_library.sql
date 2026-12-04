CREATE TABLE IF NOT EXISTS "interpretation_library" (
  "key" text PRIMARY KEY NOT NULL,
  "technique" text NOT NULL,
  "planet_a" text NOT NULL,
  "planet_b" text NOT NULL,
  "aspect" text NOT NULL,
  "title" text NOT NULL,
  "content" jsonb NOT NULL,
  "themes" jsonb NOT NULL,
  "sources" jsonb NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
