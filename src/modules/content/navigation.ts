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
