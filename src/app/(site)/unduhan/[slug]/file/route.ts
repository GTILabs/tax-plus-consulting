import { routes } from "@/modules/content/navigation";
import { redirectTarget } from "@/modules/pages/service";
import { authorizeDownload, fileResponse } from "@/modules/resources/service";

/**
 * The only way to the file itself: free for files marked "unduh langsung", otherwise with
 * the private link from the form. A missing, wrong or expired link goes back to the file's
 * page, where the form explains it and can be sent again.
 */
export async function GET(request: Request, ctx: RouteContext<"/unduhan/[slug]/file">) {
  const { slug } = await ctx.params;
  const token = new URL(request.url).searchParams.get("t");
  const auth = await authorizeDownload(slug, token);
  if (auth.status === 404) {
    // The file's page moved to another slug: links already emailed still lead to the file.
    const moved = await redirectTarget(routes.resource(slug));
    if (moved?.startsWith(routes.resource(""))) return Response.redirect(new URL(`${moved}/file${new URL(request.url).search}`, request.url), 308);
  }
  if (auth.status === 404) return new Response("File tidak ditemukan.", { status: 404 });
  if (auth.status !== 200) {
    const reason = auth.status === 410 ? "kedaluwarsa" : "tidak-valid";
    return Response.redirect(new URL(`${routes.resource(slug)}?link=${reason}#unduh`, request.url), 303);
  }
  return fileResponse(auth.resource);
}
