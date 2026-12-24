import { routes } from "./navigation";
import { SITE_NAME, siteUrl } from "./site";

/** Same separator as the title template in src/app/layout.tsx. */
export const TITLE_SUFFIX = ` — ${SITE_NAME}`;
/** Google shows roughly 60 characters of a title before it cuts it off. */
export const TITLE_MAX = 60;

/**
 * The full <title> of an article: its SEO title (or title), plus the site name only
 * when that still fits, so the words people searched for are not the ones cut off.
 * The admin search preview uses the same rule.
 */
export function articleSearchTitle(article: { title: string; seoTitle?: string }) {
  return pageSearchTitle(article.seoTitle || article.title);
}

/** Same rule for the site's own pages. */
export function pageSearchTitle(title: string) {
  const base = title.trim();
  return base.length + TITLE_SUFFIX.length <= TITLE_MAX ? base + TITLE_SUFFIX : base;
}

/** Service titles are capped at 45 characters and always carry the site name. */
export const serviceSearchTitle = (title: string) => title.trim() + TITLE_SUFFIX;

export function articleSearchDescription(article: { excerpt: string; metaDescription?: string }) {
  return (article.metaDescription || article.excerpt).trim();
}

/** Codes available in the title and meta description patterns of an article template. */
export const SEO_CODES = ["{judul}", "{ringkasan}", "{kategori}", "{nama_situs}"];

/**
 * Title and description of an article in Google. The template's patterns (Theme Builder →
 * Single Post → SEO) fill in only what the article doesn't set itself.
 */
export function articleSearch(
  article: { title: string; excerpt: string; category: string; seoTitle?: string; metaDescription?: string },
  patterns: { titlePattern: string; descriptionPattern: string },
) {
  const codes: Record<string, string> = { judul: article.title, ringkasan: article.excerpt, kategori: article.category, nama_situs: SITE_NAME };
  const fill = (pattern: string) => pattern.replace(/\{(\w+)\}/g, (code, name: string) => codes[name] ?? code).trim();
  return {
    title: article.seoTitle || !patterns.titlePattern ? articleSearchTitle(article) : fill(patterns.titlePattern),
    description: article.metaDescription || !patterns.descriptionPattern ? articleSearchDescription(article) : fill(patterns.descriptionPattern),
  };
}

/**
 * BreadcrumbList for the visible breadcrumb, starting at Beranda. Google needs a URL on every
 * item but the last, so menu groups without a page of their own ("FAQ & Unduhan") are left out.
 */
export function breadcrumbJsonLd(crumbs: { label: string; href?: string }[], homeLabel = "Beranda") {
  const items = [{ label: homeLabel, href: routes.home }, ...crumbs].filter((c, i, all) => c.href || i === all.length - 1);
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      ...(c.href && { item: `${siteUrl}${c.href === "/" ? "" : c.href}` }),
    })),
  };
}
