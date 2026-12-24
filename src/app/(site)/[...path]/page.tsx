import type { Metadata } from "next";
import { AboutPage } from "@/components/pages/AboutPage";
import { CareerPage } from "@/components/pages/CareerPage";
import { ContactPage } from "@/components/pages/ContactPage";
import { FaqPage } from "@/components/pages/FaqPage";
import { PrivacyPage } from "@/components/pages/PrivacyPage";
import { TaxFormsPage } from "@/components/pages/TaxFormsPage";
import { movablePages, type PageKey } from "@/modules/pages/registry";
import { getPages, pageMetadata, redirectOr404 } from "@/modules/pages/service";

/*
 * Every address without a route of its own: pages at the slug a super admin gave them
 * (menu "Page"), then the redirects, then 404.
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

export async function generateStaticParams() {
  const pages = await getPages();
  return movablePages.map((key) => ({ path: [pages[key].slug] }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const key = await findPage(await pathOf(params));
  return key ? pageMetadata(key) : {};
}

export default async function SitePage({ params }: Props) {
  const path = await pathOf(params);
  const key = await findPage(path);
  const View = key && views[key];
  if (!View) return redirectOr404(path);
  return <View />;
}
