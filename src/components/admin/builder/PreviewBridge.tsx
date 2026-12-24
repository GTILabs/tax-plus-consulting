"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DRAG_TYPE, type BlockAction, type ToEditor, type ToPreview } from "./preview-messages";

const send = (m: ToEditor) => window.parent.postMessage(m, window.location.origin);
/** Only while an editor shows this page in its frame. */
const inEditor = () => window.parent !== window;

const css = `[data-tp-edit] [data-b]{cursor:pointer}[data-tp-edit] [data-b]:hover{outline:2px dashed #F3C913;outline-offset:2px}
[data-tp-edit] [data-b][data-b-on],[data-b][data-b-on][style*="contents"]>*,.mn[data-b-on]>*{outline:2px solid #2563EB;outline-offset:2px}
[data-tp-edit] :is(.wa-float,.gate){pointer-events:none}
[data-tp-edit] .lp-b{position:relative;outline-offset:-2px!important}
[data-tp-edit] .lp-b:empty::after{content:attr(data-label) ": belum ada isi untuk ditampilkan";display:block;padding:36px 20px;text-align:center;color:#5A6378;background:#F4F6FB;border:2px dashed #C6CFDF}
[data-tp-edit] :is(.only-mobile,.only-desktop){display:block;opacity:.45}
.tp-bar{position:absolute;z-index:30;display:flex;background:#2563EB;color:#fff;border-radius:0 0 8px 0;font:600 13px system-ui,sans-serif;overflow:hidden}
.tp-bar>*{border:0;background:none;color:inherit;font:inherit;padding:7px 10px;cursor:pointer}.tp-bar>button:hover{background:#1D4ED8}.tp-bar>.grip{cursor:grab}
.tp-line{position:absolute;z-index:31;left:0;right:0;height:6px;margin-top:-3px;background:#F3C913;pointer-events:none}
.tp-empty{margin:60px auto;max-width:640px;padding:70px 24px;text-align:center;border:2px dashed #A9B3C7;border-radius:14px;color:#5A6378}`;

/**
 * In the preview frame: a click picks the block instead of following links, and the editor asks
 * for refreshes. `footer` starts at the bottom; `canvas` adds dragging blocks on the page itself.
 */
export function PreviewBridge({ footer = false, canvas = false }: { footer?: boolean; canvas?: boolean }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    if (footer) document.querySelector("footer")?.scrollIntoView({ block: "end", behavior: "instant" });
  }, [footer]);
  useEffect(() => {
    if (!inEditor()) return;
    document.documentElement.setAttribute("data-tp-edit", "");
    const onClick = (e: MouseEvent) => {
      const el = e.target as Element;
      // The phone menu still opens, so it can be checked too.
      if (el.closest(".burger") || el.closest("summary") || el.closest(".tp-bar")) return;
      e.preventDefault();
      e.stopPropagation();
      const id = el.closest("[data-b]")?.getAttribute("data-b");
      if (id) send({ tp: "select", id });
    };
    const onMessage = (e: MessageEvent<ToPreview>) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      if (e.data?.tp === "refresh") router.refresh();
      if (e.data?.tp === "highlight") {
        document.querySelectorAll("[data-b-on]").forEach((x) => x.removeAttribute("data-b-on"));
        const el = e.data.id ? document.querySelector(`[data-b="${CSS.escape(e.data.id)}"]`) : null;
        el?.setAttribute("data-b-on", "");
        setPicked(e.data.id);
        const box = el && getComputedStyle(el).display === "contents" ? el.firstElementChild : el;
        if (e.data.scroll) box?.scrollIntoView({ block: box.clientHeight > window.innerHeight ? "start" : "center", behavior: "smooth" });
      }
    };
    const onSubmit = (e: Event) => e.preventDefault();
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("message", onMessage);
    send({ tp: "ready" });
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("message", onMessage);
    };
  }, [router]);
  return (
    <>
      <style>{css}</style>
      {canvas && <Canvas picked={picked} />}
    </>
  );
}

const blocksOnPage = () => [...document.querySelectorAll<HTMLElement>("#app .lp-b")];
const topOf = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

/** The bar on the picked block, and the line that shows where a dragged one lands. */
function Canvas({ picked }: { picked: string | null }) {
  const [bar, setBar] = useState<{ top: number; label: string } | null>(null);
  const [line, setLine] = useState<number | null>(null);

  // Follows its block when the page above it grows, shrinks or is reordered.
  useEffect(() => {
    if (!picked) return;
    const place = () => {
      const el = blocksOnPage().find((b) => b.dataset.b === picked);
      setBar((old) => {
        const next = el ? { top: topOf(el), label: el.dataset.label ?? "" } : null;
        return old?.top === next?.top && old?.label === next?.label ? old : next;
      });
      // A refresh can replace the element that carried the mark.
      if (el && !el.hasAttribute("data-b-on")) el.setAttribute("data-b-on", "");
    };
    const frame = requestAnimationFrame(place);
    const resize = new ResizeObserver(place);
    resize.observe(document.body);
    const app = document.getElementById("app");
    const mutation = new MutationObserver(place);
    if (app) mutation.observe(app, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutation.disconnect();
    };
  }, [picked]);

  useEffect(() => {
    if (!inEditor()) return;
    const indexAt = (y: number) => {
      const boxes = blocksOnPage().map((b) => b.getBoundingClientRect());
      const i = boxes.findIndex((r) => y < r.top + r.height / 2);
      return i < 0 ? boxes.length : i;
    };
    const onOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      const all = blocksOnPage();
      const i = indexAt(e.clientY);
      const last = all.at(-1);
      setLine(all[i] ? topOf(all[i]) : last ? topOf(last) + last.offsetHeight : null);
    };
    const onDrop = (e: DragEvent) => {
      const what = e.dataTransfer?.getData(DRAG_TYPE);
      if (!what) return;
      e.preventDefault();
      setLine(null);
      send({ tp: "drop", what, at: indexAt(e.clientY) });
    };
    const onLeave = (e: DragEvent) => !e.relatedTarget && setLine(null);
    const onEnd = () => setLine(null);
    document.addEventListener("dragover", onOver);
    document.addEventListener("drop", onDrop);
    document.addEventListener("dragleave", onLeave);
    document.addEventListener("dragend", onEnd);
    return () => {
      document.removeEventListener("dragover", onOver);
      document.removeEventListener("drop", onDrop);
      document.removeEventListener("dragleave", onLeave);
      document.removeEventListener("dragend", onEnd);
    };
  }, []);

  const act = (name: BlockAction, label: string, text: string) => (
    <button type="button" aria-label={label} title={label} onClick={() => picked && send({ tp: "act", id: picked, act: name })}>
      {text}
    </button>
  );
  return (
    <>
      {picked && bar && (
        <div className="tp-bar" style={{ top: bar.top, left: 0 }}>
          <span
            className="grip"
            draggable
            title="Seret untuk memindahkan"
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_TYPE, picked);
              e.dataTransfer.effectAllowed = "move";
            }}
          >
            ⋮⋮ {bar.label}
          </span>
          {act("up", "Naikkan", "↑")}
          {act("down", "Turunkan", "↓")}
          {act("copy", "Gandakan", "⧉")}
          {act("remove", "Hapus", "✕")}
        </div>
      )}
      {line !== null && <div className="tp-line" style={{ top: line }} />}
    </>
  );
}
