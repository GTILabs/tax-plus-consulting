import { notFound } from "next/navigation";
import { PreviewBridge } from "@/components/admin/builder/PreviewBridge";
import { LandingView } from "@/components/landing/LandingView";
import { SiteShell } from "@/components/layout/SiteShell";
import { requireAdmin } from "@/modules/admin/session";
import { getLandingRow, getVersion, workingLanding } from "@/modules/landing/repo";

/*
 * What the landing page editor shows in its frame: the unpublished page, or an earlier version
 * with ?versi=. Outside /admin, whose stylesheet would change how the site looks.
 */

export const metadata = { title: "Pratinjau", robots: { index: false, follow: false } };
export const instant = false;

export default async function LandingPreviewPage({ params, searchParams }: PageProps<"/page-preview/[id]">) {
  await requireAdmin("pages");
  const [{ id }, { versi }] = await Promise.all([params, searchParams]);
  const row = await getLandingRow(id);
  if (!row) notFound();
  const doc = typeof versi === "string" ? await getVersion(id, versi) : workingLanding(row);
  if (!doc) notFound();
  return (
    <>
      <PreviewBridge canvas={!versi} />
      <SiteShell theme={{}}>
        <LandingView title={row.title} doc={doc} preview />
        {doc.blocks.length === 0 && <p className="tp-empty">Halaman masih kosong. Seret widget dari kiri ke sini, atau klik salah satunya.</p>}
      </SiteShell>
    </>
  );
}
