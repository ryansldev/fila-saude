ALTER TYPE "public"."unit_kind" ADD VALUE 'mixed' BEFORE 'upa';--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "always_open" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "special_dates" jsonb DEFAULT '[]'::jsonb NOT NULL;