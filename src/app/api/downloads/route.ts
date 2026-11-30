import { after } from "next/server";
import { z } from "zod";
import { downloadSchema } from "@/modules/resources/schema";
import { requestDownload } from "@/modules/resources/service";

/** Download form on /unduhan/[slug]. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = downloadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Validation failed", fieldErrors: z.flattenError(parsed.error).fieldErrors }, { status: 422 });
  }
  try {
    const { result, notify } = await requestDownload(parsed.data);
    if (notify) after(notify);
    if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
    return Response.json({ data: result }, { status: 201 });
  } catch (error) {
    console.error("Failed to handle download request", error);
    return Response.json({ error: "Maaf, permintaan belum bisa diproses. Coba lagi sebentar lagi." }, { status: 500 });
  }
}
