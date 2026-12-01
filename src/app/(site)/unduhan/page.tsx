import type { Metadata } from "next";
import { ResourceBrowser } from "@/components/resources/ResourceBrowser";
import { resourceCardData } from "@/components/resources/ResourceCard";
import { FlowSteps } from "@/components/sections/FlowSection";
import { Mark, PageHero } from "@/components/sections/PageHero";
import { SectionHead } from "@/components/sections/SectionHead";
import { routes } from "@/modules/content/navigation";
import { getDeliverySettings, getResources } from "@/modules/resources/data";

export async function generateMetadata(): Promise<Metadata> {
  const resources = await getResources();
  return {
    title: "Formulir & Kertas Kerja Pajak",
    description: "Unduh contoh formulir dan kertas kerja pajak dari TaxPlus Consulting. Gratis, cukup isi nama dan email.",
    alternates: { canonical: routes.resources },
    // Nothing to index until the first file is published.
    ...(resources.length === 0 && { robots: { index: false, follow: true } }),
  };
}

export default async function ResourcesPage() {
  const [resources, { delivery }] = await Promise.all([getResources(), getDeliverySettings()]);
  const byEmail = delivery === "email";
  return (
    <>
      <PageHero
        crumbs={[{ label: "FAQ & Unduhan" }, { label: "Formulir & Kertas Kerja" }]}
        photo="/images/photos/faq-hero.webp"
        photoPosition="50% 40%"
        kicker="Unduhan"
        title={
          <>
            Formulir &amp; kertas kerja <br />
            <Mark>siap pakai.</Mark>
          </>
        }
        sub="Contoh formulir, checklist, dan kertas kerja dari praktik kami. Gratis, cukup isi nama dan email."
      />
      <section>
        <div className="in">
          {resources.length > 0 ? (
            <ResourceBrowser resources={resources.map(resourceCardData)} />
          ) : (
            <p className="lead c">File unduhan sedang kami siapkan. Sementara itu, tanyakan kebutuhan Anda lewat WhatsApp.</p>
          )}
        </div>
      </section>
      <section className="flow">
        <div className="in">
          <SectionHead title="Cara mengunduh" sub="Tiga langkah, kurang dari satu menit." variant="on-gold" />
          <FlowSteps
            compact
            icons={["doc", "id", byEmail ? "mail" : "download"]}
            steps={[
              { title: "Pilih file", text: "Buka halaman file yang Anda butuhkan, lihat pratinjaunya.", timing: "Gratis" },
              { title: "Isi nama & email", text: "Centang persetujuan pemrosesan data.", timing: "Kurang dari 1 menit" },
              byEmail
                ? { title: "Cek email", text: "Link unduhan dikirim ke email Anda.", timing: "Cek juga folder spam" }
                : { title: "Unduh", text: "File langsung terunduh.", timing: "Langsung" },
            ]}
          />
        </div>
      </section>
    </>
  );
}
