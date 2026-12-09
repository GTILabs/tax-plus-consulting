/** Shared with the browser tracker, so this file stays free of zod. */

/** Most pages kept per visitor; older ones drop off the front. */
export const JOURNEY_MAX_PAGES = 30;
/** A journey older than this starts over, so an old visit doesn't pose as the source of a new one. */
export const JOURNEY_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Where a visitor came from and which pages they opened before sending a form. Recorded in
 * their own browser (src/components/analytics/journey.ts) and only sent along with a form.
 */
export type Journey = {
  /** Host of the external page that brought them in, e.g. "www.google.com". */
  referrer?: string;
  utm?: { source?: string; medium?: string; campaign?: string };
  landing: string;
  startedAt: string;
  pages: { path: string; at: string }[];
};
