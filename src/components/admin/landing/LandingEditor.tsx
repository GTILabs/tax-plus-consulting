"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Block } from "@/modules/builder/widgets";
import { discardLandingDraft, publishLanding, readLandingVersion, saveLandingDraft, type LandingResult } from "@/modules/landing/actions";
import { landingWidgets, styleFields, type LandingDoc } from "@/modules/landing/registry";
import type { LandingVersion } from "@/modules/landing/repo";
import { BlockList } from "../builder/BlockList";
import { blockErrors, copyBlock, createBlock, dropBlock, insertBlock, moveBlock } from "../builder/blocks";
import { EditorFrame, EditorTabs, statusText } from "../builder/EditorFrame";
import { PreviewStage, usePreview, type Device } from "../builder/Preview";
import type { ToEditor } from "../builder/preview-messages";
import { useDraft } from "../builder/useDraft";
import { FieldInput } from "../cms/FieldInput";

const TABS = [
  ["content", "Isi"],
  ["seo", "SEO"],
  ["history", "Riwayat"],
] as const;
const api = { save: saveLandingDraft, publish: publishLanding, discard: discardLandingDraft };
const time = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });

export function LandingEditor({
  id,
  name,
  live: initiallyLive,
  hasDraft,
  initial,
  versions: initialVersions,
  seo,
}: {
  id: string;
  name: string;
  live: boolean;
  hasDraft: boolean;
  initial: LandingDoc;
  versions: LandingVersion[];
  /** The SEO form of the Page menu. */
  seo: React.ReactNode;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("content");
  const [device, setDevice] = useState<Device>("desktop");
  const [live, setLive] = useState(initiallyLive);
  const [versions, setVersions] = useState(initialVersions);
  /** Earlier version shown in the preview instead of the draft. */
  const [viewing, setViewing] = useState<string | null>(null);

  const handle = useRef<(m: ToEditor) => void>(() => {});
  const { frame, post, refresh } = usePreview(useCallback((m: ToEditor) => handle.current(m), []));
  const draft = useDraft<LandingDoc, LandingResult>({ id, initial, hasDraft, api, onStored: refresh });
  const { doc, change, errors } = draft;

  const setBlocks = (update: (b: Block[]) => Block[]) => change((d) => ({ ...d, blocks: update(d.blocks) }));
  const pick = (blockId: string | null) => {
    setSelected(blockId);
    if (blockId) setTab("content");
  };
  const add = (type: string, at?: number) => {
    const widget = landingWidgets.find((w) => w.type === type);
    if (!widget) return;
    // After the block being worked on, as that is where the person is looking.
    const next = doc.blocks.findIndex((b) => b.id === selected) + 1;
    const block = createBlock(widget);
    setBlocks((b) => insertBlock(b, block, at ?? (next || undefined)));
    pick(block.id);
  };
  const drop = (what: string, at: number) => {
    if (what.startsWith("new:")) return add(what.slice(4), at);
    setBlocks((b) => dropBlock(b, what, at));
    pick(what);
  };
  const remove = (blockId: string) => {
    setBlocks((b) => b.filter((x) => x.id !== blockId));
    if (selected === blockId) setSelected(null);
  };
  const act = (m: Extract<ToEditor, { tp: "act" }>) => {
    const i = doc.blocks.findIndex((b) => b.id === m.id);
    if (i < 0) return;
    if (m.act === "remove") return remove(m.id);
    if (m.act === "copy") {
      if (landingWidgets.find((w) => w.type === doc.blocks[i].type)?.single) return draft.setMessage({ kind: "err", text: "Bagian ini hanya bisa tampil satu kali di halaman." });
      const copied = copyBlock(doc.blocks, m.id);
      setBlocks(() => copied.blocks);
      return pick(copied.id);
    }
    setBlocks((b) => moveBlock(b, m.id, m.act === "up" ? i - 1 : i + 1));
  };
  useEffect(() => {
    handle.current = (m) => {
      if (m.tp === "ready") post({ tp: "highlight", id: selected, scroll: false });
      // An earlier version is only for looking at.
      if (viewing) return;
      if (m.tp === "select") pick(m.id);
      if (m.tp === "act") act(m);
      if (m.tp === "drop") drop(m.what, m.at);
    };
  });
  useEffect(() => post({ tp: "highlight", id: viewing ? null : selected, scroll: false }), [post, selected, viewing]);

  const block = doc.blocks.find((b) => b.id === selected);
  const widget = block && landingWidgets.find((w) => w.type === block.type);
  const fieldErrors = useMemo(() => blockErrors(errors, selected), [errors, selected]);

  const restore = async (version: LandingVersion) => {
    const r = await readLandingVersion(id, version.id);
    if (!r.ok) return draft.setMessage({ kind: "err", text: r.error });
    change(() => r.doc!);
    setSelected(null);
    setViewing(null);
    draft.setMessage({ kind: "ok", text: `Versi ${time.format(new Date(version.at))} menjadi draf. Tekan Terbitkan untuk menampilkannya.` });
  };

  return (
    <EditorFrame
      back="/admin/pages"
      name={name}
      place="Landing page"
      status={statusText(draft.status, draft.pendingDraft, live)}
      message={draft.message}
      device={device}
      onDevice={setDevice}
      busy={draft.busy}
      onUndo={draft.undo}
      onDiscard={
        draft.pendingDraft && live
          ? (done) =>
              draft.discard(() => {
                done();
                setSelected(null);
              })
          : undefined
      }
      extra={
        <a className="adm-btn ghost sm" href={`/page-preview/${id}`} target="_blank" rel="noopener noreferrer">
          Pratinjau penuh ↗
        </a>
      }
      onPublish={() =>
        draft.publish((r) => {
          if (!r.ok) return;
          setLive(true);
          setViewing(null);
          setVersions(r.versions ?? versions);
        })
      }
    >
      <aside className="tbe-left">
        <BlockList
          blocks={doc.blocks}
          widgets={landingWidgets}
          selected={selected}
          errors={errors}
          tabs
          hint="Seret untuk mengubah urutan."
          onSelect={(blockId) => {
            pick(blockId);
            post({ tp: "highlight", id: blockId, scroll: true });
          }}
          onMove={(blockId, to) => setBlocks((b) => moveBlock(b, blockId, to))}
          onDrop={drop}
          onAdd={add}
          onRemove={remove}
        />
      </aside>

      <PreviewStage frame={frame} device={device} src={`/page-preview/${id}${viewing ? `?versi=${viewing}` : ""}`} />

      <aside className="tbe-right adm-form">
        <EditorTabs tabs={TABS} value={tab} onChange={setTab} />
        {tab === "content" &&
          (block && widget ? (
            <>
              <div className="tbe-sub">
                <h2>{widget.label}</h2>
                <button type="button" className="adm-btn ghost sm" onClick={() => setSelected(null)}>
                  Pengaturan halaman
                </button>
              </div>
              {widget.fields.length === 1 && <p className="adm-muted">Isi bagian ini diambil dari menu Konten dan Pengaturan, sama seperti di halaman lain.</p>}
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
              <h2>Pengaturan halaman</h2>
              {styleFields.map((f) => (
                <FieldInput key={f.name} field={f} value={doc.style[f.name as keyof LandingDoc["style"]]} path={f.name} errors={{}} onChange={(v) => change((d) => ({ ...d, style: { ...d.style, [f.name]: v === true } }))} />
              ))}
              <p className="hint">Klik satu bagian di Susunan atau di pratinjau untuk mengubah isinya.</p>
            </>
          ))}
        {/* Kept mounted, so typed SEO text survives a look at another tab. */}
        <div hidden={tab !== "seo"} className="tbe-seo">
          <p className="hint">Judul, alamat, dan SEO disimpan dengan tombol Simpan di bawah, terpisah dari isi halaman.</p>
          {seo}
        </div>
        {tab === "history" && (
          <>
            <h2>Riwayat terbit</h2>
            {versions.length === 0 && <p className="adm-muted">Halaman ini belum pernah diterbitkan. Setiap kali Anda menerbitkan, versinya tersimpan di sini.</p>}
            <ol className="tbe-versions">
              {versions.map((v, i) => (
                <li key={v.id} className={viewing === v.id ? "on" : undefined}>
                  <b>
                    <time dateTime={v.at} suppressHydrationWarning>
                      {time.format(new Date(v.at))}
                    </time>
                    {i === 0 && live && <span className="adm-pill on">Tayang</span>}
                  </b>
                  {v.by && <small>oleh {v.by}</small>}
                  <span>
                    <button type="button" className="adm-btn ghost sm" onClick={() => setViewing(viewing === v.id ? null : v.id)}>
                      {viewing === v.id ? "Kembali ke draf" : "Lihat"}
                    </button>
                    <button type="button" className="adm-btn ghost sm" onClick={() => restore(v)}>
                      Pakai versi ini
                    </button>
                  </span>
                </li>
              ))}
            </ol>
            {versions.length > 0 && <p className="hint">30 versi terakhir disimpan.</p>}
          </>
        )}
      </aside>
    </EditorFrame>
  );
}
