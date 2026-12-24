"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import type { Block } from "@/modules/builder/widgets";
import { articleSearch, pageSearchTitle, SEO_CODES } from "@/modules/content/seo";
import { discardDraft, publishTemplate, saveDraft, savePageSearch } from "@/modules/theme/actions";
import {
  CONDITION_LABEL,
  needsValue,
  parts,
  widgetOf,
  widgetStart,
  type Condition,
  type ConditionType,
  type PartKey,
  type TemplateDoc,
} from "@/modules/theme/registry";
import { FieldInput } from "../cms/FieldInput";
import { SearchPreview } from "../cms/SeoPanel";
import { BlockList } from "../builder/BlockList";
import { blockErrors, createBlock, dropBlock, insertBlock, moveBlock } from "../builder/blocks";
import { EditorFrame, EditorTabs, statusText } from "../builder/EditorFrame";
import { PreviewStage, usePreview, type Device } from "../builder/Preview";
import type { ToEditor } from "../builder/preview-messages";
import { useDraft } from "../builder/useDraft";

type PageRow = { key: string; title: string; href: string; seoTitle: string; metaDescription: string };
type Named = { key: string; title: string };
type ArticleRow = { slug: string; title: string; excerpt: string; category: string };

const TABS = [
  ["content", "Isi"],
  ["where", "Syarat tampil"],
  ["seo", "SEO"],
] as const;
const api = { save: saveDraft, publish: publishTemplate, discard: discardDraft };

