CREATE TABLE "operating_event" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"actor" text,
	"visitor" text,
	"label" text,
	"currency" text,
	"amount" integer,
	"detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "operating_event_kind_time" ON "operating_event" USING btree ("kind","occurred_at");--> statement-breakpoint
CREATE INDEX "operating_event_actor_time" ON "operating_event" USING btree ("actor","occurred_at");--> statement-breakpoint
CREATE INDEX "operating_event_visitor_time" ON "operating_event" USING btree ("visitor","occurred_at");