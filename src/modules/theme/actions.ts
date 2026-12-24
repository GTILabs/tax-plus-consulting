"use server";

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { getDb } from "@/lib/db";
import { pgCode, UNDEFINED_TABLE } from "@/lib/db/errors";
import { themeTemplates } from "@/lib/db/schema";
import { requireAdmin } from "@/modules/admin/session";
import { getSite } from "@/modules/content/data";
import { savePage } from "@/modules/pages/actions";
import { isPageKey } from "@/modules/pages/registry";
import { listPageRows } from "@/modules/pages/repo";
import { resolvePages } from "@/modules/pages/service";
import { parseDoc } from "./doc";
import { defaultDoc, isPartKey, parts, type TemplateDoc } from "./registry";
import { getTemplate, THEME_TAG, workingDoc, type AdminTemplate } from "./repo";

export type ThemeResult = { ok: true; id?: string; doc?: TemplateDoc } | { ok: false; error: string; fieldErrors?: Record<string, string> };

const GONE: ThemeResult = { ok: false, error: "Template ini sudah dihapus." };

async function write(run: () => Promise<unknown>): Promise<ThemeResult> {
  try {
    await run();
    return { ok: true };
  } catch (error) {
    if (pgCode(error) === UNDEFINED_TABLE) return { ok: false, error: "Database belum diperbarui untuk Theme Builder. Jalankan migrasi database terlebih dahulu." };
    throw error;
  }
}

/** Updates a template; the built-in one gets its row on the first change. */
function upsert(t: AdminTemplate, adminId: string, values: Partial<typeof themeTemplates.$inferInsert>) {
  const set = { ...values, updatedAt: new Date(), updatedBy: adminId };
  if (!t.builtIn) return getDb().update(themeTemplates).set(set).where(eq(themeTemplates.id, t.id));
  return getDb().insert(themeTemplates).values({ id: t.id, part: t.part, name: t.name, ...set }).onConflictDoUpdate({ target: themeTemplates.id, set });
}

/** Adds a draft template that starts as a copy of the built-in one. */
export async function createTemplate(part: string): Promise<ThemeResult> {
  const admin = await requireAdmin("pages");
  if (!isPartKey(part)) return { ok: false, error: "Bagian tidak dikenal." };
  const base = await getTemplate(`${part}-default`);
  const id = randomUUID();
  const doc = base ? workingDoc(base) : defaultDoc(part);
  const result = await write(() =>
    getDb()
      .insert(themeTemplates)
      .values({ id, part, name: `${parts[part].label} baru`, draft: { ...doc, include: [], exclude: [] }, updatedBy: admin.id }),
  );
  return result.ok ? { ok: true, id } : result;
}

export async function renameTemplate(id: string, name: string): Promise<ThemeResult> {
  const admin = await requireAdmin("pages");
  const t = await getTemplate(id);
  if (!t) return GONE;
  const clean = name.trim().slice(0, 60);
  if (!clean) return { ok: false, error: "Nama template wajib diisi." };
  return write(() => upsert(t, admin.id, { name: clean }));
}

/** Keeps the editor's changes without showing them to visitors. */
export async function saveDraft(id: string, input: unknown): Promise<ThemeResult> {
  const admin = await requireAdmin("pages");
  const t = await getTemplate(id);
  if (!t) return GONE;
  const parsed = parseDoc(t.part, input);
  if (!parsed) return { ok: false, error: "Isi template tidak dapat dibaca. Muat ulang halaman ini." };
  if (Object.keys(parsed.errors).length) return { ok: false, error: "Ada isian yang perlu diperbaiki.", fieldErrors: parsed.errors };
  return write(() => upsert(t, admin.id, { draft: parsed.doc }));
}

/** Saves and shows the template on the site. */
export async function publishTemplate(id: string, input: unknown): Promise<ThemeResult> {
  const admin = await requireAdmin("pages");
  const t = await getTemplate(id);
  if (!t) return GONE;
  const parsed = parseDoc(t.part, input);
  if (!parsed) return { ok: false, error: "Isi template tidak dapat dibaca. Muat ulang halaman ini." };
  if (Object.keys(parsed.errors).length) return { ok: false, error: "Ada isian yang perlu diperbaiki sebelum terbit.", fieldErrors: parsed.errors };
  if (!t.builtIn && !parsed.doc.include.length) return { ok: false, error: "Tentukan dulu di mana template ini tampil, di tab Syarat tampil." };
  const result = await write(() => upsert(t, admin.id, { published: parsed.doc, draft: null, publishedAt: new Date() }));
  if (result.ok) updateTag(THEME_TAG);
  return result;
}

/** Takes a template off the site; its content stays as a draft. The built-in one falls back to the original design. */
export async function unpublishTemplate(id: string): Promise<ThemeResult> {
  const admin = await requireAdmin("pages");
  const t = await getTemplate(id);
  if (!t) return GONE;
  const result = await write(() => upsert(t, admin.id, { draft: workingDoc(t), published: null, publishedAt: null }));
  if (result.ok) updateTag(THEME_TAG);
  return result;
}

/** Drops unpublished changes; returns what the editor should show. */
export async function discardDraft(id: string): Promise<ThemeResult> {
  const admin = await requireAdmin("pages");
  const t = await getTemplate(id);
  if (!t) return GONE;
  const result = await write(() => upsert(t, admin.id, { draft: null }));
  return result.ok ? { ok: true, doc: workingDoc({ ...t, draft: null }) } : result;
}

export async function deleteTemplate(id: string): Promise<ThemeResult> {
  await requireAdmin("pages");
  const t = await getTemplate(id);
  if (!t) return GONE;
  if (t.builtIn) return { ok: false, error: "Template bawaan tidak bisa dihapus." };
  await getDb().delete(themeTemplates).where(eq(themeTemplates.id, id));
  updateTag(THEME_TAG);
  return { ok: true };
}

/** Title and meta description of a page, from the SEO tab of the header and footer editor. */
export async function savePageSearch(input: { key: string; seoTitle: string; metaDescription: string }) {
  await requireAdmin("pages");
  if (!isPageKey(input.key)) return { ok: false as const, error: "Halaman tidak dikenal." };
  const [rows, site] = await Promise.all([listPageRows(), getSite()]);
  return savePage({ key: input.key, data: { ...resolvePages(rows, site)[input.key], seoTitle: input.seoTitle, metaDescription: input.metaDescription } });
}
