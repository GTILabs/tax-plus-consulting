"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { emptyData } from "@/modules/cms/fields";
import { articleSearch, pageSearchTitle, SEO_CODES } from "@/modules/content/seo";
import { discardDraft, publishTemplate, saveDraft, savePageSearch } from "@/modules/theme/actions";
import {
  CONDITION_LABEL,
  needsValue,
  parts,
  widgetOf,
  widgetStart,
  type Block,
  type Condition,
  type ConditionType,
  type PartKey,
  type TemplateDoc,
} from "@/modules/theme/registry";
import { FieldInput } from "../cms/FieldInput";
import { SearchPreview } from "../cms/SeoPanel";
import type { ToEditor, ToPreview } from "./preview-messages";

type PageRow = { key: string; title: string; href: string; seoTitle: string; metaDescription: string };
type ArticleRow = { slug: string; title: string; excerpt: string; category: string };

const DEVICES = [
  { key: "desktop", label: "Desktop", width: 1280 },
  { key: "tablet", label: "Tablet", width: 768 },
  { key: "mobile", label: "Mobile", width: 390 },
] as const;
const SAVE_DELAY = 700;

const newId = () => `w-${Math.random().toString(36).slice(2, 10)}`;

/** The preview at a real device width, scaled down to the space there is. */
function useScale(width: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const scale = size.w ? Math.min(1, size.w / width) : 1;
  return { ref, scale, height: size.h / scale };
}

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
  categories: string[];
  articles: ArticleRow[];
}) {
  const def = parts[part];
  const [doc, setDoc] = useState(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"content" | "where" | "seo">("content");
  const [device, setDevice] = useState<(typeof DEVICES)[number]>(DEVICES[0]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [live, setLive] = useState(initiallyLive);
  const [pendingDraft, setPendingDraft] = useState(hasDraft);
  const [confirm, setConfirm] = useState<"" | "reset" | "discard">("");
  const [busy, start] = useTransition();
  const [sample, setSample] = useState(articles[0]?.slug ?? "");
  const [drag, setDrag] = useState<{ id: string; over: number } | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const { ref: stage, scale, height } = useScale(device.width);

  const post = useCallback((m: ToPreview) => frame.current?.contentWindow?.postMessage(m, window.location.origin), []);

  /* Changes are kept as a draft shortly after typing stops; the preview then shows the draft. One save at a time, so an older one can't land last. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(doc);
  const save = useCallback(
    (next: TemplateDoc) => {
      const run = async () => {
        if (latest.current !== next) return;
        setStatus("saving");
        try {
          const r = await saveDraft(id, next);
          if (latest.current !== next) return;
          setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
          setStatus(r.ok ? "saved" : "error");
          if (!r.ok) setMessage({ kind: "err", text: r.error });
          else {
            setPendingDraft(true);
            post({ tp: "refresh" });
          }
        } catch {
          setStatus("error");
          setMessage({ kind: "err", text: "Draf belum tersimpan. Periksa koneksi internet, lalu ubah sekali lagi." });
        }
      };
      queue.current = queue.current.then(run);
    },
    [id, post],
  );
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const change = useCallback(
    (update: (d: TemplateDoc) => TemplateDoc) => {
      const next = update(latest.current);
      latest.current = next;
      setDoc(next);
      setStatus("dirty");
      setMessage(null);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => save(next), SAVE_DELAY);
    },
    [save],
  );
  useEffect(() => {
    if (status === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  const select = (blockId: string | null, scroll = true) => {
    setSelected(blockId);
    if (blockId) setTab("content");
    post({ tp: "highlight", id: blockId, scroll });
  };
  useEffect(() => {
    const onMessage = (e: MessageEvent<ToEditor>) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.tp === "select") {
        setSelected(e.data.id);
        setTab("content");
        post({ tp: "highlight", id: e.data.id, scroll: false });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [post]);

  /* ---------- Widgets ---------- */

  const labelOf = (b: Block) => {
    const label = widgetOf(part, b.type)?.label ?? b.type;
    const own = b.type === "links" || b.type === "text" ? String(b.props.title ?? "") : b.type === "button" ? String(b.props.label ?? "") : "";
    return own ? `${label}: ${own}` : label;
  };
  const moveTo = (blockId: string, to: number) =>
    change((d) => {
      const from = d.blocks.findIndex((b) => b.id === blockId);
      if (from < 0 || to < 0 || to >= d.blocks.length || from === to) return d;
      const blocks = [...d.blocks];
      blocks.splice(to, 0, ...blocks.splice(from, 1));
      return { ...d, blocks };
    });
  const add = (type: string, at?: number) => {
    const widget = widgetOf(part, type)!;
    const block: Block = { id: newId(), type, props: { ...emptyData(widget.fields), ...widgetStart[part]?.[type] } };
    change((d) => {
      const blocks = [...d.blocks];
      blocks.splice(at ?? blocks.length, 0, block);
      return { ...d, blocks };
    });
    setSelected(block.id);
    setTab("content");
  };
  const remove = (blockId: string) => {
    change((d) => ({ ...d, blocks: d.blocks.filter((b) => b.id !== blockId) }));
    if (selected === blockId) select(null);
  };

  const onDragOver = (e: React.DragEvent, index: number) => {
    if (!drag) return;
    e.preventDefault();
    const box = e.currentTarget.getBoundingClientRect();
    const over = e.clientY > box.top + box.height / 2 ? index + 1 : index;
    if (over !== drag.over) setDrag({ ...drag, over });
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (!drag) return;
    if (drag.id.startsWith("new:")) add(drag.id.slice(4), drag.over);
    else {
      const from = doc.blocks.findIndex((b) => b.id === drag.id);
      moveTo(drag.id, drag.over > from ? drag.over - 1 : drag.over);
    }
    setDrag(null);
  };

  /* ---------- Top bar ---------- */

  const publish = () =>
    start(async () => {
      clearTimeout(timer.current);
      const sent = latest.current;
      await queue.current;
      const r = await publishTemplate(id, sent);
      setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
      setMessage(r.ok ? { kind: "ok", text: "Terbit dan tampil di situs." } : { kind: "err", text: r.error });
      if (!r.ok) {
        if (r.error.includes("Syarat tampil")) setTab("where");
        // Publishing replaced the pending save; keep the changes as a draft anyway.
        if (!r.fieldErrors) save(sent);
        return;
      }
      setLive(true);
      // Something typed while publishing is a new draft.
      if (latest.current === sent) {
        setStatus("saved");
        setPendingDraft(false);
      }
      post({ tp: "refresh" });
    });
  const discard = () =>
    start(async () => {
      clearTimeout(timer.current);
      await queue.current;
      const r = await discardDraft(id);
      setConfirm("");
      if (!r.ok) return setMessage({ kind: "err", text: r.error });
      latest.current = r.doc!;
      setDoc(r.doc!);
      setSelected(null);
      setErrors({});
      setStatus("saved");
      setPendingDraft(false);
      setMessage({ kind: "ok", text: "Perubahan yang belum terbit sudah dibuang." });
      post({ tp: "refresh" });
    });

  const block = doc.blocks.find((b) => b.id === selected);
  const widget = block && widgetOf(part, block.type);
  const blockErrors = useMemo(() => {
    const prefix = `blocks.${selected}.`;
    return Object.fromEntries(Object.entries(errors).flatMap(([k, v]) => (k.startsWith(prefix) ? [[k.slice(prefix.length), v]] : [])));
  }, [errors, selected]);
  const styleErrors = Object.fromEntries(Object.entries(errors).flatMap(([k, v]) => (k.startsWith("style.") ? [[k.slice(6), v]] : [])));
  const statusText = { saved: pendingDraft ? "Draf tersimpan" : live || builtIn ? "Sudah terbit" : "Draf", dirty: "Menyimpan draf…", saving: "Menyimpan draf…", error: "Draf belum tersimpan" }[status];

  return (
    <div className="tbe">
      <header className="tbe-top">
        <Link className="adm-btn ghost sm" href={`/admin/theme-builder?part=${part}`}>
          ← Kembali
        </Link>
        <div className="tbe-name">
          <b>{name}</b>
          <small>
            Theme Builder / {def.label} · <span role="status">{statusText}</span>
          </small>
        </div>
        <div className="tbe-devices" role="radiogroup" aria-label="Ukuran pratinjau">
          {DEVICES.map((d) => (
            <button key={d.key} type="button" role="radio" aria-checked={device.key === d.key} onClick={() => setDevice(d)}>
              {d.label}
            </button>
          ))}
        </div>
        <div className="tbe-act">
          {confirm ? (
            <>
              <span className="adm-muted">{confirm === "reset" ? "Kembalikan susunan ke desain asli?" : "Buang perubahan yang belum terbit?"}</span>
              <button
                type="button"
                className="adm-btn danger sm"
                disabled={busy}
                onClick={() => {
                  if (confirm === "discard") return discard();
                  change((d) => ({ ...original, include: d.include, exclude: d.exclude }));
                  setSelected(null);
                  setConfirm("");
                }}
              >
                Ya
              </button>
              <button type="button" className="adm-btn ghost sm" onClick={() => setConfirm("")}>
                Batal
              </button>
            </>
          ) : (
            <>
              {pendingDraft && (live || builtIn) && (
                <button type="button" className="adm-btn ghost sm" onClick={() => setConfirm("discard")}>
                  Buang draf
                </button>
              )}
              <button type="button" className="adm-btn ghost sm" onClick={() => setConfirm("reset")}>
                Kembalikan bawaan
              </button>
              <button type="button" className="adm-btn gold sm" disabled={busy} onClick={publish}>
                {busy ? "Memproses…" : "Terbitkan"}
              </button>
            </>
          )}
        </div>
      </header>
      {message && (
        <p className={`adm-msg ${message.kind} tbe-msg`} role={message.kind === "err" ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      <aside className="tbe-left">
        <h2>Susunan</h2>
        <p className="hint">Seret untuk mengubah urutan.</p>
        <ul onDragOver={(e) => drag && e.preventDefault()} onDrop={onDrop}>
          {doc.blocks.map((b, i) => (
            <li
              key={b.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", b.id);
                setDrag({ id: b.id, over: i });
              }}
              onDragEnd={() => setDrag(null)}
              onDragOver={(e) => onDragOver(e, i)}
              className={[
                b.id === selected && "on",
                drag?.id === b.id && "dragging",
                drag && drag.over === i && "before",
                drag && drag.over === doc.blocks.length && i === doc.blocks.length - 1 && "after",
                Object.keys(errors).some((k) => k.startsWith(`blocks.${b.id}.`)) && "invalid",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span className="grip" aria-hidden="true">
                ⋮⋮
              </span>
              <button type="button" className="pick" onClick={() => select(b.id)} aria-pressed={b.id === selected}>
                {labelOf(b)}
              </button>
              <button type="button" onClick={() => moveTo(b.id, i - 1)} disabled={i === 0} aria-label={`Naikkan ${labelOf(b)}`}>
                ↑
              </button>
              <button type="button" onClick={() => moveTo(b.id, i + 1)} disabled={i === doc.blocks.length - 1} aria-label={`Turunkan ${labelOf(b)}`}>
                ↓
              </button>
              {!widgetOf(part, b.type)?.required && (
                <button type="button" onClick={() => remove(b.id)} aria-label={`Hapus ${labelOf(b)}`}>
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
        <h2>Tambah widget</h2>
        <div className="tbe-widgets">
          {def.widgets
            // Widgets that can appear only once leave the list while they are in use.
            .filter((w) => !w.single || !doc.blocks.some((b) => b.type === w.type))
            .map((w) => (
              <button
                key={w.type}
                type="button"
                title="Klik atau seret ke susunan"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", w.type);
                  setDrag({ id: `new:${w.type}`, over: doc.blocks.length });
                }}
                onDragEnd={() => setDrag(null)}
                onClick={() => add(w.type)}
              >
                + {w.label}
              </button>
            ))}
        </div>
      </aside>

      <main className="tbe-stage" ref={stage}>
        <iframe
          ref={frame}
          title="Pratinjau"
          src={`/theme-preview/${id}${part === "post" && sample ? `?artikel=${sample}` : ""}`}
          style={{ width: device.width, height, transform: `translateX(-50%) scale(${scale})` }}
          // Dragging over a frame would otherwise swallow the events.
          className={drag ? "off" : undefined}
        />
      </main>

      <aside className="tbe-right adm-form">
        <div className="adm-seo-tabs" role="tablist">
          {(
            [
              ["content", "Isi"],
              ["where", "Syarat tampil"],
              ["seo", "SEO"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>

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
                  errors={blockErrors}
                  onChange={(v) => change((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === block.id ? { ...b, props: { ...b.props, [f.name]: v } } : b)) }))}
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
              <Conditions label="Tampilkan di" part={part} value={doc.include} onChange={(include) => change((d) => ({ ...d, include }))} {...{ pages, categories, articles }} />
              <Conditions label="Kecuali di" part={part} value={doc.exclude} onChange={(exclude) => change((d) => ({ ...d, exclude }))} {...{ pages, categories, articles }} />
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
    </div>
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
  pages: PageRow[];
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
