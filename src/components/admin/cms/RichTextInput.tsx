"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { listMediaImages, type MediaImage } from "@/modules/cms/actions";
import { outlineIssues, readDoc, readingMinutes } from "./seo-analysis";
import { uploadImage } from "./uploads";

/** The format dropdown, as in the WordPress Classic Editor. */
const FORMATS = [
  { value: "p", label: "Paragraph" },
  { value: "h1", label: "Heading 1" },
  { value: "h2", label: "Heading 2" },
  { value: "h3", label: "Heading 3" },
  { value: "h4", label: "Heading 4" },
  { value: "h5", label: "Heading 5" },
  { value: "h6", label: "Heading 6" },
] as const;

type Align = "left" | "center" | "right";
type ImageState = { src: string; alt: string; decorative: boolean; caption: string; width: number; align: Align };

/** Size presets for pictures in the article, as a share of the text column. */
const SIZES = [
  { label: "Kecil", width: 33 },
  { label: "Sedang", width: 50 },
  { label: "Besar", width: 75 },
  { label: "Penuh", width: 100 },
] as const;
const ALIGNS: { value: Align; label: string; title: string }[] = [
  { value: "left", label: "⇤ Kiri", title: "Gambar di kiri, teks mengalir di sebelah kanannya" },
  { value: "center", label: "↔ Tengah", title: "Gambar di tengah" },
  { value: "right", label: "Kanan ⇥", title: "Gambar di kanan, teks mengalir di sebelah kirinya" },
];

type Button = { cmd: string; label: string; title: string; className?: string };
const GROUPS: Button[][] = [
  [
    { cmd: "bold", label: "B", title: "Tebal (Ctrl+B)", className: "b" },
    { cmd: "italic", label: "I", title: "Miring (Ctrl+I)", className: "i" },
    {
      cmd: "underline",
      label: "U",
      title: "Garis bawah (Ctrl+U)",
      className: "u",
    },
  ],
  [
    { cmd: "insertUnorderedList", label: "•≡", title: "Daftar berbutir" },
    { cmd: "insertOrderedList", label: "1≡", title: "Daftar bernomor" },
    { cmd: "quote", label: "❝", title: "Kutipan (blockquote)" },
  ],
  [
    { cmd: "justifyLeft", label: "⇤", title: "Rata kiri" },
    { cmd: "justifyCenter", label: "↔", title: "Rata tengah" },
    { cmd: "justifyRight", label: "⇥", title: "Rata kanan" },
  ],
  [
    { cmd: "link", label: "🔗", title: "Sisipkan/ubah tautan" },
    { cmd: "unlink", label: "🔗×", title: "Hapus tautan" },
    { cmd: "image", label: "🖼", title: "Sisipkan gambar" },
  ],
  [
    { cmd: "insertHorizontalRule", label: "―", title: "Garis horizontal" },
    { cmd: "box", label: "▭", title: "Kotak catatan kuning" },
    { cmd: "removeFormat", label: "⌫", title: "Hapus format" },
  ],
  [
    { cmd: "undo", label: "↶", title: "Urungkan (Ctrl+Z)" },
    { cmd: "redo", label: "↷", title: "Ulangi (Ctrl+Y)" },
  ],
];

const BLOCK_TAGS = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "LI", "DIV", "FIGURE"]);

/**
 * Article body editor with a WordPress Classic Editor style toolbar: a Paragraph /
 * Heading 1–6 dropdown that turns the current block into that HTML element, plus
 * formatting buttons, images with alternative text, word count and a heading
 * outline. Produces the HTML the article page styles (.ar-body); the server
 * sanitizes it on save.
 */
