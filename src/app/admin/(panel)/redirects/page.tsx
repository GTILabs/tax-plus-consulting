import { PageHead } from "@/components/admin/PageHead";
import { RedirectForm, RemoveRedirect } from "@/components/admin/pages/RedirectForm";
import { requireAdmin } from "@/modules/admin/session";
import { listRedirects } from "@/modules/pages/repo";
import { legacyRedirects } from "../../../../../legacy-redirects";

export const metadata = { title: "Redirect" };

const dateFmt = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" });

export default async function RedirectsPage() {
  await requireAdmin("pages");
  const redirects = await listRedirects();
  return (
    <>
      <PageHead
        title="Redirect"
        sub="Pengunjung dan Google yang membuka alamat lama langsung diarahkan ke alamat baru. Saat slug diubah, redirect dibuat otomatis."
      />
      <RedirectForm />
      {redirects.length === 0 ? (
        <div className="adm-card adm-empty">Belum ada redirect.</div>
      ) : (
        <div className="adm-scroll">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Alamat lama</th>
                <th>Dialihkan ke</th>
                <th>Asal</th>
                <th>Dibuat</th>
                <th aria-label="Tindakan" />
              </tr>
            </thead>
            <tbody>
              {redirects.map((r) => (
                <tr key={r.id}>
                  <td>
                    <code>{r.source}</code>
                  </td>
                  <td>
                    <code>{r.target}</code>
                  </td>
                  <td>
                    <span className={r.kind === "auto" ? "adm-pill on" : "adm-pill new"}>{r.kind === "auto" ? "Otomatis" : "Manual"}</span>
                  </td>
                  <td className="adm-muted t-date">{dateFmt.format(r.createdAt)}</td>
                  <td className="t-act">
                    <RemoveRedirect id={r.id} source={r.source} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <details className="adm-card adm-legacy">
        <summary>Redirect bawaan dari situs WordPress lama ({legacyRedirects.length})</summary>
        <p className="adm-muted">Tersimpan di kode situs dan selalu aktif.</p>
        <ul>
          {legacyRedirects.map((r) => (
            <li key={r.source}>
              <code>{decodeURIComponent(r.source)}</code> → <code>{r.destination}</code>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
