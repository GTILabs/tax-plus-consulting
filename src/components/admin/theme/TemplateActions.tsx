"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createTemplate, deleteTemplate, renameTemplate, unpublishTemplate, type ThemeResult } from "@/modules/theme/actions";

export function AddTemplate({ part }: { part: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="thb-add">
      <button
        type="button"
        className="adm-btn gold"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await createTemplate(part);
            if (r.ok) router.push(`/admin/theme-builder/${r.id}`);
            else setError(r.error);
          })
        }
      >
        {pending ? "Membuat…" : "+ Add New"}
      </button>
      {error && (
        <p className="adm-msg err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Rename, take offline and delete, each confirmed in place. */
export function TemplateMenu({ id, name, builtIn, published }: { id: string; name: string; builtIn: boolean; published: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"" | "rename" | "off" | "delete">("");
  const [value, setValue] = useState(name);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = (action: () => Promise<ThemeResult>) =>
    start(async () => {
      const r = await action();
      setError(r.ok ? "" : r.error);
      if (r.ok) {
        setMode("");
        router.refresh();
      }
    });
  const cancel = (
    <button type="button" className="adm-btn ghost sm" onClick={() => setMode("")}>
      Batal
    </button>
  );
  if (mode === "rename")
    return (
      <form
        className="thb-rename"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => renameTemplate(id, value));
        }}
      >
        <input type="text" value={value} maxLength={60} onChange={(e) => setValue(e.target.value)} aria-label="Nama template" autoFocus />
        <button className="adm-btn gold sm" disabled={pending}>
          Simpan
        </button>
        {cancel}
        {error && <span className="adm-ferr">{error}</span>}
      </form>
    );
  if (mode)
    return (
      <>
        <span className="adm-muted">{mode === "delete" ? "Hapus template ini?" : builtIn ? "Kembali ke desain asli?" : "Berhenti menampilkan?"}</span>
        <button type="button" className="adm-btn danger sm" disabled={pending} onClick={() => run(() => (mode === "delete" ? deleteTemplate(id) : unpublishTemplate(id)))}>
          Ya
        </button>
        {cancel}
        {error && <span className="adm-ferr">{error}</span>}
      </>
    );
  return (
    <>
      <button type="button" className="adm-btn ghost sm" onClick={() => setMode("rename")}>
        Ganti nama
      </button>
      {published && (
        <button type="button" className="adm-btn ghost sm" onClick={() => setMode("off")}>
          Nonaktifkan
        </button>
      )}
      {!builtIn && (
        <button type="button" className="adm-btn ghost sm" onClick={() => setMode("delete")}>
          Hapus
        </button>
      )}
    </>
  );
}
