import "server-only";

import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import type { ImageValue } from "@/modules/cms/fields";
import { pageSearchTitle } from "@/modules/content/seo";
import { seoMetadata } from "@/modules/pages/service";
import type { LandingDoc } from "./registry";
import { LANDING_TAG, listLandingRows, storedLanding } from "./repo";

export type LandingPage = {
  id: string;
  title: string;
  href: string;
  seoTitle: string;
  metaDescription: string;
  shareImage: ImageValue | null;
  noindex: boolean;
  publishedAt: string;
  doc: LandingDoc;
};

/** Landing pages visitors can open. */
export async function getLandingPages(): Promise<LandingPage[]> {
  "use cache";
  cacheLife("max");
  cacheTag(LANDING_TAG);
  return (await listLandingRows()).flatMap((r) => {
    const doc = storedLanding(r.published);
    if (!doc) return [];
    const { id, title, seoTitle, metaDescription, shareImage, noindex } = r;
    return [{ id, title, href: `/${r.slug}`, seoTitle, metaDescription, shareImage, noindex, publishedAt: (r.publishedAt ?? r.updatedAt).toISOString(), doc }];
  });
}

export function landingMetadata(page: Pick<LandingPage, "title" | "href" | "seoTitle" | "metaDescription" | "shareImage" | "noindex">): Metadata {
  return seoMetadata({ title: pageSearchTitle(page.seoTitle || page.title), description: page.metaDescription, path: page.href, shareImage: page.shareImage, noindex: page.noindex });
}
