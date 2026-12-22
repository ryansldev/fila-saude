ALTER TABLE "pre_registration" ALTER COLUMN "sent_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "pre_registration" ALTER COLUMN "address" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "local_person" ADD COLUMN "phone" text;