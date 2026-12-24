"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ToEditor, ToPreview } from "./preview-messages";

const DEVICES = [
  { key: "desktop", label: "Desktop", width: 1280 },
  { key: "tablet", label: "Tablet", width: 768 },
  { key: "mobile", label: "Mobile", width: 390 },
] as const;
export type Device = (typeof DEVICES)[number]["key"];

export function DeviceSwitch({ value, onChange }: { value: Device; onChange: (d: Device) => void }) {
  return (
    <div className="tbe-devices" role="radiogroup" aria-label="Ukuran pratinjau">
      {DEVICES.map((d) => (
        <button key={d.key} type="button" role="radio" aria-checked={value === d.key} onClick={() => onChange(d.key)}>
          {d.label}
        </button>
      ))}
    </div>
  );
}

/** Talks to the preview frame: `post` sends, `onMessage` gets what comes back. */
export function usePreview(onMessage: (m: ToEditor) => void) {
  const frame = useRef<HTMLIFrameElement>(null);
  const post = useCallback((m: ToPreview) => frame.current?.contentWindow?.postMessage(m, window.location.origin), []);
  const refresh = useCallback(() => post({ tp: "refresh" }), [post]);
  useEffect(() => {
    const listen = (e: MessageEvent<ToEditor>) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.tp) onMessage(e.data);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [onMessage]);
  return { frame, post, refresh };
}

/** The preview at a real device width, scaled down to the space there is. */
export function PreviewStage({ src, device, frame }: { src: string; device: Device; frame: React.RefObject<HTMLIFrameElement | null> }) {
  const stage = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { width } = DEVICES.find((d) => d.key === device)!;
  const scale = size.w ? Math.min(1, size.w / width) : 1;
  return (
    <main className="tbe-stage" ref={stage}>
      <iframe ref={frame} title="Pratinjau" src={src} style={{ width, height: size.h / scale, transform: `translateX(-50%) scale(${scale})` }} />
    </main>
  );
}
