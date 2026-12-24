"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { getDb } from "@/lib/db";
import { pgCode, UNDEFINED_TABLE, UNIQUE_VIOLATION } from "@/lib/db/errors";
import { cmsEntries, cmsPages, cmsRedirects, cmsSettings } from "@/lib/db/schema";
import { requireAdmin } from "@/modules/admin/session";
import type { SaveResult } from "@/modules/cms/actions";
import type { ImageValue } from "@/modules/cms/fields";
import { schemaFor } from "@/modules/cms/fields";
import { collectionTag, settingsTag } from "@/modules/cms/repo";
import { getSite } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { siteUrl } from "@/modules/content/site";
import { putRedirect, recordMove, renameReferences } from "./moves";
import { isLegacySource, normalizePath } from "./paths";
import { fieldsFor, isPageKey, pageDefs, RESERVED_SLUGS, serviceFields, SLUG, type PageKey } from "./registry";
import { listPageRows, listRedirects, PAGES_TAG, REDIRECTS_TAG } from "./repo";
import { pageDefaults, resolvePages } from "./service";

const invalid = (fieldErrors: Record<string, string>): SaveResult => ({ ok: false, error: "Periksa kembali isian yang ditandai.", fieldErrors });
const NO_TABLE = "Database belum diperbarui untuk fitur ini. Jalankan migrasi database terlebih dahulu.";

type SeoData = {
  title: string;
  heading?: string;
  headingMark?: string;
  slug?: string;
  seoTitle: string;
  metaDescription: string;
  focusKeyword: string;
  shareImage: ImageValue | null;
  noindex?: boolean;
};

/** Saves the title, SEO and address of a built-in page. */
export async function savePage(input: { key: string; data: unknown }): Promise<SaveResult> {
  const admin = await requireAdmin("pages");
  const key = input.key;
  if (!isPageKey(key)) return { ok: false, error: "Halaman tidak dikenal." };
  const parsed = schemaFor(fieldsFor(key)).safeParse(input.data);
  if (!parsed.success) return invalid(Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])));
  const data = parsed.data as unknown as SeoData;

  const [rows, site] = await Promise.all([listPageRows(), getSite()]);
  const pages = resolvePages(rows, site);
  const current = pages[key];
  const slug = pageDefs[key].locked ? current.slug : data.slug!;
  const slugError = slug === current.slug ? null : checkPageSlug(slug, key, pages);
  if (slugError) return invalid({ slug: slugError });

  // Text equal to the default is stored as null, so it keeps following the default.
  const defaults = pageDefaults(key, site);
  const changed = (name: keyof typeof defaults, value: string | undefined) => (value === undefined || value === defaults[name] ? null : value);
  const values = {
    slug: changed("slug", slug),
    title: changed("title", data.title),
    heading: changed("heading", data.heading),
    headingMark: changed("headingMark", data.headingMark),
    // The homepage's title and description are the site-wide ones in the general settings.
    seoTitle: key === "home" ? null : changed("seoTitle", data.seoTitle),
    metaDescription: key === "home" ? null : changed("metaDescription", data.metaDescription),
    focusKeyword: data.focusKeyword || null,
    shareImage: data.shareImage,
    noindex: data.noindex ?? false,
    updatedAt: new Date(),
    updatedBy: admin.id,
  };
  try {
    await getDb().transaction(async (tx) => {
      await tx.insert(cmsPages).values({ key, ...values }).onConflictDoUpdate({ target: cmsPages.key, set: values });
      if (slug !== current.slug) await recordMove(tx, current.href, `/${slug}`, admin.id);
      if (key === "home") {
        const general = { title: data.seoTitle, description: data.metaDescription };
        await tx
          .insert(cmsSettings)
          .values({ key: "general", data: general, updatedBy: admin.id })
          .onConflictDoUpdate({
            target: cmsSettings.key,
            set: { data: sql`${cmsSettings.data} || ${JSON.stringify(general)}::jsonb`, updatedAt: new Date(), updatedBy: admin.id },
          });
      }
    });
  } catch (error) {
    if (pgCode(error) === UNIQUE_VIOLATION) return invalid({ slug: "Slug ini sudah dipakai halaman lain." });
    if (pgCode(error) === UNDEFINED_TABLE) return { ok: false, error: NO_TABLE };
    throw error;
  }
  updateTag(PAGES_TAG);
  if (slug !== current.slug) updateTag(REDIRECTS_TAG);
  if (key === "home") updateTag(settingsTag("general"));
  return { ok: true };
}

function checkPageSlug(slug: string, key: PageKey, pages: ReturnType<typeof resolvePages>) {
  if (!SLUG.test(slug)) return "Gunakan huruf kecil, angka, dan tanda hubung saja.";
  if (RESERVED_SLUGS.includes(slug)) return "Alamat ini dipakai sistem. Pilih slug lain.";
  const other = Object.values(pages).find((p) => p.key !== key && p.slug === slug);
  if (other) return `Slug ini sudah dipakai halaman ${other.title}.`;
  if (isLegacySource(`/${slug}`)) return "Alamat ini sudah dipakai redirect dari situs lama. Pilih slug lain.";
  return null;
}

