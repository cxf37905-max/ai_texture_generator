CREATE TABLE "payment_refund_request" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"admin_user_id" text NOT NULL,
	"payment_id" text NOT NULL,
	"mode" text NOT NULL,
	"amount" integer NOT NULL,
	"currency" text NOT NULL,
	"reclaim_by_grant" jsonb NOT NULL,
	"status" text NOT NULL,
	"refund_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "payment_refund_request" ADD CONSTRAINT "payment_refund_request_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_refund_request" ADD CONSTRAINT "payment_refund_request_admin_user_id_user_id_fk" FOREIGN KEY ("admin_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payment_refund_request_payment_idx" ON "payment_refund_request" USING btree ("payment_id");--> statement-breakpoint
CREATE INDEX "payment_refund_request_user_idx" ON "payment_refund_request" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_refund_request_refund_idx" ON "payment_refund_request" USING btree ("refund_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_refund_request_active_payment_idx" ON "payment_refund_request" USING btree ("payment_id") WHERE "payment_refund_request"."status" in ('submitting', 'pending', 'review', 'unknown');