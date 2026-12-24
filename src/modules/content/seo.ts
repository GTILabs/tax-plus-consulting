import { SITE_NAME } from "./site";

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
  const base = (article.seoTitle || article.title).trim();
  return base.length + TITLE_SUFFIX.length <= TITLE_MAX ? base + TITLE_SUFFIX : base;
}

export function articleSearchDescription(article: { excerpt: string; metaDescription?: string }) {
  return (article.metaDescription || article.excerpt).trim();
}
