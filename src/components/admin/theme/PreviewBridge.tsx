"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ToEditor, ToPreview } from "./preview-messages";

/** In the preview frame: a click picks the widget instead of following links, and the editor asks for refreshes. */
export function PreviewBridge({ footer = false }: { footer?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (footer) document.querySelector("footer")?.scrollIntoView({ block: "end", behavior: "instant" });
  }, [footer]);
  useEffect(() => {
    if (window.parent === window) return;
    const send = (m: ToEditor) => window.parent.postMessage(m, window.location.origin);
    const onClick = (e: MouseEvent) => {
      const el = e.target as Element;
      // The phone menu still opens, so it can be checked too.
      if (el.closest(".burger") || el.closest("summary")) return;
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
        const box = el && getComputedStyle(el).display === "contents" ? el.firstElementChild : el;
        if (e.data.scroll) box?.scrollIntoView({ block: "center", behavior: "smooth" });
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
    <style>{`[data-b]{cursor:pointer}[data-b]:hover{outline:2px dashed #F3C913;outline-offset:2px}[data-b][data-b-on],[data-b][data-b-on][style*="contents"]>*,.mn[data-b-on]>*{outline:2px solid #2563EB;outline-offset:2px}.wa-float,.gate{pointer-events:none}`}</style>
  );
}
