import "server-only";

import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { schemaFor } from "@/modules/cms/fields";
import { sanitizeData } from "@/modules/cms/sanitize";
import type { Block, WidgetDef } from "./widgets";

/* Validation of blocks: once when saved (with messages for the editor) and again when read. */

export const blocksSchema = (max: number) =>
  z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/), type: z.string(), props: z.record(z.string(), z.unknown()).default({}) })).max(max);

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
function cssError(css: string): string | null {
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
 * Checks and cleans blocks. Errors are keyed "blocks.<block id>.<field>". With `lenient` (reading
 * what is stored) a widget that no longer validates is dropped instead.
 */
export function parseBlocks(widgets: readonly WidgetDef[], input: Block[], lenient: boolean): { blocks: Block[]; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const seen = new Set<string>();
  const blocks: Block[] = [];
  for (const b of input) {
    const widget = widgets.find((w) => w.type === b.type);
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
  // Saved without them only by hand-crafting a request; put them back.
  for (const w of widgets) if (w.required && !blocks.some((b) => b.type === w.type)) blocks.push({ id: w.type, type: w.type, props: {} });
  return { blocks, errors };
}
