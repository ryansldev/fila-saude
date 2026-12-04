-- AD-085: a fila configurável e a fila de cada sala na sessão. Sem produção: o serviço com triagem não vira duas
-- filas aqui (o npm run dev:seed recria o exemplo); copia o tempo médio, os canais do modo, a classificação e quem
-- atende (a enfermagem e o médico; com triagem, só o enfermeiro), para a fila antiga seguir editável e operável.
ALTER TABLE "queue" ALTER COLUMN "prefix" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "queue" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "queue" ADD COLUMN "channels" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "queue" ADD COLUMN "classifies_risk" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "queue" ADD COLUMN "occupations" "occupation"[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "queue" ADD COLUMN "destinations" uuid[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "queue" ADD COLUMN "most_common" uuid;--> statement-breakpoint
ALTER TABLE "queue" ADD COLUMN "average_time_min" integer DEFAULT 15 NOT NULL;--> statement-breakpoint
UPDATE "queue" SET "average_time_min" = "average_care_time_min", "classifies_risk" = "requires_triage",
  "occupations" = CASE WHEN "requires_triage" THEN '{nurse}'::"occupation"[] ELSE '{physician,nurse,nursing_technician}'::"occupation"[] END,
  "channels" = CASE "mode"
  WHEN 'regulated' THEN '[{"channel":"regulation","releaseBefore":"opening"}]'::jsonb
  WHEN 'referral' THEN '[{"channel":"app_referral","releaseBefore":"opening"},{"channel":"desk","releaseBefore":"opening"}]'::jsonb
  ELSE '[{"channel":"app","releaseBefore":"opening"},{"channel":"desk","releaseBefore":"opening"}]'::jsonb END;--> statement-breakpoint
ALTER TABLE "session" ADD COLUMN "channel_slots" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "session_room" ADD COLUMN "queue_id" uuid;--> statement-breakpoint
UPDATE "session_room" SET "queue_id" = "session"."queue_id" FROM "session" WHERE "session"."id" = "session_room"."session_id";--> statement-breakpoint
ALTER TABLE "session_room" ALTER COLUMN "queue_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "session_room" ADD CONSTRAINT "session_room_queue_id_queue_id_fk" FOREIGN KEY ("queue_id") REFERENCES "public"."queue"("id") ON DELETE no action ON UPDATE no action;