"use server";

import { list, put } from "@vercel/blob";
import { and, eq, ne, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import type { z } from "zod";
import { getDb } from "@/lib/db";
import { cmsEntries, cmsSettings } from "@/lib/db/schema";
import { pgCode, UNDEFINED_TABLE, UNIQUE_VIOLATION } from "@/lib/db/errors";
import { requireAdmin } from "@/modules/admin/session";
import { entryPath, recordMove, renameCondition, renameReferences } from "@/modules/pages/moves";
import { isLegacySource } from "@/modules/pages/paths";
import { SLUG } from "@/modules/pages/registry";
import { REDIRECTS_TAG } from "@/modules/pages/repo";
import { THEME_TAG } from "@/modules/theme/repo";
import { changedFields, logActivity } from "./activity";
import { collections, isCollectionKey, isSettingsKey, permissionFor, settings } from "./collections";
import { MAX_UPLOAD_BYTES, schemaFor, type Field, type FileValue } from "./fields";
import { collectionTag, listEntries, settingsTag } from "./repo";
import { sanitizeData } from "./sanitize";

export type SaveResult = { ok: true; id?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join(".")] ??= issue.message;
  return out;
}

const invalid = (errors: Record<string, string>): SaveResult => ({
  ok: false,
  error: "Periksa kembali isian yang ditandai.",
  fieldErrors: errors,
});

