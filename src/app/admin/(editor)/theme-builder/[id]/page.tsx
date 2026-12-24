import { notFound } from "next/navigation";
import { ThemeEditor } from "@/components/admin/theme/ThemeEditor";
import { requireAdmin } from "@/modules/admin/session";
import { getArticleCategories, getArticles } from "@/modules/content/data";
import { siteUrl } from "@/modules/content/site";
import { pageKeys } from "@/modules/pages/registry";
import { getPages } from "@/modules/pages/service";
import { defaultDoc } from "@/modules/theme/registry";
import { getTemplate, workingDoc } from "@/modules/theme/repo";

export const metadata = { title: "Theme Builder" };

export default async function ThemeEditorPage({ params }: PageProps<"/admin/theme-builder/[id]">) {
  await requireAdmin("pages");
  const template = await getTemplate((await params).id);
  if (!template) notFound();
  const [pages, articles] = await Promise.all([getPages(), getArticles()]);
  const categories = await getArticleCategories(articles);
  return (
    <ThemeEditor
      id={template.id}
      part={template.part}
      name={template.name}
      builtIn={template.builtIn}
      live={!!template.published}
      hasDraft={!!template.draft}
      initial={workingDoc(template)}
      original={defaultDoc(template.part)}
      siteUrl={siteUrl}
      pages={pageKeys.map((key) => ({ key, title: pages[key].title, href: pages[key].href, seoTitle: pages[key].seoTitle, metaDescription: pages[key].metaDescription }))}
      categories={categories}
      articles={articles.map(({ slug, title, excerpt, category }) => ({ slug, title, excerpt, category }))}
    />
  );
}
