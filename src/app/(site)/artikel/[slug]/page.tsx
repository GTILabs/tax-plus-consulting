import type { Metadata } from "next";
import { JsonLd } from "@/components/sections/Faq";
import { ArticleView } from "@/components/theme/ArticleView";
import { getEditedAt } from "@/modules/cms/read";
import { ARTICLE_AUTHOR, coverAlt } from "@/modules/content/articles";
import { getArticle, getArticleAuthor, getArticles } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { articleSearch, articleSearchDescription, breadcrumbJsonLd } from "@/modules/content/seo";
import { SITE_NAME, siteUrl } from "@/modules/content/site";
import { getPageLinks, redirectOr404 } from "@/modules/pages/service";
import { getPostTemplate } from "@/modules/theme/service";

/** The first visit to an address waits for its page, so redirects and 404s are sent with their real status. */
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return (await getArticles()).map((a) => ({ slug: a.slug }));
}

/** Uploaded covers are absolute Blob URLs; launch covers live under /public. */
const absolute = (src: string) => (src.startsWith("/") ? `${siteUrl}${src}` : src);

/** The last CMS edit when it is later than the publish date (same rule as the sitemap's lastmod). */
async function modifiedAt(article: { slug: string; publishedAt: string }) {
  const edited = (await getEditedAt("articles"))[article.slug];
  return edited && edited > article.publishedAt ? edited : article.publishedAt;
}

export async function generateMetadata({ params }: PageProps<"/artikel/[slug]">): Promise<Metadata> {
  const article = await getArticle((await params).slug);
  if (!article) return {};
  const [author, { seo }] = await Promise.all([getArticleAuthor(article.author), getPostTemplate(article.slug)]);
  const image = {
    url: article.cover.src,
    width: article.cover.width,
    height: article.cover.height,
    alt: coverAlt(article),
  };
  const { title, description } = articleSearch(article, seo);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: routes.article(article.slug) },
    openGraph: {
      type: "article",
      title: article.seoTitle || article.title,
      description,
      publishedTime: article.publishedAt,
      modifiedTime: await modifiedAt(article),
      authors: [author?.name ?? ARTICLE_AUTHOR],
      images: [image],
    },
    twitter: { card: "summary_large_image", images: [image.url] },
  };
}

export default async function ArticlePage({ params }: PageProps<"/artikel/[slug]">) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) return redirectOr404(routes.article(slug));
  const [author, links, template] = await Promise.all([getArticleAuthor(article.author), getPageLinks(), getPostTemplate(slug)]);
  const organization = {
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: SITE_NAME,
    url: siteUrl,
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: articleSearchDescription(article),
    datePublished: article.publishedAt,
    dateModified: await modifiedAt(article),
    ...(article.focusKeyword && {
      keywords: [article.focusKeyword, ...(article.relatedKeywords ?? [])].join(", "),
    }),
    image: {
      "@type": "ImageObject",
      url: absolute(article.cover.src),
      width: article.cover.width,
      height: article.cover.height,
      caption: coverAlt(article),
    },
    author: author
      ? {
          "@type": "Person",
          name: author.name,
          jobTitle: author.role,
          ...(author.photo && { image: absolute(author.photo.src) }),
          url: `${siteUrl}${links.about.href}`,
          worksFor: organization,
        }
      : organization,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: `${siteUrl}/images/logo.png` },
    },
    mainEntityOfPage: `${siteUrl}${routes.article(article.slug)}`,
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumbJsonLd([{ label: links.articles.title, href: links.articles.href }, { label: article.title }], links.home.title)} />
      <ArticleView article={article} template={template} />
    </>
  );
}
