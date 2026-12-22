CREATE TYPE "public"."pre_registration_state" AS ENUM('sent', 'validated', 'refused');--> statement-breakpoint
CREATE TABLE "pre_registration" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"local_person_id" uuid NOT NULL,
	"sent_by" text NOT NULL,
	"code" text NOT NULL,
	"state" "pre_registration_state" NOT NULL,
	"address" jsonb NOT NULL,
	"sus_card" text,
	"sent_at" timestamp with time zone NOT NULL,
	"checked_by" text,
	"checked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "pre_registration_photo" (
	"pre_registration_id" uuid PRIMARY KEY NOT NULL,
	"content" "bytea" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pre_registration" ADD CONSTRAINT "pre_registration_unit_id_unit_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."unit"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pre_registration" ADD CONSTRAINT "pre_registration_local_person_id_local_person_id_fk" FOREIGN KEY ("local_person_id") REFERENCES "public"."local_person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pre_registration_photo" ADD CONSTRAINT "pre_registration_photo_pre_registration_id_pre_registration_id_fk" FOREIGN KEY ("pre_registration_id") REFERENCES "public"."pre_registration"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pre_registration_unit_person" ON "pre_registration" USING btree ("unit_id","local_person_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pre_registration_code" ON "pre_registration" USING btree ("code");--> statement-breakpoint
CREATE INDEX "pre_registration_sent_by" ON "pre_registration" USING btree ("sent_by");