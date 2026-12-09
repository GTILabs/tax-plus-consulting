import { desc } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { downloadRequests } from "@/lib/db/schema";
import { getCurrentAdmin } from "@/modules/admin/session";
import { can } from "@/modules/admin/roles";
import { journeySource } from "@/modules/journey/source";

const dateFmt = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jakarta" });

/** Quotes a CSV cell; a leading = + - @ is neutralised so spreadsheets don't run it as a formula. */
function cell(value: string | number | null | undefined) {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** "Unduhan masuk" as CSV (semicolon-separated with a BOM, so Excel in Indonesian locale opens it in columns). */
export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin || !can(admin.role, "consultations")) return new Response("Forbidden", { status: 403 });
  const rows = await getDb().select().from(downloadRequests).orderBy(desc(downloadRequests.createdAt));
  const header = ["Waktu (WIB)", "Nama", "Email", "Perusahaan", "WhatsApp", "File", "Setuju pemrosesan data", "Setuju info email", "Pengiriman", "Status email", "Jumlah unduh", "Sumber", "Halaman pertama", "Halaman dibuka"];
  const lines = rows.map((r) =>
    [
      dateFmt.format(r.createdAt),
      r.name,
      r.email,
      r.company,
      r.whatsapp,
      r.resourceTitle,
      r.consentData ? "Ya" : "Tidak",
      r.consentNews ? "Ya" : "Tidak",
      r.delivery === "email" ? "Email" : "Langsung",
      r.emailStatus,
      r.downloadCount,
      journeySource(r.journey),
      r.journey?.landing,
      r.journey?.pages.map((p) => p.path).join(" > "),
    ]
      .map(cell)
      .join(";"),
  );
  const csv = `﻿${[header.map(cell).join(";"), ...lines].join("\r\n")}\r\n`;
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="unduhan-masuk-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
