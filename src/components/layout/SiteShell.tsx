import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { JourneyTracker } from "@/components/analytics/JourneyTracker";
import { JsonLd } from "@/components/sections/Faq";
import { articleWhatsappMessage } from "@/modules/content/articles";
import { getArticles, getServices, getSite, getTeam, serviceWhatsappMessage, waLink } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { SITE_NAME, siteUrl } from "@/modules/content/site";
import { getPageLinks } from "@/modules/pages/service";
import { SiteHeaderTemplate } from "@/components/theme/SiteHeaderTemplate";
import { TemplateSwitch } from "@/components/theme/TemplateSwitch";
import type { TemplateDoc } from "@/modules/theme/registry";
import { getTheme } from "@/modules/theme/service";
import { BackToTop } from "./BackToTop";
import { GatePanels } from "./GatePanels";
import { SiteFooter } from "./SiteFooter";
import { WhatsAppFloat } from "./WhatsAppFloat";

/** From the deed of establishment ("18 Agustus 2022" in the CMS general settings). */
const FOUNDING_DATE = "2022-08-18";
/** Greater Bandung, where clients can meet at the office; consultations also run online. */
const AREA_SERVED = ["Kota Bandung", "Kabupaten Bandung", "Kabupaten Bandung Barat", "Kota Cimahi", "Jawa Barat"];

/** Theme Builder preview: the template being edited in place of the live one. */
type ThemeOverride = { header?: TemplateDoc; footer?: TemplateDoc };

/** The header or footer that applies to the page being shown. */
async function ThemePart({ part, theme }: { part: "header" | "footer"; theme?: ThemeOverride }) {
  const Part = part === "header" ? SiteHeaderTemplate : SiteFooter;
  const override = theme?.[part];
  const uncounted = !!theme;
  if (override) return <Part doc={override} preview uncounted />;
  const { base, special } = await getTheme(part);
  if (!special.length) return <Part doc={base} uncounted={uncounted} />;
  return (
    <TemplateSwitch
      matchers={special.map((t) => t.matcher)}
      templates={special.map((t) => (
        <Part key={t.id} doc={t.doc} uncounted={uncounted} />
      ))}
      base={<Part doc={base} uncounted={uncounted} />}
    />
  );
}

/** Header, footer, photo panels and floating buttons around every public page (also the 404). */
export async function SiteShell({ children, theme }: { children: React.ReactNode; theme?: ThemeOverride }) {
  const [site, services, articles, { pioneer }, links] = await Promise.all([getSite(), getServices(), getArticles(), getTeam(), getPageLinks()]);
  /** Opening WhatsApp message per page, so the floating button carries the page's context. */
  const waLinks: Record<string, string> = Object.fromEntries([
    ...services.map((s) => [routes.service(s.slug), waLink(site, serviceWhatsappMessage(s))]),
    ...articles.map((a) => [routes.article(a.slug), waLink(site, articleWhatsappMessage(a))]),
    [links.career.href, waLink(site, "Halo TaxPlus, saya ingin bertanya tentang lowongan.")],
  ]);
  // Profiles without "taxplus" in the handle or URL are the founder's own (LinkedIn, Threads).
  const isCompanyProfile = (p: (typeof site.social)[number]) => /taxplus/i.test(p.handle + p.url);
  const organization = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": `${siteUrl}/#organization`,
    name: SITE_NAME,
    description: site.description,
    url: siteUrl,
    logo: `${siteUrl}/images/logo.png`,
    image: `${siteUrl}/images/photos/office-front.jpg`,
    telephone: `+${site.contact.whatsappNumber}`,
    email: site.contact.email,
    foundingDate: FOUNDING_DATE,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Jl. Cherry Field, Cipagalo, Kec. Bojongsoang",
      addressLocality: "Kabupaten Bandung",
      addressRegion: "Jawa Barat",
      postalCode: "40287",
      addressCountry: "ID",
    },
    geo: { "@type": "GeoCoordinates", latitude: -6.9721806, longitude: 107.6428063 },
    hasMap: site.googleReviewUrl,
    areaServed: AREA_SERVED.map((name) => ({ "@type": "AdministrativeArea", name })),
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "17:00",
    },
    ...(pioneer && {
      founder: {
        "@type": "Person",
        name: pioneer.name,
        jobTitle: pioneer.role,
        sameAs: site.social.filter((p) => !isCompanyProfile(p)).map((p) => p.url),
      },
    }),
    sameAs: [...site.social.filter(isCompanyProfile).map((p) => p.url), site.googleReviewUrl],
  };
  return (
    <>
      <JsonLd data={organization} />
      {!theme && (
        <>
          <GoogleAnalytics />
          <JourneyTracker />
        </>
      )}
      <ThemePart part="header" theme={theme} />
      <main id="app">{children}</main>
      <GatePanels />
      <ThemePart part="footer" theme={theme} />
      <BackToTop />
      <WhatsAppFloat links={waLinks} fallback={waLink(site)} />
    </>
  );
}
