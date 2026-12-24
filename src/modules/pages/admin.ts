import "server-only";

import type { KeywordUse } from "@/components/admin/cms/seo-analysis";
import type { ImageValue } from "@/modules/cms/fields";
import { listEntries } from "@/modules/cms/repo";
import { getSite } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { pageSearchTitle, serviceSearchTitle } from "@/modules/content/seo";
import type { LandingPageRow } from "@/lib/db/schema";
import { landingKey } from "@/modules/landing/registry";
import { listLandingRows } from "@/modules/landing/repo";
import { pageDefs, pageKeys, type PageKey } from "./registry";
import { listPageRows } from "./repo";
import { resolvePages, type Page } from "./service";

/** Admin key of a service page: "service-<entry id>". */
export const serviceKey = (id: string) => `service-${id}`;

type ServiceData = {
  name: string;
  subtitle: string;
  intro: string;
  seoTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  shareImage?: ImageValue | null;
  noindex?: boolean;
};

export type AdminPage = {
  /** Last part of /admin/pages/… */
  key: string;
  name: string;
  href: string;
  /** Full title as Google shows it. */
  searchTitle: string;
  focusKeyword: string;
  noindex: boolean;
  /** Where its texts are edited, for pages with content in another menu. */
  content: { href: string; label: string } | null;
  source: { type: "page"; page: Page } | { type: "service"; id: string; slug: string; data: ServiceData } | { type: "landing"; row: LandingPageRow };
};

const contentOf: Partial<Record<PageKey, { href: string; label: string }>> = {
  home: { href: "/admin/settings/home", label: "Isi beranda" },
  services: { href: "/admin/content/services", label: "Isi layanan" },
  about: { href: "/admin/settings/about", label: "Isi halaman" },
  articles: { href: "/admin/content/articles", label: "Artikel" },
  faq: { href: "/admin/content/faqCategories", label: "Isi FAQ" },
  resources: { href: "/admin/content/resources", label: "File" },
  forms: { href: "/admin/content/taxForms", label: "Formulir" },
  career: { href: "/admin/settings/career", label: "Isi halaman" },
  contact: { href: "/admin/settings/general", label: "Data kontak" },
};

/** Every page of the site for the admin list, landing pages first, services right under Layanan. Reads the database, not the cache. */
export async function listAdminPages(): Promise<AdminPage[]> {
  const [rows, site, services, landings] = await Promise.all([listPageRows(), getSite(), listEntries("services"), listLandingRows()]);
  const pages = resolvePages(rows, site);
  const own = pageKeys.flatMap((key): AdminPage[] => {
    const page = pages[key];
    const own: AdminPage = {
      key,
      name: page.title,
      href: page.href,
      searchTitle: key === "home" ? page.seoTitle : pageSearchTitle(page.seoTitle),
      focusKeyword: page.focusKeyword,
      noindex: page.noindex,
      content: contentOf[key] ?? null,
      source: { type: "page", page },
    };
    if (key !== "services") return [own];
    return [
      own,
      ...services.map((s): AdminPage => {
        const data = s.data as ServiceData;
        return {
          key: serviceKey(s.id),
          name: data.name,
          href: routes.service(s.slug ?? ""),
          searchTitle: serviceSearchTitle(data.seoTitle || `${data.name}: ${data.subtitle}`),
          focusKeyword: data.focusKeyword ?? "",
          noindex: data.noindex ?? false,
          content: { href: `/admin/content/services/${s.id}`, label: "Isi layanan" },
          source: { type: "service", id: s.id, slug: s.slug ?? "", data },
        };
      }),
    ];
  });
  return [
    ...landings.map(
      (row): AdminPage => ({
        key: landingKey(row.id),
        name: row.title,
        href: `/${row.slug}`,
        searchTitle: pageSearchTitle(row.seoTitle || row.title),
        focusKeyword: row.focusKeyword,
        noindex: row.noindex,
        content: null,
        source: { type: "landing", row },
      }),
    ),
    ...own,
  ];
}

/** Keywords of the other pages and the articles, for "keyword sudah dipakai". */
export async function keywordsInUse(pages: AdminPage[], exceptKey: string): Promise<KeywordUse[]> {
  const articles = await listEntries("articles");
  return [
    ...pages.filter((p) => p.key !== exceptKey).map((p) => ({ name: p.name, href: p.href, focusKeyword: p.focusKeyword })),
    ...articles.map((a) => {
      const d = a.data as { title?: string; focusKeyword?: string };
      return { name: d.title ?? "", href: routes.article(a.slug ?? ""), focusKeyword: d.focusKeyword ?? "" };
    }),
  ].filter((k) => k.focusKeyword);
}

export const lockedReason = (page: AdminPage) => (page.source.type === "page" ? pageDefs[page.source.page.key].locked : undefined);
