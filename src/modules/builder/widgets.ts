import type { Field, Option } from "@/modules/cms/fields";
import { pageDefs, pageKeys } from "@/modules/pages/registry";

/*
 * What the Theme Builder and the landing page editor share: a document is a list of blocks, and
 * every widget is a list of field definitions (like the CMS collections), which gives its
 * settings form and its validation. No server imports: the editors use this file in the browser.
 */

export type Block = { id: string; type: string; props: Record<string, unknown> };

export type WidgetDef = {
  type: string;
  label: string;
  fields: readonly Field[];
  /** Can't be removed: the page is meaningless without it. */
  required?: boolean;
  /** At most one per template or page. */
  single?: boolean;
  /** Heading above it in the list of widgets. */
  group?: string;
  /** Settings it starts with when added, where empty fields would look broken. */
  start?: Record<string, unknown>;
};

/* ---------- Links ---------- */

export const linkOptions: Option[] = [
  ...pageKeys.map((k) => ({ value: `page:${k}`, label: pageDefs[k].title })),
  { value: "resources#formulir", label: "Unduhan: bagian Formulir" },
  { value: "resources#kertas-kerja", label: "Unduhan: bagian Kertas Kerja" },
  { value: "whatsapp", label: "Chat WhatsApp kantor" },
  { value: "url", label: "Alamat lain (isi di bawah)" },
];
export const target = { type: "select", name: "target", label: "Menuju ke", options: linkOptions } as const;
export const url = { type: "url", name: "url", label: "Alamat lain", placeholder: "/artikel/… atau https://…", hint: "Hanya dipakai bila pilihan di atas \"Alamat lain\"." } as const;
export const linkFields = [
  { type: "text", name: "label", label: "Teks", max: 60, hint: "Kosong = judul halaman dari menu Page." },
  target,
  url,
] as const satisfies Field[];

export const html: WidgetDef = {
  type: "html",
  label: "HTML & CSS sendiri",
  fields: [
    { type: "textarea", name: "html", label: "HTML", rows: 8, max: 50000, hint: "Script tidak dijalankan. Iframe hanya dari YouTube, Vimeo, dan Google Maps." },
    { type: "textarea", name: "css", label: "CSS", rows: 8, max: 50000, hint: "Hanya berlaku di dalam widget ini, jadi tidak mengubah bagian lain." },
  ],
};
