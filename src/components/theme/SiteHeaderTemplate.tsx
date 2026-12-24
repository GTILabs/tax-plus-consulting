import { SiteHeader, type HeaderBlock } from "@/components/layout/SiteHeader";
import { linkContext, type LinkItem } from "@/modules/theme/links";
import type { TemplateDoc } from "@/modules/theme/registry";

/** Fills a header template with the site's current links and passes it to the client component. */
export async function SiteHeaderTemplate({ doc, preview }: { doc: TemplateDoc; preview?: boolean; uncounted?: boolean }) {
  const { site, pages, resolve, dropdown } = await linkContext();
  const blocks = doc.blocks.flatMap((b): HeaderBlock[] => {
    const p = b.props;
    switch (b.type) {
      case "logo":
        return [{ id: b.id, type: "logo", height: Number(p.height) || 38 }];
      case "menu":
        return [
          {
            id: b.id,
            type: "menu",
            items: (p.items as (LinkItem & { dropdown: string })[]).flatMap((item) => {
              const link = resolve(item);
              if (!link) return [];
              const active = item.dropdown === "resources" ? [pages.resources.href, pages.faq.href] : link.external ? [] : [link.href];
              return [{ ...link, active, children: dropdown(item.dropdown) }];
            }),
          },
        ];
      case "button": {
        const link = resolve(p as LinkItem);
        return link ? [{ id: b.id, type: "button", link }] : [];
      }
      case "text":
        return [{ id: b.id, type: "text", text: String(p.text) }];
      case "social":
        return [{ id: b.id, type: "social", links: site.social.map(({ id, label, url }) => ({ id, label, url })) }];
      case "html":
        return [{ id: b.id, type: "html", html: String(p.html), css: String(p.css) }];
      default:
        return [];
    }
  });
  return <SiteHeader data={{ navy: doc.style.background === "navy", sticky: doc.style.sticky === true, blocks, preview }} />;
}
