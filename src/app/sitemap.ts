import type { MetadataRoute } from "next";
import { getEditedAt } from "@/modules/cms/read";
import { getArticles, getServices } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { siteUrl } from "@/modules/content/site";
import { getLandingPages } from "@/modules/landing/service";
import { getPages } from "@/modules/pages/service";
import type { PageKey } from "@/modules/pages/registry";
import { getResources } from "@/modules/resources/data";

/**
 * lastmod only where a real date exists: the last CMS edit, or an article's publish date.
 * Static pages have no stored date, so they go without one rather than claim "today".
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [pages, services, articles, resources, landings, servicesEdited, articlesEdited, resourcesEdited] = await Promise.all([
    getPages(),
    getServices(),
    getArticles(),
    getResources(),
    getLandingPages(),
    getEditedAt("services"),
    getEditedAt("articles"),
    getEditedAt("resources"),
  ]);
  const entry = (path: string, lastModified?: string) => ({ url: `${siteUrl}${path === "/" ? "" : path}`, lastModified });
  /** Pages hidden from Google stay out of the sitemap too. */
  const page = (key: PageKey, lastModified?: string) => (pages[key].noindex ? [] : [entry(pages[key].href, lastModified)]);
  return [
    ...page("home"),
    ...page("about"),
    ...page("services"),
    ...services.filter((s) => !s.noindex).map((s) => entry(routes.service(s.slug), servicesEdited[s.slug])),
    ...page("articles", articles[0]?.publishedAt),
    ...articles.map((a) => entry(routes.article(a.slug), latest(articlesEdited[a.slug], a.publishedAt))),
    ...page("career"),
    ...page("contact"),
    ...page("faq"),
    ...(resources.length ? page("resources") : []),
    ...resources.map((r) => entry(routes.resource(r.slug), resourcesEdited[r.slug])),
    ...page("forms"),
    ...landings.filter((l) => !l.noindex).map((l) => entry(l.href, l.publishedAt)),
    ...page("privacy"),
  ];
}

const latest = (a: string | undefined, b: string) => (a && a > b ? a : b);