export function RichTextInput({ id, value, onChange, invalid }: { id: string; value: string; onChange: (html: string) => void; invalid?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [format, setFormat] = useState("p");
  // The selected <img> lives in the editor DOM (a ref); `image` is what the panel shows.
  const imageEl = useRef<HTMLImageElement | null>(null);
  const [image, setImage] = useState<ImageState | null>(null);
  // "Tambah Media" panel: upload a new picture or reuse one from the media library.
  const [media, setMedia] = useState<{
    images: MediaImage[] | null;
    error?: string;
  } | null>(null);
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [uploading, setUploading] = useState<string | null>(null);
  const [showOutline, setShowOutline] = useState(false);
  const lastRange = useRef<Range | null>(null);
  const imageSeq = useRef(0);

  // Set the HTML only when it changes from outside (initial load, source mode), never while typing.
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value;
  }, [value, source]);

  // Remember the cursor inside the editor and show its block in the dropdown, so the
  // dropdown, link box and file picker (which take focus) still act on that block.
  useEffect(() => {
    const onSelection = () => {
      const root = ref.current;
      const sel = window.getSelection();
      if (!root || !sel?.rangeCount || !root.contains(sel.anchorNode)) return;
      lastRange.current = sel.getRangeAt(0).cloneRange();
      let node: Node | null = sel.anchorNode;
      while (node && node !== root && !(node instanceof HTMLElement && BLOCK_TAGS.has(node.tagName))) node = node.parentNode;
      const tag = node instanceof HTMLElement && node !== root ? node.tagName.toLowerCase() : "p";
      setFormat(/^h[1-6]$/.test(tag) ? tag : tag === "blockquote" ? "blockquote" : "p");
    };
    document.addEventListener("selectionchange", onSelection);
    return () => document.removeEventListener("selectionchange", onSelection);
  }, []);

  const emit = () => ref.current && onChange(ref.current.innerHTML);
  const restore = () => {
    ref.current?.focus();
    const sel = window.getSelection();
    if (lastRange.current && sel && ref.current?.contains(lastRange.current.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(lastRange.current);
    }
  };
  const exec = (command: string, arg?: string) => {
    restore();
    document.execCommand(command, false, arg);
    emit();
  };

  /** Wraps the block around the cursor in the note box, or unwraps it. */
  const toggleBox = () => {
    restore();
    const root = ref.current;
    const sel = window.getSelection();
    if (!root || !sel?.rangeCount) return;
    let node: Node | null = sel.getRangeAt(0).startContainer;
    while (node && node.parentNode !== root) node = node.parentNode;
    if (!node || !(node instanceof HTMLElement || node instanceof Text)) return;
    if (node instanceof HTMLElement && node.classList.contains("ar-box")) {
      node.replaceWith(...Array.from(node.childNodes));
    } else {
      const box = document.createElement("div");
      box.className = "ar-box";
      node.replaceWith(box);
      box.append(
        node instanceof Text
          ? Object.assign(document.createElement("p"), {
              textContent: node.textContent,
            })
          : node,
      );
    }
    emit();
  };

  const applyLink = () => {
    if (link && link !== "https://") exec("createLink", link);
    setLink(null);
  };

  const run = (cmd: string) => {
    if (cmd === "link") setLink("https://");
    else if (cmd === "image") openMedia();
    else if (cmd === "box") toggleBox();
    else if (cmd === "quote") exec("formatBlock", format === "blockquote" ? "<p>" : "<blockquote>");
    else exec(cmd);
  };

  const openMedia = () => {
    setMedia({ images: null });
    listMediaImages()
      .then((r) => setMedia((m) => m && (r.ok ? { images: r.images } : { images: [], error: r.error })))
      .catch(() => setMedia((m) => m && { images: [], error: "Pustaka media gagal dimuat." }));
  };

  /** Puts the picture at the cursor and opens its panel so the writer describes it (no alt yet on purpose). */
  const placeImage = (img: { src: string; width: number; height: number }) => {
    const marker = `img-${(imageSeq.current += 1)}`;
    exec("insertHTML", `<figure><img src="${encodeURI(img.src)}" width="${img.width}" height="${img.height}" data-new="${marker}"></figure><p><br></p>`);
    const el = ref.current?.querySelector<HTMLImageElement>(`img[data-new="${marker}"]`);
    el?.removeAttribute("data-new");
    emit();
    setMedia(null);
    if (el) selectImage(el);
  };

  const insertImage = async (file: File) => {
    setUploading("Mengunggah gambar…");
    try {
      placeImage(await uploadImage(file));
      setUploading(null);
    } catch (e) {
      setUploading(e instanceof Error ? e.message : "Gagal mengunggah gambar.");
    }
  };

  const pickFromLibrary = (url: string) => {
    const probe = new Image();
    probe.onload = () =>
      placeImage({
        src: url,
        width: probe.naturalWidth || 1200,
        height: probe.naturalHeight || 675,
      });
    probe.onerror = () => setUploading("Gambar ini tidak bisa dimuat.");
    probe.src = url;
  };

  const showImage = (img: HTMLImageElement) => {
    const figure = img.closest("figure");
    setImage({
      src: img.getAttribute("src") ?? "",
      alt: img.getAttribute("alt") ?? "",
      decorative: img.getAttribute("role") === "presentation",
      caption: figure?.querySelector("figcaption")?.textContent ?? "",
      width: parseInt(figure?.style.width ?? "", 10) || 100,
      align: figure?.classList.contains("img-left") ? "left" : figure?.classList.contains("img-right") ? "right" : "center",
    });
  };
  /** The picture's <figure>, created around it when it has none (pasted or older HTML). */
  const figureOf = (img: HTMLImageElement) => {
    let figure = img.closest("figure");
    if (!figure) {
      figure = document.createElement("figure");
      img.replaceWith(figure);
      figure.append(img);
    }
    return figure;
  };
  const selectImage = (img: HTMLImageElement) => {
    imageEl.current = img;
    showImage(img);
  };
  const closeImage = () => {
    imageEl.current = null;
    setImage(null);
  };
  const updateImage = (next: { alt?: string; decorative?: boolean; caption?: string; width?: number; align?: Align }) => {
    const img = imageEl.current;
    if (!img) return;
    if (next.width !== undefined || next.align !== undefined) {
      const figure = figureOf(img);
      const width = Math.min(100, Math.max(20, Math.round(next.width ?? (parseInt(figure.style.width, 10) || 100))));
      figure.style.width = width < 100 ? `${width}%` : "";
      if (!figure.getAttribute("style")) figure.removeAttribute("style");
      if (next.align !== undefined) {
        figure.classList.remove("img-left", "img-right");
        if (next.align !== "center") figure.classList.add(`img-${next.align}`);
        if (!figure.classList.length) figure.removeAttribute("class");
      }
      showImage(img);
      emit();
      return;
    }
    if (next.caption !== undefined) {
      const figure = figureOf(img);
      let caption = figure.querySelector("figcaption");
      if (next.caption.trim()) {
        caption ??= figure.appendChild(document.createElement("figcaption"));
        caption.textContent = next.caption;
      } else caption?.remove();
      setImage((i) => i && { ...i, caption: next.caption! });
      emit();
      return;
    }
    if (next.decorative === true) {
      img.setAttribute("role", "presentation");
      img.setAttribute("alt", "");
    } else if (next.decorative === false) {
      img.removeAttribute("role");
      img.removeAttribute("alt");
    }
    if (next.alt !== undefined) {
      img.removeAttribute("role");
      if (next.alt.trim()) img.setAttribute("alt", next.alt);
      else img.removeAttribute("alt");
      setImage((i) => i && { ...i, alt: next.alt!, decorative: false });
    } else showImage(img);
    emit();
  };
  const removeImage = () => {
    const img = imageEl.current;
    if (!img) return;
    (img.closest("figure") ?? img).remove();
    closeImage();
    emit();
  };

  const doc = useMemo(() => (isClient ? readDoc(value) : null), [isClient, value]);
  const issues = doc ? outlineIssues(doc) : [];
  const jumpTo = (index: number) => {
    const el = ref.current?.querySelectorAll("h1,h2,h3,h4,h5,h6")[index];
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  return (
    <div className={invalid ? "adm-rte invalid" : "adm-rte"}>
      <div className="adm-rte-tabs">
        <button
          type="button"
          className="adm-rte-addmedia"
          disabled={source}
          title={source ? "Pindah ke Visual untuk menambah gambar" : "Sisipkan gambar di posisi kursor"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => (media ? setMedia(null) : openMedia())}
          aria-expanded={!!media}
        >
          <span aria-hidden="true">🖼</span> Tambah Media
        </button>
        <span role="tablist" aria-label="Mode editor">
          <button type="button" role="tab" aria-selected={!source} onClick={() => setSource(false)}>
            Visual
          </button>
          <button type="button" role="tab" aria-selected={source} onClick={() => setSource(true)}>
            Teks (HTML)
          </button>
        </span>
      </div>
      {!source && (
        <div className="adm-rte-bar" role="toolbar" aria-label="Format teks">
          <select
            className="adm-rte-format"
            aria-label="Format paragraf"
            value={format === "blockquote" ? "p" : format}
            onChange={(e) => {
              setFormat(e.target.value);
              exec("formatBlock", `<${e.target.value}>`);
            }}
          >
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          {GROUPS.map((group, i) => (
            <span className="grp" key={i}>
              {group.map((c) => (
                <button
                  key={c.cmd}
                  type="button"
                  title={c.title}
                  aria-label={c.title}
                  className={c.className}
                  aria-pressed={c.cmd === "quote" ? format === "blockquote" : undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => run(c.cmd)}
                >
                  {c.label}
                </button>
              ))}
            </span>
          ))}
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void insertImage(file);
        }}
      />
      {uploading && <div className="adm-rte-note">{uploading}</div>}
      {media && !source && (
        <div className="adm-rte-media" role="dialog" aria-label="Tambah media">
          <div className="head">
            <b>Tambah media</b>
            <button type="button" className="adm-btn sm" onClick={() => fileRef.current?.click()}>
              Unggah gambar baru
            </button>
            <button type="button" className="adm-btn ghost sm" onClick={() => setMedia(null)}>
              Tutup
            </button>
          </div>
          <p className="adm-muted">
            Gambar disisipkan di posisi kursor. Setelah itu isi Alternative text-nya. JPG, PNG, WebP, atau GIF; foto besar dikecilkan otomatis.
          </p>
          <b className="lib">Pustaka media</b>
          {media.error && <p className="adm-ferr">{media.error}</p>}
          {media.images === null ? (
            <p className="adm-muted">Memuat…</p>
          ) : media.images.length === 0 ? (
            !media.error && <p className="adm-muted">Belum ada gambar yang diunggah.</p>
          ) : (
            <div className="grid">
              {media.images.map((m) => (
                <button key={m.url} type="button" title={m.name} onClick={() => pickFromLibrary(m.url)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {link !== null && (
        <div className="adm-rte-link">
          <input
            type="url"
            value={link}
            autoFocus
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
              if (e.key === "Escape") setLink(null);
            }}
            aria-label="Alamat tautan"
          />
          <button type="button" className="adm-btn sm" onClick={applyLink}>
            Pasang
          </button>
          <button type="button" className="adm-btn ghost sm" onClick={() => setLink(null)}>
            Batal
          </button>
        </div>
      )}
      {image && !source && (
        <div className="adm-rte-img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.src} alt="" />
          <div className="fields">
            <label htmlFor={`${id}-alt`}>Alternative text</label>
            <input
              id={`${id}-alt`}
              type="text"
              value={image.alt}
              disabled={image.decorative}
              placeholder="Contoh: Ilustrasi perhitungan PPh 21 atas THR pada bulan pembayaran"
              onChange={(e) => updateImage({ alt: e.target.value })}
            />
            <span className="hint">
              Jelaskan isi atau fungsi gambar secara singkat dan alami. Masukkan keyword hanya bila memang relevan; jangan menumpuk kata kunci.
            </span>
            <div className="adm-rte-size">
              <span className="lbl">Ukuran</span>
              <span className="seg" role="group" aria-label="Ukuran gambar">
                {SIZES.map((z) => (
                  <button key={z.width} type="button" aria-pressed={image.width === z.width} onClick={() => updateImage({ width: z.width })}>
                    {z.label}
                  </button>
                ))}
              </span>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={image.width}
                aria-label="Lebar gambar (persen dari kolom teks)"
                onChange={(e) => updateImage({ width: Number(e.target.value) })}
              />
              <output>{image.width}%</output>
            </div>
            <div className="adm-rte-size">
              <span className="lbl">Posisi</span>
              <span className="seg" role="group" aria-label="Posisi gambar">
                {ALIGNS.map((a) => (
                  <button
                    key={a.value}
                    type="button"
                    title={a.title}
                    aria-pressed={image.align === a.value}
                    disabled={a.value !== "center" && image.width === 100}
                    onClick={() => updateImage({ align: a.value })}
                  >
                    {a.label}
                  </button>
                ))}
              </span>
              {image.width === 100 && <span className="hint">Kecilkan ukuran dulu agar teks bisa mengalir di samping gambar.</span>}
            </div>
            <label htmlFor={`${id}-cap`}>Keterangan gambar (caption, opsional)</label>
            <input
              id={`${id}-cap`}
              type="text"
              value={image.caption}
              placeholder="Tampil di bawah gambar, mis. sumber atau penjelasan singkat"
              onChange={(e) => updateImage({ caption: e.target.value })}
            />
            <label className="adm-check">
              <input type="checkbox" checked={image.decorative} onChange={(e) => updateImage({ decorative: e.target.checked })} />
              Gambar dekoratif (tidak membawa informasi, alt dikosongkan)
            </label>
          </div>
          <div className="acts">
            <button type="button" className="adm-btn ghost sm" onClick={closeImage}>
              Selesai
            </button>
            <button type="button" className="adm-btn danger sm" onClick={removeImage}>
              Hapus gambar
            </button>
          </div>
        </div>
      )}
      {source ? (
        <textarea id={id} className="adm-rte-src" value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} />
      ) : (
        <div
          id={id}
          ref={ref}
          className="adm-rte-area ar-body"
          contentEditable
          suppressContentEditableWarning
          onInput={emit}
          onBlur={emit}
          onClick={(e) => {
            if (e.target instanceof HTMLImageElement) selectImage(e.target);
          }}
          role="textbox"
          aria-multiline="true"
        />
      )}
      <div className="adm-rte-foot">
        <span className="tip">Klik gambar di dalam artikel untuk mengisi alt text dan caption.</span>
        <span>
          Jumlah kata: <b>{doc?.words ?? 0}</b> · Estimasi baca: <b>{readingMinutes(doc?.words ?? 0)} menit</b>
        </span>
        <button type="button" className={issues.length ? "warn" : undefined} aria-expanded={showOutline} onClick={() => setShowOutline((s) => !s)}>
          Outline{issues.length ? ` · ${issues.length} catatan` : ""} {showOutline ? "▴" : "▾"}
        </button>
      </div>
      {showOutline && doc && (
        <div className="adm-rte-outline">
          {doc.headings.length === 0 ? (
            <p className="adm-muted">Belum ada heading. Pilih Heading 2 di dropdown untuk membuat bagian utama.</p>
          ) : (
            <ol>
              {doc.headings.map((h, i) => (
                <li key={i} style={{ paddingLeft: (h.level - 1) * 16 }}>
                  <button type="button" onClick={() => jumpTo(i)} disabled={source}>
                    <span className="lvl">H{h.level}</span> {h.text || <i>(kosong)</i>}
                  </button>
                </li>
              ))}
            </ol>
          )}
          {issues.map((t) => (
            <p key={t} className="adm-rte-warn">
              ⚠ {t}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
