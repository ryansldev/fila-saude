-- AD-085: a sala é `room` no código e no banco (o nome antigo era `station`); a tela continua "Estação".
ALTER TABLE "station" RENAME TO "room";--> statement-breakpoint
ALTER TABLE "room" RENAME CONSTRAINT "station_pkey" TO "room_pkey";--> statement-breakpoint
ALTER TABLE "room" RENAME CONSTRAINT "station_unit_id_unit_id_fk" TO "room_unit_id_unit_id_fk";--> statement-breakpoint
ALTER TABLE "station_queue" RENAME TO "room_queue";--> statement-breakpoint
ALTER TABLE "room_queue" RENAME COLUMN "station_id" TO "room_id";--> statement-breakpoint
ALTER TABLE "room_queue" RENAME CONSTRAINT "station_queue_station_id_queue_id_pk" TO "room_queue_room_id_queue_id_pk";--> statement-breakpoint
ALTER TABLE "room_queue" RENAME CONSTRAINT "station_queue_station_id_station_id_fk" TO "room_queue_room_id_room_id_fk";--> statement-breakpoint
ALTER TABLE "room_queue" RENAME CONSTRAINT "station_queue_queue_id_queue_id_fk" TO "room_queue_queue_id_queue_id_fk";--> statement-breakpoint
ALTER TABLE "session_station" RENAME TO "session_room";--> statement-breakpoint
ALTER TABLE "session_room" RENAME COLUMN "station_id" TO "room_id";--> statement-breakpoint
ALTER TABLE "session_room" RENAME CONSTRAINT "session_station_session_id_station_id_pk" TO "session_room_session_id_room_id_pk";--> statement-breakpoint
ALTER TABLE "session_room" RENAME CONSTRAINT "session_station_session_id_session_id_fk" TO "session_room_session_id_session_id_fk";--> statement-breakpoint
ALTER TABLE "session_room" RENAME CONSTRAINT "session_station_station_id_station_id_fk" TO "session_room_room_id_room_id_fk";
