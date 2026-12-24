import type { Metadata } from "next";
import { AboutPage } from "@/components/pages/AboutPage";
import { CareerPage } from "@/components/pages/CareerPage";
import { ContactPage } from "@/components/pages/ContactPage";
import { FaqPage } from "@/components/pages/FaqPage";
import { PrivacyPage } from "@/components/pages/PrivacyPage";
import { TaxFormsPage } from "@/components/pages/TaxFormsPage";
import { LandingView } from "@/components/landing/LandingView";
import { getLandingPages, landingMetadata } from "@/modules/landing/service";
import { movablePages, type PageKey } from "@/modules/pages/registry";
import { getPages, pageMetadata, redirectOr404 } from "@/modules/pages/service";

/*
 * Every address without a route of its own: pages at the slug a super admin gave them
 * (menu "Page"), landing pages, then the redirects, then 404.
 */

/** The first visit to an address waits for its page, so redirects and 404s are sent with their real status. */
export const ensureStatic = "navigation";

const views: Partial<Record<PageKey, () => Promise<React.ReactNode>>> = {
  about: AboutPage,
  career: CareerPage,
  contact: ContactPage,
  faq: FaqPage,
  forms: TaxFormsPage,
  privacy: PrivacyPage,
};

type Props = PageProps<"/[...path]">;

/** The requested path, decoded. */
async function pathOf(params: Props["params"]) {
  const joined = `/${(await params).path.join("/")}`;
  try {
    return decodeURIComponent(joined);
  } catch {
    return joined;
  }
}

async function findPage(path: string) {
  const pages = await getPages();
  return movablePages.find((key) => pages[key].href === path);
}

const findLanding = async (path: string) => (await getLandingPages()).find((l) => l.href === path);

export async function generateStaticParams() {
  const [pages, landings] = await Promise.all([getPages(), getLandingPages()]);
  return [...movablePages.map((key) => pages[key].slug), ...landings.map((l) => l.href.slice(1))].map((slug) => ({ path: [slug] }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = await pathOf(params);
  const key = await findPage(path);
  if (key) return pageMetadata(key);
  const landing = await findLanding(path);
  return landing ? landingMetadata(landing) : {};
}

export default async function SitePage({ params }: Props) {
  const path = await pathOf(params);
  const key = await findPage(path);
  const View = key && views[key];
  if (View) return <View />;
  const landing = await findLanding(path);
  if (landing) return <LandingView title={landing.title} doc={landing.doc} />;
  return redirectOr404(path);
}
