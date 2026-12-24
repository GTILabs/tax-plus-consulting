"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CustomHtml } from "@/components/theme/CustomHtml";
import { Icon, type IconName } from "@/components/ui/icons";
import { routes } from "@/modules/content/navigation";
import type { ResolvedLink } from "@/modules/theme/links";

type MenuItem = ResolvedLink & {
  /** Paths that mark the item as current. */
  active: string[];
  children: { href: string; label: string; description: string }[];
};

export type HeaderBlock = { id: string } & (
  | { type: "logo"; height: number }
  | { type: "menu"; items: MenuItem[] }
  | { type: "button"; link: ResolvedLink }
  | { type: "text"; text: string }
  | { type: "social"; links: { id: string; label: string; url: string }[] }
  | { type: "html"; html: string; css: string }
);

export type HeaderData = { navy: boolean; sticky: boolean; blocks: HeaderBlock[]; /** Marks widgets so the editor can select them. */ preview?: boolean };

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Site header from its Theme Builder template (src/modules/theme). On phones everything but the logo folds into "Menu". */
export function SiteHeader({ data }: { data: HeaderData }) {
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

  const logoAt = data.blocks.findIndex((b) => b.type === "logo");
  const logo = data.blocks[logoAt];
  // The logo comes first in the page; when the template puts it elsewhere, wide screens reorder with CSS.
  const reorder = logoAt > 0;
  const mark = (b: HeaderBlock) => ({ ...(data.preview && { "data-b": b.id }), ...(reorder && { style: { order: data.blocks.indexOf(b) } }) });

  const widget = (b: HeaderBlock) => {
    switch (b.type) {
      case "logo":
        return null;
      case "menu": {
        const items = b.items.map((item, i) => {
          const link = (
            <Link
              key={i}
              href={item.href}
              aria-current={item.active.some((h) => isActive(pathname, h)) ? "page" : undefined}
              {...(item.external && { target: "_blank", rel: "noopener noreferrer" })}
            >
              {item.label}
            </Link>
          );
          if (!item.children.length) return link;
          return (
            <div className="dd" key={i}>
              {link}
              <div className="dd-menu">
                {item.children.map((d) => (
                  <Link key={d.href} href={d.href}>
                    {d.label}
                    <small>{d.description}</small>
                  </Link>
                ))}
              </div>
            </div>
          );
        });
        return (
          <div key={b.id} className="mn" {...mark(b)}>
            {items}
          </div>
        );
      }
      case "button":
        return (
          <a key={b.id} className="btn btn-gold cta-top" href={b.link.href} {...(b.link.external && { target: "_blank", rel: "noopener noreferrer" })} {...mark(b)}>
            {b.link.label}
          </a>
        );
      case "text":
        return (
          <span key={b.id} className="hd-text" {...mark(b)}>
            {b.text}
          </span>
        );
      case "social":
        return (
          <span key={b.id} className="hd-soc" {...mark(b)}>
            {b.links.map((p) => (
              <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`${p.label} TaxPlus`}>
                <Icon name={p.id as IconName} size={18} strokeWidth={1.8} />
              </a>
            ))}
          </span>
        );
      case "html":
        return <CustomHtml key={b.id} id={b.id} html={b.html} css={b.css} {...mark(b)} />;
    }
  };

  return (
    <header className={["site", data.navy && "navy", !data.sticky && "static", reorder && "reorder"].filter(Boolean).join(" ")}>
      <div className="in">
        {logo?.type === "logo" && (
          <Link className="logo" href={routes.home} aria-label="TaxPlus Consulting, ke beranda" {...mark(logo)}>
            <Image
              src="/images/logo.png"
              alt="TaxPlus Consulting"
              width={360}
              height={115}
              priority
              style={{ width: "auto", ...(logo.height !== 38 && { height: logo.height }) }}
            />
          </Link>
        )}
        <button type="button" className="burger" aria-expanded={open} aria-controls="nav" onClick={() => setOpenOn(open ? null : pathname)}>
          {open ? "Tutup" : "Menu"}
        </button>
        <nav className={open ? "main open" : "main"} id="nav" aria-label="Navigasi utama">
          {data.blocks.map(widget)}
        </nav>
      </div>
    </header>
  );
}
