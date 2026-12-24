import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { adminUsers, landingPages, landingVersions, type LandingPageRow } from "@/lib/db/schema";
import { orEmpty } from "@/modules/pages/repo";
import { parseLanding } from "./doc";
import { blankDoc, type LandingDoc } from "./registry";

export const LANDING_TAG = "cms:landing";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const listLandingRows = (): Promise<LandingPageRow[]> => orEmpty(getDb().select().from(landingPages).orderBy(asc(landingPages.createdAt)).execute());

export async function getLandingRow(id: string): Promise<LandingPageRow | undefined> {
  if (!UUID.test(id)) return undefined;
  return (await orEmpty(getDb().select().from(landingPages).where(eq(landingPages.id, id)).limit(1).execute()))[0];
}

export const storedLanding = (doc: unknown): LandingDoc | null => (doc ? (parseLanding(doc, true)?.doc ?? null) : null);

/** What the editor opens: unpublished changes, else what is live. */
export const workingLanding = (row: LandingPageRow): LandingDoc => storedLanding(row.draft) ?? storedLanding(row.published) ?? blankDoc();

/** How many published versions of a page are kept. */
export const VERSIONS_KEPT = 30;

export type LandingVersion = { id: string; at: string; by: string };

export async function listVersions(pageId: string): Promise<LandingVersion[]> {
  const rows = await getDb()
    .select({ id: landingVersions.id, at: landingVersions.createdAt, by: adminUsers.name })
    .from(landingVersions)
    .leftJoin(adminUsers, eq(landingVersions.createdBy, adminUsers.id))
    .where(eq(landingVersions.pageId, pageId))
    .orderBy(desc(landingVersions.createdAt))
    .limit(VERSIONS_KEPT);
  return rows.map((r) => ({ id: r.id, at: r.at.toISOString(), by: r.by ?? "" }));
}

export async function getVersion(pageId: string, id: string): Promise<LandingDoc | null> {
  if (!UUID.test(id)) return null;
  const [row] = await getDb()
    .select({ doc: landingVersions.doc })
    .from(landingVersions)
    .where(and(eq(landingVersions.id, id), eq(landingVersions.pageId, pageId)));
  return row ? storedLanding(row.doc) : null;
}
