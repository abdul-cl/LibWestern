CREATE TABLE "building_summaries" (
	"id" serial PRIMARY KEY NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"lid" integer NOT NULL,
	"booked_ratio_next_2h" real,
	"booked_ratio_today" real,
	"phase" text NOT NULL,
	"day_type" text NOT NULL,
	"half_hour" smallint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "slot_changes" (
	"id" serial PRIMARY KEY NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"lid" integer NOT NULL,
	"eid" integer NOT NULL,
	"slot_start" timestamp with time zone NOT NULL,
	"booked" boolean NOT NULL
);
--> statement-breakpoint
CREATE INDEX "slot_changes_eid_slot_captured_idx" ON "slot_changes" USING btree ("eid","slot_start","captured_at" DESC NULLS LAST);