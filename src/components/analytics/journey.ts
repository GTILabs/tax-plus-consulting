import { JOURNEY_MAX_AGE_MS, JOURNEY_MAX_PAGES, type Journey } from "@/modules/journey/types";

/**
 * The visitor's own record of how they reached and moved through the site, kept in their
 * browser (localStorage, no cookie). It never leaves the device on its own: the consultation
 * and download forms send it with the request, as the forms and the privacy policy say.
 */
const KEY = "tp_journey";

function read(): Journey | undefined {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return undefined;
    // A light check only; the server validates the journey properly when a form sends it.
    const journey = JSON.parse(raw) as Journey;
    if (typeof journey?.landing !== "string" || !Array.isArray(journey.pages)) return undefined;
    const age = Date.now() - Date.parse(journey.startedAt);
    return age >= 0 && age <= JOURNEY_MAX_AGE_MS ? journey : undefined;
  } catch {
    return undefined; // storage blocked (private mode, settings) or unreadable
  }
}

function write(journey: Journey) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(journey));
  } catch {
    // storage full or blocked: the form simply goes without a journey
  }
}

/** Referrer host when the visit came from another site; our own host is an internal move, not a source. */
function externalReferrer() {
  try {
    const host = document.referrer ? new URL(document.referrer).hostname : "";
    return host && host !== window.location.hostname ? host : undefined;
  } catch {
    return undefined;
  }
}

function utmFromUrl(): Journey["utm"] {
  const q = new URLSearchParams(window.location.search);
  const pick = (k: string) => q.get(`utm_${k}`)?.trim().slice(0, 120) || undefined;
  const utm = { source: pick("source"), medium: pick("medium"), campaign: pick("campaign") };
  return utm.source || utm.medium || utm.campaign ? utm : undefined;
}

/** Adds the current page; a new journey starts on the first page, after 30 days, or when a campaign link brings them back. */
export function recordPage(path: string) {
  const now = new Date().toISOString();
  const utm = utmFromUrl();
  let journey = read();
  if (!journey || utm) {
    journey = { referrer: externalReferrer(), utm, landing: path, startedAt: now, pages: [] };
  }
  const last = journey.pages.at(-1);
  if (last?.path !== path) journey.pages = [...journey.pages, { path, at: now }].slice(-JOURNEY_MAX_PAGES);
  write(journey);
}

/** The journey to send with a form, if there is one. */
export function currentJourney() {
  return read();
}
