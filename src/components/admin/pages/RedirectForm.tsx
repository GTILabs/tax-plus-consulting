"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Field } from "@/modules/cms/fields";
import type { SaveResult } from "@/modules/cms/actions";
import { deleteRedirect, saveRedirect } from "@/modules/pages/actions";
import { FieldInput } from "../cms/FieldInput";

const fields: Field[] = [
  { type: "text", name: "source", label: "Alamat lama", required: true, max: 500, placeholder: "/artikel/judul-lama" },
  { type: "text", name: "target", label: "Dialihkan ke", required: true, max: 500, placeholder: "/artikel/judul-baru" },
];
const empty = { source: "", target: "" };

export function RedirectForm() {
  const router = useRouter();
  const [data, setData] = useState(empty);
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="adm-card adm-redirect"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveRedirect(data);
          setResult(r);
          if (r.ok) {
            setData(empty);
            router.refresh();
          }
        });
      }}
    >
      {fields.map((f) => (
        <FieldInput
          key={f.name}
          field={f}
          value={data[f.name as keyof typeof empty]}
          path={f.name}
          errors={result && !result.ok ? (result.fieldErrors ?? {}) : {}}
          onChange={(v) => {
            setData((d) => ({ ...d, [f.name]: String(v) }));
            setResult(null);
          }}
        />
      ))}
      <button className="adm-btn gold" disabled={pending}>
        {pending ? "Menyimpan…" : "+ Tambah redirect"}
      </button>
      {result && (
        <p className={`adm-msg ${result.ok ? "ok" : "err"}`} role={result.ok ? "status" : "alert"}>
          {result.ok ? "Redirect tersimpan dan langsung aktif." : result.error}
        </p>
      )}
    </form>
  );
}

export function RemoveRedirect({ id, source }: { id: string; source: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  if (!confirm)
    return (
      <button type="button" className="adm-btn ghost sm" onClick={() => setConfirm(true)} aria-label={`Hapus redirect ${source}`}>
        Hapus
      </button>
    );
  return (
    <>
      <button
        type="button"
        className="adm-btn danger sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await deleteRedirect(id);
            router.refresh();
          })
        }
      >
        Ya, hapus
      </button>{" "}
      <button type="button" className="adm-btn ghost sm" onClick={() => setConfirm(false)}>
        Batal
      </button>
    </>
  );
}
