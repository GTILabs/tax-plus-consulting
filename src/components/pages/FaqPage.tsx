import Link from "next/link";
import { FaqBrowser } from "@/components/faq/FaqBrowser";
import { ResourceCard, resourceCardData } from "@/components/resources/ResourceCard";
import { faqJsonLd, JsonLd } from "@/components/sections/Faq";
import { CtaBand } from "@/components/sections/CtaBand";
import { PageHero, PageTitle } from "@/components/sections/PageHero";
import { SectionHead } from "@/components/sections/SectionHead";
import { getFaqCategories, getServices } from "@/modules/content/data";
import { faqAnchor, routes } from "@/modules/content/navigation";
import { getResources } from "@/modules/resources/data";
import { getPage } from "@/modules/pages/service";

/** FAQ categories from the CMS, then each service's own FAQ; every group has an anchor (#faq-…). */
export async function FaqPage() {
  const page = await getPage("faq");
  const [categories, services, resources] = await Promise.all([getFaqCategories(), getServices(), getResources()]);
  const groups = [
    ...categories.map((c) => ({ id: faqAnchor(c.id), title: c.title, faqs: c.faqs })),
    ...services.filter((s) => s.faqs.length > 0).map((s) => ({ id: faqAnchor(s.slug), title: s.name, sub: s.subtitle, faqs: s.faqs })),
  ];
  return (
    <>
      <JsonLd data={faqJsonLd(groups.flatMap((g) => g.faqs))} />
      <PageHero
        crumbs={[{ label: "FAQ & Unduhan" }, { label: page.title }]}
        photo="/images/photos/faq-hero.webp"
        photoPosition="50% 40%"
        kicker={page.title}
        title={<PageTitle page={page} />}
        sub="Jawaban singkat, dikelompokkan per topik dan layanan. Tidak menemukan jawabannya? Tanyakan langsung lewat WhatsApp."
      />
      <section>
        <div className="in">
          <FaqBrowser categories={groups} />
        </div>
      </section>
      {resources.length > 0 && (
        <section className="soft">
          <div className="in">
            <SectionHead title="Formulir & kertas kerja" sub="Contoh siap pakai untuk pekerjaan pajak rutin." />
            <div className="res-grid">
              {resources.slice(0, 3).map((r) => (
                <ResourceCard key={r.slug} r={resourceCardData(r)} />
              ))}
            </div>
            <div style={{ textAlign: "center", marginTop: 24 }}>
              <Link className="btn btn-line" href={routes.resources} style={{ color: "var(--navy)" }}>
                Semua unduhan
              </Link>
            </div>
          </div>
        </section>
      )}
      <CtaBand title="Pertanyaan Anda tidak ada di sini?" />
    </>
  );
}
