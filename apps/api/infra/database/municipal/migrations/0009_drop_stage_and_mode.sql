DROP TABLE "room_queue" CASCADE;--> statement-breakpoint
ALTER TABLE "queue" DROP COLUMN "requires_triage";--> statement-breakpoint
ALTER TABLE "queue" DROP COLUMN "mode";--> statement-breakpoint
ALTER TABLE "queue" DROP COLUMN "average_triage_time_min";--> statement-breakpoint
ALTER TABLE "queue" DROP COLUMN "average_care_time_min";--> statement-breakpoint
ALTER TABLE "room" DROP COLUMN "stage";--> statement-breakpoint
DROP TYPE "public"."queue_mode";--> statement-breakpoint
DROP TYPE "public"."stage";