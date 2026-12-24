import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/admin/PageHead";
import { PageSeoEditor } from "@/components/admin/pages/PageSeoEditor";
import { requireAdmin } from "@/modules/admin/session";
import { siteUrl } from "@/modules/content/site";
import { keywordsInUse, listAdminPages, lockedReason, type AdminPage } from "@/modules/pages/admin";
import { fieldsFor, serviceFields } from "@/modules/pages/registry";

export const metadata = { title: "Judul & SEO" };

/** Form values, with the texts in use now where nothing was typed yet. */
function formData({ source }: AdminPage): Record<string, unknown> {
  if (source.type === "page") return source.page;
  const { data, slug } = source;
  return {
    slug,
    focusKeyword: data.focusKeyword ?? "",
    seoTitle: data.seoTitle ?? "",
    metaDescription: data.metaDescription || data.intro,
    shareImage: data.shareImage ?? null,
    noindex: data.noindex ?? false,
  };
}

export default async function PageSeoPage({ params }: PageProps<"/admin/pages/[key]">) {
  await requireAdmin("pages");
  const { key } = await params;
  const pages = await listAdminPages();
  const page = pages.find((p) => p.key === key);
  if (!page) notFound();
  const { source } = page;
  const fields = source.type === "page" ? fieldsFor(source.page.key) : serviceFields;
  const values = formData(page);
  return (
    <>
      <PageHead
        title={page.name}
        crumbs={[{ href: "/admin/pages", label: "Page" }]}
        sub={
          source.type === "service" ? (
            <>
              Nama, judul besar, dan isi halaman ini diatur di <Link href={page.content!.href}>menu Layanan</Link>.
            </>
          ) : undefined
        }
      >
        <a className="adm-btn ghost" href={page.href} target="_blank" rel="noopener noreferrer">
          Lihat di situs ↗
        </a>
      </PageHead>
      <PageSeoEditor
        target={source.type === "page" ? { type: "page", key: source.page.key } : { type: "service", id: source.id }}
        defaultTitle={source.type === "service" ? `${source.data.name}: ${source.data.subtitle}` : ""}
        fields={fields}
        initial={Object.fromEntries(fields.map((f) => [f.name, values[f.name]]))}
        href={page.href}
        locked={lockedReason(page)}
        others={await keywordsInUse(pages, page.key)}
        siteUrl={siteUrl}
      />
    </>
  );
}
