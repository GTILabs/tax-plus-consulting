import { boolean, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { ImageValue } from "@/modules/cms/fields";
import type { Journey } from "@/modules/journey/types";

export const consultationStatus = pgEnum("consultation_status", ["new", "contacted", "closed"]);

/** Consultation requests submitted through the "Konsultasi gratis" form. */
export const consultationRequests = pgTable(
  "consultation_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    company: text("company"),
    email: text("email"),
    whatsapp: text("whatsapp").notNull(),
    /** Only filled by the previous form version. */
    sector: text("sector"),
    message: text("message"),
    /** Topic slug from src/modules/consultations/topics.ts. */
    topic: text("topic").notNull().default("umum"),
    status: consultationStatus("status").notNull().default("new"),
    /** Source and pages the visitor opened before sending the form (src/modules/journey); null when not recorded. */
    journey: jsonb("journey").$type<Journey>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("consultation_requests_created_at_idx").on(t.createdAt)],
);

export type ConsultationRequest = typeof consultationRequests.$inferSelect;
export type NewConsultationRequest = typeof consultationRequests.$inferInsert;

export const downloadDelivery = pgEnum("download_delivery", ["email", "direct"]);
export const downloadEmailStatus = pgEnum("download_email_status", ["sent", "failed", "skipped", "none"]);

/**
 * "Unduhan masuk": one row per download form sent on /unduhan/[slug]. The link in the
 * email carries a random token; only its SHA-256 is stored, with the link's expiry.
 */
export const downloadRequests = pgTable(
  "download_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Slug and title of the CMS "resources" entry at the time of the request. */
    resourceSlug: text("resource_slug").notNull(),
    resourceTitle: text("resource_title").notNull(),
    name: text("name").notNull(),
    /** Stored lowercase. */
    email: text("email").notNull(),
    company: text("company"),
    whatsapp: text("whatsapp"),
    /** Required consent to process the data to send the file. */
    consentData: boolean("consent_data").notNull(),
    /** Optional, separate consent to receive tax updates by email. */
    consentNews: boolean("consent_news").notNull().default(false),
    delivery: downloadDelivery("delivery").notNull(),
    emailStatus: downloadEmailStatus("email_status").notNull().default("none"),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    downloadCount: integer("download_count").notNull().default(0),
    firstDownloadAt: timestamp("first_download_at", { withTimezone: true }),
    /** Source and pages the visitor opened before sending the form (src/modules/journey); null when not recorded. */
    journey: jsonb("journey").$type<Journey>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("download_requests_created_at_idx").on(t.createdAt), index("download_requests_email_idx").on(t.email)],
);

export type DownloadRequest = typeof downloadRequests.$inferSelect;

export const adminRole = pgEnum("admin_role", ["super_admin", "admin", "user"]);

/**
 * CMS users. Emails are stored lowercase; passwords as scrypt hashes (src/modules/admin/password.ts).
 * An invited user has no password until they open the activation link.
 */
export const adminUsers = pgTable("admin_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  phone: text("phone"),
  role: adminRole("role").notNull().default("user"),
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  activatedAt: timestamp("activated_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});

/** Admin sessions. The id is the SHA-256 of the cookie token, so a leaked table can't be replayed. */
export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("admin_sessions_user_id_idx").on(t.userId)],
);

export const adminTokenKind = pgEnum("admin_token_kind", ["reset", "invite"]);

/** One-time links emailed to admins (password reset, invitation). Only the SHA-256 of the token is stored. */
export const adminPasswordResets = pgTable(
  "admin_password_resets",
  {
    id: text("id").primaryKey(),
    kind: adminTokenKind("kind").notNull().default("reset"),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("admin_password_resets_user_id_idx").on(t.userId)],
);

export const cmsStatus = pgEnum("cms_status", ["draft", "published"]);

/**
 * One row per item of a CMS collection (articles, services, team, ...). `data` holds
 * the fields, validated by the collection's schema in src/modules/cms/collections.
 */
export const cmsEntries = pgTable(
  "cms_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    collection: text("collection").notNull(),
    slug: text("slug"),
    status: cmsStatus("status").notNull().default("published"),
    sort: integer("sort").notNull().default(0),
    data: jsonb("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    updatedBy: uuid("updated_by").references(() => adminUsers.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("cms_entries_collection_slug_idx").on(t.collection, t.slug),
    index("cms_entries_collection_sort_idx").on(t.collection, t.sort),
  ],
);

