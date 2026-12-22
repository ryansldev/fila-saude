CREATE TYPE "public"."permission" AS ENUM('receive_patients', 'schedule_waitlist', 'call_patients', 'manage_sessions', 'configure_unit', 'view_metrics', 'manage_team');--> statement-breakpoint
CREATE TABLE "staff_role" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"permissions" "permission"[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_role" ALTER COLUMN "role" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "staff_user" ADD COLUMN "occupation" "occupation";--> statement-breakpoint
ALTER TABLE "user_role" ADD COLUMN "role_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "staff_role_name_idx" ON "staff_role" USING btree (lower("name"));--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_role_id_staff_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."staff_role"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- RN-PERF-06: os papéis com que todo município começa. Os mesmos ids em todos (`READY_ROLES`, no domínio).
INSERT INTO "staff_role" ("id", "name", "permissions") VALUES
  ('00000000-0000-4000-8000-000000000001', 'Administrador(a) municipal', '{}'),
  ('00000000-0000-4000-8000-000000000002', 'Regulação municipal', '{}'),
  ('00000000-0000-4000-8000-000000000003', 'Gerente da unidade', '{manage_sessions,configure_unit,view_metrics,manage_team}'),
  ('00000000-0000-4000-8000-000000000004', 'Recepção', '{receive_patients}'),
  ('00000000-0000-4000-8000-000000000005', 'Agendamento', '{schedule_waitlist}'),
  ('00000000-0000-4000-8000-000000000006', 'Atendimento', '{call_patients}');
