import type { Metadata } from "next";
import { CtaBand } from "@/components/sections/CtaBand";
import { FlowSection } from "@/components/sections/FlowSection";
import { PageHero, PageTitle } from "@/components/sections/PageHero";
import { SectionHead } from "@/components/sections/SectionHead";
import { SectorSection } from "@/components/sections/SectorSection";
import { ServiceBoxes, ServiceRows } from "@/components/sections/ServiceCards";
import { getPage, pageMetadata } from "@/modules/pages/service";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("services");

export default async function ServicesPage() {
  const page = await getPage("services");
  return (
    <>
      <PageHero
        crumbs={[{ label: page.title }]}
        kicker="Layanan TaxPlus"
        title={<PageTitle page={page} />}
        sub="Pilih layanannya, atau ceritakan masalahnya. Kami arahkan langkahnya dalam 15 menit."
        photo="/images/photos/team/team-05.jpg"
        photoPosition="50% 22%"
      />
      <section className="soft">
        <div className="in">
          <SectionHead title="Lima lini layanan" sub="Pilih satu, atau kombinasikan untuk pendampingan menyeluruh." />
          <ServiceBoxes />
        </div>
      </section>
      <section>
        <div className="in">
          <SectionHead title="Cakupan tiap layanan" sub="Klik layanan untuk melihat detail dan konsultasi." />
          <ServiceRows />
        </div>
      </section>
      <FlowSection />
      <SectorSection />
      <CtaBand />
    </>
  );
}
