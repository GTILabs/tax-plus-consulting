import type { Metadata } from "next";
import { FaqList, faqJsonLd, JsonLd } from "@/components/sections/Faq";
import { CtaBand } from "@/components/sections/CtaBand";
import { FlowSection } from "@/components/sections/FlowSection";
import { ResourceCard, resourceCardData } from "@/components/resources/ResourceCard";
import { resourcesForService } from "@/modules/resources/data";
import { HeroButtons, Mark, PageHero } from "@/components/sections/PageHero";
import { SectionHead } from "@/components/sections/SectionHead";
import { OtherServices } from "@/components/sections/ServiceCards";
import { Cross, Tick } from "@/components/ui/icons";
import { getHome, getService, getServices, getSite, serviceWhatsappMessage, waLink } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { getPageLinks, redirectOr404, serviceMetadata } from "@/modules/pages/service";

/** Hero background per service icon, which stays when the slug changes (team photos until dedicated ones arrive). */
const heroPhotos: Record<string, string> = {
  compliance: "/images/photos/team/team-03.jpg",
  accounting: "/images/photos/team/team-05.jpg",
  management: "/images/photos/team/team-07.jpg",
  audit: "/images/photos/team/team-09.jpg",
  litigation: "/images/photos/team/team-08.jpg",
};

/** The first visit to an address waits for its page, so redirects and 404s are sent with their real status. */
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return (await getServices()).map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: PageProps<"/layanan/[slug]">): Promise<Metadata> {
  const service = await getService((await params).slug);
  if (!service) return {};
  return serviceMetadata(service, routes.service(service.slug));
}

export default async function ServicePage({ params }: PageProps<"/layanan/[slug]">) {
  const { slug } = await params;
  const [service, site, { credentials }, downloads, links] = await Promise.all([
    getService(slug),
    getSite(),
    getHome(),
    resourcesForService(slug),
    getPageLinks(),
  ]);
  if (!service) return redirectOr404(routes.service(slug));

  const waMessage = serviceWhatsappMessage(service);
  // H1 in the words people search for; the service name then becomes the kicker.
  const [first, ...rest] = (service.headline || service.name).split(" ");
  const isLitigation = service.icon === "litigation";

  return (
    <>
      <JsonLd data={faqJsonLd(service.faqs)} />
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ label: links.services.title, href: links.services.href }, { label: service.name }]}
        kicker={service.headline ? service.name : service.subtitle}
        title={
          <>
            {first} <Mark>{rest.join(" ")}</Mark>
          </>
        }
        sub={service.intro}
        photo={heroPhotos[service.icon] ?? "/images/photos/team/team-03.jpg"}
        actions={<HeroButtons waMessage={waMessage} />}
      />

      {/* 2. Cakupan layanan */}
      <section>
        <div className="in">
          <SectionHead title="Yang kami kerjakan" sub="Cakupan pekerjaan yang kami tangani untuk Anda." />
          <div className="cak">
            {service.scope.map((c, i) => (
              <div key={c.title} className="ck">
                <span className="ck-n">{String(i + 1).padStart(2, "0")}</span>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Untuk siapa */}
      <section className="soft">
        <div className="in svc-split">
          <article className="about-box">
            <span className="eyebrow">Untuk siapa</span>
            <h2>Layanan ini cocok bila Anda</h2>
            <ul className="ticks big">
              {service.forWhom.map((x) => (
                <li key={x}>
                  <Tick />
                  {x}
                </li>
              ))}
            </ul>
          </article>
          <aside className="cta-card">
            <span className="pre-s">Konsultasi awal</span>
            <h3>Gratis 15 menit untuk {service.name}</h3>
            <p>Ceritakan kondisi Anda. Kami jelaskan langkah dan perkiraan ruang lingkupnya.</p>
            <a className="btn btn-gold" href={waLink(site, waMessage)} target="_blank" rel="noopener noreferrer">
              Chat WhatsApp
            </a>
            <span className="cc-small">Dibalas di hari kerja yang sama</span>
          </aside>
        </div>
      </section>

      {/* 4. Termasuk & tidak termasuk */}
      <section>
        <div className="in">
          <SectionHead title="Termasuk & tidak termasuk" sub="Ruang lingkup jelas sejak awal, tanpa biaya tak terduga." />
          <div className="scope">
            <div className="sc in-c">
              <h3>
                <span className="sc-i">
                  <Tick color="currentColor" />
                </span>
                Termasuk dalam layanan
              </h3>
              <ul>
                {service.included.map((x) => (
                  <li key={x}>
                    <span className="sc-b">
                      <Tick color="currentColor" />
                    </span>
                    {x}
                  </li>
                ))}
              </ul>
            </div>
            <div className="sc ex-c">
              <h3>
                <span className="sc-i">
                  <Cross />
                </span>
                Tidak termasuk
              </h3>
              <ul>
                {service.excluded.map((x) => (
                  <li key={x}>
                    <span className="sc-b">
                      <Cross />
                    </span>
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="note-it c">Ruang lingkup final dituangkan dalam surat penawaran dan perjanjian kerja.</p>
        </div>
      </section>

      {/* 5. Cara kerja khusus layanan */}
      <FlowSection steps={service.steps} sub={`Langkah kerja ${service.name} beserta estimasi waktunya.`} waMessage={waMessage} />

      {/* 6. Ditangani oleh + FAQ */}
      <section>
        <div className="in about-faq">
          <article className="about-box">
            <span className="eyebrow">Ditangani oleh</span>
            <h2>Partner berizin, bukan staf junior.</h2>
            <p>
              {isLitigation
                ? "Sengketa ditangani langsung oleh Kalam Al-Iqbal, pemegang Izin Kuasa Hukum Pengadilan Pajak 1507/PP/IKH/2023 dan advokat."
                : "Pekerjaan diawasi langsung oleh partner TaxPlus yang memegang izin praktik konsultan pajak."}
            </p>
            <div className="about-facts">
              {credentials.slice(0, isLitigation ? 2 : 1).map((c) => (
                <span key={c.title}>
                  <b style={{ fontSize: 15, fontFamily: "var(--f-body)" }}>{c.title}</b>
                  {c.number}
                </span>
              ))}
            </div>
          </article>
          <div className="faq-col">
            <h3>Seputar {service.name}</h3>
            <FaqList items={service.faqs} />
          </div>
        </div>
      </section>

      {/* 7. Unduhan terkait (files linked to this service in the CMS) */}
      {downloads.length > 0 && (
        <section className="rel-res">
          <div className="in">
            <SectionHead title="Unduhan terkait" sub="Contoh formulir dan kertas kerja untuk layanan ini. Gratis, cukup isi nama dan email." />
            <div className="res-grid">
              {downloads.map((r) => (
                <ResourceCard key={r.slug} r={resourceCardData(r)} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Layanan lainnya + pita CTA */}
      <section className="soft">
        <div className="in">
          <SectionHead title="Layanan lainnya" sub="Butuh pendampingan di tahap lain? Kami siap." />
          <OtherServices current={service.slug} />
        </div>
      </section>
      <CtaBand title={`Butuh pendampingan ${service.name}?`} waMessage={waMessage} />
    </>
  );
}
