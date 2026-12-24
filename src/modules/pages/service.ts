import "server-only";

import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { notFound, permanentRedirect } from "next/navigation";
import type { CmsPageRow } from "@/lib/db/schema";
import type { ImageValue } from "@/modules/cms/fields";
import { getSite, type Site } from "@/modules/content/data";
import { pageSearchTitle, serviceSearchTitle } from "@/modules/content/seo";
import { DEFAULT_SHARE_IMAGE, SITE_NAME } from "@/modules/content/site";
import { pageDefs, pageKeys, type PageKey, type PageLinks } from "./registry";
import { listPageRows, listRedirects, PAGES_TAG, REDIRECTS_TAG } from "./repo";

export type Page = {
  key: PageKey;
  slug: string;
  href: string;
  title: string;
  heading: string;
  headingMark: string;
  seoTitle: string;
  metaDescription: string;
  focusKeyword: string;
  shareImage: ImageValue | null;
  noindex: boolean;
};

async function savedPages(): Promise<CmsPageRow[]> {
  "use cache";
  cacheLife("max");
  cacheTag(PAGES_TAG);
  return listPageRows();
}

/** What a page says when nothing was edited. */
export function pageDefaults(key: PageKey, site: Site) {
  const def = pageDefs[key];
  const home = key === "home";
  return {
    slug: def.slug,
    title: def.title,
    heading: def.heading?.[0] ?? "",
    headingMark: def.heading?.[1] ?? "",
    seoTitle: home ? site.title : def.seoTitle,
    metaDescription: home ? site.description : def.metaDescription.replace("{whatsapp}", site.contact.whatsappDisplay),
  };
}

/** Defaults with the saved changes on top. */
export function resolvePages(rows: CmsPageRow[], site: Site): Record<PageKey, Page> {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  return Object.fromEntries(
    pageKeys.map((key): [PageKey, Page] => {
      const d = pageDefaults(key, site);
      const row = byKey.get(key);
      const slug = row?.slug ?? d.slug;
      return [
        key,
        {
          key,
          slug,
          href: `/${slug}`,
          title: row?.title ?? d.title,
          heading: row?.heading ?? d.heading,
          headingMark: row?.headingMark ?? d.headingMark,
          seoTitle: row?.seoTitle ?? d.seoTitle,
          metaDescription: row?.metaDescription ?? d.metaDescription,
          focusKeyword: row?.focusKeyword ?? "",
          shareImage: row?.shareImage ?? null,
          noindex: row?.noindex ?? false,
        },
      ];
    }),
  ) as Record<PageKey, Page>;
}

export async function getPages() {
  const [rows, site] = await Promise.all([savedPages(), getSite()]);
  return resolvePages(rows, site);
}

export async function getPage(key: PageKey) {
  return (await getPages())[key];
}

export async function getPageLinks(): Promise<PageLinks> {
  const pages = await getPages();
  return Object.fromEntries(pageKeys.map((k) => [k, { href: pages[k].href, title: pages[k].title }])) as PageLinks;
}

type Seo = { title: string; description: string; path: string; shareImage?: ImageValue | null; noindex?: boolean };

/** Metadata of a page, service or landing page from its SEO fields. */
export function seoMetadata({ title, description, path, shareImage, noindex }: Seo): Metadata {
  const image = shareImage ? { url: shareImage.src, width: shareImage.width, height: shareImage.height } : DEFAULT_SHARE_IMAGE;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    ...(noindex && { robots: { index: false, follow: true } }),
    // A page's openGraph replaces the root layout's one, so the shared fields are repeated.
    openGraph: { type: "website", locale: "id_ID", siteName: SITE_NAME, title, description, images: [image] },
  };
}

export async function pageMetadata(key: PageKey): Promise<Metadata> {
  const page = await getPage(key);
  return seoMetadata({
    title: key === "home" ? page.seoTitle : pageSearchTitle(page.seoTitle),
    description: page.metaDescription,
    path: page.href,
    shareImage: page.shareImage,
    noindex: page.noindex,
  });
}

export function serviceMetadata(
  service: { name: string; subtitle: string; seoTitle: string; intro: string; metaDescription: string; shareImage: ImageValue | null; noindex: boolean },
  path: string,
): Metadata {
  return seoMetadata({
    title: serviceSearchTitle(service.seoTitle || `${service.name}: ${service.subtitle}`),
    description: service.metaDescription || service.intro,
    path,
    shareImage: service.shareImage,
    noindex: service.noindex,
  });
}

async function redirectMap(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("max");
  cacheTag(REDIRECTS_TAG);
  return Object.fromEntries((await listRedirects()).map((r) => [r.source, r.target]));
}

/** Where a path without a page has moved to, if anywhere. */
export async function redirectTarget(path: string) {
  const map = await redirectMap();
  return Object.hasOwn(map, path) ? map[path] : undefined;
}

/** Ends the render of a path without a page: permanent redirect when it moved, otherwise 404. */
export async function redirectOr404(path: string): Promise<never> {
  const target = await redirectTarget(path);
  if (target) permanentRedirect(target);
  notFound();
}
