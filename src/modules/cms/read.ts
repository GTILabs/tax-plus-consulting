import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import type { CollectionData, CollectionKey, SettingsData, SettingsKey } from "./collections";
import { collectionTag, readEditedAt, readEntries, readPublished, readSettings, settingsTag } from "./repo";

/*
 * Public reads. Cached until an admin saves (the Server Action calls updateTag),
 * so pages stay in the static shell and change without a redeploy.
 */

export async function getCollection<K extends CollectionKey>(key: K): Promise<CollectionData<K>[]> {
  "use cache";
  cacheLife("max");
  cacheTag(collectionTag(key));
  return readPublished(key);
}

/**
 * Entries with a `draft` flag. Drafts are included only when `drafts` is true, which the
 * staging site uses so the client can review content before it is published.
 */
export async function getCollectionEntries<K extends CollectionKey>(key: K, drafts: boolean): Promise<(CollectionData<K> & { draft: boolean })[]> {
  "use cache";
  cacheLife("max");
  cacheTag(collectionTag(key));
  return (await readEntries(key, drafts)).map((e) => ({ ...e.data, draft: e.status === "draft" }));
}

export async function getSettings<K extends SettingsKey>(key: K): Promise<SettingsData<K>> {
  "use cache";
  cacheLife("max");
  cacheTag(settingsTag(key));
  return (await readSettings(key)) as unknown as SettingsData<K>;
}

/** Last edit per slug, for the sitemap's lastmod. */
export async function getEditedAt(key: CollectionKey): Promise<Record<string, string>> {
  "use cache";
  cacheLife("max");
  cacheTag(collectionTag(key));
  return readEditedAt(key);
}
