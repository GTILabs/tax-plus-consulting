import { AboutBox } from "@/components/sections/AboutSection";
import { CtaBand } from "@/components/sections/CtaBand";
import { MemberBand } from "@/components/sections/MemberLogos";
import { PageHero, PageTitle } from "@/components/sections/PageHero";
import { SectionHead } from "@/components/sections/SectionHead";
import { TeamSection } from "@/components/sections/TeamSection";
import { WhySection } from "@/components/sections/WhySection";
import { Icon } from "@/components/ui/icons";
import { getAbout } from "@/modules/content/data";
import { getPage } from "@/modules/pages/service";

export async function AboutPage() {
  const page = await getPage("about");
  const { aboutPromises, companyLegal } = await getAbout();
  return (
    <>
      <PageHero
        crumbs={[{ label: page.title }]}
        kicker={page.title}
        title={<PageTitle page={page} />}
        sub="Kantor konsultan pajak di Bandung yang menangani kepatuhan, pemeriksaan, sampai sengketa pajak, dipimpin langsung oleh konsultan berizin dan advokat."
        photo="/images/photos/office-front.jpg"
        blurPhoto
      />
      <section>
        <div className="in about-faq">
          <AboutBox />
          <div className="faq-col">
            <h3>Cara kami bekerja</h3>
            <div className="promise-list">
              {aboutPromises.map((p) => (
                <div key={p.title}>
                  <span className="pl-i">
                    <Icon name={p.icon} size={26} />
                  </span>
                  <div>
                    <b>{p.title}</b>
                    <p>{p.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <WhySection />
      <TeamSection full />
      <section className="soft" id="legalitas">
        <div className="in">
          <SectionHead title="Legalitas perusahaan" sub="Terdaftar resmi dan dapat diverifikasi." />
          <div className="legal-grid">
            {companyLegal.map((l) => (
              <div key={l.label} className="lg">
                <span className="pl-i">
                  <Icon name={l.icon} size={26} />
                </span>
                <span className="lg-k">{l.label}</span>
                <b>{l.value}</b>
                <span>{l.note}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
      <MemberBand />
      <CtaBand />
    </>
  );
}
