"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import type { Field } from "@/modules/cms/fields";
import { pageSearchTitle, serviceSearchTitle, TITLE_MAX } from "@/modules/content/seo";
import { saveLandingSeo } from "@/modules/landing/actions";
import { savePage, saveServiceSeo } from "@/modules/pages/actions";
import { useEditorState } from "../cms/Editors";
import { FieldInput } from "../cms/FieldInput";
import { analyzePage, type KeywordUse } from "../cms/seo-analysis";
import { CheckList, Meter, SearchPreview, SeoBadge } from "../cms/SeoPanel";

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Title, SEO and address of one page (menu "Page"), after Yoast SEO's panel. */
export function PageSeoEditor({
  target,
  defaultTitle,
  fields,
  initial,
  href,
  locked,
  others,
  siteUrl,
  live = true,
}: {
  target: { type: "page"; key: string } | { type: "service" | "landing"; id: string };
  /** Google title while the SEO title is empty. */
  defaultTitle: string;
  fields: Field[];
  initial: Record<string, unknown>;
  /** Current address of the page. */
  href: string;
  /** Why the slug can't be changed. */
  locked?: string;
  others: KeywordUse[];
  siteUrl: string;
  /** false = visitors can't open the page yet, so changing the address needs no redirect. */
  live?: boolean;
}) {
  const router = useRouter();
  const { data, set, errors, message, dirty, apply } = useEditorState(initial);
  const [pending, start] = useTransition();
  const [savedHref, setSavedHref] = useState(href);

  const parent = href.slice(0, href.lastIndexOf("/") + 1);
  const path = locked ? href : parent + str(data.slug);
  const isHome = target.type === "page" && target.key === "home";
  const seoTitle = str(data.seoTitle) || defaultTitle || str(data.title);
  const title = isHome ? seoTitle : target.type === "service" ? serviceSearchTitle(seoTitle) : pageSearchTitle(seoTitle);
  const description = str(data.metaDescription);
  const checks = useMemo(
    () => analyzePage({ title, metaDescription: description, focusKeyword: str(data.focusKeyword), slug: str(data.slug), slugLocked: !!locked, others }),
    [title, description, data.focusKeyword, data.slug, locked, others],
  );

  const save = () =>
    start(async () => {
      const result = target.type === "page" ? await savePage({ key: target.key, data }) : target.type === "landing" ? await saveLandingSeo({ id: target.id, data }) : await saveServiceSeo({ id: target.id, data });
      apply(result, !live ? "Tersimpan." : path === savedHref ? "Tersimpan dan tampil di situs." : `Tersimpan. Alamat lama ${savedHref} otomatis dialihkan ke ${path}.`);
      if (result.ok) {
        setSavedHref(path);
        router.refresh();
      }
    });

  const input = (name: string) => {
    const field = fields.find((f) => f.name === name);
    return field ? <FieldInput field={field} value={data[name]} path={name} errors={errors} onChange={(v) => set(name, v)} /> : null;
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {target.type !== "service" && (
        <div className="adm-card adm-form">
          {input("title")}
          {input("heading")}
          {input("headingMark")}
        </div>
      )}
      <section className="adm-card adm-form adm-seo" id="seo" aria-labelledby="seo-title">
        <div className="adm-seo-top">
          <h2 id="seo-title">Optimasi SEO</h2>
          <SeoBadge checks={checks} />
        </div>
        {input("focusKeyword")}
        <SearchPreview title={title} description={description} siteUrl={siteUrl} path={path.split("/").filter(Boolean)} />
        {input("seoTitle")}
        <Meter length={title.length} min={30} max={TITLE_MAX} label="Panjang judul SEO" />
        {locked ? (
          <p className="adm-seo-slug">
            Slug: <code>{href}</code> <span className="adm-muted">({locked})</span>
          </p>
        ) : (
          <>
            {input("slug")}
            <p className="adm-seo-slug">
              Alamat: <code>{path}</code>{" "}
              {live && path !== savedHref && (
                <span className="adm-muted">
                  Setelah disimpan, <code>{savedHref}</code> otomatis dialihkan (301) ke alamat baru.
                </span>
              )}
            </p>
          </>
        )}
        {input("metaDescription")}
        <Meter length={description.length} min={140} max={160} label="Panjang meta deskripsi" />
        <h3 className="adm-seo-sub">Analisis SEO</h3>
        <CheckList checks={checks} />
        <p className="adm-muted adm-seo-note">Pemeriksaan ini panduan, bukan jaminan peringkat Google. Tetap bisa disimpan walau belum semuanya hijau.</p>
        {input("shareImage")}
        {input("noindex")}
      </section>
      <div className="adm-savebar">
        {message && (
          <p className={`adm-msg ${message.kind}`} role={message.kind === "err" ? "alert" : "status"}>
            {message.text}
          </p>
        )}
        {!message && dirty && <span className="adm-muted adm-dirty">Ada perubahan yang belum disimpan</span>}
        <button className="adm-btn gold" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </form>
  );
}