export async function saveEntry(input: { collection: string; id: string | null; data: unknown; status: "draft" | "published" }): Promise<SaveResult> {
  if (!isCollectionKey(input.collection)) return { ok: false, error: "Koleksi tidak dikenal." };
  const def = collections[input.collection];
  const admin = await requireAdmin(permissionFor(def));
  const parsed = schemaFor(def.fields).safeParse(input.data);
  if (!parsed.success) return invalid(fieldErrors(parsed.error));
  const data = sanitizeData(def.fields, parsed.data as Record<string, unknown>);

  let slug: string | null = null;
  if ("slugField" in def) {
    slug = String(data[def.slugField] ?? "");
    if (!SLUG.test(slug))
      return invalid({
        [def.slugField]: "Gunakan huruf kecil, angka, dan tanda hubung saja.",
      });
    const path = entryPath(input.collection, slug);
    if (path && isLegacySource(path)) return invalid({ [def.slugField]: "Alamat ini sudah dipakai redirect dari situs lama. Pilih slug lain." });
  }
  const status = "drafts" in def && def.drafts ? input.status : "published";
  if (status === "published") {
    const missing = (def.fields as readonly Field[]).filter((f) => f.requiredToPublish && !String(data[f.name] ?? "").trim());
    if (missing.length) {
      return {
        ok: false,
        error: `${missing.map((f) => f.label).join(", ")} wajib diisi sebelum terbit. Simpan sebagai draf bila belum siap.`,
        fieldErrors: Object.fromEntries(missing.map((f) => [f.name, `${f.label} wajib diisi sebelum terbit`])),
      };
    }
  }
  const db = getDb();
  // Article categories are referenced by name: keep names unique, and remember the old one to rename it in articles.
  let renamedFrom: string | null = null;
  if (input.collection === "articleCategories") {
    const name = String(data.name);
    const others = await db
      .select({ data: cmsEntries.data })
      .from(cmsEntries)
      .where(and(eq(cmsEntries.collection, "articleCategories"), input.id ? ne(cmsEntries.id, input.id) : undefined));
    if (others.some((o) => String((o.data as { name?: string }).name ?? "").toLowerCase() === name.toLowerCase())) {
      return invalid({ name: "Nama kategori ini sudah ada." });
    }
    if (input.id) {
      const [old] = await db.select({ data: cmsEntries.data }).from(cmsEntries).where(eq(cmsEntries.id, input.id));
      const oldName = String((old?.data as { name?: string } | undefined)?.name ?? "");
      if (oldName && oldName !== name) renamedFrom = oldName;
    }
  }
  let moved = false;
  /** The entry as it was before this save, for the activity log. */
  let before: { data: unknown; status: "draft" | "published" } | null = null;
  try {
    if (input.id) {
      const { id, collection } = input;
      const isEntry = and(eq(cmsEntries.id, id), eq(cmsEntries.collection, collection));
      const found = await db.transaction(async (tx) => {
        const [old] = await tx.select({ slug: cmsEntries.slug, status: cmsEntries.status, data: cmsEntries.data }).from(cmsEntries).where(isEntry).for("update");
        if (!old) return false;
        before = { data: old.data, status: old.status };
        await tx.update(cmsEntries).set({ data, slug, status, updatedAt: new Date(), updatedBy: admin.id }).where(isEntry);
        if (!old.slug || !slug || old.slug === slug) return true;
        await renameReferences(tx, collection, old.slug, slug);
        // A published page that moves leaves a permanent redirect at its old address.
        const from = entryPath(collection, old.slug);
        const to = entryPath(collection, slug);
        if (from && to && old.status === "published") await recordMove(tx, from, to, admin.id);
        moved = true;
        return true;
      });
      if (!found) return { ok: false, error: "Data ini sudah dihapus." };
    } else {
      const existing = await listEntries(input.collection);
      const sort = existing.reduce((max, e) => Math.max(max, e.sort), -1) + 1;
      const [row] = await db
        .insert(cmsEntries)
        .values({
          collection: input.collection,
          data,
          slug,
          status,
          sort,
          updatedBy: admin.id,
        })
        .returning({ id: cmsEntries.id });
      input.id = row.id;
    }
  } catch (error) {
    if (pgCode(error) === UNIQUE_VIOLATION && "slugField" in def) {
      return invalid({ [def.slugField]: "Slug ini sudah dipakai item lain." });
    }
    // Only a slug change needs the newer tables (redirects, templates); it was rolled back.
    if (pgCode(error) === UNDEFINED_TABLE) return { ok: false, error: "Slug belum bisa diubah karena database belum diperbarui. Jalankan migrasi database terlebih dahulu." };
    throw error;
  }
  if (input.collection === "articles" && input.id) {
    await logActivity({ entryId: input.id, userId: admin.id, from: before, to: status, fields: before ? changedFields(def.fields, before, data) : null });
  }
  if (renamedFrom) {
    await db
      .update(cmsEntries)
      .set({
        data: sql`jsonb_set(${cmsEntries.data}, '{category}', to_jsonb(${String(data.name)}::text))`,
      })
      .where(and(eq(cmsEntries.collection, "articles"), sql`${cmsEntries.data}->>'category' = ${renamedFrom}`));
    updateTag(collectionTag("articles"));
    await renameCondition(db, "category", renamedFrom, String(data.name)).catch((error) => {
      // No templates yet to rename in.
      if (pgCode(error) !== UNDEFINED_TABLE) throw error;
    });
    updateTag(THEME_TAG);
  }
  updateTag(collectionTag(input.collection));
  if (moved) {
    updateTag(REDIRECTS_TAG);
    updateTag(THEME_TAG);
    updateTag(collectionTag("resources"));
  }
  return { ok: true, id: input.id };
}

/** Articles that use the category, so one in use is not deleted from under them. */
async function articlesInCategory(id: string) {
  const db = getDb();
  const [row] = await db
    .select({ data: cmsEntries.data })
    .from(cmsEntries)
    .where(and(eq(cmsEntries.id, id), eq(cmsEntries.collection, "articleCategories")));
  const name = String((row?.data as { name?: string } | undefined)?.name ?? "");
  if (!name) return 0;
  const used = await db
    .select({ id: cmsEntries.id })
    .from(cmsEntries)
    .where(and(eq(cmsEntries.collection, "articles"), sql`${cmsEntries.data}->>'category' = ${name}`));
  return used.length;
}

