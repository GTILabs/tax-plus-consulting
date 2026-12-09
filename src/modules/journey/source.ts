import type { Journey } from "./types";

/** Referrer hosts grouped under a familiar name (matched on the end of the host; first match wins). */
const KNOWN_SOURCES: [RegExp, string][] = [
  [/(^|\.)gemini\.google\.com$/, "Gemini"],
  [/(^|\.)google\.[a-z.]+$/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)yahoo\.com$/, "Yahoo"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "Facebook"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "X (Twitter)"],
  [/(^|\.)threads\.(net|com)$/, "Threads"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)youtube\.com$/, "YouTube"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "ChatGPT"],
  [/(^|\.)perplexity\.ai$/, "Perplexity"],
];

/** Short, readable answer to "where did this lead come from?" for admin tables and CSV. */
export function journeySource(journey: Journey | null | undefined): string {
  if (!journey) return "Tidak tercatat";
  const { utm, referrer } = journey;
  if (utm?.source) return [utm.source, utm.medium, utm.campaign].filter(Boolean).join(" / ");
  if (referrer) {
    const host = referrer.toLowerCase();
    const known = KNOWN_SOURCES.find(([re]) => re.test(host));
    return known ? known[1] : host.replace(/^www\./, "");
  }
  return "Langsung / tidak diketahui";
}
