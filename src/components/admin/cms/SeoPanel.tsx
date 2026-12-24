"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import type { Field } from "@/modules/cms/fields";
import { articleSearchDescription, articleSearchTitle, TITLE_MAX } from "@/modules/content/seo";
import { FieldInput, type Errors } from "./FieldInput";
import { analyze, overall, STATUS_LABEL, type Check, type OtherArticle, type Status } from "./seo-analysis";

type Data = Record<string, unknown>;

/** What the server passes to the article editor for the SEO panel. */
export type SeoContext = { others: OtherArticle[]; siteUrl: string };

const str = (v: unknown) => (typeof v === "string" ? v : "");
const noop = () => () => {};

/** Runs the checks in the browser only (they parse HTML with DOMParser). */
export function useSeoChecks(data: Data, seo: SeoContext | undefined): Check[] | null {
  const isClient = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  return useMemo(() => {
    if (!isClient || !seo) return null;
    return analyze({
      title: str(data.title),
      seoTitle: str(data.seoTitle),
      slug: str(data.slug),
      excerpt: str(data.excerpt),
      metaDescription: str(data.metaDescription),
      focusKeyword: str(data.focusKeyword),
      relatedKeywords: Array.isArray(data.relatedKeywords) ? data.relatedKeywords.map(String) : [],
      body: str(data.body),
      hasCover: !!data.cover,
      coverAlt: (data.cover as { alt?: string } | null)?.alt ?? "",
      others: seo.others,
      siteHost: new URL(seo.siteUrl).host,
    });
  }, [isClient, seo, data]);
}

export function SeoBadge({ checks }: { checks: Check[] }) {
  const status = overall(checks);
  const bad = checks.filter((c) => c.status === "bad").length;
  const ok = checks.filter((c) => c.status === "ok").length;
  return (
    <a href="#seo" className={`adm-seo-badge ${status}`} title="Ringkasan pemeriksaan SEO. Hanya saran; tidak menghalangi terbit.">
      <i aria-hidden="true" /> SEO: {STATUS_LABEL[status]}
      {status !== "good" && <small>{[bad && `${bad} perhatian`, ok && `${ok} perbaikan`].filter(Boolean).join(" · ")}</small>}
    </a>
  );
}

