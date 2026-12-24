import "server-only";

import { and, eq, sql } from "drizzle-orm";
import type { getDb } from "@/lib/db";
import { cmsEntries, cmsRedirects, downloadRequests, themeTemplates } from "@/lib/db/schema";
import type { CollectionKey } from "@/modules/cms/collections";
import type { Condition, TemplateDoc } from "@/modules/theme/registry";
import { routes } from "@/modules/content/navigation";

type Db = ReturnType<typeof getDb>;
/** The database or an open transaction. */
export type Tx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Public address of an entry, for the collections whose entries have a page of their own. */
export function entryPath(collection: CollectionKey, slug: string) {
  switch (collection) {
    case "articles":
      return routes.article(slug);
    case "services":
      return routes.service(slug);
    case "resources":
      return routes.resource(slug);
    default:
      return null;
  }
}

/** Sends `source` to `target`, replacing an older rule and pointing rules that led to `source` straight at `target`. */
export async function putRedirect(tx: Tx, source: string, target: string, kind: "auto" | "manual", createdBy: string) {
  await tx.update(cmsRedirects).set({ target }).where(eq(cmsRedirects.target, source));
  await tx.insert(cmsRedirects).values({ source, target, kind, createdBy }).onConflictDoUpdate({ target: cmsRedirects.source, set: { target, kind, createdBy, createdAt: new Date() } });
  // Back to an earlier address: that address is a page again.
  await tx.delete(cmsRedirects).where(sql`${cmsRedirects.source} = ${cmsRedirects.target}`);
}

/** A page moved: its new address is no longer a redirect, and the old one leads to it. */
export async function recordMove(tx: Tx, from: string, to: string, adminId: string) {
  await tx.delete(cmsRedirects).where(eq(cmsRedirects.source, to));
  await putRedirect(tx, from, to, "auto", adminId);
}

/** Other content refers to services, articles and files by slug; keep those links working after a rename. */
export async function renameReferences(tx: Tx, collection: CollectionKey, from: string, to: string) {
  const resources = eq(cmsEntries.collection, "resources");
  if (collection === "services") {
    await tx
      .update(cmsEntries)
      .set({ data: sql`jsonb_set(${cmsEntries.data}, '{service}', to_jsonb(${to}::text))` })
      .where(and(resources, sql`${cmsEntries.data}->>'service' = ${from}`));
  } else if (collection === "articles") {
    await tx
      .update(cmsEntries)
      .set({
        data: sql`jsonb_set(${cmsEntries.data}, '{articles}', (
          select jsonb_agg(case when item = to_jsonb(${from}::text) then to_jsonb(${to}::text) else item end order by n)
          from jsonb_array_elements(${cmsEntries.data}->'articles') with ordinality as a(item, n)))`,
      })
      .where(and(resources, sql`${cmsEntries.data}->'articles' @> to_jsonb(array[${from}::text])`));
    await renameCondition(tx, "article", from, to);
  } else if (collection === "resources") {
    // Download links already emailed are checked against the slug they were made for.
    await tx.update(downloadRequests).set({ resourceSlug: to }).where(eq(downloadRequests.resourceSlug, from));
  }
}

/** Theme Builder conditions name articles by slug and categories by name; follow a rename. */
export async function renameCondition(tx: Tx, type: "article" | "category", from: string, to: string) {
  const fix = (list: Condition[]) => list.map((c) => (c.type === type && c.value === from ? { ...c, value: to } : c));
  const fixDoc = (doc: unknown) => {
    const d = doc as TemplateDoc | null;
    return d && { ...d, include: fix(d.include), exclude: fix(d.exclude) };
  };
  for (const row of await tx.select().from(themeTemplates)) {
    const next = { draft: fixDoc(row.draft), published: fixDoc(row.published) };
    if (JSON.stringify(next) !== JSON.stringify({ draft: row.draft, published: row.published })) {
      await tx.update(themeTemplates).set(next).where(eq(themeTemplates.id, row.id));
    }
  }
}
