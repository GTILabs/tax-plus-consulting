import Image from "next/image";
import Link from "next/link";
import { ArticleCard, ArticleCover } from "@/components/articles/ArticleCard";
import { SectionHead } from "@/components/sections/SectionHead";
import { formatArticleDate } from "@/modules/content/article-meta";
import { ARTICLE_AUTHOR, articleCardData, articleWhatsappMessage, coverAlt, relatedArticles, type Article } from "@/modules/content/articles";
import { getArticleAuthor, getArticles, getSite, waLink } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { siteUrl } from "@/modules/content/site";
import { getPageLinks } from "@/modules/pages/service";
import { resourcesForArticle } from "@/modules/resources/data";
import type { Block, TemplateDoc } from "@/modules/theme/registry";
import { CustomHtml } from "./CustomHtml";

/* Which band of the page a widget sits in; neighbours in the same band share its container. */
const HEAD = new Set(["breadcrumb", "category", "title", "excerpt", "byline"]);
const WIDE = new Set(["related"]);

type Group = { band: "head" | "main" | "wide"; blocks: Block[] };

function groupBlocks(blocks: Block[]) {
  const groups: Group[] = [];
  for (const b of blocks) {
    const band = HEAD.has(b.type) ? "head" : WIDE.has(b.type) ? "wide" : "main";
    const last = groups.at(-1);
    if (last?.band === band) last.blocks.push(b);
    else groups.push({ band, blocks: [b] });
  }
  return groups;
}

type HeadingItem = { id: string; text: string; sub: boolean };

