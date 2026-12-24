import Image from "next/image";
import Link from "next/link";
import { Histats } from "@/components/analytics/Histats";
import { MemberLogos } from "@/components/sections/MemberLogos";
import { CustomHtml } from "@/components/theme/CustomHtml";
import { Icon, type IconName } from "@/components/ui/icons";
import { telLink, waLink, type Site } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { indexable } from "@/modules/content/site";
import { linkContext, type LinkItem } from "@/modules/theme/links";
import type { Block, TemplateDoc } from "@/modules/theme/registry";

/** Cached so pages stay prerendered; refreshed with the default cache lifetime. */
async function currentYear() {
  "use cache";
  return new Date().getFullYear();
}

function SocialLinks({ site }: { site: Site }) {
  return (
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
  );
}

/** The column widths in site.css are made for this order; any other set of columns shares the width evenly. */
const BUILT_IN = "brand services links links contact";

/** Site footer from its Theme Builder template (src/modules/theme). The bottom line is always there. */
export async function SiteFooter({ doc, preview = false, uncounted = false }: { doc: TemplateDoc; preview?: boolean; uncounted?: boolean }) {
  const [year, { site, pages, services, resolve }] = await Promise.all([currentYear(), linkContext()]);
  const { licenses } = site;
  const legalChips = [
    { label: "Izin Praktik A", value: licenses.practiceA },
    { label: "Izin Praktik B", value: licenses.practiceB },
    { label: "Kuasa Hukum Pengadilan Pajak", value: licenses.taxCourt },
    { label: "Anggota IKPI", value: licenses.ikpiMember },
  ].filter((c) => c.value);

  const column = ({ id, type, props: p }: Block) => {
    const mark = preview ? { "data-b": id } : {};
    const title = p.title ? <h4>{String(p.title)}</h4> : null;
    switch (type) {
      case "brand":
        return (
          <div key={id} className="ft-brand" {...mark}>
            <Image src="/images/logo.png" alt="TaxPlus Consulting" width={360} height={115} style={{ width: "auto" }} />
            <div className="ft-tag">
              {p.text ? <span>{String(p.text)}</span> : null}
              {p.tagline === true && site.tagline && <em>&ldquo;{site.tagline}&rdquo;</em>}
            </div>
            {p.members === true && (
              <div className="member">
                <span className="m-lbl">Member of</span>
                <MemberLogos />
              </div>
            )}
          </div>
        );
      case "services":
        return (
          <div key={id} {...mark}>
            {title}
            {services.map((s) => (
              <Link key={s.slug} href={routes.service(s.slug)}>
                {s.name}
              </Link>
            ))}
          </div>
        );
      case "links":
        return (
          <div key={id} {...mark}>
            {title}
            {(p.items as LinkItem[]).map((item, i) => {
              const link = resolve(item);
              return (
                link && (
                  <Link key={i} href={link.href} {...(link.external && { target: "_blank", rel: "noopener noreferrer" })}>
                    {link.label}
                  </Link>
                )
              );
            })}
          </div>
        );
      case "contact":
        return (
          <div key={id} className="ft-contact" {...mark}>
            {title}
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
            {p.social === true && <SocialLinks site={site} />}
          </div>
        );
      case "text":
        return (
          <div key={id} className="ft-text" {...mark}>
            {title}
            <div dangerouslySetInnerHTML={{ __html: String(p.text) }} />
          </div>
        );
      case "social":
        return (
          <div key={id} {...mark}>
            <SocialLinks site={site} />
          </div>
        );
      case "html":
        return <CustomHtml key={id} id={id} html={String(p.html)} css={String(p.css)} {...mark} />;
    }
  };

  return (
    <footer className={doc.style.background === "navy" ? "site navy" : "site"}>
      <div className="in">
        <div className={doc.blocks.map((b) => b.type).join(" ") === BUILT_IN ? "cols" : "cols custom"}>{doc.blocks.map(column)}</div>
      </div>
      <div className="legal2">
        <div className="in l2">
          <div className="l2-left">
            <span>&copy; {year} {String(doc.style.copyright)}</span>
            <span className="dot" />
            <span>Seluruh hak dilindungi</span>
            <span className="dot" />
            <Link href={pages.privacy.href}>{pages.privacy.title}</Link>
            {/* Admin sign-in, kept out of the main menu at the client's request. */}
            <span className="dot" />
            <Link href={routes.adminLogin} prefetch={false} rel="nofollow">
              Masuk admin
            </Link>
            {/* Visit counter on the live site only, so staging visits and Theme Builder previews are not counted. */}
            {indexable && !uncounted && <Histats />}
          </div>
          <div className="l2-right">
            {doc.style.licenses === true &&
              legalChips.map((c) => (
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
