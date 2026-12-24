import Image from "next/image";
import Link from "next/link";
import { ArticleCard } from "@/components/articles/ArticleCard";
import { ClientLogos } from "@/components/sections/ClientLogos";
import { ConsultSection } from "@/components/sections/ConsultSection";
import { CtaBand } from "@/components/sections/CtaBand";
import { DownloadSection } from "@/components/sections/DownloadSection";
import { FaqList, faqJsonLd, JsonLd } from "@/components/sections/Faq";
import { FlowSection } from "@/components/sections/FlowSection";
import { InstagramSection } from "@/components/sections/InstagramSection";
import { LocationSection } from "@/components/sections/LocationSection";
import { MemberBand } from "@/components/sections/MemberLogos";
import { PageHero, PageTitle } from "@/components/sections/PageHero";
import { ReviewsSection } from "@/components/sections/ReviewsSection";
import { SectionHead } from "@/components/sections/SectionHead";
import { SectorSection } from "@/components/sections/SectorSection";
import { ServiceBoxes, ServiceRows } from "@/components/sections/ServiceCards";
import { SocialSection } from "@/components/sections/SocialSection";
import { StatsRow } from "@/components/sections/StatsRow";
import { TeamSection } from "@/components/sections/TeamSection";
import { WhySection } from "@/components/sections/WhySection";
import { CustomHtml } from "@/components/theme/CustomHtml";
import type { Block } from "@/modules/builder/widgets";
import type { ImageValue } from "@/modules/cms/fields";
import { articleCardData } from "@/modules/content/articles";
import { getArticles, getHome, getSite, waLink } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { landingWidgets, type LandingDoc } from "@/modules/landing/registry";
import { linkContext, type LinkItem } from "@/modules/theme/links";

type Props = Record<string, unknown>;
type Qa = { question: string; answer: string };
type Button = LinkItem & { message: string; look: string };
type Column = LinkItem & { image: ImageValue | null; title: string; text: string };

const str = (v: unknown) => (typeof v === "string" ? v : "");
const image = (v: unknown) => (v as ImageValue | null) ?? null;

const BACKGROUND: Record<string, string> = { soft: "soft", dark: "dark", gold: "lp-gold" };
const sectionClass = (p: Props) => ["lp-s", BACKGROUND[str(p.background)], p.space && `sp-${str(p.space)}`].filter(Boolean).join(" ");
const headVariant = (p: Props) => (p.background === "dark" ? "on-dark" : p.background === "gold" ? "on-gold" : undefined);

/** youtube.com/watch?v=…, youtu.be/… and shorts → the video id. */
const youtubeId = (url: string) => /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(url)?.[1];

const Rich = ({ html }: { html: string }) => (html ? <div className="lp-rich" dangerouslySetInnerHTML={{ __html: html }} /> : null);

function Photo({ value, sizes, className }: { value: ImageValue; sizes: string; className?: string }) {
  return <Image className={className} src={value.src} alt={value.alt ?? ""} width={value.width} height={value.height} sizes={sizes} />;
}

