"use server";

import { desc, eq, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { getDb } from "@/lib/db";
import { pgCode, UNDEFINED_TABLE, UNIQUE_VIOLATION } from "@/lib/db/errors";
import { cmsRedirects, landingPages, landingVersions } from "@/lib/db/schema";
import { requireAdmin } from "@/modules/admin/session";
import type { SaveResult } from "@/modules/cms/actions";
import { schemaFor, type ImageValue } from "@/modules/cms/fields";
import { recordMove } from "@/modules/pages/moves";
import { REDIRECTS_TAG } from "@/modules/pages/repo";
import { pageSlugError } from "@/modules/pages/slugs";
import { parseLanding } from "./doc";
import { blankDoc, landingFields, slugify, starterDoc, type LandingDoc } from "./registry";
import { getLandingRow, getVersion, LANDING_TAG, listVersions, storedLanding, VERSIONS_KEPT, workingLanding, type LandingVersion } from "./repo";

export type LandingResult = { ok: true; id?: string; doc?: LandingDoc; versions?: LandingVersion[] } | { ok: false; error: string; fieldErrors?: Record<string, string> };

const GONE: LandingResult = { ok: false, error: "Halaman ini sudah dihapus." };
const UNREADABLE: LandingResult = { ok: false, error: "Isi halaman tidak dapat dibaca. Muat ulang halaman ini." };

/** Creates a draft page: "blank", "starter" or a copy of the page with this id. */
export async function createLanding(input: { title: string; from: string }): Promise<LandingResult> {
  const admin = await requireAdmin("pages");
  const title = input.title.trim().slice(0, 60);
  const base = slugify(title);
  if (!base) return { ok: false, error: "Nama halaman wajib diisi." };
  let doc = input.from === "starter" ? starterDoc() : blankDoc();
  if (input.from !== "starter" && input.from !== "blank") {
    const source = await getLandingRow(input.from);
    if (!source) return GONE;
    doc = workingLanding(source);
  }
  try {
    // The first free address: "promo", "promo-2", "promo-3"…
    let slug = base;
    for (let n = 2; n < 50 && (await pageSlugError(slug, {})); n++) slug = `${base}-${n}`;
    const [row] = await getDb().insert(landingPages).values({ title, slug, draft: doc, updatedBy: admin.id }).returning({ id: landingPages.id });
    return { ok: true, id: row.id };
  } catch (error) {
    if (pgCode(error) === UNDEFINED_TABLE) return { ok: false, error: "Database belum diperbarui untuk landing page. Jalankan migrasi database terlebih dahulu." };
    if (pgCode(error) === UNIQUE_VIOLATION) return { ok: false, error: "Nama ini baru saja dipakai. Coba sekali lagi." };
    throw error;
  }
}

/** Keeps the editor's changes without showing them to visitors. */
export async function saveLandingDraft(id: string, input: unknown): Promise<LandingResult> {
  const admin = await requireAdmin("pages");
  if (!(await getLandingRow(id))) return GONE;
  const parsed = parseLanding(input);
  if (!parsed) return UNREADABLE;
  if (Object.keys(parsed.errors).length) return { ok: false, error: "Ada isian yang perlu diperbaiki.", fieldErrors: parsed.errors };
  await getDb().update(landingPages).set({ draft: parsed.doc, updatedAt: new Date(), updatedBy: admin.id }).where(eq(landingPages.id, id));
  return { ok: true };
}

/** Saves, shows the page on the site and adds it to the history. */
export async function publishLanding(id: string, input: unknown): Promise<LandingResult> {
  const admin = await requireAdmin("pages");
  const row = await getLandingRow(id);
  if (!row) return GONE;
  const parsed = parseLanding(input);
  if (!parsed) return UNREADABLE;
  if (Object.keys(parsed.errors).length) return { ok: false, error: "Ada isian yang perlu diperbaiki sebelum terbit.", fieldErrors: parsed.errors };
  if (!parsed.doc.blocks.length) return { ok: false, error: "Halaman masih kosong. Tambahkan minimal satu bagian." };
  // A page or an old address may have taken the slug since this draft was made.
  const slugError = await pageSlugError(row.slug, { landing: id });
  if (slugError) return { ok: false, error: `Slug: ${slugError}` };
  const now = new Date();
  await getDb().transaction(async (tx) => {
    await tx.update(landingPages).set({ published: parsed.doc, draft: null, publishedAt: now, updatedAt: now, updatedBy: admin.id }).where(eq(landingPages.id, id));
    await tx.insert(landingVersions).values({ pageId: id, doc: parsed.doc, createdAt: now, createdBy: admin.id });
    const old = await tx.select({ id: landingVersions.id }).from(landingVersions).where(eq(landingVersions.pageId, id)).orderBy(desc(landingVersions.createdAt)).offset(VERSIONS_KEPT);
    if (old.length) await tx.delete(landingVersions).where(inArray(landingVersions.id, old.map((v) => v.id)));
    // The address is a page now, not a redirect.
    await tx.delete(cmsRedirects).where(eq(cmsRedirects.source, `/${row.slug}`));
  });
  updateTag(LANDING_TAG);
  updateTag(REDIRECTS_TAG);
  return { ok: true, versions: await listVersions(id) };
}

/** Takes the page off the site; its content stays as a draft. */
export async function unpublishLanding(id: string): Promise<LandingResult> {
  const admin = await requireAdmin("pages");
  const row = await getLandingRow(id);
  if (!row) return GONE;
  await getDb().update(landingPages).set({ draft: workingLanding(row), published: null, publishedAt: null, updatedAt: new Date(), updatedBy: admin.id }).where(eq(landingPages.id, id));
  updateTag(LANDING_TAG);
  return { ok: true };
}

/** Drops unpublished changes; returns what the editor should show. */
export async function discardLandingDraft(id: string): Promise<LandingResult> {
  const admin = await requireAdmin("pages");
  const row = await getLandingRow(id);
  if (!row) return GONE;
  const live = storedLanding(row.published);
  if (!live) return { ok: false, error: "Halaman ini belum pernah terbit, jadi tidak ada versi untuk dikembalikan." };
  await getDb().update(landingPages).set({ draft: null, updatedAt: new Date(), updatedBy: admin.id }).where(eq(landingPages.id, id));
  return { ok: true, doc: live };
}

/** The content of an earlier version, for the editor to continue from. */
export async function readLandingVersion(id: string, versionId: string): Promise<LandingResult> {
  await requireAdmin("pages");
  const doc = await getVersion(id, versionId);
  return doc ? { ok: true, doc } : { ok: false, error: "Versi ini sudah tidak ada." };
}

export async function deleteLanding(id: string): Promise<LandingResult> {
  await requireAdmin("pages");
  const row = await getLandingRow(id);
  if (!row) return GONE;
  await getDb().delete(landingPages).where(eq(landingPages.id, id));
  updateTag(LANDING_TAG);
  return { ok: true };
}

/** Title, SEO and address; live right away, unlike the content. */
export async function saveLandingSeo(input: { id: string; data: unknown }): Promise<SaveResult> {
  const admin = await requireAdmin("pages");
  const invalid = (fieldErrors: Record<string, string>): SaveResult => ({ ok: false, error: "Periksa kembali isian yang ditandai.", fieldErrors });
  const parsed = schemaFor(landingFields).safeParse(input.data);
  if (!parsed.success) return invalid(Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])));
  const data = parsed.data as unknown as { title: string; slug: string; seoTitle: string; metaDescription: string; focusKeyword: string; shareImage: ImageValue | null; noindex: boolean };
  const row = await getLandingRow(input.id);
  if (!row) return { ok: false, error: "Halaman ini sudah dihapus." };
  const moved = data.slug !== row.slug;
  const slugError = moved ? await pageSlugError(data.slug, { landing: row.id }) : null;
  if (slugError) return invalid({ slug: slugError });
  try {
    await getDb().transaction(async (tx) => {
      await tx
        .update(landingPages)
        .set({ ...data, updatedAt: new Date(), updatedBy: admin.id })
        .where(eq(landingPages.id, row.id));
      if (moved && row.published) await recordMove(tx, `/${row.slug}`, `/${data.slug}`, admin.id);
    });
  } catch (error) {
    if (pgCode(error) === UNIQUE_VIOLATION) return invalid({ slug: "Slug ini sudah dipakai halaman lain." });
    throw error;
  }
  updateTag(LANDING_TAG);
  if (moved) updateTag(REDIRECTS_TAG);
  return { ok: true };
}
