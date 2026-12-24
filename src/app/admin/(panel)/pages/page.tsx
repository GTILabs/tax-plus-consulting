import Link from "next/link";
import { PageHead } from "@/components/admin/PageHead";
import { requireAdmin } from "@/modules/admin/session";
import { listAdminPages } from "@/modules/pages/admin";

export const metadata = { title: "Page" };

export default async function PagesPage() {
  await requireAdmin("pages");
  const pages = await listAdminPages();
  return (
    <>
      <PageHead title="Page" sub="Judul, alamat, dan tampilan di Google untuk semua halaman situs. SEO artikel dan file unduhan diatur di menunya masing-masing." />
      <div className="adm-scroll">
        <table className="adm-table adm-pages">
          <thead>
            <tr>
              <th>Halaman</th>
              <th>Slug</th>
              <th>Judul di Google</th>
              <th>Keyword target</th>
              <th>Status</th>
              <th aria-label="Tindakan" />
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.key}>
                <td className={p.source.type === "service" ? "t-main t-child" : "t-main"}>
                  <Link href={`/admin/pages/${p.key}`}>{p.name}</Link>
                </td>
                <td>
                  <code>{p.href}</code>
                </td>
                <td className="adm-muted">{p.searchTitle}</td>
                <td className="adm-muted">{p.focusKeyword || "—"}</td>
                <td>
                  <span className={p.noindex ? "adm-pill warn" : "adm-pill on"}>{p.noindex ? "Tersembunyi dari Google" : "Tayang"}</span>
                </td>
                <td className="t-act">
                  <Link className="adm-btn ghost sm" href={`/admin/pages/${p.key}`}>
                    Judul &amp; SEO
                  </Link>{" "}
                  {p.content && (
                    <Link className="adm-btn ghost sm" href={p.content.href}>
                      {p.content.label}
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
