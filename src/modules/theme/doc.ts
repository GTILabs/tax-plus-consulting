import "server-only";

import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { schemaFor } from "@/modules/cms/fields";
import { sanitizeData } from "@/modules/cms/sanitize";
import { CONDITION_LABEL, needsValue, parts, widgetOf, type Block, type ConditionType, type PartKey, type TemplateDoc } from "./registry";

/* Validation of templates: once when saved (with messages for the editor) and again when read. */

const conditionSchema = z.object({ type: z.enum(Object.keys(CONDITION_LABEL) as [ConditionType, ...ConditionType[]]), value: z.string().max(200).default("") });
const docSchema = z.object({
  blocks: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/), type: z.string(), props: z.record(z.string(), z.unknown()).default({}) })).max(60),
  style: z.record(z.string(), z.unknown()).default({}),
  include: z.array(conditionSchema).max(50).default([]),
  exclude: z.array(conditionSchema).max(50).default([]),
  seo: z.object({ titlePattern: z.string().trim().max(200).default(""), descriptionPattern: z.string().trim().max(400).default("") }).default({ titlePattern: "", descriptionPattern: "" }),
});

const ALLOWED_ATTRIBUTES = ["class", "id", "style", "title", "role", "aria-*", "data-*", "href", "target", "rel", "src", "srcset", "sizes", "alt", "width", "height", "loading", "poster", "controls", "autoplay", "muted", "loop", "playsinline", "allow", "allowfullscreen", "colspan", "rowspan", "datetime", "type"];

/** HTML typed by a super admin: any layout, but nothing that runs code. */
function sanitizeCustomHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "picture", "source", "video", "iframe", "button", "del", "ins"],
    allowedAttributes: { "*": ALLOWED_ATTRIBUTES },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com", "www.google.com"],
  }).trim();
}

/** The CSS is wrapped in the widget's own selector, so an unbalanced brace would let it leak out. */
export function cssError(css: string): string | null {
  if (css.includes("<")) return "CSS tidak boleh memuat tanda <.";
  if (/@import/i.test(css)) return "@import tidak didukung.";
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, "");
  if (/["']|\/\*/.test(bare)) return "Ada tanda kutip atau komentar yang belum ditutup.";
  let depth = 0;
  for (const c of bare) {
    if (c === "{") depth++;
    if (c === "}" && --depth < 0) break;
  }
  return depth === 0 ? null : "Kurung kurawal { } belum berpasangan.";
}

/**
 * Checks and cleans a template. Errors are keyed "blocks.<block id>.<field>" or "style.<field>".
 * With `lenient` (reading what is stored) a widget that no longer validates is dropped instead.
 */
export function parseDoc(part: PartKey, input: unknown, lenient = false): { doc: TemplateDoc; errors: Record<string, string> } | null {
  const parsed = docSchema.safeParse(input);
  if (!parsed.success) return null;
  const errors: Record<string, string> = {};
  const def = parts[part];
  const seen = new Set<string>();
  const blocks: Block[] = [];
  for (const b of parsed.data.blocks) {
    const widget = widgetOf(part, b.type);
    if (!widget || seen.has(b.id) || (widget.single && blocks.some((x) => x.type === b.type))) continue;
    const props = schemaFor(widget.fields).safeParse(b.props);
    const broken = props.success && b.type === "html" ? cssError(String(b.props.css ?? "")) : null;
    if (!props.success || broken) {
      if (!lenient) {
        if (broken) errors[`blocks.${b.id}.css`] = broken;
        else if (!props.success) for (const i of props.error.issues) errors[`blocks.${b.id}.${i.path.join(".")}`] ??= i.message;
      }
      if (!lenient || !widget.required) continue;
    }
    seen.add(b.id);
    const clean = props.success ? sanitizeData(widget.fields, props.data as Record<string, unknown>) : {};
    if (b.type === "html") clean.html = sanitizeCustomHtml(String(clean.html ?? ""));
    blocks.push({ id: b.id, type: b.type, props: clean });
  }
  // A template can be saved without them only by hand-crafting a request; put them back.
  for (const w of def.widgets) if (w.required && !blocks.some((b) => b.type === w.type)) blocks.push({ id: w.type, type: w.type, props: {} });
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
