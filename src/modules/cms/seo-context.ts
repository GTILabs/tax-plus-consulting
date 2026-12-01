import "server-only";

import type { SeoContext } from "@/components/admin/cms/SeoPanel";
import { siteUrl } from "@/modules/content/site";
import { listEntries } from "./repo";

/** Other articles (for "keyword already used" and internal link ideas) and the site URL. */
export async function seoContext(currentId: string | null): Promise<SeoContext> {
  const rows = await listEntries("articles");
  const others = rows
    .filter((r) => r.id !== currentId)
    .map((r) => {
      const d = r.data as { title?: string; slug?: string; focusKeyword?: string };
      return { slug: d.slug ?? "", title: d.title ?? "", focusKeyword: d.focusKeyword ?? "" };
    });
  return { others, siteUrl };
}
