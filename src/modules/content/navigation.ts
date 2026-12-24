import type { PageKey } from "@/modules/pages/registry";

/** Fixed addresses. Pages whose slug can change (Tentang Kami, FAQ, Kontak, ...) come from getPageLinks(). */
export const routes = {
  home: "/",
  services: "/layanan",
  service: (slug: string) => `/layanan/${slug}`,
  articles: "/artikel",
  article: (slug: string) => `/artikel/${slug}`,
  resources: "/unduhan",
  resource: (slug: string) => `/unduhan/${slug}`,
  resourceFile: (slug: string) => `/unduhan/${slug}/file`,
  adminLogin: "/admin/login",
} as const;

/** Anchor of a group on the FAQ page: FAQ categories by their ID, services by their slug without "tax-" (#faq-compliance). */
export const faqAnchor = (id: string) => `faq-${id.replace(/^tax-/, "")}`;

type MenuItem = { page: PageKey; /** Replaces the page's own title. */ label?: string; dropdown?: "services" | "resources"; also?: PageKey[] };

/** Main menu: Beranda · Layanan · Tentang Kami · Artikel · FAQ & Unduhan · Karier · Kontak. */
export const mainMenu: MenuItem[] = [
  { page: "home" },
  { page: "services", dropdown: "services" },
  { page: "about" },
  { page: "articles" },
  { page: "resources", label: "FAQ & Unduhan", dropdown: "resources", also: ["faq"] },
  { page: "career" },
  { page: "contact" },
];
