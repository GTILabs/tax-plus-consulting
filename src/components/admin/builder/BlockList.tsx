"use client";

import { useState } from "react";
import type { Block, WidgetDef } from "@/modules/builder/widgets";
import { EditorTabs } from "./EditorFrame";
import { DRAG_TYPE } from "./preview-messages";

/** Left side of an editor: the blocks in order, and the widgets that can be added. Both can be dragged. */
export function BlockList({
  blocks,
  widgets,
  selected,
  errors,
  hint,
  tabs = false,
  onSelect,
  onMove,
  onDrop,
  onAdd,
  onRemove,
}: {
  blocks: Block[];
  widgets: readonly WidgetDef[];
  selected: string | null;
  errors: Record<string, string>;
  hint: string;
  /** Widgets and order behind two tabs, for long lists. */
  tabs?: boolean;
  onSelect: (id: string) => void;
  onMove: (id: string, to: number) => void;
  /** `what` = a block's id or "new:<type>". */
  onDrop: (what: string, at: number) => void;
  onAdd: (type: string) => void;
  onRemove: (id: string) => void;
}) {
  const [tab, setTab] = useState<"add" | "order">("add");
  const [drag, setDrag] = useState<{ id: string; over: number | null } | null>(null);
  const defOf = (type: string) => widgets.find((w) => w.type === type);
  const labelOf = (b: Block) => {
    const label = defOf(b.type)?.label ?? b.type;
    const own = ["title", "label"].map((k) => b.props[k]).find((v) => typeof v === "string" && v);
    return own ? `${label}: ${own}` : label;
  };
  const startDrag = (e: React.DragEvent, what: string) => {
    e.dataTransfer.setData(DRAG_TYPE, what);
    setDrag({ id: what, over: null });
  };
  const dragOver = (e: React.DragEvent, index: number) => {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
    e.preventDefault();
    e.stopPropagation();
    const box = e.currentTarget.getBoundingClientRect();
    const over = e.clientY > box.top + box.height / 2 ? index + 1 : index;
    if (over !== drag?.over) setDrag({ id: drag?.id ?? "", over });
  };
  const drop = (e: React.DragEvent) => {
    const what = e.dataTransfer.getData(DRAG_TYPE);
    if (!what) return;
    e.preventDefault();
    onDrop(what, drag?.over ?? blocks.length);
    setDrag(null);
  };
  // Widgets that can appear only once leave the list while they are in use.
  const free = widgets.filter((w) => !w.single || !blocks.some((b) => b.type === w.type));
  const groups = [...new Set(free.map((w) => w.group))];

  const order = (
    <>
      {!tabs && <h2>Susunan</h2>}
      <p className="hint">{hint}</p>
      <ul onDragOver={(e) => e.dataTransfer.types.includes(DRAG_TYPE) && e.preventDefault()} onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && drag && setDrag({ ...drag, over: null })} onDrop={drop}>
        {blocks.length === 0 && <li className="none">Belum ada bagian</li>}
        {blocks.map((b, i) => (
          <li
            key={b.id}
            draggable
            onDragStart={(e) => startDrag(e, b.id)}
            onDragEnd={() => setDrag(null)}
            onDragOver={(e) => dragOver(e, i)}
            className={[
              b.id === selected && "on",
              drag?.id === b.id && "dragging",
              drag?.over === i && "before",
              drag?.over === blocks.length && i === blocks.length - 1 && "after",
              Object.keys(errors).some((k) => k.startsWith(`blocks.${b.id}.`)) && "invalid",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span className="grip" aria-hidden="true">
              ⋮⋮
            </span>
            <button type="button" className="pick" onClick={() => onSelect(b.id)} aria-pressed={b.id === selected}>
              {labelOf(b)}
            </button>
            <button type="button" onClick={() => onMove(b.id, i - 1)} disabled={i === 0} aria-label={`Naikkan ${labelOf(b)}`}>
              ↑
            </button>
            <button type="button" onClick={() => onMove(b.id, i + 1)} disabled={i === blocks.length - 1} aria-label={`Turunkan ${labelOf(b)}`}>
              ↓
            </button>
            {!defOf(b.type)?.required && (
              <button type="button" onClick={() => onRemove(b.id)} aria-label={`Hapus ${labelOf(b)}`}>
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
  const palette = (
    <>
      {tabs ? <p className="hint">Klik untuk menambahkan, atau seret langsung ke halaman.</p> : <h2>Tambah widget</h2>}
      {groups.map((g) => (
        <div key={g ?? ""} className="tbe-widgets">
          {g && <h3>{g}</h3>}
          {free
            .filter((w) => w.group === g)
            .map((w) => (
              <button
                key={w.type}
                type="button"
                title="Klik atau seret ke susunan"
                draggable
                onDragStart={(e) => startDrag(e, `new:${w.type}`)}
                onDragEnd={() => setDrag(null)}
                onClick={() => onAdd(w.type)}
              >
                + {w.label}
              </button>
            ))}
        </div>
      ))}
    </>
  );
  if (!tabs)
    return (
      <>
        {order}
        {palette}
      </>
    );
  return (
    <>
      <EditorTabs
        tabs={[
          ["add", "Tambah widget"],
          ["order", "Susunan"],
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "add" ? palette : order}
    </>
  );
}
