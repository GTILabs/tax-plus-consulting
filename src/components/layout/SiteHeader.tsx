"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { mainMenu, routes } from "@/modules/content/navigation";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Sticky white header: logo left, menu right, yellow "Konsultasi gratis" (WhatsApp). On phones the menu folds into "Menu". */
export function SiteHeader({
  services,
  consultHref,
  hasResources,
}: {
  services: { slug: string; name: string; description: string }[];
  consultHref: string;
  /** Without published files, "FAQ & Unduhan" leads to the FAQ only. */
  hasResources: boolean;
}) {
  const pathname = usePathname();
  // The mobile menu remembers the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const dropdowns = {
    services: services.map((s) => ({ href: routes.service(s.slug), label: s.name, description: s.description })),
    resources: [
      { href: routes.faq, label: "FAQ", description: "Jawaban pertanyaan pajak yang sering diajukan" },
      ...(hasResources ? [{ href: routes.resources, label: "Formulir & Kertas Kerja", description: "Unduh gratis, cukup isi nama dan email" }] : []),
    ],
  };

  return (
    <header className="site">
      <div className="in">
        <Link className="logo" href={routes.home} aria-label="TaxPlus Consulting, ke beranda">
          <Image src="/images/logo.png" alt="TaxPlus Consulting" width={360} height={115} priority style={{ width: "auto" }} />
        </Link>
        <button
          type="button"
          className="burger"
          aria-expanded={open}
          aria-controls="nav"
          onClick={() => setOpenOn(open ? null : pathname)}
        >
          {open ? "Tutup" : "Menu"}
        </button>
        <nav className={open ? "main open" : "main"} id="nav" aria-label="Navigasi utama">
          {mainMenu.map((item) => {
            const href = item.href === routes.resources && !hasResources ? routes.faq : item.href;
            const active = [item.href, ...("also" in item ? item.also : [])].some((h) => isActive(pathname, h));
            const link = (
              <Link key={item.href} href={href} aria-current={active ? "page" : undefined}>
                {item.label}
              </Link>
            );
            if (!("dropdown" in item)) return link;
            return (
              <div className="dd" key={item.href}>
                {link}
                <div className="dd-menu">
                  {dropdowns[item.dropdown].map((d) => (
                    <Link key={d.href} href={d.href}>
                      {d.label}
                      <small>{d.description}</small>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
          <a
            className="btn btn-gold cta-top"
            href={consultHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            Konsultasi gratis
          </a>
        </nav>
      </div>
    </header>
  );
}
