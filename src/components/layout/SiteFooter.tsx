import Image from "next/image";
import Link from "next/link";
import { Histats } from "@/components/analytics/Histats";
import { MemberLogos } from "@/components/sections/MemberLogos";
import { Icon, type IconName } from "@/components/ui/icons";
import { getServices, getSite, telLink, waLink } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { indexable } from "@/modules/content/site";
import { getResources } from "@/modules/resources/data";
import { getPageLinks } from "@/modules/pages/service";

/** Cached so pages stay prerendered; refreshed with the default cache lifetime. */
async function currentYear() {
  "use cache";
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const [year, site, services, resources, links] = await Promise.all([currentYear(), getSite(), getServices(), getResources(), getPageLinks()]);
  const kinds = new Set(resources.map((r) => r.kind));
  const { licenses } = site;
  const legalChips = [
    { label: "Izin Praktik A", value: licenses.practiceA },
    { label: "Izin Praktik B", value: licenses.practiceB },
    { label: "Kuasa Hukum Pengadilan Pajak", value: licenses.taxCourt },
    { label: "Anggota IKPI", value: licenses.ikpiMember },
  ].filter((c) => c.value);
  return (
    <footer className="site">
      <div className="in">
        <div className="cols">
          <div>
            <Image src="/images/logo.png" alt="TaxPlus Consulting" width={360} height={115} style={{ width: "auto" }} />
            <div className="ft-tag">
              <span>Kantor konsultan pajak di Bandung.</span>
              {site.tagline && <em>&ldquo;{site.tagline}&rdquo;</em>}
            </div>
            <div className="member">
              <span className="m-lbl">Member of</span>
              <MemberLogos />
            </div>
          </div>
          <div>
            <h4>Layanan</h4>
            {services.map((s) => (
              <Link key={s.slug} href={routes.service(s.slug)}>
                {s.name}
              </Link>
            ))}
          </div>
          <div>
            <h4>FAQ &amp; Unduhan</h4>
            <Link href={links.faq.href}>{links.faq.title}</Link>
            <Link href={links.forms.href}>{links.forms.title}</Link>
            {kinds.has("Formulir") && <Link href={`${routes.resources}#formulir`}>Formulir</Link>}
            {kinds.has("Kertas kerja") && <Link href={`${routes.resources}#kertas-kerja`}>Kertas Kerja</Link>}
          </div>
          <div>
            <h4>Perusahaan</h4>
            <Link href={links.about.href}>{links.about.title}</Link>
            <Link href={links.career.href}>{links.career.title}</Link>
            <Link href={links.articles.href}>{links.articles.title}</Link>
            <Link href={links.contact.href}>{links.contact.title}</Link>
          </div>
          <div>
            <h4>Kontak</h4>
            <ul className="ft-ct">
              <li>
                <span className="fi">
                  <Icon name="pin" size={18} strokeWidth={1.8} />
                </span>
                <span>{site.contact.addressShort}</span>
              </li>
              <li>
                <span className="fi">
                  <Icon name="chat" size={18} strokeWidth={1.8} />
                </span>
                <span>
                  <a href={waLink(site)} target="_blank" rel="noopener noreferrer">
                    {site.contact.whatsappDisplay}
                  </a>{" "}
                  &middot; <a href={telLink(site)}>Telepon</a>
                </span>
              </li>
              <li>
                <span className="fi">
                  <Icon name="mail" size={18} strokeWidth={1.8} />
                </span>
                <a href={`mailto:${site.contact.email}`}>{site.contact.email}</a>
              </li>
              <li>
                <span className="fi">
                  <Icon name="clock" size={18} strokeWidth={1.8} />
                </span>
                <span>{site.contact.hours}</span>
              </li>
            </ul>
            <div className="ft-soc">
              {site.social.map((p) => (
                <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`${p.label} TaxPlus`}>
                  <Icon name={p.id as IconName} size={18} strokeWidth={1.8} />
                </a>
              ))}
              <a href={waLink(site)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp TaxPlus">
                <Icon name="chat" size={18} strokeWidth={1.8} />
              </a>
            </div>
          </div>
        </div>
      </div>
      <div className="legal2">
        <div className="in l2">
          <div className="l2-left">
            <span>&copy; {year} TaxPlus Consulting</span>
            <span className="dot" />
            <span>Seluruh hak dilindungi</span>
            <span className="dot" />
            <Link href={links.privacy.href}>{links.privacy.title}</Link>
            {/* Admin sign-in, kept out of the main menu at the client's request. */}
            <span className="dot" />
            <Link href={routes.adminLogin} prefetch={false} rel="nofollow">
              Masuk admin
            </Link>
            {/* Visit counter on the live site only, so staging visits are not counted. */}
            {indexable && <Histats />}
          </div>
          <div className="l2-right">
            {legalChips.map((c) => (
              <span key={c.label} className="lc">
                <small>{c.label}</small>
                {c.value}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