export function Meter({ length, min, max, label }: { length: number; min: number; max: number; label: string }) {
  const status: Status = length === 0 ? "bad" : length < min || length > max ? "ok" : "good";
  return (
    <div className={`adm-meter ${status}`} aria-label={`${label}: ${length} karakter, ideal ${min}–${max}`}>
      <span style={{ width: `${Math.min(100, (length / max) * 100)}%` }} />
      <small>
        {length} karakter · ideal {min}–{max}
      </small>
    </div>
  );
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()} …` : s);

/** The page as a Google result, on a phone or a computer. `path` holds the address segments after the domain. */
export function SearchPreview({ title, description, siteUrl, path, date = "" }: { title: string; description: string; siteUrl: string; path: string[]; date?: string }) {
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const host = new URL(siteUrl).host;
  const mobile = device === "mobile";
  return (
    <div className="adm-serp-wrap">
      <div className="adm-serp-head">
        <b>Tampilan di Google</b>
        <span role="radiogroup" aria-label="Pratinjau sebagai">
          {(["mobile", "desktop"] as const).map((d) => (
            <label key={d}>
              <input type="radio" name="serp-device" checked={device === d} onChange={() => setDevice(d)} /> {d === "mobile" ? "Ponsel" : "Desktop"}
            </label>
          ))}
        </span>
      </div>
      <div className={`adm-serp ${device}`}>
        <div className="site">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={26} height={26} />
          <span>
            <b>TaxPlus Consulting</b>
            <small>
              {[host, ...path].join(" › ")}
            </small>
          </span>
        </div>
        <p className="t">{cut(title, mobile ? 78 : 62)}</p>
        <p className="d">
          {date && <span>{date} — </span>}
          {description ? cut(description, mobile ? 120 : 158) : <i>Isi meta description.</i>}
        </p>
      </div>
    </div>
  );
}

export function CheckList({ checks }: { checks: Check[] }) {
  const order: Record<Status, number> = { bad: 0, ok: 1, good: 2 };
  const review = (src: string) => {
    const img = Array.from(document.querySelectorAll<HTMLImageElement>(".adm-rte-area img")).find((i) => i.getAttribute("src") === src);
    img?.scrollIntoView({ block: "center", behavior: "smooth" });
    img?.click();
  };
  return (
    <ul className="adm-checks">
      {[...checks]
        .sort((a, b) => order[a.status] - order[b.status])
        .map((c) => (
          <li key={c.id} className={c.status}>
            <i aria-hidden="true" />
            <div>
              <span className="sr-only">{STATUS_LABEL[c.status]}: </span>
              {c.text}
              {c.images && (
                <span className="imgs">
                  {c.images.map((src) => (
                    <button key={src} type="button" onClick={() => review(src)} title="Tinjau gambar ini">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" />
                    </button>
                  ))}
                </span>
              )}
              {c.links && c.links.length > 0 && (
                <span className="links">
                  {c.links.map((l) => (
                    <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                      {l.title} ↗
                    </a>
                  ))}
                </span>
              )}
            </div>
          </li>
        ))}
    </ul>
  );
}

/**
 * "Optimasi SEO" panel under the article form, after Yoast SEO: keyword target,
 * search preview with SEO title and meta description, then the checks. The
 * checks are advice; only the keyword is required, and only to publish.
 */
export function SeoPanel({
  fields,
  data,
  set,
  errors,
  checks,
  siteUrl,
}: {
  fields: readonly Field[];
  data: Data;
  set: (name: string, value: unknown) => void;
  errors: Errors;
  checks: Check[] | null;
  siteUrl: string;
}) {
  const [tab, setTab] = useState<"seo" | "read">("seo");
  const field = (name: string) => fields.find((f) => f.name === name);
  const input = (name: string) => {
    const f = field(name);
    return f ? <FieldInput field={f} value={data[name]} path={name} errors={errors} onChange={(v) => set(name, v)} /> : null;
  };
  const titleLength = articleSearchTitle({ title: str(data.title), seoTitle: str(data.seoTitle) }).length;
  const descLength = articleSearchDescription({ excerpt: str(data.excerpt), metaDescription: str(data.metaDescription) }).length;
  const shown = checks?.filter((c) => c.group === tab) ?? [];
  const count = (g: Check["group"]) => checks?.filter((c) => c.group === g && c.status !== "good").length ?? 0;

  return (
    <section className="adm-card adm-form adm-seo" id="seo" aria-labelledby="seo-title">
      <div className="adm-seo-top">
        <h2 id="seo-title">Optimasi SEO</h2>
        {checks && <SeoBadge checks={checks} />}
      </div>
      {input("focusKeyword")}
      {input("relatedKeywords")}
      <SearchPreview
        title={articleSearchTitle({ title: str(data.title) || "Judul artikel", seoTitle: str(data.seoTitle) })}
        description={articleSearchDescription({ excerpt: str(data.excerpt), metaDescription: str(data.metaDescription) })}
        siteUrl={siteUrl}
        path={["artikel", str(data.slug) || "slug"]}
        date={
          str(data.publishedAt)
            ? new Date(`${str(data.publishedAt)}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
            : ""
        }
      />
      {input("seoTitle")}
      <Meter length={titleLength} min={30} max={TITLE_MAX} label="Panjang judul SEO" />
      <p className="adm-seo-slug">
        Slug: <code>/artikel/{str(data.slug) || "…"}</code> <span className="adm-muted">(ubah di kolom Slug di atas)</span>
      </p>
      {input("metaDescription")}
      <Meter length={descLength} min={140} max={160} label="Panjang meta description" />

      <div className="adm-seo-tabs" role="tablist" aria-label="Hasil pemeriksaan">
        <button type="button" role="tab" aria-selected={tab === "seo"} onClick={() => setTab("seo")}>
          Analisis SEO{count("seo") ? ` (${count("seo")})` : ""}
        </button>
        <button type="button" role="tab" aria-selected={tab === "read"} onClick={() => setTab("read")}>
          Keterbacaan{count("read") ? ` (${count("read")})` : ""}
        </button>
      </div>
      {checks ? <CheckList checks={shown} /> : <p className="adm-muted">Memeriksa…</p>}
      <p className="adm-muted adm-seo-note">
        Pemeriksaan ini panduan, bukan jaminan peringkat Google. Gunakan keyword secara alami dan sesuai maksud pencarian.
      </p>
    </section>
  );
}
