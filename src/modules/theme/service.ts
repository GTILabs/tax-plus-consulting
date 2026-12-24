import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { getArticles } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { landingKey } from "@/modules/landing/registry";
import { getLandingPages } from "@/modules/landing/service";
import { isPageKey } from "@/modules/pages/registry";
import { getPageLinks } from "@/modules/pages/service";
import { pickTemplate, type Matcher, type Rule } from "./match";
import { defaultDoc, defaultId, type Condition, type PartKey, type TemplateDoc } from "./registry";
import { listTemplateRows, THEME_TAG } from "./repo";
import { parseDoc } from "./doc";

type Live = { id: string; doc: TemplateDoc };

async function publishedTemplates(part: PartKey): Promise<Live[]> {
  "use cache";
  cacheLife("max");
  cacheTag(THEME_TAG);
  const rows = (await listTemplateRows()).filter((r) => r.part === part && r.published);
  rows.sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
  return rows.flatMap((r) => {
    const parsed = parseDoc(part, r.published, true);
    return parsed ? [{ id: r.id, doc: parsed.doc }] : [];
  });
}

async function rulesFor(conditions: Condition[]): Promise<Rule[]> {
  const [links, articles, landings] = await Promise.all([getPageLinks(), getArticles(), getLandingPages()]);
  return conditions.map((c): Rule => {
    switch (c.type) {
      case "all":
        return { prefix: "/", weight: 0 };
      case "services":
        return { prefix: routes.service(""), weight: 1 };
      case "resources":
        return { prefix: routes.resource(""), weight: 1 };
      case "articles":
        return { prefix: routes.article(""), weight: 1 };
      case "category":
        return { exact: articles.filter((a) => a.category === c.value).map((a) => routes.article(a.slug)), weight: 2 };
      case "article":
        return { exact: [routes.article(c.value)], weight: 3 };
      case "page":
        return { exact: isPageKey(c.value) ? [links[c.value].href] : landings.filter((l) => landingKey(l.id) === c.value).map((l) => l.href), weight: 3 };
    }
  });
}

/** Live templates of a part: the special ones with where they apply, and the one for everywhere else. */
export async function getTheme(part: PartKey): Promise<{ base: TemplateDoc; special: { id: string; doc: TemplateDoc; matcher: Matcher }[] }> {
  const live = await publishedTemplates(part);
  const special = await Promise.all(
    live
      .filter((t) => t.id !== defaultId(part))
      .map(async (t) => {
        const [include, exclude] = await Promise.all([rulesFor(t.doc.include), rulesFor(t.doc.exclude)]);
        return { ...t, matcher: { include, exclude } };
      }),
  );
  return { base: live.find((t) => t.id === defaultId(part))?.doc ?? defaultDoc(part), special };
}

/** The article template for one article. */
export async function getPostTemplate(slug: string): Promise<TemplateDoc> {
  const { base, special } = await getTheme("post");
  const i = pickTemplate(special.map((t) => t.matcher), routes.article(slug));
  return i < 0 ? base : special[i].doc;
}
