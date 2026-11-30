import "server-only";

import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { cmsEntries, cmsSettings } from "@/lib/db/schema";
import { collections, settings, type CollectionData, type CollectionKey, type SettingsKey } from "./collections";
import { schemaFor } from "./fields";

export const collectionTag = (key: CollectionKey) => `cms:${key}`;
export const settingsTag = (key: SettingsKey) => `cms:settings:${key}`;

export function orderFor(key: CollectionKey): SQL[] {
  const order = collections[key].order;
  return order === "manual"
    ? [asc(cmsEntries.sort), asc(cmsEntries.createdAt)]
    : [desc(sql`${cmsEntries.data}->>${order.field}`), desc(cmsEntries.createdAt)];
}

/** Every entry of a collection, drafts included (admin). */
export function listEntries(key: CollectionKey) {
  return getDb()
    .select()
    .from(cmsEntries)
    .where(eq(cmsEntries.collection, key))
    .orderBy(...orderFor(key));
}

export async function getEntry(key: CollectionKey, id: string) {
  const [row] = await getDb()
    .select()
    .from(cmsEntries)
    .where(and(eq(cmsEntries.collection, key), eq(cmsEntries.id, id)))
    .limit(1);
  return row;
}

/**
 * When each published entry of a collection was last edited, by slug (ISO strings).
 * Entries never edited after they were created (seeded or imported) are left out,
 * since their timestamps say nothing about the content.
 */
export async function readEditedAt(key: CollectionKey) {
  const rows = await getDb()
    .select({ slug: cmsEntries.slug, updatedAt: cmsEntries.updatedAt })
    .from(cmsEntries)
    .where(
      and(
        eq(cmsEntries.collection, key),
        eq(cmsEntries.status, "published"),
        sql`${cmsEntries.updatedAt} > ${cmsEntries.createdAt} + interval '1 minute'`,
      ),
    );
  return Object.fromEntries(rows.flatMap((r) => (r.slug ? [[r.slug, r.updatedAt.toISOString()]] : []))) as Record<string, string>;
}

/** Published entries, parsed with the collection schema. Invalid rows are skipped and logged. */
export async function readPublished<K extends CollectionKey>(key: K) {
  return (await readEntries(key, false)).map((e) => e.data);
}

/**
 * Entries with their status, parsed with the collection schema; drafts only when asked
 * (the staging site shows drafts awaiting approval). Invalid rows are skipped and logged.
 */
export async function readEntries<K extends CollectionKey>(key: K, drafts: boolean) {
  const rows = await getDb()
    .select({ id: cmsEntries.id, status: cmsEntries.status, data: cmsEntries.data })
    .from(cmsEntries)
    .where(drafts ? eq(cmsEntries.collection, key) : and(eq(cmsEntries.collection, key), eq(cmsEntries.status, "published")))
    .orderBy(...orderFor(key));
  const schema = schemaFor(collections[key].fields);
  return rows.flatMap((row) => {
    const parsed = schema.safeParse(row.data);
    if (!parsed.success) console.error(`cms: skipped invalid ${key} entry ${row.id}`, parsed.error.issues[0]);
    return parsed.success ? [{ status: row.status, data: parsed.data as unknown as CollectionData<K> }] : [];
  });
}

export async function readSettingsRaw(key: SettingsKey) {
  const [row] = await getDb().select().from(cmsSettings).where(eq(cmsSettings.key, key)).limit(1);
  return row;
}

/** Settings parsed with their schema; missing fields fall back to empty values. */
export async function readSettings(key: SettingsKey) {
  const row = await readSettingsRaw(key);
  const parsed = schemaFor(settings[key].fields).safeParse(row?.data ?? {});
  if (!parsed.success) {
    console.error(`cms: invalid settings ${key}`, parsed.error.issues[0]);
    return schemaFor(settings[key].fields).parse({});
  }
  return parsed.data;
}
