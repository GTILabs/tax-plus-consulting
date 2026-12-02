/* No "server-only" import: scripts/seed-cms.ts runs the same sanitizer outside Next. */
import sanitizeHtml from "sanitize-html";
import type { Field } from "./fields";

const BLOCKS = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "blockquote"];
const ALIGN = { "text-align": [/^(left|right|center|justify)$/] };

/* What the article stylesheet knows how to render (see .ar-body in site.css). */
const options: sanitizeHtml.IOptions = {
  allowedTags: [
    ...BLOCKS,
    "b",
    "strong",
    "i",
    "em",
    "u",
    "s",
    "a",
    "br",
    "ul",
    "ol",
    "div",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "hr",
    "figure",
    "figcaption",
    "img",
  ],
  allowedAttributes: {
    ...Object.fromEntries(BLOCKS.map((t) => [t, ["style"]])),
    a: ["href", "target", "rel"],
    div: ["class"],
    table: ["class"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
    // An image without alt is "not described yet"; alt="" + role="presentation" marks a decorative one.
    img: ["src", "alt", "width", "height", "role"],
    // Size (share of the text column) and position chosen in the editor's image panel.
    figure: ["style", "class"],
  },
  allowedStyles: { ...Object.fromEntries(BLOCKS.map((t) => [t, ALIGN])), figure: { width: [/^(?:[2-9]\d|100)%$/] } },
  allowedClasses: { div: ["ar-box"], table: ["ar-tbl"], figure: ["img-left", "img-right"] },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["https"] },
  transformTags: {
    // External links open in a new tab; internal ones stay as plain links.
    a: (tagName, attribs) => {
      const href = attribs.href ?? "";
      const attrs: sanitizeHtml.Attributes = /^https?:/.test(href) ? { href, target: "_blank", rel: "noopener noreferrer" } : { href };
      return { tagName, attribs: attrs };
    },
    img: (tagName, attribs) => {
      const attrs: sanitizeHtml.Attributes = { src: attribs.src ?? "" };
      if (/^\d+$/.test(attribs.width ?? "")) attrs.width = attribs.width;
      if (/^\d+$/.test(attribs.height ?? "")) attrs.height = attribs.height;
      if (attribs.role === "presentation") Object.assign(attrs, { alt: "", role: "presentation" });
      else if (attribs.alt?.trim()) attrs.alt = attribs.alt.trim();
      return { tagName, attribs: attrs };
    },
  },
  exclusiveFilter: (frame) =>
    (["p", "h1", "h2", "h3", "h4", "h5", "h6", "li"].includes(frame.tag) && !frame.text.trim() && !frame.mediaChildren.length) ||
    (frame.tag === "img" && !frame.attribs.src),
};

export function sanitizeRichText(html: string) {
  return sanitizeHtml(html, options).trim();
}

/** Sanitizes every rich text value in the data, including inside object lists. */
export function sanitizeData(fields: readonly Field[], data: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...data };
  for (const f of fields) {
    if (f.type === "richtext" && typeof out[f.name] === "string") out[f.name] = sanitizeRichText(out[f.name] as string);
    if (f.type === "objects" && Array.isArray(out[f.name])) {
      out[f.name] = (out[f.name] as Record<string, unknown>[]).map((item) => sanitizeData(f.fields, item));
    }
  }
  return out;
}
