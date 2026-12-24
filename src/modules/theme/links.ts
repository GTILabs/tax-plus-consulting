import "server-only";

import { getServices, getSite, waLink } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { isPageKey } from "@/modules/pages/registry";
import { getPageLinks } from "@/modules/pages/service";
import { getResources } from "@/modules/resources/data";

export type ResolvedLink = { href: string; label: string; external: boolean };
export type LinkItem = { label: string; target: string; url: string };

/** Everything links in a template can point at, looked up once per render. */
export async function linkContext() {
  const [site, pages, services, resources] = await Promise.all([getSite(), getPageLinks(), getServices(), getResources()]);
  const kinds = new Set(resources.map((r) => r.kind));
  const hasResources = resources.length > 0;

  /** The link of a menu or footer item; null hides one that has nothing to show yet. */
  function resolve(item: LinkItem): ResolvedLink | null {
    const own = item.label.trim();
    if (item.target.startsWith("page:")) {
      const key = item.target.slice(5);
      if (!isPageKey(key)) return null;
      // Without published files the page has nothing to offer, so its links lead to the FAQ.
      const page = pages[key === "resources" && !hasResources ? "faq" : key];
      return { href: page.href, label: own || pages[key].title, external: false };
    }
    if (item.target === "resources#formulir") return kinds.has("Formulir") ? { href: `${routes.resources}#formulir`, label: own || "Formulir", external: false } : null;
    if (item.target === "resources#kertas-kerja") return kinds.has("Kertas kerja") ? { href: `${routes.resources}#kertas-kerja`, label: own || "Kertas Kerja", external: false } : null;
    if (item.target === "whatsapp") return { href: waLink(site, site.messages.freeConsult), label: own || "Chat WhatsApp", external: true };
    if (item.target === "consult") return { href: "#konsultasi", label: own || "Konsultasi gratis", external: false };
    return item.url ? { href: item.url, label: own || item.url, external: /^https?:/.test(item.url) } : null;
  }

  const dropdown = (name: string) =>
    name === "services"
      ? services.map((s) => ({ href: routes.service(s.slug), label: s.name, description: s.subtitle }))
      : name === "resources"
        ? [
            { href: pages.faq.href, label: pages.faq.title, description: "Jawaban pertanyaan pajak yang sering diajukan" },
            ...(hasResources ? [{ href: pages.resources.href, label: pages.resources.title, description: "Unduh gratis, cukup isi nama dan email" }] : []),
          ]
        : [];

  return { site, pages, services, resolve, dropdown };
}
