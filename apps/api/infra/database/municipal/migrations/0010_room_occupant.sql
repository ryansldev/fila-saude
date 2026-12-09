CREATE TABLE "room_occupant" (
	"room_id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"since" timestamp with time zone NOT NULL,
	"last_action_at" timestamp with time zone NOT NULL,
	CONSTRAINT "room_occupant_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "room_occupant" ADD CONSTRAINT "room_occupant_room_id_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."room"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_occupant" ADD CONSTRAINT "room_occupant_user_id_staff_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."staff_user"("id") ON DELETE no action ON UPDATE no action;