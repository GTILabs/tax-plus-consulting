import "server-only";

import { asc } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { pgCode, UNDEFINED_TABLE } from "@/lib/db/errors";
import { cmsPages, cmsRedirects, type CmsPageRow, type CmsRedirect } from "@/lib/db/schema";

export const PAGES_TAG = "cms:pages";
export const REDIRECTS_TAG = "cms:redirects";

/** Without the migration the site keeps working with the default pages instead of failing. */
export async function orEmpty<T>(query: Promise<T[]>): Promise<T[]> {
  try {
    return await query;
  } catch (error) {
    if (pgCode(error) !== UNDEFINED_TABLE) throw error;
    console.error("pages: table missing, run the pending database migration (scripts/db-migrate.sh)");
    return [];
  }
}

export const listPageRows = (): Promise<CmsPageRow[]> => orEmpty(getDb().select().from(cmsPages).execute());
export const listRedirects = (): Promise<CmsRedirect[]> => orEmpty(getDb().select().from(cmsRedirects).orderBy(asc(cmsRedirects.source)).execute());
