"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { currentJourney } from "@/components/analytics/journey";
import { trackEvent } from "@/components/analytics/track";
import { routes } from "@/modules/content/navigation";
import type { DownloadField, DownloadFieldErrors } from "@/modules/resources/schema";

type Status =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "error"; message: string }
  | { kind: "done"; name: string; email: string; delivery: "email" | "direct"; emailSent: boolean };

const noSubscribe = () => () => {};

const LINK_NOTICE: Record<string, string> = {
  kedaluwarsa: "Link unduhan Anda sudah kedaluwarsa. Isi formulir lagi untuk mendapatkan link baru.",
  "tidak-valid": "Link unduhan tidak valid. Isi formulir untuk mendapatkan link baru.",
};

/**
 * The box beside a file on /unduhan/[slug]: a plain download button for files marked
 * "unduh langsung", otherwise the form (name and email, two separate consents, neither
 * ticked in advance). Depending on the CMS setting the link goes out by email or the file
 * downloads right away.
 */
export function DownloadForm({
  slug,
  title,
  format,
  direct,
  delivery,
  officeEmail,
  officeWhatsapp,
  waHref,
  privacyHref,
}: {
  slug: string;
  title: string;
  format: string;
  direct: boolean;
  delivery: "email" | "direct";
  officeEmail: string;
  officeWhatsapp: string;
  waHref: string;
  privacyHref: string;
}) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [errors, setErrors] = useState<DownloadFieldErrors>({});
  // Coming back from an expired or invalid email link (?link=…); the page itself is static.
  const linkReason = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("link") ?? "",
    () => "",
  );
  const notice = LINK_NOTICE[linkReason] ?? "";

  if (direct) {
    return (
      <>
        <h2>Unduh langsung</h2>
        <p className="gs">
          Formulir ini tidak memerlukan isian nama dan email. Isi, lalu kirim kembali ke {officeEmail} atau WhatsApp {officeWhatsapp}.
        </p>
        <a className="btn btn-gold" href={routes.resourceFile(slug)} download onClick={() => trackEvent("file_download", { file: slug })}>
          Unduh {format}
        </a>
      </>
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      ...Object.fromEntries(form),
      slug,
      consentData: form.get("consentData") === "on",
      consentNews: form.get("consentNews") === "on",
      journey: currentJourney(),
    };
    setStatus({ kind: "submitting" });
    setErrors({});
    try {
      const res = await fetch("/api/downloads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (res.status === 422) {
        setErrors(json.fieldErrors ?? {});
        setStatus({ kind: "idle" });
        return;
      }
      if (!res.ok) {
        setStatus({ kind: "error", message: json.error ?? "Gagal mengirim. Coba lagi sebentar lagi." });
        return;
      }
      // Its own event, so the dashboard's "Form konsultasi terkirim" (generate_lead) keeps counting consultations only.
      trackEvent("download_request", { file: slug });
      const name = String(form.get("name") ?? "").trim();
      const email = String(form.get("email") ?? "").trim();
      if (json.data.delivery === "direct") window.location.assign(json.data.url);
      setStatus({ kind: "done", name, email, delivery: json.data.delivery, emailSent: json.data.emailSent ?? false });
    } catch {
      setStatus({ kind: "error", message: "Gagal mengirim. Periksa koneksi Anda, lalu coba lagi." });
    }
  }

  if (status.kind === "done") {
    const first = status.name.split(" ")[0];
    return (
      <div className="dlg-ok" role="status" aria-live="polite">
        <h2>Terima kasih, {first}.</h2>
        {status.delivery === "direct" ? (
          <p className="gs">
            File <b>{title}</b> sedang diunduh. Bila tidak mulai, muat ulang halaman ini dan kirim formulirnya lagi.
          </p>
        ) : status.emailSent ? (
          <p className="gs">
            Link unduhan <b>{title}</b> sudah kami kirim ke <b>{status.email}</b>. Cek juga folder spam atau promosi.
          </p>
        ) : (
          <p className="gs">
            Data Anda sudah kami terima, tetapi email ke <b>{status.email}</b> belum terkirim. Hubungi kami lewat WhatsApp dan kami kirimkan filenya.
          </p>
        )}
        <p className="gs">Butuh bantuan memakainya? Konsultasi awal 15 menit tanpa biaya.</p>
        <a className="btn btn-gold" href={waHref} target="_blank" rel="noopener noreferrer">
          Tanya lewat WhatsApp
        </a>
      </div>
    );
  }

  const err = (field: DownloadField) =>
    errors[field]?.[0] ? (
      <span className="ferr" id={`d-${field}-error`} role="alert">
        {errors[field]![0]}
      </span>
    ) : null;
  const described = (field: DownloadField) => (errors[field]?.[0] ? { "aria-invalid": true, "aria-describedby": `d-${field}-error` } : {});

  return (
    <>
      <h2>Unduh gratis</h2>
      <p className="gs">
        Isi nama dan email. {delivery === "email" ? "Link unduhan kami kirim ke email Anda." : "File langsung terunduh setelah formulir dikirim."}
      </p>
      {notice && (
        <p className="dlg-notice" role="alert">
          {notice}
        </p>
      )}
      <form onSubmit={onSubmit} noValidate>
        <label>
          Nama lengkap
          <input type="text" name="name" autoComplete="name" required maxLength={100} {...described("name")} />
          {err("name")}
        </label>
        <label>
          Email
          <input type="email" name="email" autoComplete="email" inputMode="email" required maxLength={200} {...described("email")} />
          {err("email")}
        </label>
        <label>
          Perusahaan <span className="opt">(opsional)</span>
          <input type="text" name="company" autoComplete="organization" maxLength={150} {...described("company")} />
          {err("company")}
        </label>
        <label>
          WhatsApp <span className="opt">(opsional)</span>
          <input type="tel" name="whatsapp" autoComplete="tel" inputMode="tel" maxLength={20} {...described("whatsapp")} />
          {err("whatsapp")}
        </label>
        <label className="hp" aria-hidden="true">
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
        <label className="cbx">
          <input type="checkbox" name="consentData" {...described("consentData")} />
          <span>
            Saya setuju nama dan email saya diproses TaxPlus untuk mengirim file ini, sesuai{" "}
            <Link href={privacyHref} target="_blank">
              Kebijakan Privasi
            </Link>
            . <b>Wajib.</b>
          </span>
        </label>
        {err("consentData")}
        <label className="cbx">
          <input type="checkbox" name="consentNews" />
          <span>
            Saya juga mau menerima info pajak terbaru dari TaxPlus lewat email. <span className="opt">(Opsional, bisa berhenti kapan saja.)</span>
          </span>
        </label>
        {status.kind === "error" && (
          <p className="err" role="alert">
            {status.message}
          </p>
        )}
        <button className="btn btn-gold" type="submit" disabled={status.kind === "submitting"}>
          {status.kind === "submitting" ? "Mengirim…" : delivery === "email" ? "Kirim link ke email" : "Kirim & unduh"}
        </button>
        <p className="gs">Bersama form ini kami menerima daftar halaman situs ini yang Anda buka, agar tim kami memahami kebutuhan Anda.</p>
      </form>
    </>
  );
}
