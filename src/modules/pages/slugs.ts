import "server-only";

import { listLandingRows } from "@/modules/landing/repo";
import { getSite } from "@/modules/content/data";
import { isLegacySource } from "./paths";
import { RESERVED_SLUGS, SLUG, type PageKey } from "./registry";
import { listPageRows } from "./repo";
import { resolvePages } from "./service";

/** Why a page can't live at this slug; null when it can. `except` is the page asking. */
export async function pageSlugError(slug: string, except: { page?: PageKey; landing?: string }): Promise<string | null> {
  if (!SLUG.test(slug)) return "Gunakan huruf kecil, angka, dan tanda hubung saja.";
  if (RESERVED_SLUGS.includes(slug)) return "Alamat ini dipakai sistem. Pilih slug lain.";
  const [rows, site, landings] = await Promise.all([listPageRows(), getSite(), listLandingRows()]);
  const other = Object.values(resolvePages(rows, site)).find((p) => p.key !== except.page && p.slug === slug) ?? landings.find((l) => l.id !== except.landing && l.slug === slug);
  if (other) return `Slug ini sudah dipakai halaman ${other.title}.`;
  if (isLegacySource(`/${slug}`)) return "Alamat ini sudah dipakai redirect dari situs lama. Pilih slug lain.";
  return null;
}
