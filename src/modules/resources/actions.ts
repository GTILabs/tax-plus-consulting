"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { getDb } from "@/lib/db";
import { downloadRequests } from "@/lib/db/schema";
import { requireAdmin } from "@/modules/admin/session";

/** Removes every download request of one person (by email), for deletion requests under the privacy policy. */
export async function deleteDownloadPerson(formData: FormData) {
  await requireAdmin("consultations");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return;
  await getDb().delete(downloadRequests).where(eq(downloadRequests.email, email));
  refresh();
}
