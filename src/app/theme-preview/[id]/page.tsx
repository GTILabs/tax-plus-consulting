import { notFound } from "next/navigation";
import { PreviewBridge } from "@/components/admin/builder/PreviewBridge";
import { SiteShell } from "@/components/layout/SiteShell";
import { AboutPage } from "@/components/pages/AboutPage";
import { ArticleView } from "@/components/theme/ArticleView";
import { requireAdmin } from "@/modules/admin/session";
import { getArticles } from "@/modules/content/data";
import { getTemplate, workingDoc } from "@/modules/theme/repo";

/*
 * What the Theme Builder editor shows in its frame: the real site with the unpublished template.
 * Outside /admin, whose stylesheet would change how the site looks.
 */

export const metadata = { title: "Pratinjau", robots: { index: false, follow: false } };
export const instant = false;

export default async function ThemePreviewPage({ params, searchParams }: PageProps<"/theme-preview/[id]">) {
  await requireAdmin("pages");
  const [{ id }, { artikel }] = await Promise.all([params, searchParams]);
  const template = await getTemplate(id);
  if (!template) notFound();
  const doc = workingDoc(template);
  if (template.part !== "post") {
    return (
      <>
        <PreviewBridge footer={template.part === "footer"} />
        <SiteShell theme={{ [template.part]: doc }}>
          <AboutPage />
        </SiteShell>
      </>
    );
  }
  const articles = await getArticles();
  const article = articles.find((a) => a.slug === artikel) ?? articles[0];
  return (
    <>
      <PreviewBridge />
      <SiteShell theme={{}}>{article ? <ArticleView article={article} template={doc} preview /> : <p className="in">Belum ada artikel yang tayang.</p>}</SiteShell>
    </>
  );
}
