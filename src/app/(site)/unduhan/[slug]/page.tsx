import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArticleCard } from "@/components/articles/ArticleCard";
import { DownloadForm } from "@/components/resources/DownloadForm";
import { PageHero } from "@/components/sections/PageHero";
import { SectionHead } from "@/components/sections/SectionHead";
import { articleCardData } from "@/modules/content/articles";
import { getArticles, getService, getSite, waLink } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { getPageLinks, redirectOr404 } from "@/modules/pages/service";
import { getDeliverySettings, getResource, getResources, versionLabel } from "@/modules/resources/data";

/** The first visit to an address waits for its page, so redirects and 404s are sent with their real status. */
export const ensureStatic = "navigation";

/** Cache Components needs at least one param; before any file is published the placeholder renders a 404. */
export async function generateStaticParams() {
  const slugs = (await getResources()).map((r) => ({ slug: r.slug }));
  return slugs.length ? slugs : [{ slug: "belum-ada" }];
}

export async function generateMetadata({ params }: PageProps<"/unduhan/[slug]">): Promise<Metadata> {
  const r = await getResource((await params).slug);
  if (!r) return {};
  const title = `${r.title} (${r.format})`;
  return {
    title,
    description: r.summary,
    alternates: { canonical: routes.resource(r.slug) },
    openGraph: {
      title,
      description: r.summary,
      ...(r.preview && { images: [{ url: r.preview.src, width: r.preview.width, height: r.preview.height, alt: `Pratinjau ${r.title}` }] }),
    },
  };
}

export default async function ResourcePage({ params }: PageProps<"/unduhan/[slug]">) {
  const { slug } = await params;
  const r = await getResource(slug);
  if (!r) return redirectOr404(routes.resource(slug));
  const [site, { delivery }, articles, service, links] = await Promise.all([
    getSite(),
    getDeliverySettings(),
    getArticles(),
    r.service ? getService(r.service) : undefined,
    getPageLinks(),
  ]);
  const related = r.articles.flatMap((slug) => articles.find((a) => a.slug === slug) ?? []).slice(0, 3);
  const version = versionLabel(r.versionDate);
  return (
    <>
      <PageHero
        crumbs={[{ label: "FAQ & Unduhan", href: routes.resources }, { label: r.kind }]}
        kicker={`${r.kind} · ${r.format}${r.draft ? " · Draf" : ""}`}
        title={r.title}
        sub={r.summary}
        actions={false}
      />
      <section>
        <div className="in u-split">
          <div>
            {r.contents.length > 0 && (
              <div className="u-box">
                <h2>Isi file</h2>
                <ul>
                  {r.contents.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            )}
            {r.audience.length > 0 && (
              <div className="u-box" style={{ marginTop: 18 }}>
                <h2>Cocok untuk</h2>
                <ul>
                  {r.audience.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="note-it" style={{ marginTop: 14 }}>
              Contoh untuk membantu pekerjaan Anda, bukan pendapat profesional atas kasus tertentu. Ketentuan dapat berubah; periksa tanggal
              pembaruan file.
            </p>
          </div>
          <aside className="dlg" id="unduh" aria-label={`Unduh ${r.title}`}>
            <DownloadForm
              slug={r.slug}
              title={r.title}
              format={r.format}
              direct={r.direct}
              delivery={delivery}
              officeEmail={site.contact.email}
              officeWhatsapp={site.contact.whatsappDisplay}
              waHref={waLink(site, `Halo TaxPlus, saya baru mengunduh ${r.title} dan ingin konsultasi.`)}
              privacyHref={links.privacy.href}
            />
          </aside>
        </div>
      </section>
      {r.preview && (
        <section className="soft">
          <div className="in">
            <SectionHead
              title="Pratinjau isi file"
              sub={r.direct ? "Contoh tampilan isi file." : "Contoh tampilan isi file. File lengkap tersedia setelah formulir diisi."}
            />
            <figure className="pv">
              <div className="pvw">
                <Image src={r.preview.src} alt={`Pratinjau ${r.title}`} width={r.preview.width} height={r.preview.height} sizes="(max-width: 900px) 100vw, 860px" />
              </div>
              <figcaption>
                Pratinjau sebagian &middot; {r.format}
                {version && <> &middot; versi {version}</>}
              </figcaption>
            </figure>
          </div>
        </section>
      )}
      {related.length > 0 && (
        <section className={r.preview ? undefined : "soft"}>
          <div className="in">
            <SectionHead title="Bacaan terkait" sub="Artikel yang membahas topik file ini." />
            <div className="art-grid">
              {related.map((a) => (
                <ArticleCard key={a.slug} article={articleCardData(a)} />
              ))}
            </div>
          </div>
        </section>
      )}
      {service && (
        <section className={related.length ? "soft" : undefined}>
          <div className="in" style={{ textAlign: "center" }}>
            <p style={{ color: "var(--muted)", margin: "0 0 12px" }}>Butuh pendampingan langsung?</p>
            <Link className="btn btn-navy" href={routes.service(service.slug)}>
              Lihat layanan {service.name}
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
