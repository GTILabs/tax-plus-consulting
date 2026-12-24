import "server-only";

import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { themeTemplates, type ThemeTemplateRow } from "@/lib/db/schema";
import { orEmpty } from "@/modules/pages/repo";
import { parseDoc } from "./doc";
import { defaultDoc, defaultId, isPartKey, partKeys, parts, type PartKey, type TemplateDoc } from "./registry";

export const THEME_TAG = "cms:theme";

export const listTemplateRows = (): Promise<ThemeTemplateRow[]> => orEmpty(getDb().select().from(themeTemplates).orderBy(asc(themeTemplates.createdAt)).execute());

export type AdminTemplate = {
  id: string;
  part: PartKey;
  name: string;
  builtIn: boolean;
  /** What visitors see; null = never published (the built-in template then shows the original design). */
  published: TemplateDoc | null;
  /** Unpublished changes. */
  draft: TemplateDoc | null;
};

const stored = (part: PartKey, doc: unknown) => (doc ? (parseDoc(part, doc, true)?.doc ?? null) : null);

function toAdmin(row: ThemeTemplateRow): AdminTemplate[] {
  if (!isPartKey(row.part)) return [];
  return [{ id: row.id, part: row.part, name: row.name, builtIn: row.id === defaultId(row.part), published: stored(row.part, row.published), draft: stored(row.part, row.draft) }];
}

const untouched = (part: PartKey): AdminTemplate => ({ id: defaultId(part), part, name: `${parts[part].label} bawaan`, builtIn: true, published: null, draft: null });

/** Every template, the built-in one of each part first even when it was never edited. */
export async function listTemplates(): Promise<AdminTemplate[]> {
  const rows = (await listTemplateRows()).flatMap(toAdmin);
  return partKeys.flatMap((part) => [
    rows.find((r) => r.id === defaultId(part)) ?? untouched(part),
    ...rows.filter((r) => r.part === part && !r.builtIn),
  ]);
}

export async function getTemplate(id: string): Promise<AdminTemplate | undefined> {
  const [row] = await orEmpty(getDb().select().from(themeTemplates).where(eq(themeTemplates.id, id)).limit(1).execute());
  if (row) return toAdmin(row)[0];
  const part = partKeys.find((p) => defaultId(p) === id);
  return part && untouched(part);
}

/** What the editor opens: unpublished changes, else what is live, else the original design. */
export const workingDoc = (t: AdminTemplate): TemplateDoc => t.draft ?? t.published ?? defaultDoc(t.part);
