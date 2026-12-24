"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { createLanding, deleteLanding, unpublishLanding } from "@/modules/landing/actions";

/** "+ Halaman baru": name and starting point, then straight into the editor. */
export function NewLanding({ copies }: { copies: { id: string; title: string }[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [from, setFrom] = useState("starter");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className="adm-btn gold" onClick={() => dialog.current?.showModal()}>
        + Halaman baru
      </button>
      <dialog ref={dialog} className="lpn" aria-labelledby="lpn-title">
        <form
          className="adm-form"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await createLanding({ title, from });
              if (!r.ok) return setError(r.error);
              // The router keeps the page it leaves in memory; an open dialog would block the editor.
              dialog.current?.close();
              setTitle("");
              setError("");
              router.push(`/admin/landing/${r.id}`);
            });
          }}
        >
          <h2 id="lpn-title">Landing page baru</h2>
          <div className="adm-field">
            <label htmlFor="lpn-name">Nama halaman</label>
            <input id="lpn-name" type="text" required maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Pendampingan SP2DK" />
          </div>
          <div className="adm-field">
            <label htmlFor="lpn-from">Mulai dari</label>
            <select id="lpn-from" value={from} onChange={(e) => setFrom(e.target.value)}>
              <option value="starter">Contoh siap ubah (hero, manfaat, ulasan, FAQ, formulir)</option>
              <option value="blank">Halaman kosong</option>
              {copies.map((c) => (
                <option key={c.id} value={c.id}>
                  Salinan dari {c.title}
                </option>
              ))}
            </select>
          </div>
          <p className="hint">Halaman dibuat sebagai draf. Pengunjung baru bisa membukanya setelah Anda menerbitkannya.</p>
          {error && (
            <p className="adm-msg err" role="alert">
              {error}
            </p>
          )}
          <div className="lpn-act">
            <button type="button" className="adm-btn ghost" onClick={() => dialog.current?.close()}>
              Batal
            </button>
            <button className="adm-btn gold" disabled={pending}>
              {pending ? "Membuat…" : "Buat dan buka editor"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Take offline and delete, confirmed in place. */
export function LandingMenu({ id, published }: { id: string; published: boolean }) {
  const router = useRouter();
  const [ask, setAsk] = useState<"" | "off" | "delete">("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (ask)
    return (
      <>
        <span className="adm-muted">{ask === "off" ? "Sembunyikan dari pengunjung?" : published ? "Hapus permanen? Alamatnya menjadi 404." : "Hapus permanen?"}</span>{" "}
        <button
          type="button"
          className="adm-btn danger sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await (ask === "off" ? unpublishLanding(id) : deleteLanding(id));
              if (!r.ok) return setError(r.error);
              setAsk("");
              router.refresh();
            })
          }
        >
          Ya
        </button>{" "}
        <button type="button" className="adm-btn ghost sm" onClick={() => setAsk("")}>
          Batal
        </button>
        {error && <span className="adm-ferr">{error}</span>}
      </>
    );
  return (
    <>
      {published && (
        <>
          <button type="button" className="adm-btn ghost sm" onClick={() => setAsk("off")}>
            Nonaktifkan
          </button>{" "}
        </>
      )}
      <button type="button" className="adm-btn ghost sm" onClick={() => setAsk("delete")}>
        Hapus
      </button>
    </>
  );
}
