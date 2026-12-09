import { z } from "zod";
import { JOURNEY_MAX_PAGES, type Journey } from "./types";

const path = z
  .string()
  .max(300)
  .regex(/^\/[^?#\s]*$/);
const shortText = z.string().trim().max(120);

/** Server-side check of the journey a form sends (shape in ./types.ts). */
export const journeySchema: z.ZodType<Journey, unknown> = z.object({
  /** Host of the external page that brought them in, e.g. "www.google.com". */
  referrer: z
    .string()
    .max(200)
    .regex(/^[a-z0-9.-]+$/i)
    .optional(),
  utm: z.object({ source: shortText.optional(), medium: shortText.optional(), campaign: shortText.optional() }).optional(),
  landing: path,
  startedAt: z.iso.datetime(),
  pages: z
    .array(z.object({ path, at: z.iso.datetime() }))
    .max(JOURNEY_MAX_PAGES * 2)
    .transform((pages) => pages.slice(-JOURNEY_MAX_PAGES)),
});

/**
 * Optional on both forms: a malformed journey (old browser, edited storage) is dropped rather
 * than failing the visitor's request.
 */
export const optionalJourney = z.unknown().optional().transform((value) => {
  const parsed = journeySchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
});
