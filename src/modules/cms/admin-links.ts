import "server-only";

import { faqAnchor, routes } from "@/modules/content/navigation";
import { getPageLinks } from "@/modules/pages/service";
import type { CollectionKey } from "./collections";

/** Where an entry appears on the site, for the admin's "Lihat di situs" button. */
export async function publicUrlFor(collection: CollectionKey, slug: string | null): Promise<string | null> {
  const links = await getPageLinks();
  switch (collection) {
    case "articles":
      return slug ? routes.article(slug) : routes.articles;
    case "services":
      return slug ? routes.service(slug) : routes.services;
    case "faqCategories":
      return slug ? `${links.faq.href}#${faqAnchor(slug)}` : links.faq.href;
    case "team":
      return links.about.href;
    case "jobs":
      return links.career.href;
    case "taxForms":
      return links.forms.href;
    case "resources":
      return slug ? routes.resource(slug) : routes.resources;
    default:
      return routes.home;
  }
}
