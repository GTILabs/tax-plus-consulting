/**
 * Uploads the files in scripts/seed-data/resources.ts to Vercel Blob and stores each one
 * as a DRAFT in the CMS collection "resources" (Formulir & kertas kerja). Drafts show on
 * the staging site only; an admin publishes them once the client has approved the files.
 * Entries whose slug already exists are skipped, so it is safe to re-run.
 *
 *   bun --env-file=.env.local scripts/import-resources.ts <folder with the files>
 */
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { put } from "@vercel/blob";
import { and, eq, max } from "drizzle-orm";
import { collections } from "../src/modules/cms/collections";
import { schemaFor } from "../src/modules/cms/fields";
import { db, pool, schema } from "./db";
import { resources } from "./seed-data/resources";

const dir = process.argv[2];
if (!dir) throw new Error("Usage: bun scripts/import-resources.ts <folder with the files>");
if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("BLOB_READ_WRITE_TOKEN is not set (vercel env pull .env.local).");

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
const validate = schemaFor(collections.resources.fields);
const [{ last }] = await db.select({ last: max(schema.cmsEntries.sort) }).from(schema.cmsEntries).where(eq(schema.cmsEntries.collection, "resources"));
let sort = (last ?? -1) + 1;

for (const r of resources) {
  const [existing] = await db
    .select({ id: schema.cmsEntries.id })
    .from(schema.cmsEntries)
    .where(and(eq(schema.cmsEntries.collection, "resources"), eq(schema.cmsEntries.slug, r.slug)));
  if (existing) {
    console.log(`skip  ${r.slug} (exists)`);
    continue;
  }
  const path = join(dir, r.file);
  const ext = r.file.split(".").pop()!.toLowerCase();
  // Random suffix: the Blob store is public, so the URL must not be guessable. The site never shows it.
  const blob = await put(`cms/files/${r.slug}.${ext}`, readFileSync(path), { access: "public", addRandomSuffix: true, contentType: MIME[ext] });
  const data = validate.parse({
    ...r,
    preview: { src: `/images/unduhan/pratinjau/${r.slug}.webp`, width: 1000, height: 620 },
    file: { url: blob.url, name: r.file, sizeKb: Math.max(1, Math.round(statSync(path).size / 1024)) },
  });
  await db.insert(schema.cmsEntries).values({ collection: "resources", slug: r.slug, sort: sort++, status: "draft", data });
  console.log(`draft ${r.slug}`);
}

await pool.end();