export function ThemeEditor({
  id,
  part,
  name,
  builtIn,
  live: initiallyLive,
  hasDraft,
  initial,
  original,
  siteUrl,
  pages,
  landings,
  categories,
  articles,
}: {
  id: string;
  part: PartKey;
  name: string;
  builtIn: boolean;
  live: boolean;
  hasDraft: boolean;
  initial: TemplateDoc;
  original: TemplateDoc;
  siteUrl: string;
  pages: PageRow[];
  landings: Named[];
  categories: string[];
  articles: ArticleRow[];
}) {
  const def = parts[part];
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"content" | "where" | "seo">("content");
  const [device, setDevice] = useState<Device>("desktop");
  const [live, setLive] = useState(initiallyLive);
  const [sample, setSample] = useState(articles[0]?.slug ?? "");

  const { frame, post, refresh } = usePreview(
    useCallback((m: ToEditor) => {
      if (m.tp !== "select") return;
      setSelected(m.id);
      setTab("content");
    }, []),
  );
  const draft = useDraft({ id, initial, hasDraft, api, onStored: refresh });
  const { doc, change, errors } = draft;
  useEffect(() => post({ tp: "highlight", id: selected, scroll: false }), [post, selected]);

  const select = (blockId: string | null) => {
    setSelected(blockId);
    if (blockId) setTab("content");
    post({ tp: "highlight", id: blockId, scroll: true });
  };
  const setBlocks = (update: (b: Block[]) => Block[]) => change((d) => ({ ...d, blocks: update(d.blocks) }));
  const add = (type: string, at?: number) => {
    const block = createBlock(widgetOf(part, type)!, widgetStart[part]?.[type]);
    setBlocks((b) => insertBlock(b, block, at));
    setSelected(block.id);
    setTab("content");
  };
  const remove = (blockId: string) => {
    setBlocks((b) => b.filter((x) => x.id !== blockId));
    if (selected === blockId) setSelected(null);
  };

  const block = doc.blocks.find((b) => b.id === selected);
  const widget = block && widgetOf(part, block.type);
  const fieldErrors = useMemo(() => blockErrors(errors, selected), [errors, selected]);
  const styleErrors = Object.fromEntries(Object.entries(errors).flatMap(([k, v]) => (k.startsWith("style.") ? [[k.slice(6), v]] : [])));

  return (
    <EditorFrame
      back={`/admin/theme-builder?part=${part}`}
      name={name}
      place={`Theme Builder / ${def.label}`}
      status={statusText(draft.status, draft.pendingDraft, live || builtIn)}
      message={draft.message}
      device={device}
      onDevice={setDevice}
      busy={draft.busy}
      onUndo={draft.undo}
      onDiscard={
        draft.pendingDraft && (live || builtIn)
          ? (done) =>
              draft.discard(() => {
                done();
                setSelected(null);
              })
          : undefined
      }
      reset={{
        label: "Kembalikan bawaan",
        question: "Kembalikan susunan ke desain asli?",
        run: () => {
          change((d) => ({ ...original, include: d.include, exclude: d.exclude }));
          setSelected(null);
        },
      }}
      onPublish={() =>
        draft.publish((r) => {
          if (r.ok) setLive(true);
          else if (r.error.includes("Syarat tampil")) setTab("where");
        })
      }
    >
      <aside className="tbe-left">
        <BlockList
          blocks={doc.blocks}
          widgets={def.widgets}
          selected={selected}
          errors={errors}
          hint="Seret untuk mengubah urutan."
          onSelect={select}
          onMove={(blockId, to) => setBlocks((b) => moveBlock(b, blockId, to))}
          onDrop={(what, at) => (what.startsWith("new:") ? add(what.slice(4), at) : setBlocks((b) => dropBlock(b, what, at)))}
          onAdd={add}
          onRemove={remove}
        />
      </aside>

      <PreviewStage frame={frame} device={device} src={`/theme-preview/${id}${part === "post" && sample ? `?artikel=${sample}` : ""}`} />

      <aside className="tbe-right adm-form">
        <EditorTabs tabs={TABS} value={tab} onChange={setTab} />

        {tab === "content" &&
          (block && widget ? (
            <>
              <div className="tbe-sub">
                <h2>{widget.label}</h2>
                <button type="button" className="adm-btn ghost sm" onClick={() => select(null)}>
                  Pengaturan {def.label.toLowerCase()}
                </button>
              </div>
              {widget.fields.length === 0 && <p className="adm-muted">Widget ini mengisi sendiri dari data situs, jadi tidak punya pengaturan. Anda bisa memindahkan{widget.required ? "" : " atau menghapus"}nya.</p>}
              {widget.fields.map((f) => (
                <FieldInput
                  key={`${block.id}.${f.name}`}
                  field={f}
                  value={block.props[f.name]}
                  path={f.name}
                  errors={fieldErrors}
                  onChange={(v) => setBlocks((all) => all.map((b) => (b.id === block.id ? { ...b, props: { ...b.props, [f.name]: v } } : b)))}
                />
              ))}
            </>
          ) : (
            <>
              <h2>Pengaturan {def.label.toLowerCase()}</h2>
              {def.style.map((f) => (
                <FieldInput key={f.name} field={f} value={doc.style[f.name]} path={f.name} errors={styleErrors} onChange={(v) => change((d) => ({ ...d, style: { ...d.style, [f.name]: v } }))} />
              ))}
              {part === "post" && articles.length > 0 && (
                <div className="adm-field">
                  <label htmlFor="tbe-sample">Artikel contoh di pratinjau</label>
                  <select id="tbe-sample" value={sample} onChange={(e) => setSample(e.target.value)}>
                    {articles.map((a) => (
                      <option key={a.slug} value={a.slug}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <p className="hint">Klik satu bagian di Susunan atau di pratinjau untuk membuka pengaturan bagian itu.</p>
            </>
          ))}

        {tab === "where" &&
          (builtIn ? (
            <p>
              Template bawaan tampil di <b>{def.scope.toLowerCase()}</b>, kecuali di tempat yang punya template sendiri. Untuk {def.label.toLowerCase()} khusus di halaman tertentu, buat template baru
              lewat tombol Add New di Theme Builder.
            </p>
          ) : (
            <>
              <Conditions label="Tampilkan di" part={part} value={doc.include} onChange={(include) => change((d) => ({ ...d, include }))} pages={[...pages, ...landings]} {...{ categories, articles }} />
              <Conditions label="Kecuali di" part={part} value={doc.exclude} onChange={(exclude) => change((d) => ({ ...d, exclude }))} pages={[...pages, ...landings]} {...{ categories, articles }} />
              <p className="hint">Bila dua template cocok, yang syaratnya paling khusus yang dipakai. Bila sama, yang terakhir diterbitkan.</p>
            </>
          ))}

        {tab === "seo" &&
          (part === "post" ? (
            <PostSeo doc={doc} change={change} article={articles.find((a) => a.slug === sample) ?? articles[0]} siteUrl={siteUrl} />
          ) : (
            <PageSearch pages={pages} siteUrl={siteUrl} label={def.label} />
          ))}
      </aside>
    </EditorFrame>
  );
}

function Conditions({
  label,
  part,
  value,
  onChange,
  pages,
  categories,
  articles,
}: {
  label: string;
  part: PartKey;
  value: Condition[];
  onChange: (v: Condition[]) => void;
  pages: Named[];
  categories: string[];
  articles: ArticleRow[];
}) {
  const choices = (type: ConditionType) =>
    type === "page"
      ? pages.map((p) => ({ value: p.key, label: p.title }))
      : type === "category"
        ? categories.map((c) => ({ value: c, label: c }))
        : articles.map((a) => ({ value: a.slug, label: a.title }));
  const set = (i: number, c: Condition) => onChange(value.map((x, j) => (j === i ? c : x)));
  return (
    <fieldset className="tbe-cond">
      <legend>{label}</legend>
      {value.length === 0 && <p className="hint">Belum ada.</p>}
      {value.map((c, i) => (
        <div key={i}>
          <select
            value={c.type}
            aria-label={`${label}, syarat ${i + 1}`}
            onChange={(e) => {
              const type = e.target.value as ConditionType;
              set(i, { type, value: needsValue(type) ? (choices(type)[0]?.value ?? "") : "" });
            }}
          >
            {parts[part].conditions.map((t) => (
              <option key={t} value={t}>
                {CONDITION_LABEL[t]}
              </option>
            ))}
          </select>
          {needsValue(c.type) && (
            <select value={c.value} aria-label={`${label}, pilihan ${i + 1}`} onChange={(e) => set(i, { ...c, value: e.target.value })}>
              {!choices(c.type).some((o) => o.value === c.value) && <option value={c.value}>{c.value ? `${c.value} (sudah tidak ada)` : "Pilih"}</option>}
              {choices(c.type).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="adm-btn ghost icon sm" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Hapus syarat ${i + 1}`}>
            ×
          </button>
        </div>
      ))}
      <button type="button" className="adm-btn ghost sm" onClick={() => onChange([...value, { type: parts[part].conditions[0], value: "" }])}>
        + Tambah syarat
      </button>
    </fieldset>
  );
}

/** Title and description patterns for articles that have none of their own. */
function PostSeo({ doc, change, article, siteUrl }: { doc: TemplateDoc; change: (u: (d: TemplateDoc) => TemplateDoc) => void; article?: ArticleRow; siteUrl: string }) {
  const search = article && articleSearch(article, doc.seo);
  const field = (name: "titlePattern" | "descriptionPattern", label: string, placeholder: string, hint: string) => (
    <FieldInput
      field={name === "titlePattern" ? { type: "text", name, label, hint, placeholder, max: 200 } : { type: "textarea", name, label, hint, rows: 3, max: 400 }}
      value={doc.seo[name]}
      path={name}
      errors={{}}
      onChange={(v) => change((d) => ({ ...d, seo: { ...d.seo, [name]: String(v) } }))}
    />
  );
  return (
    <>
      <p className="hint">Pola ini dipakai untuk artikel yang SEO title atau meta deskripsinya kosong. Artikel yang sudah mengisinya tidak berubah.</p>
      {field("titlePattern", "Pola title", "{judul} — {nama_situs}", "Kosong = judul artikel, ditambah nama situs bila muat.")}
      {field("descriptionPattern", "Pola meta deskripsi", "", "Kosong = ringkasan artikel.")}
      <p className="hint">Kode yang tersedia: {SEO_CODES.join(", ")}</p>
      {search && <SearchPreview title={search.title} description={search.description} siteUrl={siteUrl} path={["artikel", article.slug]} />}
    </>
  );
}

/** The header and footer sit on many pages, so title and description are edited per page, saved right away. */
function PageSearch({ pages: initial, siteUrl, label }: { pages: PageRow[]; siteUrl: string; label: string }) {
  const [pages, setPages] = useState(initial);
  const [key, setKey] = useState(initial[0].key);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, start] = useTransition();
  const page = pages.find((p) => p.key === key)!;
  const set = (name: "seoTitle" | "metaDescription", v: unknown) => {
    setPages((all) => all.map((p) => (p.key === key ? { ...p, [name]: String(v) } : p)));
    setMessage(null);
  };
  return (
    <>
      <p className="hint">{label} tampil di banyak halaman, jadi title dan meta deskripsi disimpan per halaman. Pilih halamannya di sini.</p>
      <div className="adm-field">
        <label htmlFor="tbe-page">Halaman</label>
        <select
          id="tbe-page"
          value={key}
          onChange={(e) => {
            setKey(e.target.value);
            setErrors({});
            setMessage(null);
          }}
        >
          {pages.map((p) => (
            <option key={p.key} value={p.key}>
              {p.title}
            </option>
          ))}
        </select>
      </div>
      <FieldInput field={{ type: "text", name: "seoTitle", label: "Title", max: 90 }} value={page.seoTitle} path="seoTitle" errors={errors} onChange={(v) => set("seoTitle", v)} />
      <FieldInput
        field={{ type: "textarea", name: "metaDescription", label: "Meta deskripsi", rows: 4, max: 320 }}
        value={page.metaDescription}
        path="metaDescription"
        errors={errors}
        onChange={(v) => set("metaDescription", v)}
      />
      <SearchPreview title={key === "home" ? page.seoTitle : pageSearchTitle(page.seoTitle)} description={page.metaDescription} siteUrl={siteUrl} path={page.href.split("/").filter(Boolean)} />
      <button
        type="button"
        className="adm-btn gold"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await savePageSearch(page);
            setErrors(r.ok ? {} : (("fieldErrors" in r && r.fieldErrors) || {}));
            setMessage(r.ok ? { kind: "ok", text: "SEO halaman ini tersimpan dan langsung aktif." } : { kind: "err", text: r.error });
          })
        }
      >
        {busy ? "Menyimpan…" : "Simpan SEO halaman ini"}
      </button>
      {message && (
        <p className={`adm-msg ${message.kind}`} role={message.kind === "err" ? "alert" : "status"}>
          {message.text}
        </p>
      )}
      <p className="hint">
        Slug dan keyword target ada di menu <Link href="/admin/pages">Page</Link>.
      </p>
    </>
  );
}
