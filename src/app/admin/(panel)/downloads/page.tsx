import { count, desc } from "drizzle-orm";
import Link from "next/link";
import { DeletePersonButton } from "@/components/admin/DeletePersonButton";
import { JourneyView } from "@/components/admin/JourneyView";
import { PageHead } from "@/components/admin/PageHead";
import { getDb } from "@/lib/db";
import { downloadRequests, type DownloadRequest } from "@/lib/db/schema";
import { requireAdmin } from "@/modules/admin/session";
import { routes } from "@/modules/content/navigation";
import { journeySource } from "@/modules/journey/source";

export const metadata = { title: "Unduhan masuk" };

const dateFmt = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const PAGE_SIZE = 50;

const EMAIL_STATUS: Record<DownloadRequest["emailStatus"], string> = {
  sent: "Terkirim",
  failed: "Gagal",
  skipped: "Tidak dikirim",
  none: "–",
};

export default async function DownloadsPage({ searchParams }: PageProps<"/admin/downloads">) {
  await requireAdmin("consultations");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const db = getDb();
  const [rows, [{ total }], perEmail] = await Promise.all([
    db.select().from(downloadRequests).orderBy(desc(downloadRequests.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(downloadRequests),
    db.select({ email: downloadRequests.email, n: count() }).from(downloadRequests).groupBy(downloadRequests.email),
  ]);
  const countFor = new Map(perEmail.map((r) => [r.email, r.n]));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `/admin/downloads${p > 1 ? `?page=${p}` : ""}`;

  return (
    <>
      <PageHead
        title="Unduhan masuk"
        sub="Setiap formulir unduhan di menu FAQ & Unduhan. Hapus data bila ada permintaan penghapusan dari pengunduh."
      >
        {total > 0 && (
          <a className="adm-btn ghost sm" href="/admin/downloads/export" download>
            Ekspor CSV
          </a>
        )}
      </PageHead>
      {rows.length === 0 ? (
        <div className="adm-card adm-empty">
          Belum ada unduhan. Formulirnya ada di setiap halaman <Link href={routes.resources}>Formulir &amp; Kertas Kerja</Link>.
        </div>
      ) : (
        <div className="adm-scroll">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Nama</th>
                <th>Email</th>
                <th>WhatsApp</th>
                <th>File</th>
                <th>Sumber</th>
                <th title="Persetujuan pemrosesan data (wajib)">Setuju data</th>
                <th title="Mau menerima info pajak lewat email">Info email</th>
                <th>Email link</th>
                <th>Diunduh</th>
                <th>
                  <span className="sr-only">Hapus</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="adm-muted" style={{ whiteSpace: "nowrap" }}>{dateFmt.format(r.createdAt)}</td>
                  <td className="t-main">
                    {r.name}
                    {r.company && <div className="adm-muted">{r.company}</div>}
                  </td>
                  <td>
                    <a href={`mailto:${r.email}`}>{r.email}</a>
                  </td>
                  <td>{r.whatsapp ?? "–"}</td>
                  <td>
                    <Link href={routes.resource(r.resourceSlug)} target="_blank">
                      {r.resourceTitle}
                    </Link>
                  </td>
                  <td className="adm-source">
                    {r.journey ? (
                      <details>
                        <summary>
                          {journeySource(r.journey)} · {r.journey.pages.length} hlm
                        </summary>
                        <div style={{ minWidth: 260, marginTop: 8, whiteSpace: "normal" }}>
                          <JourneyView journey={r.journey} />
                        </div>
                      </details>
                    ) : (
                      <span className="adm-muted">{journeySource(null)}</span>
                    )}
                  </td>
                  <td>{r.consentData ? "Ya" : "Tidak"}</td>
                  <td>{r.consentNews ? <span className="adm-pill on">Ya</span> : "Tidak"}</td>
                  <td className="adm-muted">{r.delivery === "direct" ? "Unduh langsung" : EMAIL_STATUS[r.emailStatus]}</td>
                  <td>{r.downloadCount > 0 ? `${r.downloadCount}×` : <span className="adm-muted">Belum</span>}</td>
                  <td>
                    <DeletePersonButton email={r.email} count={countFor.get(r.email) ?? 1} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="adm-actions" style={{ marginTop: 16, justifyContent: "center" }}>
          {page > 1 && (
            <Link className="adm-btn ghost sm" href={href(page - 1)}>
              ← Sebelumnya
            </Link>
          )}
          <span className="adm-muted">
            Halaman {page} dari {pages}
          </span>
          {page < pages && (
            <Link className="adm-btn ghost sm" href={href(page + 1)}>
              Berikutnya →
            </Link>
          )}
        </div>
      )}
    </>
  );
}
