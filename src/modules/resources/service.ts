import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { downloadRequests } from "@/lib/db/schema";
import { sendEmail } from "@/lib/email/send";
import { downloadLinkEmail, downloadNotification } from "@/lib/email/templates";
import { getSite } from "@/modules/content/data";
import { routes } from "@/modules/content/navigation";
import { siteUrl } from "@/modules/content/site";
import { getDeliverySettings, getResourceFile } from "./data";
import type { DownloadInput } from "./schema";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** The form takes any address, so requests per address are capped to keep it from being used to spam someone. */
const REQUESTS_PER_DAY = 8;
/** A direct download only has to survive the redirect that follows the form. */
const DIRECT_LINK_MINUTES = 15;

const expiryFmt = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" });

export type DownloadResult =
  | { ok: true; delivery: "email"; emailSent: boolean }
  | { ok: true; delivery: "direct"; url: string }
  | { ok: false; status: number; error: string };

/**
 * Stores the request in "Unduhan masuk", then either emails a private link that expires
 * after the hours set in the CMS or hands back a short-lived link to download right away.
 * The office notice is returned as a job for after().
 */
export async function requestDownload(input: DownloadInput): Promise<{ result: DownloadResult; notify?: () => Promise<unknown> }> {
  const resource = await getResourceFile(input.slug);
  if (!resource) return { result: { ok: false, status: 404, error: "File tidak ditemukan." } };
  const db = getDb();
  const [{ n }] = await db
    .select({ n: count() })
    .from(downloadRequests)
    .where(and(eq(downloadRequests.email, input.email), gt(downloadRequests.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))));
  if (n >= REQUESTS_PER_DAY) {
    return { result: { ok: false, status: 429, error: "Terlalu banyak permintaan untuk email ini hari ini. Coba lagi besok, atau hubungi kami lewat WhatsApp." } };
  }

  const { delivery, linkHours } = await getDeliverySettings();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + (delivery === "email" ? linkHours * 60 : DIRECT_LINK_MINUTES) * 60 * 1000);
  const [row] = await db
    .insert(downloadRequests)
    .values({
      resourceSlug: resource.slug,
      resourceTitle: resource.title,
      name: input.name,
      email: input.email,
      company: input.company,
      whatsapp: input.whatsapp,
      consentData: input.consentData,
      consentNews: input.consentNews,
      journey: input.journey,
      delivery,
      tokenHash: hash(token),
      expiresAt,
    })
    .returning({ id: downloadRequests.id });

  const url = `${siteUrl}${routes.resourceFile(resource.slug)}?t=${token}`;
  const site = await getSite();
  const notify = () =>
    site.contact.email
      ? sendEmail({
          to: site.contact.email,
          replyTo: input.email,
          ...downloadNotification({
            ...input,
            title: resource.title,
            delivery: delivery === "email" ? "Link dikirim ke email" : "Unduh langsung",
            adminUrl: `${siteUrl}/admin/downloads`,
            siteUrl,
          }),
        })
      : Promise.resolve(false);

  if (delivery === "direct") return { result: { ok: true, delivery, url }, notify };

  const sent = await sendEmail({
    to: input.email,
    replyTo: site.contact.email || undefined,
    ...downloadLinkEmail({
      name: input.name,
      title: resource.title,
      format: resource.format,
      downloadUrl: url,
      expiresLabel: `${expiryFmt.format(expiresAt)} WIB`,
      siteUrl,
      officeWhatsapp: site.contact.whatsappDisplay,
    }),
  });
  await db
    .update(downloadRequests)
    .set({ emailStatus: sent ? "sent" : process.env.RESEND_API_KEY ? "failed" : "skipped" })
    .where(eq(downloadRequests.id, row.id));
  return { result: { ok: true, delivery, emailSent: sent }, notify };
}

/**
 * The file behind /unduhan/[slug]/file: free for files marked "unduh langsung", otherwise
 * only with an unexpired token issued for that same file. Each use is counted.
 */
export async function authorizeDownload(slug: string, token: string | null) {
  const resource = await getResourceFile(slug);
  if (!resource) return { status: 404 as const };
  if (resource.direct) return { status: 200 as const, resource };
  if (!token) return { status: 403 as const, resource };
  const db = getDb();
  const [row] = await db
    .select({ id: downloadRequests.id, slug: downloadRequests.resourceSlug, expiresAt: downloadRequests.expiresAt })
    .from(downloadRequests)
    .where(eq(downloadRequests.tokenHash, hash(token)))
    .limit(1);
  if (!row || row.slug !== slug) return { status: 403 as const, resource };
  if (row.expiresAt < new Date()) return { status: 410 as const, resource };
  await db
    .update(downloadRequests)
    .set({ downloadCount: sql`${downloadRequests.downloadCount} + 1`, firstDownloadAt: sql`coalesce(${downloadRequests.firstDownloadAt}, now())` })
    .where(eq(downloadRequests.id, row.id));
  return { status: 200 as const, resource };
}

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
};

/** Streams the stored file (Vercel Blob or a path on this site) as an attachment named after the slug. */
export async function fileResponse(resource: { slug: string; file: { url: string; name: string } }) {
  const upstream = await fetch(new URL(resource.file.url, siteUrl), { cache: "no-store" });
  if (!upstream.ok || !upstream.body) return new Response("File tidak tersedia.", { status: 502 });
  const ext = (resource.file.name.split(".").pop() ?? "").toLowerCase();
  return new Response(upstream.body, {
    headers: {
      "Content-Type": MIME[ext] ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename="${resource.slug}.${ext}"`,
      ...(upstream.headers.get("content-length") && { "Content-Length": upstream.headers.get("content-length")! }),
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
