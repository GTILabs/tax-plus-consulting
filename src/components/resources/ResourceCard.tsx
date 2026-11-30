import Link from "next/link";
import type { PublicResource } from "@/modules/resources/data";

export type ResourceCardData = Pick<PublicResource, "slug" | "title" | "kind" | "format" | "summary" | "direct" | "draft" | "href">;

export const resourceCardData = ({ slug, title, kind, format, summary, direct, draft, href }: PublicResource): ResourceCardData => ({
  slug,
  title,
  kind,
  format,
  summary,
  direct,
  draft,
  href,
});

export function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

/** Card in /unduhan, /faq and "Unduhan terkait": type and format tags, title, summary, how to get it. */
export function ResourceCard({ r }: { r: ResourceCardData }) {
  return (
    <Link className="res-card" href={r.href}>
      <span className="res-meta">
        <span className={r.kind === "Kertas kerja" ? "res-tag k" : "res-tag"}>{r.kind}</span>
        <span className="res-tag">{r.format}</span>
        {r.draft && <span className="res-tag draft">Draf</span>}
      </span>
      <h3>{r.title}</h3>
      <p>{r.summary}</p>
      <span className="res-lock">
        {r.direct ? (
          "Gratis, langsung unduh"
        ) : (
          <>
            <LockIcon />
            Gratis, isi nama &amp; email
          </>
        )}
      </span>
      <span className="res-go">Lihat &amp; unduh &rarr;</span>
    </Link>
  );
}
