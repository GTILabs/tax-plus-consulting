import "server-only";

import { isDeepStrictEqual } from "node:util";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { adminUsers, cmsEntryActivity, type CmsEntryActivity } from "@/lib/db/schema";
import { orEmpty } from "@/modules/pages/repo";
import { schemaFor, type Field } from "./fields";

type Status = "draft" | "published";
export type Activity = Pick<CmsEntryActivity, "id" | "action" | "fields" | "createdAt"> & { by: string | null };

/** How many rows the edit screen shows. */
export const ACTIVITY_SHOWN = 50;

const isEmpty = (value: unknown) => value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);

/** Names of the fields whose value differs from the stored entry; a field that did not exist yet counts as empty. */
export function changedFields(fields: readonly Field[], before: { data: unknown }, after: Record<string, unknown>) {
  // Parsed like the new data, so defaults and trimming don't show up as edits.
  const parsed = schemaFor(fields).safeParse(before.data);
  const old = (parsed.success ? parsed.data : before.data) as Record<string, unknown>;
  return fields.map((f) => f.name).filter((name) => !(isEmpty(old[name]) && isEmpty(after[name])) && !isDeepStrictEqual(old[name], after[name]));
}

/**
 * Records a save. Runs after the entry is stored and never throws: a missing log row
 * (or table, before the migration) must not make a finished save look failed.
 */
export async function logActivity({ entryId, userId, from, to, fields }: { entryId: string; userId: string; from: { status: Status } | null; to: Status; fields: string[] | null }) {
  const action = !from ? (to === "published" ? "created_published" : "created") : from.status === to ? "updated" : to === "published" ? "published" : "unpublished";
  if (action === "updated" && !fields?.length) return;
  try {
    await getDb().insert(cmsEntryActivity).values({ entryId, action, fields, createdBy: userId });
  } catch (error) {
    console.error(`cms: activity of entry ${entryId} not recorded`, error);
  }
}

/** Newest first; empty before the migration. */
export function listActivity(entryId: string): Promise<Activity[]> {
  return orEmpty(
    getDb()
      .select({ id: cmsEntryActivity.id, action: cmsEntryActivity.action, fields: cmsEntryActivity.fields, createdAt: cmsEntryActivity.createdAt, by: adminUsers.name })
      .from(cmsEntryActivity)
      .leftJoin(adminUsers, eq(cmsEntryActivity.createdBy, adminUsers.id))
      .where(eq(cmsEntryActivity.entryId, entryId))
      .orderBy(desc(cmsEntryActivity.createdAt))
      .limit(ACTIVITY_SHOWN)
      .execute(),
  );
}