/** Saves the SEO and address of a service page; its texts stay in the Layanan menu. */
export async function saveServiceSeo(input: { id: string; data: unknown }): Promise<SaveResult> {
  const admin = await requireAdmin("pages");
  const parsed = schemaFor(serviceFields).safeParse(input.data);
  if (!parsed.success) return invalid(Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])));
  const { slug, seoTitle, metaDescription, focusKeyword, shareImage, noindex } = parsed.data as unknown as SeoData & { slug: string };
  if (!SLUG.test(slug)) return invalid({ slug: "Gunakan huruf kecil, angka, dan tanda hubung saja." });
  if (isLegacySource(routes.service(slug))) return invalid({ slug: "Alamat ini sudah dipakai redirect dari situs lama. Pilih slug lain." });

  const db = getDb();
  const isEntry = and(eq(cmsEntries.id, input.id), eq(cmsEntries.collection, "services"));
  const [entry] = await db.select().from(cmsEntries).where(isEntry);
  if (!entry) return { ok: false, error: "Layanan ini sudah dihapus." };
  const old = entry.data as { intro: string };
  const moved = entry.slug !== null && entry.slug !== slug;
  const patch = {
    slug,
    seoTitle,
    metaDescription: metaDescription === old.intro ? "" : metaDescription,
    focusKeyword,
    shareImage,
    noindex: noindex ?? false,
  };
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(cmsEntries)
        .set({ slug, data: sql`${cmsEntries.data} || ${JSON.stringify(patch)}::jsonb`, updatedAt: new Date(), updatedBy: admin.id })
        .where(isEntry);
      if (moved) {
        await recordMove(tx, routes.service(entry.slug!), routes.service(slug), admin.id);
        await renameReferences(tx, "services", entry.slug!, slug);
      }
    });
  } catch (error) {
    if (pgCode(error) === UNIQUE_VIOLATION) return invalid({ slug: "Slug ini sudah dipakai layanan lain." });
    if (pgCode(error) === UNDEFINED_TABLE) return { ok: false, error: NO_TABLE };
    throw error;
  }
  updateTag(collectionTag("services"));
  if (moved) {
    updateTag(REDIRECTS_TAG);
    updateTag(collectionTag("resources"));
  }
  return { ok: true };
}

/** True when a published page answers at this path, so a redirect from it would never run. */
async function isLivePath(path: string) {
  const [rows, site] = await Promise.all([listPageRows(), getSite()]);
  if (Object.values(resolvePages(rows, site)).some((p) => p.href === path)) return true;
  const [, parent, slug, ...rest] = path.split("/");
  const collection = { artikel: "articles", layanan: "services", unduhan: "resources" }[parent];
  if (!collection || !slug || rest.length) return false;
  const [row] = await getDb()
    .select({ id: cmsEntries.id })
    .from(cmsEntries)
    .where(and(eq(cmsEntries.collection, collection), eq(cmsEntries.slug, slug), ne(cmsEntries.status, "draft")))
    .limit(1);
  return !!row;
}

/** Adds or replaces a manual redirect. */
export async function saveRedirect(input: { source: string; target: string }): Promise<SaveResult> {
  const admin = await requireAdmin("pages");
  const source = normalizePath(input.source, siteUrl);
  if (!source || source === "/") return invalid({ source: "Isi alamat lama di situs ini, tanpa tanda ? atau #. Contoh: /artikel/judul-lama" });
  if (/^\/(admin|api|_next)(\/|$)/.test(source)) return invalid({ source: "Alamat ini dipakai sistem dan tidak bisa dialihkan." });
  if (isLegacySource(source)) return invalid({ source: "Alamat ini sudah dialihkan oleh redirect bawaan dari situs lama." });
  if (await isLivePath(source)) return invalid({ source: "Halaman di alamat ini masih aktif, jadi tidak bisa dialihkan." });

  const [, targetPath, hash = ""] = /^([^#]*)(#.*)?$/.exec(input.target.trim()) ?? [];
  let target = targetPath ? normalizePath(targetPath, siteUrl) : null;
  if (target) target += hash;
  else if (/^https:\/\/[^\s/]+\.[^\s]+$/.test(input.target.trim())) target = input.target.trim();
  if (!target) return invalid({ target: "Isi alamat tujuan. Contoh: /layanan/tax-audit atau https://…" });

  const existing = new Map((await listRedirects()).map((r) => [r.source, r.target]));
  // A target that itself moved: go straight to where it ends.
  for (let next = existing.get(target), hops = 0; next && next !== source && hops < 20; next = existing.get(target), hops++) target = next;
  if (target === source || existing.get(target) === source) return invalid({ target: "Tujuan ini mengarah kembali ke alamat lama." });
  try {
    await getDb().transaction((tx) => putRedirect(tx, source, target, "manual", admin.id));
  } catch (error) {
    if (pgCode(error) === UNDEFINED_TABLE) return { ok: false, error: NO_TABLE };
    throw error;
  }
  updateTag(REDIRECTS_TAG);
  return { ok: true };
}

export async function deleteRedirect(id: string): Promise<SaveResult> {
  await requireAdmin("pages");
  await getDb().delete(cmsRedirects).where(eq(cmsRedirects.id, id));
  updateTag(REDIRECTS_TAG);
  return { ok: true };
}