/** Gives H2 and H3 an id, for the table of contents. */
function withHeadingIds(html: string) {
  const items: HeadingItem[] = [];
  const used = new Set<string>();
  const out = html.replace(/<h([23])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/g, (_, level: string, attrs: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, "").trim();
    const words = text.replace(/&[a-z#0-9]+;/gi, " ").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const base = `bagian-${words || items.length + 1}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    items.push({ id, text, sub: level === "3" });
    return `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });
  return { html: out, items };
}

/** An article laid out by its Theme Builder template (src/modules/theme). */
export async function ArticleView({ article, template, preview = false }: { article: Article; template: TemplateDoc; preview?: boolean }) {
  const [all, site, downloads, author, links] = await Promise.all([
    getArticles(),
    getSite(),
    resourcesForArticle(article.slug),
    getArticleAuthor(article.author),
    getPageLinks(),
  ]);
  const { width, align, head } = template.style;
  const wrap = ["ar-wrap", width !== "normal" && `w-${width}`].filter(Boolean).join(" ");
  const toc = template.blocks.some((b) => b.type === "toc") ? withHeadingIds(article.bodyHtml) : null;

  const widget = ({ id, type, props: p }: Block) => {
    const mark = preview ? { "data-b": id } : {};
    switch (type) {
      case "breadcrumb":
        return (
          <nav key={id} className="ar-crumb" aria-label="Breadcrumb" {...mark}>
            <Link href={links.home.href}>{links.home.title}</Link> / <Link href={links.articles.href}>{links.articles.title}</Link> / {article.category}
          </nav>
        );
      case "category":
        return (
          <span key={id} className="tagc" {...mark}>
            {article.category}
          </span>
        );
      case "title":
        return (
          <h1 key={id} {...mark}>
            {article.title}
          </h1>
        );
      case "excerpt":
        return (
          <p key={id} className="ar-lead" {...mark}>
            {article.excerpt}
          </p>
        );
      case "byline":
        return (
          <div key={id} className="ar-by" {...mark}>
            {p.author === true &&
              (author?.photo ? (
                // Team photos are half-length portraits, so the circle zooms in on the face.
                <span className="ar-av ar-av-photo">
                  <Image src={author.photo.src} width={author.photo.width} height={author.photo.height} sizes="112px" alt="" />
                </span>
              ) : (
                <span className="ar-av" aria-hidden="true">
                  TP
                </span>
              ))}
            <span>
              {p.author === true && (
                <>
                  {author ? (
                    <>
                      Ditulis oleh{" "}
                      <Link className="ar-author" href={links.about.href}>
                        {author.name}
                      </Link>
                      <span className="ar-role">, {author.role}</span>
                    </>
                  ) : (
                    <b>{ARTICLE_AUTHOR}</b>
                  )}{" "}
                  <br />
                </>
              )}
              {p.date === true && <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>}
              {p.date === true && p.reading === true && <> &middot; </>}
              {p.reading === true && <>{article.readingMinutes} menit baca</>}
            </span>
          </div>
        );
      case "cover": {
        const cover = <ArticleCover key={id} cover={article.cover} alt={coverAlt(article)} sizes="(max-width: 920px) 100vw, 880px" className="ar-cover cov" preload />;
        return preview ? (
          <div key={id} style={{ display: "contents" }} {...mark}>
            {cover}
          </div>
        ) : (
          cover
        );
      }
      case "body":
        return <div key={id} dangerouslySetInnerHTML={{ __html: toc?.html ?? article.bodyHtml }} {...mark} />;
      case "legal":
        return (
          article.legalBasis && (
            <p key={id} className="ar-ref" {...mark}>
              <b>Dasar hukum:</b> {article.legalBasis}
            </p>
          )
        );
      case "note":
        return (
          <p key={id} className="ar-note" {...mark}>
            {String(p.text)}
          </p>
        );
      case "downloads":
        return (
          downloads.length > 0 && (
            <div key={id} className="rel-dl" {...mark}>
              <h4>{String(p.title)}</h4>
              {downloads.map((r) => (
                <Link key={r.slug} href={r.href}>
                  {r.title}
                  <span>{r.format} &rarr;</span>
                </Link>
              ))}
            </div>
          )
        );
      case "cta":
        return (
          <div key={id} className="ar-cta" {...mark}>
            <div>
              <h4>{String(p.title)}</h4>
              <p>{String(p.text)}</p>
            </div>
            <a className="btn btn-gold" href={waLink(site, articleWhatsappMessage(article))} target="_blank" rel="noopener noreferrer">
              {String(p.button)}
            </a>
          </div>
        );
      case "toc":
        return (
          toc &&
          toc.items.length > 1 && (
            <nav key={id} className="ar-toc" aria-label="Daftar isi" {...mark}>
              <b>{String(p.title)}</b>
              <ol>
                {toc.items.map((h) => (
                  <li key={h.id} className={h.sub && toc.items.some((x) => !x.sub) ? "sub" : undefined}>
                    <a href={`#${h.id}`} dangerouslySetInnerHTML={{ __html: h.text }} />
                  </li>
                ))}
              </ol>
            </nav>
          )
        );
      case "share": {
        const url = encodeURIComponent(`${siteUrl}${routes.article(article.slug)}`);
        const targets = [
          ["WhatsApp", `https://wa.me/?text=${encodeURIComponent(article.title)}%20${url}`],
          ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${url}`],
          ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${url}`],
        ];
        return (
          <div key={id} className="ar-share" {...mark}>
            <b>{String(p.title)}</b>
            {targets.map(([label, href]) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer">
                {label}
              </a>
            ))}
          </div>
        );
      }
      case "author":
        return (
          author && (
            <aside key={id} className="ar-writer" {...mark}>
              {author.photo ? <Image src={author.photo.src} width={author.photo.width} height={author.photo.height} sizes="168px" alt="" /> : <span />}
              <div>
                <b>{author.name}</b>
                {author.role}
                {author.profile && <p>{author.profile}</p>}
              </div>
            </aside>
          )
        );
      case "text":
        return <div key={id} dangerouslySetInnerHTML={{ __html: String(p.text) }} {...mark} />;
      case "html":
        return <CustomHtml key={id} id={id} html={String(p.html)} css={String(p.css)} {...mark} />;
      case "related":
        return (
          <section key={id} className="soft" {...mark}>
            <div className="in">
              <SectionHead title={String(p.title)} sub={String(p.sub)} />
              <div className="art-grid">
                {relatedArticles(article, all, Number(p.count) || 3).map((a) => (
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
        );
    }
  };

  /** In the main band the cover is wider than the text, so runs of other widgets get their own column. */
  const main = (blocks: Block[]) => {
    const runs: Block[][] = [];
    for (const b of blocks) {
      const last = runs.at(-1);
      if (last && b.type !== "cover" && last[0].type !== "cover") last.push(b);
      else runs.push([b]);
    }
    return runs.map((run) =>
      run[0].type === "cover" ? (
        widget(run[0])
      ) : (
        <article key={run[0].id} className={`${wrap} ar-body`}>
          {run.map(widget)}
        </article>
      ),
    );
  };

  return groupBlocks(template.blocks).map((g) => {
    const key = g.blocks[0].id;
    if (g.band === "wide") return g.blocks.map(widget);
    if (g.band === "main")
      return (
        <div key={key} className="in">
          {main(g.blocks)}
        </div>
      );
    return (
      <header key={key} className={head === "soft" ? "ar-head" : `ar-head bg-${head}`}>
        <div className="in">
          <div className={align === "center" ? `${wrap} center` : wrap}>{g.blocks.map(widget)}</div>
        </div>
      </header>
    );
  });
}
