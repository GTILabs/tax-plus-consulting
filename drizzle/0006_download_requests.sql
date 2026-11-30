CREATE TYPE "public"."download_delivery" AS ENUM('email', 'direct');--> statement-breakpoint
CREATE TYPE "public"."download_email_status" AS ENUM('sent', 'failed', 'skipped', 'none');--> statement-breakpoint
CREATE TABLE "download_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resource_slug" text NOT NULL,
	"resource_title" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"company" text,
	"whatsapp" text,
	"consent_data" boolean NOT NULL,
	"consent_news" boolean DEFAULT false NOT NULL,
	"delivery" "download_delivery" NOT NULL,
	"email_status" "download_email_status" DEFAULT 'none' NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"download_count" integer DEFAULT 0 NOT NULL,
	"first_download_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "download_requests_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE INDEX "download_requests_created_at_idx" ON "download_requests" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "download_requests_email_idx" ON "download_requests" USING btree ("email");