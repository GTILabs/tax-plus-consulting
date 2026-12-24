import "server-only";

import { z } from "zod";
import { blocksSchema, parseBlocks } from "@/modules/builder/doc";
import { blankDoc, landingWidgets, type LandingDoc } from "./registry";

const docSchema = z.object({
  blocks: blocksSchema(80),
  style: z.object({ header: z.boolean().default(true), footer: z.boolean().default(true), panels: z.boolean().default(true) }).default(blankDoc().style),
});

/** Checks and cleans a landing page; see parseBlocks for the error keys and `lenient`. */
export function parseLanding(input: unknown, lenient = false): { doc: LandingDoc; errors: Record<string, string> } | null {
  const parsed = docSchema.safeParse(input);
  if (!parsed.success) return null;
  const { blocks, errors } = parseBlocks(landingWidgets, parsed.data.blocks, lenient);
  return { doc: { blocks, style: parsed.data.style }, errors };
}
