CREATE TABLE "cms_entry_activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_id" uuid NOT NULL,
	"action" text NOT NULL,
	"fields" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid
);
--> statement-breakpoint
ALTER TABLE "cms_entry_activity" ADD CONSTRAINT "cms_entry_activity_entry_id_cms_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."cms_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cms_entry_activity" ADD CONSTRAINT "cms_entry_activity_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cms_entry_activity_entry_idx" ON "cms_entry_activity" USING btree ("entry_id","created_at");--> statement-breakpoint
-- What is known from before the log: when each article was created and last edited. The creator was
-- never stored, so it is left empty unless the article was not edited since.
INSERT INTO "cms_entry_activity" ("entry_id", "action", "created_at", "created_by")
SELECT "id", 'created', "created_at", CASE WHEN "updated_at" <= "created_at" + interval '1 minute' THEN "updated_by" END
FROM "cms_entries" WHERE "collection" = 'articles';--> statement-breakpoint
INSERT INTO "cms_entry_activity" ("entry_id", "action", "created_at", "created_by")
SELECT "id", 'updated', "updated_at", "updated_by"
FROM "cms_entries" WHERE "collection" = 'articles' AND "updated_at" > "created_at" + interval '1 minute';
