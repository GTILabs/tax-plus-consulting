import Image from "next/image";
import Link from "next/link";
import { getPageLinks } from "@/modules/pages/service";

const panels = [
  {
    page: "about" as const,
    links: ["Profil & legalitas", "Pioneer & partner", "Izin dan keanggotaan"],
    more: "Kenali TaxPlus",
    photo: "/images/photos/office-reception.jpg",
  },
  {
    page: "services" as const,
    links: ["Tax Compliance & Accounting", "Tax Management", "Tax Audit & Litigation"],
    more: "Lihat layanan",
    photo: "/images/photos/team/team-08.jpg",
  },
  {
    page: "career" as const,
    links: ["Lowongan kerja", "Program magang", "Kirim lamaran"],
    more: "Bergabung bersama kami",
    photo: "/images/photos/team/career-panel.webp",
    /** Team on the right, navy fade from the left keeps the text readable. */
    fade: true,
  },
];

/** Three dark photo panels above the footer (01 Tentang Kami, 02 Layanan, 03 Karier). */
export async function GatePanels() {
  const links = await getPageLinks();
  return (
    <nav className="gate" aria-label="Jelajahi TaxPlus">
      {panels.map((p, i) => (
        <Link key={p.page} className={"fade" in p ? "gp gp-fade" : "gp"} href={links[p.page].href}>
          <span className={`gp-photo g${i + 1}`} aria-hidden="true">
            <Image src={p.photo} alt="" fill sizes="(max-width: 860px) 100vw, 34vw" />
          </span>
          <span className="gp-body">
            <span className="gp-h">
              <span className="gp-k">{String(i + 1).padStart(2, "0")}</span>
              <b>{links[p.page].title}</b>
            </span>
            <span className="gp-l">
              {p.links.map((l) => (
                <span key={l}>{l}</span>
              ))}
            </span>
            <span className="gp-go">{p.more} &rarr;</span>
          </span>
        </Link>
      ))}
    </nav>
  );
}