export async function deleteEntry(collection: string, id: string): Promise<SaveResult> {
  await requireAdmin("content.delete");
  if (!isCollectionKey(collection)) return { ok: false, error: "Koleksi tidak dikenal." };
  await requireAdmin(permissionFor(collections[collection]));
  if (collection === "articleCategories") {
    const used = await articlesInCategory(id);
    if (used)
      return {
        ok: false,
        error: `Kategori ini masih dipakai ${used} artikel (termasuk draf). Pindahkan artikelnya ke kategori lain dulu.`,
      };
  }
  await getDb()
    .delete(cmsEntries)
    .where(and(eq(cmsEntries.id, id), eq(cmsEntries.collection, collection)));
  updateTag(collectionTag(collection));
  return { ok: true };
}

/** Moves an entry one place up or down in a manually ordered collection. */
export async function moveEntry(collection: string, id: string, direction: -1 | 1) {
  if (!isCollectionKey(collection) || collections[collection].order !== "manual") return;
  await requireAdmin(permissionFor(collections[collection]));
  const ids = (await listEntries(collection)).map((e) => e.id);
  const from = ids.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  const db = getDb();
  await Promise.all(ids.map((entryId, sort) => db.update(cmsEntries).set({ sort }).where(eq(cmsEntries.id, entryId))));
  updateTag(collectionTag(collection));
  refresh();
}

export async function saveSettings(input: { key: string; data: unknown }): Promise<SaveResult> {
  const admin = await requireAdmin("settings");
  if (!isSettingsKey(input.key)) return { ok: false, error: "Pengaturan tidak dikenal." };
  const def = settings[input.key];
  const parsed = schemaFor(def.fields).safeParse(input.data);
  if (!parsed.success) return invalid(fieldErrors(parsed.error));
  const data = sanitizeData(def.fields, parsed.data as Record<string, unknown>);
  await getDb()
    .insert(cmsSettings)
    .values({ key: input.key, data, updatedBy: admin.id })
    .onConflictDoUpdate({
      target: cmsSettings.key,
      set: { data, updatedAt: new Date(), updatedBy: admin.id },
    });
  updateTag(settingsTag(input.key));
  return { ok: true };
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml", "image/avif"];
const FILE_TYPES = [
  "application/pdf",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export type UploadResult = ({ ok: true } & FileValue) | { ok: false; error: string };

/** Stores an image or document in Vercel Blob and returns its public URL. */
export async function uploadAsset(formData: FormData): Promise<UploadResult> {
  await requireAdmin();
  const file = formData.get("file");
  const kind = formData.get("kind") === "file" ? "file" : "image";
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Pilih file terlebih dahulu." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "Ukuran file maksimal 4 MB." };
  if (!(kind === "image" ? IMAGE_TYPES : FILE_TYPES).includes(file.type)) {
    return {
      ok: false,
      error: kind === "image" ? "Format gambar harus JPG, PNG, WebP, GIF, AVIF, atau SVG." : "Format file harus PDF, Excel, atau Word.",
    };
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN)
    return {
      ok: false,
      error: "Penyimpanan file (Vercel Blob) belum dikonfigurasi.",
    };
  const safeName =
    file.name
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, "-")
      .replace(/^-+|-+$/g, "") || "file";
  const blob = await put(`cms/${kind === "image" ? "images" : "files"}/${safeName}`, file, {
    access: "public",
    addRandomSuffix: true,
    contentType: file.type,
  });
  return {
    ok: true,
    url: blob.url,
    name: file.name,
    sizeKb: Math.max(1, Math.round(file.size / 1024)),
  };
}

export type MediaImage = { url: string; name: string; uploadedAt: string };

/** Images already uploaded through the CMS, newest first: the editor's "Pustaka media". */
export async function listMediaImages(): Promise<{ ok: true; images: MediaImage[] } | { ok: false; error: string }> {
  await requireAdmin();
  if (!process.env.BLOB_READ_WRITE_TOKEN)
    return {
      ok: false,
      error: "Penyimpanan file (Vercel Blob) belum dikonfigurasi.",
    };
  const images: MediaImage[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "cms/images/", limit: 1000, cursor });
    for (const b of page.blobs) {
      images.push({
        url: b.url,
        name: b.pathname.replace(/^cms\/images\//, ""),
        uploadedAt: b.uploadedAt.toISOString(),
      });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor && images.length < 3000);
  images.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  return { ok: true, images: images.slice(0, 120) };
}