/**
 * "Riwayat aktivitas" on the edit screen of an article: one row per save that changed something
 * (src/modules/cms/activity.ts). Deleted together with the entry.
 */
export const cmsEntryActivity = pgTable(
  "cms_entry_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => cmsEntries.id, { onDelete: "cascade" }),
    action: text("action", { enum: ["created", "created_published", "updated", "published", "unpublished"] }).notNull(),
    /** Names of the fields that changed; null when not recorded (edits from before the log existed). */
    fields: jsonb("fields").$type<string[]>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => adminUsers.id, { onDelete: "set null" }),
  },
  (t) => [index("cms_entry_activity_entry_idx").on(t.entryId, t.createdAt)],
);

/** Single-record CMS settings (contact details, homepage blocks, ...), keyed by name. */
export const cmsSettings = pgTable("cms_settings", {
  key: text("key").primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => adminUsers.id, { onDelete: "set null" }),
});

/**
 * Titles, SEO and address of the site's own pages (super admin menu "Page"). One row per page,
 * only once it has been edited; null = the default in src/modules/pages/registry.ts.
 */
export const cmsPages = pgTable("cms_pages", {
  /** Page key from the registry ("about", "contact", ...). */
  key: text("key").primaryKey(),
  slug: text("slug").unique(),
  title: text("title"),
  heading: text("heading"),
  headingMark: text("heading_mark"),
  seoTitle: text("seo_title"),
  metaDescription: text("meta_description"),
  focusKeyword: text("focus_keyword"),
  shareImage: jsonb("share_image").$type<ImageValue>(),
  noindex: boolean("noindex").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => adminUsers.id, { onDelete: "set null" }),
});

/** Permanent redirects: "auto" when a slug changes, "manual" from the admin's Redirect screen. */
export const cmsRedirects = pgTable("cms_redirects", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Old path, decoded, without a trailing slash: /artikel/judul-lama. */
  source: text("source").notNull().unique(),
  /** Path on this site or a full https:// address. */
  target: text("target").notNull(),
  kind: text("kind", { enum: ["auto", "manual"] }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by").references(() => adminUsers.id, { onDelete: "set null" }),
});

/**
 * Theme Builder templates (src/modules/theme). `published` is what visitors see, `draft` holds
 * unpublished changes; both are validated by parseDoc. The built-in template of a part has the id
 * "<part>-default" and a row only once it has been edited.
 */
export const themeTemplates = pgTable("theme_templates", {
  id: text("id").primaryKey(),
  /** header, footer or post. */
  part: text("part").notNull(),
  name: text("name").notNull(),
  draft: jsonb("draft"),
  published: jsonb("published"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => adminUsers.id, { onDelete: "set null" }),
});

export type ThemeTemplateRow = typeof themeTemplates.$inferSelect;
/**
 * Landing pages from the drag and drop editor (src/modules/landing). `published` is what visitors
 * see, `draft` holds unpublished changes; both are validated by parseLanding.
 */
export const landingPages = pgTable("landing_pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  seoTitle: text("seo_title").notNull().default(""),
  metaDescription: text("meta_description").notNull().default(""),
  focusKeyword: text("focus_keyword").notNull().default(""),
  shareImage: jsonb("share_image").$type<ImageValue>(),
  noindex: boolean("noindex").notNull().default(false),
  draft: jsonb("draft"),
  published: jsonb("published"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => adminUsers.id, { onDelete: "set null" }),
});

/** Every published version of a landing page, newest kept (menu "Riwayat"). */
export const landingVersions = pgTable(
  "landing_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => landingPages.id, { onDelete: "cascade" }),
    doc: jsonb("doc").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => adminUsers.id, { onDelete: "set null" }),
  },
  (t) => [index("landing_versions_page_idx").on(t.pageId, t.createdAt)],
);

export type LandingPageRow = typeof landingPages.$inferSelect;
export type CmsPageRow = typeof cmsPages.$inferSelect;
export type CmsRedirect = typeof cmsRedirects.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
export type CmsEntryActivity = typeof cmsEntryActivity.$inferSelect;
export type CmsEntry = typeof cmsEntries.$inferSelect;
