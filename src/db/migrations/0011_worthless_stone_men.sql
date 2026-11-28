CREATE TABLE "texture_generation" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"method" text NOT NULL,
	"category" text NOT NULL,
	"input_hash" text NOT NULL,
	"credits" integer NOT NULL,
	"status" text NOT NULL,
	"request_id" text,
	"maps" jsonb,
	"error" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "texture_generation" ADD CONSTRAINT "texture_generation_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "texture_generation_user_id_idx" ON "texture_generation" USING btree ("user_id");