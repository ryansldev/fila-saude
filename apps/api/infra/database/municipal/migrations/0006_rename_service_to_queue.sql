-- AD-085: a fila é `queue` no código e no banco (o nome antigo era `service`).
ALTER TYPE "public"."service_mode" RENAME TO "queue_mode";--> statement-breakpoint
ALTER TABLE "service" RENAME TO "queue";--> statement-breakpoint
ALTER TABLE "queue" RENAME CONSTRAINT "unique_prefix_service" TO "unique_prefix_queue";--> statement-breakpoint
ALTER TABLE "queue" RENAME CONSTRAINT "service_prefix_format" TO "queue_prefix_format";--> statement-breakpoint
ALTER TABLE "queue" RENAME CONSTRAINT "service_unit_id_unit_id_fk" TO "queue_unit_id_unit_id_fk";--> statement-breakpoint
ALTER TABLE "queue" RENAME CONSTRAINT "service_pkey" TO "queue_pkey";--> statement-breakpoint
ALTER TABLE "entry" RENAME COLUMN "service_id" TO "queue_id";--> statement-breakpoint
ALTER TABLE "entry" RENAME CONSTRAINT "entry_service_id_service_id_fk" TO "entry_queue_id_queue_id_fk";--> statement-breakpoint
ALTER TABLE "session" RENAME COLUMN "service_id" TO "queue_id";--> statement-breakpoint
ALTER TABLE "session" RENAME CONSTRAINT "session_service_id_service_id_fk" TO "session_queue_id_queue_id_fk";--> statement-breakpoint
ALTER TABLE "station_service" RENAME TO "station_queue";--> statement-breakpoint
ALTER TABLE "station_queue" RENAME COLUMN "service_id" TO "queue_id";--> statement-breakpoint
ALTER TABLE "station_queue" RENAME CONSTRAINT "station_service_station_id_service_id_pk" TO "station_queue_station_id_queue_id_pk";--> statement-breakpoint
ALTER TABLE "station_queue" RENAME CONSTRAINT "station_service_station_id_station_id_fk" TO "station_queue_station_id_station_id_fk";--> statement-breakpoint
ALTER TABLE "station_queue" RENAME CONSTRAINT "station_service_service_id_service_id_fk" TO "station_queue_queue_id_queue_id_fk";
