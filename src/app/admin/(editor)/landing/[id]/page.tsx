import { notFound } from "next/navigation";
import { LandingEditor } from "@/components/admin/landing/LandingEditor";
import { PageSeoEditor } from "@/components/admin/pages/PageSeoEditor";
import { requireAdmin } from "@/modules/admin/session";
import { siteUrl } from "@/modules/content/site";
import { landingFields, landingKey } from "@/modules/landing/registry";
import { getLandingRow, listVersions, workingLanding } from "@/modules/landing/repo";
import { keywordsInUse, listAdminPages } from "@/modules/pages/admin";

export const metadata = { title: "Editor landing page" };

export default async function LandingEditorPage({ params }: PageProps<"/admin/landing/[id]">) {
  await requireAdmin("pages");
  const row = await getLandingRow((await params).id);
  if (!row) notFound();
  const [versions, others] = await Promise.all([listVersions(row.id), listAdminPages().then((pages) => keywordsInUse(pages, landingKey(row.id)))]);
  return (
    <LandingEditor
      id={row.id}
      name={row.title}
      live={!!row.published}
      hasDraft={!!row.draft}
      initial={workingLanding(row)}
      versions={versions}
      seo={
        <PageSeoEditor
          target={{ type: "landing", id: row.id }}
          defaultTitle=""
          fields={landingFields}
          initial={Object.fromEntries(landingFields.map((f) => [f.name, row[f.name as keyof typeof row]]))}
          href={`/${row.slug}`}
          live={!!row.published}
          others={others}
          siteUrl={siteUrl}
        />
      }
    />
  );
}
