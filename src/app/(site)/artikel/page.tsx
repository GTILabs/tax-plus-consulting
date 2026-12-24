import type { Metadata } from "next";
import { ArticleBrowser } from "@/components/articles/ArticleBrowser";
import { DownloadSection } from "@/components/sections/DownloadSection";
import { PageHero, PageTitle } from "@/components/sections/PageHero";
import { SocialSection } from "@/components/sections/SocialSection";
import { articleCardData } from "@/modules/content/articles";
import { getArticleCategories, getArticles, getSite, waLink } from "@/modules/content/data";
import { getPage, pageMetadata } from "@/modules/pages/service";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("articles");

export default async function ArticlesPage() {
  const page = await getPage("articles");
  const [site, articles] = await Promise.all([getSite(), getArticles()]);
  return (
    <>
      <PageHero
        crumbs={[{ label: page.title }]}
        kicker="Artikel & Insight"
        title={<PageTitle page={page} />}
        sub="Ringkasan regulasi terbaru, panduan Coretax, dan pelajaran dari kasus pemeriksaan dan sengketa."
        photo="/images/photos/team/team-10.jpg"
        photoPosition="50% 25%"
        actions={
          <div className="ctas">
            <a className="btn btn-gold" href={waLink(site)} target="_blank" rel="noopener noreferrer">
              Tanya lewat WhatsApp
            </a>
          </div>
        }
      />
      <section>
        <div className="in">
          <ArticleBrowser articles={articles.map(articleCardData)} categories={await getArticleCategories(articles)} />
        </div>
      </section>
      <DownloadSection />
      <SocialSection />
    </>
  );
}
