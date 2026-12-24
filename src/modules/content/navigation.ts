export const routes = {
  home: "/",
  about: "/tentang-kami",
  services: "/layanan",
  service: (slug: string) => `/layanan/${slug}`,
  articles: "/artikel",
  article: (slug: string) => `/artikel/${slug}`,
  career: "/karier",
  contact: "/kontak",
  privacy: "/kebijakan-privasi",
  faq: "/faq",
  forms: "/formulir-pajak",
  resources: "/unduhan",
  resource: (slug: string) => `/unduhan/${slug}`,
  resourceFile: (slug: string) => `/unduhan/${slug}/file`,
  adminLogin: "/admin/login",
} as const;

/** Anchor of a group on /faq: FAQ categories by their ID, services by their slug without "tax-" (#faq-compliance). */
export const faqAnchor = (id: string) => `faq-${id.replace(/^tax-/, "")}`;

/** Main menu: Beranda · Layanan · Tentang Kami · Artikel · FAQ & Unduhan · Karier · Kontak. */
export const mainMenu = [
  { href: routes.home, label: "Beranda" },
  { href: routes.services, label: "Layanan", dropdown: "services" },
  { href: routes.about, label: "Tentang Kami" },
  { href: routes.articles, label: "Artikel" },
  { href: routes.resources, label: "FAQ & Unduhan", dropdown: "resources", also: [routes.faq] },
  { href: routes.career, label: "Karier" },
  { href: routes.contact, label: "Kontak" },
] as const;
