import { legacyRedirects } from "../../../legacy-redirects";

/** "/Artikel/Judul%20Lama/" or a full address on this site → "/Artikel/Judul Lama"; null when it isn't a path. */
export function normalizePath(input: string, siteUrl: string): string | null {
  let value = input.trim();
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      const bare = (host: string) => host.replace(/^www\./, "");
      if (bare(url.host) !== bare(new URL(siteUrl).host)) return null;
      value = url.pathname + url.search + url.hash;
    } catch {
      return null;
    }
  }
  if (!value.startsWith("/")) value = `/${value}`;
  if (value.startsWith("//") || /[?#\\]|[\u0000-\u001f]/.test(value)) return null;
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }
  return value.replace(/\/+$/, "") || "/";
}

/** Redirects in the code run before any page, so their old addresses can't be reused. */
export const isLegacySource = (path: string) => legacyRedirects.some((r) => decodeURIComponent(r.source) === path);
