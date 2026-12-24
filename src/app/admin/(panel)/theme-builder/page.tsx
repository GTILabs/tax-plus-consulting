import Link from "next/link";
import { PageHead } from "@/components/admin/PageHead";
import { AddTemplate, TemplateMenu } from "@/components/admin/theme/TemplateActions";
import { PartSketch } from "@/components/admin/theme/PartSketch";
import { requireAdmin } from "@/modules/admin/session";
import { getArticles } from "@/modules/content/data";
import { landingKey } from "@/modules/landing/registry";
import { listLandingRows } from "@/modules/landing/repo";
import { getPageLinks } from "@/modules/pages/service";
import { CONDITION_LABEL, isPartKey, partKeys, parts, type Condition } from "@/modules/theme/registry";
import { listTemplates, workingDoc, type AdminTemplate } from "@/modules/theme/repo";

export const metadata = { title: "Theme Builder" };

/** Site parts that will become editable in a later stage; listed so the menu shows the whole plan. */
const LATER = ["Single Page", "Archive", "Search Results", "Error 404"];

export default async function ThemeBuilderPage({ searchParams }: PageProps<"/admin/theme-builder">) {
  await requireAdmin("pages");
  const [{ part }, templates, links, articles, landings] = await Promise.all([searchParams, listTemplates(), getPageLinks(), getArticles(), listLandingRows()]);
  const current = isPartKey(part) ? part : null;

  const nameOf = (c: Condition) => {
    if (c.type === "page") return links[c.value as keyof typeof links]?.title ?? landings.find((l) => landingKey(l.id) === c.value)?.title ?? "halaman yang sudah dihapus";
    if (c.type === "category") return `Kategori ${c.value}`;
    if (c.type === "article") return articles.find((a) => a.slug === c.value)?.title ?? c.value;
    return CONDITION_LABEL[c.type];
  };
  const where = (t: AdminTemplate) => {
    if (t.builtIn) return `${parts[t.part].scope}, kecuali yang punya template sendiri`;
    const { include, exclude } = workingDoc(t);
    if (!include.length) return "Belum dipilih";
    return include.map(nameOf).join(", ") + (exclude.length ? `. Kecuali ${exclude.map(nameOf).join(", ")}` : "");
  };

  const cards = (list: AdminTemplate[]) => (
    <div className="thb-cards">
      {list.map((t) => {
        const live = t.builtIn || !!t.published;
        return (
          <article key={t.id} className="adm-card thb-card">
            <Link href={`/admin/theme-builder/${t.id}`} className="thb-sketch" aria-label={`Edit ${t.name}`} prefetch={false}>
              <PartSketch part={t.part} />
            </Link>
            <div className="thb-card-top">
              <h3>{t.name}</h3>
              <span className={live ? "adm-pill on" : "adm-pill warn"}>{live ? "Aktif" : "Draf"}</span>
            </div>
            <p className="adm-muted">
              {!current && <>{parts[t.part].label}. </>}Tampil di: {where(t)}
            </p>
            {live && t.draft && <p className="thb-pending">Ada perubahan yang belum terbit</p>}
            <div className="thb-card-act">
              <Link className="adm-btn gold sm" href={`/admin/theme-builder/${t.id}`} prefetch={false}>
                Edit
              </Link>
              <TemplateMenu id={t.id} name={t.name} builtIn={t.builtIn} published={!!t.published} />
            </div>
          </article>
        );
      })}
    </div>
  );

  return (
    <>
      <PageHead title="Theme Builder" sub="Atur setiap bagian website Anda. Perubahan baru terlihat pengunjung setelah Anda menekan Terbitkan." />
      <div className="thb">
        <nav className="thb-side" aria-label="Bagian website">
          <Link href="/admin/theme-builder" aria-current={!current ? "page" : undefined}>
            All Parts
          </Link>
          <small>Site Parts</small>
          {partKeys.map((k) => (
            <Link key={k} href={`/admin/theme-builder?part=${k}`} aria-current={current === k ? "page" : undefined}>
              {parts[k].label}
            </Link>
          ))}
          {LATER.map((l) => (
            <span key={l}>
              {l} <i>Menyusul</i>
            </span>
          ))}
        </nav>
        <div>
          {current ? (
            <>
              <div className="thb-head">
                <div>
                  <h2>{parts[current].label}</h2>
                  <p className="adm-muted">{parts[current].description}</p>
                </div>
                <AddTemplate part={current} />
              </div>
              {cards(templates.filter((t) => t.part === current))}
            </>
          ) : (
            cards(templates)
          )}
        </div>
      </div>
    </>
  );
}