/** A page from the drag and drop editor. `preview` marks the blocks so the editor can point at them. */
export async function LandingView({ title, doc, preview = false }: { title: string; doc: LandingDoc; preview?: boolean }) {
  const [{ resolve }, site, home, articles] = await Promise.all([linkContext(), getSite(), getHome(), getArticles()]);

  /** A button's address; a WhatsApp one can open with its own message. */
  const linkOf = (item: Pick<Button, "label" | "target" | "url"> & { message?: string }) => {
    const link = resolve(item);
    return link && item.target === "whatsapp" && item.message ? { ...link, href: waLink(site, item.message) } : link;
  };
  const Go = ({ item, className }: { item: Parameters<typeof linkOf>[0]; className: string }) => {
    const link = linkOf(item);
    if (!link || !item.label) return null;
    return link.external ? (
      <a className={className} href={link.href} target="_blank" rel="noopener noreferrer">
        {link.label}
      </a>
    ) : (
      <Link className={className} href={link.href}>
        {link.label}
      </Link>
    );
  };
  const faqs = (p: Props): Qa[] => (p.source === "home" ? home.homeFaqs : ((p.items as Qa[]) ?? []));

  // A page needs one H1: the hero's title, else the first title on the page.
  const h1 = doc.blocks.some((b) => b.type === "hero") ? undefined : doc.blocks.find((b) => "title" in b.props && b.props.title && ["text", "imagetext", "columns", "services", "faq", "articles", "video"].includes(b.type))?.id;
  const head = (b: Block, left = false) =>
    b.props.title || b.props.sub ? <SectionHead as={b.id === h1 ? "h1" : "h2"} title={str(b.props.title)} sub={str(b.props.sub) || undefined} variant={headVariant(b.props)} left={left} /> : null;
  /** Empty = the section's usual text. */
  const own = (p: Props) => ({ title: str(p.title) || undefined, sub: str(p.sub) || undefined });

  const render = (b: Block): React.ReactNode => {
    const p = b.props;
    switch (b.type) {
      case "text":
        return (
          <section className={sectionClass(p)}>
            <div className={p.align === "center" ? "in lp-text center" : "in lp-text"}>
              {head(b, p.align !== "center")}
              <Rich html={str(p.text)} />
            </div>
          </section>
        );
      case "image": {
        const value = image(p.image);
        if (!value) return null;
        const photo = <Photo value={value} sizes={p.width === "full" ? "100vw" : p.width === "small" ? "(max-width: 680px) 100vw, 640px" : "(max-width: 1120px) 100vw, 1080px"} />;
        return (
          <section className={sectionClass(p)}>
            <figure className={p.width === "full" ? "lp-img full" : p.width === "small" ? "in lp-img small" : "in lp-img"}>
              {p.link ? <a href={str(p.link)}>{photo}</a> : photo}
              {p.caption ? <figcaption>{str(p.caption)}</figcaption> : null}
            </figure>
          </section>
        );
      }
      case "imagetext": {
        const value = image(p.image);
        return (
          <section className={sectionClass(p)}>
            <div className={["in", value && "lp-split", p.side === "right" && "flip"].filter(Boolean).join(" ")}>
              {value && <Photo value={value} sizes="(max-width: 900px) 100vw, 540px" />}
              <div>
                {head(b, true)}
                <Rich html={str(p.text)} />
                <div className="lp-btns">
                  <Go item={p as unknown as Button} className="btn btn-gold" />
                </div>
              </div>
            </div>
          </section>
        );
      }
      case "buttons":
        return (
          <section className={sectionClass(p)}>
            <div className={p.align === "center" ? "in lp-btns center" : "in lp-btns"}>
              {(p.items as Button[]).map((item, i) => (
                <Go key={i} item={item} className={`btn btn-${item.look}`} />
              ))}
            </div>
          </section>
        );
      case "columns":
        return (
          <section className={sectionClass(p)}>
            <div className="in">
              {head(b)}
              <div className={`lp-cols n${str(p.count)} is-${str(p.look)}`}>
                {(p.items as Column[]).map((c, i) => (
                  <div key={i}>
                    {c.image && <Photo value={c.image} sizes="(max-width: 640px) 100vw, 540px" />}
                    {c.title && <h3>{c.title}</h3>}
                    <Rich html={c.text} />
                    <Go item={c} className="lp-more" />
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      case "video": {
        const id = youtubeId(str(p.video));
        if (!id) return null;
        return (
          <section className={sectionClass(p)}>
            <div className="in">
              {head(b)}
              <div className="lp-video">
                <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={str(p.title) || "Video"} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
              </div>
            </div>
          </section>
        );
      }
      case "divider":
        return (
          <div className="in lp-gap" style={{ height: Number(p.height) }}>
            {p.line === true && <hr />}
          </div>
        );
      case "hero": {
        const second = str(p.label2);
        return (
          <PageHero
            crumbs={[{ label: title }]}
            kicker={str(p.kicker)}
            title={<PageTitle page={{ heading: str(p.title), headingMark: str(p.mark) }} />}
            sub={str(p.sub)}
            photo={image(p.photo)?.src}
            actions={
              p.label || second ? (
                <div className="ctas">
                  <Go item={p as unknown as Button} className="btn btn-gold" />
                  <Go item={{ label: second, target: "page:contact", url: "" }} className="btn btn-line" />
                </div>
              ) : (
                false
              )
            }
          />
        );
      }
      case "stats":
        return <StatsRow />;
      case "services":
        return (
          <section className="soft">
            <div className="in">
              {head(b)}
              {p.look === "rows" ? <ServiceRows /> : <ServiceBoxes />}
            </div>
          </section>
        );
      case "why":
        return <WhySection />;
      case "flow":
        return <FlowSection waMessage={str(p.message) || undefined} />;
      case "sectors":
        return <SectorSection {...own(p)} />;
      case "team":
        return <TeamSection full={p.full === true} />;
      case "clients":
        return <ClientLogos />;
      case "reviews":
        return <ReviewsSection {...own(p)} />;
      case "faq": {
        const items = faqs(p);
        if (!items.length) return null;
        return (
          <section className={sectionClass(p)}>
            <div className="in lp-faq">
              {head(b)}
              <FaqList items={items} />
            </div>
          </section>
        );
      }
      case "articles": {
        const category = str(p.category).toLowerCase();
        const list = articles.filter((a) => !category || a.category.toLowerCase() === category).slice(0, Number(p.count));
        if (!list.length) return null;
        return (
          <section className={sectionClass(p)}>
            <div className="in">
              {head(b)}
              <div className="art-grid">
                {list.map((a) => (
                  <ArticleCard key={a.slug} article={articleCardData(a)} />
                ))}
              </div>
              <div className="lp-btns center">
                <Link className="btn btn-line" href={routes.articles}>
                  Semua artikel
                </Link>
              </div>
            </div>
          </section>
        );
      }
      case "consult":
        return <ConsultSection {...own(p)} />;
      case "cta":
        return <CtaBand title={str(p.title)} waMessage={str(p.message) || undefined} />;
      case "members":
        return <MemberBand />;
      case "location":
        return <LocationSection {...own(p)} />;
      case "instagram":
        return <InstagramSection {...own(p)} />;
      case "downloads":
        return <DownloadSection {...own(p)} />;
      case "social":
        return <SocialSection {...own(p)} />;
      case "html":
        return p.width === "full" ? (
          <CustomHtml id={b.id} html={str(p.html)} css={str(p.css)} />
        ) : (
          <section className="lp-s sp-small">
            <div className="in">
              <CustomHtml id={b.id} html={str(p.html)} css={str(p.css)} />
            </div>
          </section>
        );
      default:
        return null;
    }
  };

  const questions = [...new Map(doc.blocks.flatMap((b) => (b.type === "faq" ? faqs(b.props) : [])).map((f) => [f.question, f])).values()];
  const { header, footer, panels } = doc.style;
  const hidden = [!header && "header.site", !footer && "footer.site", !panels && "main~.gate"].filter(Boolean).join(",");
  return (
    <>
      {questions.length > 0 && <JsonLd data={faqJsonLd(questions)} />}
      {/* The header and footer belong to the layout, which doesn't know the page. */}
      {hidden && <style>{`${hidden}{display:none!important}`}</style>}
      {doc.blocks.map((b) => (
        <div
          key={b.id}
          className={b.props.show ? `lp-b only-${str(b.props.show)}` : "lp-b"}
          {...(preview && { "data-b": b.id, "data-label": landingWidgets.find((w) => w.type === b.type)?.label })}
        >
          {render(b)}
        </div>
      ))}
    </>
  );
}
