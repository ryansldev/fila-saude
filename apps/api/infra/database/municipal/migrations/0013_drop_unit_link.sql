ALTER TABLE "user_role" DROP CONSTRAINT "single_user_role";--> statement-breakpoint
ALTER TABLE "user_role" DROP CONSTRAINT "user_role_scope";--> statement-breakpoint
-- AD-110: a profissão passa a ser uma só por pessoa. Com duas, a migração para e avisa, em vez de escolher.
DO $$
DECLARE who text;
BEGIN
  SELECT string_agg("user_id", ', ') INTO who FROM (
    SELECT "user_id" FROM "unit_link" WHERE "occupation" <> 'reception' GROUP BY "user_id" HAVING count(DISTINCT "occupation") > 1
  ) t;
  IF who IS NOT NULL THEN
    RAISE EXCEPTION 'pessoas com mais de uma profissão, deixe uma antes de migrar: %', who;
  END IF;
END $$;--> statement-breakpoint
UPDATE "staff_user" SET "occupation" = l."occupation"
  FROM "unit_link" l WHERE l."user_id" = "staff_user"."id" AND l."occupation" <> 'reception';--> statement-breakpoint
UPDATE "user_role" SET "role_id" = (CASE "role"
  WHEN 'sms_management' THEN '00000000-0000-4000-8000-000000000001'
  WHEN 'sms_regulation' THEN '00000000-0000-4000-8000-000000000002'
  WHEN 'unit_manager' THEN '00000000-0000-4000-8000-000000000003'
  WHEN 'scheduler' THEN '00000000-0000-4000-8000-000000000005'
END)::uuid;--> statement-breakpoint
-- Agente comunitário e saúde bucal não acessavam nada: ficam só com a profissão, sem papel.
INSERT INTO "user_role" ("user_id", "role_id", "unit_id", "granted_by", "granted_at")
  SELECT "user_id", (CASE "occupation" WHEN 'reception' THEN '00000000-0000-4000-8000-000000000004' ELSE '00000000-0000-4000-8000-000000000006' END)::uuid,
    "unit_id", "granted_by", "granted_at"
  FROM "unit_link" WHERE "occupation" NOT IN ('oral_health_assistant', 'community_health_agent');--> statement-breakpoint
DROP TABLE "unit_link" CASCADE;--> statement-breakpoint
ALTER TABLE "user_role" ALTER COLUMN "role_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "user_role" DROP COLUMN "role";--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "single_user_role" UNIQUE NULLS NOT DISTINCT("user_id","role_id","unit_id");--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_scope" CHECK (("user_role"."role_id" in ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002')) = ("user_role"."unit_id" is null));--> statement-breakpoint
DROP TYPE "public"."role";--> statement-breakpoint
-- "Recepção" deixa de ser profissão (virou papel). Ela não chamava ninguém, então sair das filas não muda quem atende.
ALTER TYPE "public"."occupation" RENAME TO "occupation_old";--> statement-breakpoint
CREATE TYPE "public"."occupation" AS ENUM('physician', 'nurse', 'nursing_technician', 'dentist', 'oral_health_assistant', 'community_health_agent', 'pharmacist', 'psychologist', 'physiotherapist', 'nutritionist', 'social_worker');--> statement-breakpoint
ALTER TABLE "staff_user" ALTER COLUMN "occupation" SET DATA TYPE "public"."occupation" USING "occupation"::text::"public"."occupation";--> statement-breakpoint
ALTER TABLE "queue" ALTER COLUMN "occupations" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "queue" ALTER COLUMN "occupations" SET DATA TYPE "public"."occupation"[] USING array_remove("occupations"::text[], 'reception')::"public"."occupation"[];--> statement-breakpoint
ALTER TABLE "queue" ALTER COLUMN "occupations" SET DEFAULT '{}';--> statement-breakpoint
DROP TYPE "public"."occupation_old";
