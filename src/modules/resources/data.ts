import "server-only";

import { getCollectionEntries, getSettings } from "@/modules/cms/read";
import { routes } from "@/modules/content/navigation";
import { indexable } from "@/modules/content/site";

/*
 * Files in the menu "FAQ & Unduhan" (CMS collection "resources"). The live site shows
 * published files only; staging also shows drafts, so the client can review them first.
 * The stored file URL never leaves the server: pages get `PublicResource`, and the file
 * itself goes out through /unduhan/[slug]/file after the form (see ./service).
 */

const entries = () => getCollectionEntries("resources", !indexable);

type Entry = Awaited<ReturnType<typeof entries>>[number];

export type PublicResource = Omit<Entry, "file"> & { sizeKb: number; href: string };

function toPublic({ file, ...r }: Entry): PublicResource {
  return { ...r, sizeKb: file?.sizeKb ?? 0, href: routes.resource(r.slug) };
}

export async function getResources() {
  return (await entries()).filter((r) => r.file).map(toPublic);
}

export async function getResource(slug: string) {
  const r = (await entries()).find((e) => e.slug === slug && e.file);
  return r && toPublic(r);
}

/** Server-only: the stored file of a resource, for streaming it after the form. */
export async function getResourceFile(slug: string) {
  const r = (await entries()).find((e) => e.slug === slug);
  return r?.file ? { ...r, file: r.file } : undefined;
}

export async function resourcesForService(serviceSlug: string) {
  return (await getResources()).filter((r) => r.service === serviceSlug);
}

export async function resourcesForArticle(articleSlug: string) {
  return (await getResources()).filter((r) => r.articles.includes(articleSlug));
}

export const DEFAULT_LINK_HOURS = 72;

export async function getDeliverySettings() {
  const s = await getSettings("resources");
  return { delivery: s.delivery, linkHours: s.linkHours > 0 ? s.linkHours : DEFAULT_LINK_HOURS };
}

const versionFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "30 November 2026" from "2026-11-30". */
export function versionLabel(iso: string) {
  return iso ? versionFmt.format(new Date(`${iso}T00:00:00Z`)) : "";
}
