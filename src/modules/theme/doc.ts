import "server-only";

import { z } from "zod";
import { blocksSchema, parseBlocks } from "@/modules/builder/doc";
import { schemaFor } from "@/modules/cms/fields";
import { CONDITION_LABEL, needsValue, parts, type ConditionType, type PartKey, type TemplateDoc } from "./registry";

/* Validation of templates: once when saved (with messages for the editor) and again when read. */

const conditionSchema = z.object({ type: z.enum(Object.keys(CONDITION_LABEL) as [ConditionType, ...ConditionType[]]), value: z.string().max(200).default("") });
const docSchema = z.object({
  blocks: blocksSchema(60),
  style: z.record(z.string(), z.unknown()).default({}),
  include: z.array(conditionSchema).max(50).default([]),
  exclude: z.array(conditionSchema).max(50).default([]),
  seo: z.object({ titlePattern: z.string().trim().max(200).default(""), descriptionPattern: z.string().trim().max(400).default("") }).default({ titlePattern: "", descriptionPattern: "" }),
});

/**
 * Checks and cleans a template. Errors are keyed "blocks.<block id>.<field>" or "style.<field>".
 * With `lenient` (reading what is stored) a widget that no longer validates is dropped instead.
 */
export function parseDoc(part: PartKey, input: unknown, lenient = false): { doc: TemplateDoc; errors: Record<string, string> } | null {
  const parsed = docSchema.safeParse(input);
  if (!parsed.success) return null;
  const def = parts[part];
  const { blocks, errors } = parseBlocks(def.widgets, parsed.data.blocks, lenient);
  const style = schemaFor(def.style).safeParse(parsed.data.style);
  if (!style.success && !lenient) for (const i of style.error.issues) errors[`style.${i.path.join(".")}`] ??= i.message;
  const conditions = (list: TemplateDoc["include"]) => list.filter((c) => def.conditions.includes(c.type) && (!needsValue(c.type) || c.value));
  return {
    doc: {
      blocks,
      style: style.success ? (style.data as Record<string, unknown>) : def.defaults().style,
      include: conditions(parsed.data.include),
      exclude: conditions(parsed.data.exclude),
      seo: parsed.data.seo,
    },
    errors,
  };
}
