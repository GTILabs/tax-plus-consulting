"use client";

import Link from "next/link";
import { useState } from "react";
import { DeviceSwitch, type Device } from "./Preview";
import type { Message } from "./useDraft";

/** Full-screen layout of an editor: top bar, then `children` = left side, preview and right side. */
export function EditorFrame({
  back,
  name,
  place,
  status,
  message,
  device,
  onDevice,
  busy,
  onUndo,
  onDiscard,
  reset,
  onPublish,
  extra,
  children,
}: {
  back: string;
  name: string;
  /** "Theme Builder / Header" */
  place: string;
  status: string;
  message: Message | null;
  device: Device;
  onDevice: (d: Device) => void;
  busy: boolean;
  onUndo?: () => void;
  /** Missing = nothing to throw away. */
  onDiscard?: (done: () => void) => void;
  reset?: { label: string; question: string; run: () => void };
  onPublish: () => void;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [confirm, setConfirm] = useState<"" | "reset" | "discard">("");
  return (
    <div className="tbe">
      <header className="tbe-top">
        <Link className="adm-btn ghost sm" href={back}>
          ← Kembali
        </Link>
        <div className="tbe-name">
          <b>{name}</b>
          <small>
            {place} · <span role="status">{status}</span>
          </small>
        </div>
        <DeviceSwitch value={device} onChange={onDevice} />
        <div className="tbe-act">
          {confirm ? (
            <>
              <span className="adm-muted">{confirm === "reset" ? reset?.question : "Buang perubahan yang belum terbit?"}</span>
              <button
                type="button"
                className="adm-btn danger sm"
                disabled={busy}
                onClick={() => {
                  if (confirm === "discard") return onDiscard?.(() => setConfirm(""));
                  reset?.run();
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
              <button type="button" className="adm-btn ghost sm" disabled={!onUndo || busy} onClick={onUndo}>
                Urungkan
              </button>
              {onDiscard && (
                <button type="button" className="adm-btn ghost sm" onClick={() => setConfirm("discard")}>
                  Buang draf
                </button>
              )}
              {reset && (
                <button type="button" className="adm-btn ghost sm" onClick={() => setConfirm("reset")}>
                  {reset.label}
                </button>
              )}
              {extra}
              <button type="button" className="adm-btn gold sm" disabled={busy} onClick={onPublish}>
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
      {children}
    </div>
  );
}

export function EditorTabs<K extends string>({ tabs, value, onChange }: { tabs: readonly (readonly [K, string])[]; value: K; onChange: (k: K) => void }) {
  return (
    <div className="adm-seo-tabs" role="tablist">
      {tabs.map(([k, label]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export const statusText = (status: "saved" | "dirty" | "saving" | "error", pendingDraft: boolean, live: boolean) =>
  status === "error" ? "Draf belum tersimpan" : status !== "saved" ? "Menyimpan draf…" : pendingDraft ? "Draf tersimpan" : live ? "Sudah terbit" : "Draf";
