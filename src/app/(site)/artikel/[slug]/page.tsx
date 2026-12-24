import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCard, ArticleCover } from "@/components/articles/ArticleCard";
import { JsonLd } from "@/components/sections/Faq";
import { SectionHead } from "@/components/sections/SectionHead";
import { getEditedAt } from "@/modules/cms/read";
import { formatArticleDate } from "@/modules/content/article-meta";
import { ARTICLE_AUTHOR, articleCardData, coverAlt, articleWhatsappMessage, relatedArticles } from "@/modules/content/articles";
import { getArticle, getArticleAuthor, getArticles, getSite, waLink } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { articleSearchDescription, articleSearchTitle, breadcrumbJsonLd } from "@/modules/content/seo";
import { SITE_NAME, siteUrl } from "@/modules/content/site";
import { resourcesForArticle } from "@/modules/resources/data";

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
  const author = await getArticleAuthor(article.author);
  const image = {
    url: article.cover.src,
    width: article.cover.width,
    height: article.cover.height,
    alt: coverAlt(article),
  };
  const description = articleSearchDescription(article);
  return {
    title: { absolute: articleSearchTitle(article) },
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
  const [article, all, site, downloads] = await Promise.all([getArticle(slug), getArticles(), getSite(), resourcesForArticle(slug)]);
  if (!article) notFound();
  const author = await getArticleAuthor(article.author);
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
          url: `${siteUrl}${routes.about}`,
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
      <JsonLd data={breadcrumbJsonLd([{ label: "Artikel", href: routes.articles }, { label: article.title }])} />
      <header className="ar-head">
        <div className="in">
          <div className="ar-wrap">
            <nav className="ar-crumb" aria-label="Breadcrumb">
              <Link href={routes.home}>Beranda</Link> / <Link href={routes.articles}>Artikel</Link> / {article.category}
            </nav>
            <span className="tagc">{article.category}</span>
            <h1>{article.title}</h1>
            <p className="ar-lead">{article.excerpt}</p>
            <div className="ar-by">
              {author?.photo ? (
                // Team photos are half-length portraits, so the circle zooms in on the face.
                <span className="ar-av ar-av-photo">
                  <Image src={author.photo.src} width={author.photo.width} height={author.photo.height} sizes="112px" alt="" />
                </span>
              ) : (
                <span className="ar-av" aria-hidden="true">
                  TP
                </span>
              )}
              <span>
                {author ? (
                  <>
                    Ditulis oleh{" "}
                    <Link className="ar-author" href={routes.about}>
                      {author.name}
                    </Link>
                    <span className="ar-role">, {author.role}</span>
                  </>
                ) : (
                  <b>{ARTICLE_AUTHOR}</b>
                )}{" "}
                <br />
                <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time> &middot; {article.readingMinutes} menit baca
              </span>
            </div>
          </div>
        </div>
      </header>
      <div className="in">
        <ArticleCover cover={article.cover} alt={coverAlt(article)} sizes="(max-width: 920px) 100vw, 880px" className="ar-cover cov" preload />
        <article className="ar-wrap ar-body">
          <div dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
          {article.legalBasis && (
            <p className="ar-ref">
              <b>Dasar hukum:</b> {article.legalBasis}
            </p>
          )}
          <p className="ar-note">
            Artikel ini bersifat informasi umum dan bukan pendapat hukum atas kasus tertentu. Ketentuan dapat berubah; hubungi kami untuk menilai situasi Anda.
          </p>
          {downloads.length > 0 && (
            <div className="rel-dl">
              <h4>Unduhan terkait artikel ini</h4>
              {downloads.map((r) => (
                <Link key={r.slug} href={r.href}>
                  {r.title}
                  <span>{r.format} &rarr;</span>
                </Link>
              ))}
            </div>
          )}
          <div className="ar-cta">
            <div>
              <h4>Punya kasus serupa?</h4>
              <p>Konsultasi awal 15 menit tanpa biaya.</p>
            </div>
            <a className="btn btn-gold" href={waLink(site, articleWhatsappMessage(article))} target="_blank" rel="noopener noreferrer">
              Tanya lewat WhatsApp
            </a>
          </div>
        </article>
      </div>
      <section className="soft">
        <div className="in">
          <SectionHead title="Artikel terkait" sub="Bacaan lanjutan dari tim kami." />
          <div className="art-grid">
            {relatedArticles(article, all).map((a) => (
              <ArticleCard key={a.slug} article={articleCardData(a)} />
            ))}
          </div>
          <div style={{ textAlign: "center", marginTop: 28 }}>
            <Link className="btn btn-line" href={routes.articles} style={{ color: "var(--navy)" }}>
              Semua artikel
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
