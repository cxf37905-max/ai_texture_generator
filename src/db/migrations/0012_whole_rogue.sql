ALTER TABLE "texture_generation" ADD COLUMN "stored_maps" jsonb;--> statement-breakpoint
ALTER TABLE "texture_generation" ADD COLUMN "prompt" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "texture_generation" ADD COLUMN "preview_settings" jsonb;--> statement-breakpoint
ALTER TABLE "texture_generation" ADD COLUMN "completed_at" timestamp;--> statement-breakpoint
ALTER TABLE "texture_generation" ADD COLUMN "next_check_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "texture_generation" ADD COLUMN "lease_until" timestamp;--> statement-breakpoint
CREATE INDEX "texture_generation_user_method_created_idx" ON "texture_generation" USING btree ("user_id","method","created_at");--> statement-breakpoint
CREATE INDEX "texture_generation_pending_idx" ON "texture_generation" USING btree ("status","next_check_at");
--> statement-breakpoint
UPDATE "texture_generation" SET "status" = 'saving' WHERE "status" = 'completed' AND "stored_maps" IS NULL AND "maps" IS NOT NULL;
