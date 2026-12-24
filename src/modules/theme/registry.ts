import type { Field, Option } from "@/modules/cms/fields";
import { pageDefs, pageKeys } from "@/modules/pages/registry";

/*
 * Theme Builder: what a header, footer and article template can contain. Every widget is a
 * list of field definitions (like the CMS collections), which gives its settings form and its
 * validation. No server imports: the editor uses this file in the browser.
 */

export type PartKey = "header" | "footer" | "post";

export type Block = { id: string; type: string; props: Record<string, unknown> };
/** Where a template applies; `value` is a page key, category name or article slug. */
export type Condition = { type: ConditionType; value: string };
export type ConditionType = "all" | "page" | "services" | "resources" | "articles" | "category" | "article";
export type TemplateDoc = {
  blocks: Block[];
  style: Record<string, unknown>;
  include: Condition[];
  exclude: Condition[];
  /** Article templates only; empty = the built-in rule. */
  seo: { titlePattern: string; descriptionPattern: string };
};

export type WidgetDef = {
  type: string;
  label: string;
  fields: readonly Field[];
  /** Can't be removed: the page is meaningless without it. */
  required?: boolean;
  /** At most one per template. */
  single?: boolean;
};

/* ---------- Links ---------- */

const linkOptions: Option[] = [
  ...pageKeys.map((k) => ({ value: `page:${k}`, label: pageDefs[k].title })),
  { value: "resources#formulir", label: "Unduhan: bagian Formulir" },
  { value: "resources#kertas-kerja", label: "Unduhan: bagian Kertas Kerja" },
  { value: "whatsapp", label: "Chat WhatsApp kantor" },
  { value: "url", label: "Alamat lain (isi di bawah)" },
];
const target = { type: "select", name: "target", label: "Menuju ke", options: linkOptions } as const;
const url = { type: "url", name: "url", label: "Alamat lain", placeholder: "/artikel/… atau https://…", hint: "Hanya dipakai bila pilihan di atas \"Alamat lain\"." } as const;
const linkFields = [
  { type: "text", name: "label", label: "Teks", max: 60, hint: "Kosong = judul halaman dari menu Page." },
  target,
  url,
] as const satisfies Field[];

const html: WidgetDef = {
  type: "html",
  label: "HTML & CSS sendiri",
  fields: [
    { type: "textarea", name: "html", label: "HTML", rows: 8, max: 50000, hint: "Script tidak dijalankan. Iframe hanya dari YouTube, Vimeo, dan Google Maps." },
    { type: "textarea", name: "css", label: "CSS", rows: 8, max: 50000, hint: "Hanya berlaku di dalam widget ini, jadi tidak mengubah bagian lain." },
  ],
};
const social: WidgetDef = { type: "social", label: "Ikon sosial", single: true, fields: [] };

/* ---------- Parts ---------- */

export type PartDef = {
  key: PartKey;
  label: string;
  description: string;
  /** Where the built-in template is used. */
  scope: string;
  widgets: readonly WidgetDef[];
  style: readonly Field[];
  conditions: readonly ConditionType[];
  defaults: () => Pick<TemplateDoc, "blocks" | "style">;
};

const block = (id: string, type: string, props: Record<string, unknown> = {}): Block => ({ id, type, props });
const page = (key: string, label = "", more: Record<string, unknown> = {}) => ({ label, target: `page:${key}`, url: "", ...more });

export const parts: Record<PartKey, PartDef> = {
  header: {
    key: "header",
    label: "Header",
    description: "Bagian paling atas website: logo, menu, dan tombol konsultasi.",
    scope: "Seluruh website",
    conditions: ["all", "page", "services", "articles", "category", "article", "resources"],
    style: [
      { type: "select", name: "background", label: "Warna latar", options: [{ value: "light", label: "Putih" }, { value: "navy", label: "Biru tua" }] },
      { type: "boolean", name: "sticky", label: "Tetap terlihat saat halaman digulir" },
    ],
    widgets: [
      { type: "logo", label: "Logo", single: true, fields: [{ type: "number", name: "height", label: "Tinggi logo (px)", min: 24, max: 60 }] },
      {
        type: "menu",
        label: "Menu",
        single: true,
        fields: [
          {
            type: "objects",
            name: "items",
            label: "Isi menu",
            itemLabel: "menu",
            titleField: "label",
            titleFallback: "target",
            fields: [
              ...linkFields,
              {
                type: "select",
                name: "dropdown",
                label: "Submenu",
                options: [
                  { value: "", label: "Tidak ada" },
                  { value: "services", label: "Semua layanan" },
                  { value: "resources", label: "FAQ dan unduhan" },
                ],
              },
            ],
          },
        ],
      },
      { type: "button", label: "Tombol", fields: [{ type: "text", name: "label", label: "Teks tombol", required: true, max: 40 }, target, url] },
      { type: "text", label: "Teks", fields: [{ type: "text", name: "text", label: "Teks", max: 120 }] },
      social,
      html,
    ],
    defaults: () => ({
      style: { background: "light", sticky: true },
      blocks: [
        block("logo", "logo", { height: 38 }),
        block("menu", "menu", {
          items: [
            page("home", "", { dropdown: "" }),
            page("services", "", { dropdown: "services" }),
            page("about", "", { dropdown: "" }),
            page("articles", "", { dropdown: "" }),
            page("resources", "FAQ & Unduhan", { dropdown: "resources" }),
            page("career", "", { dropdown: "" }),
            page("contact", "", { dropdown: "" }),
          ],
        }),
        block("button", "button", { label: "Konsultasi gratis", target: "whatsapp", url: "" }),
      ],
    }),
  },
  footer: {
    key: "footer",
    label: "Footer",
    description: "Bagian paling bawah website: kontak, tautan, dan nomor izin.",
    scope: "Seluruh website",
    conditions: ["all", "page", "services", "articles", "category", "article", "resources"],
    style: [
      { type: "select", name: "background", label: "Warna latar", options: [{ value: "light", label: "Terang" }, { value: "navy", label: "Biru tua" }] },
      { type: "text", name: "copyright", label: "Teks hak cipta", max: 120, hint: "Tahun ditambahkan otomatis di depannya." },
      { type: "boolean", name: "licenses", label: "Tampilkan nomor izin di baris paling bawah" },
    ],
    widgets: [
      {
        type: "brand",
        label: "Logo dan tagline",
        single: true,
        fields: [
          { type: "text", name: "text", label: "Kalimat di bawah logo", max: 160 },
          { type: "boolean", name: "tagline", label: "Tampilkan tagline", hint: "Teksnya diatur di Pengaturan → Umum & kontak." },
          { type: "boolean", name: "members", label: "Tampilkan logo keanggotaan (Member of)" },
        ],
      },
      { type: "services", label: "Daftar layanan", single: true, fields: [{ type: "text", name: "title", label: "Judul kolom", max: 40 }] },
      {
        type: "links",
        label: "Kolom tautan",
        fields: [
          { type: "text", name: "title", label: "Judul kolom", max: 40 },
          { type: "objects", name: "items", label: "Tautan", itemLabel: "tautan", titleField: "label", titleFallback: "target", fields: linkFields },
        ],
      },
      {
        type: "contact",
        label: "Kontak",
        single: true,
        fields: [
          { type: "text", name: "title", label: "Judul kolom", max: 40, hint: "Alamat, nomor, dan jam kerja diatur di Pengaturan → Umum & kontak." },
          { type: "boolean", name: "social", label: "Tampilkan ikon media sosial" },
        ],
      },
      { type: "text", label: "Teks", fields: [{ type: "text", name: "title", label: "Judul kolom", max: 40 }, { type: "richtext", name: "text", label: "Isi" }] },
      social,
      html,
    ],
    defaults: () => ({
      style: { background: "light", copyright: "TaxPlus Consulting", licenses: true },
      blocks: [
        block("brand", "brand", { text: "Kantor konsultan pajak di Bandung.", tagline: true, members: true }),
        block("services", "services", { title: "Layanan" }),
        block("downloads", "links", {
          title: "FAQ & Unduhan",
          items: [
            page("faq"),
            page("forms"),
            { label: "Formulir", target: "resources#formulir", url: "" },
            { label: "Kertas Kerja", target: "resources#kertas-kerja", url: "" },
          ],
        }),
        block("company", "links", { title: "Perusahaan", items: [page("about"), page("career"), page("articles"), page("contact")] }),
        block("contact", "contact", { title: "Kontak", social: true }),
      ],
    }),
  },
  post: {
    key: "post",
    label: "Single Post",
    description: "Tampilan halaman tiap artikel.",
    scope: "Semua artikel",
    conditions: ["articles", "category", "article"],
    style: [
      {
        type: "select",
        name: "width",
        label: "Lebar isi artikel",
        options: [
          { value: "normal", label: "Normal (760 px)" },
          { value: "narrow", label: "Sempit (640 px)" },
          { value: "wide", label: "Lebar (920 px)" },
        ],
      },
      { type: "select", name: "align", label: "Perataan judul", options: [{ value: "left", label: "Kiri" }, { value: "center", label: "Tengah" }] },
      {
        type: "select",
        name: "head",
        label: "Latar bagian judul",
        options: [
          { value: "soft", label: "Abu muda" },
          { value: "white", label: "Putih" },
          { value: "navy", label: "Biru tua" },
        ],
      },
    ],
    widgets: [
      { type: "breadcrumb", label: "Breadcrumb", single: true, fields: [] },
      { type: "category", label: "Kategori", single: true, fields: [] },
      { type: "title", label: "Judul", single: true, required: true, fields: [] },
      { type: "excerpt", label: "Ringkasan", single: true, fields: [] },
      {
        type: "byline",
        label: "Penulis dan tanggal",
        single: true,
        fields: [
          { type: "boolean", name: "author", label: "Tampilkan penulis" },
          { type: "boolean", name: "date", label: "Tampilkan tanggal" },
          { type: "boolean", name: "reading", label: "Tampilkan lama baca" },
        ],
      },
      { type: "cover", label: "Gambar sampul", single: true, fields: [] },
      { type: "body", label: "Isi artikel", single: true, required: true, fields: [] },
      { type: "legal", label: "Dasar hukum", single: true, fields: [] },
      { type: "note", label: "Catatan penutup", single: true, fields: [{ type: "textarea", name: "text", label: "Teks", rows: 3, max: 500 }] },
      { type: "downloads", label: "Unduhan terkait", single: true, fields: [{ type: "text", name: "title", label: "Judul", max: 80 }] },
      {
        type: "cta",
        label: "Ajakan konsultasi",
        fields: [
          { type: "text", name: "title", label: "Judul", max: 80 },
          { type: "text", name: "text", label: "Keterangan", max: 160 },
          { type: "text", name: "button", label: "Teks tombol WhatsApp", required: true, max: 40 },
        ],
      },
      {
        type: "related",
        label: "Artikel terkait",
        single: true,
        fields: [
          { type: "text", name: "title", label: "Judul", max: 80 },
          { type: "text", name: "sub", label: "Keterangan", max: 160 },
          { type: "number", name: "count", label: "Jumlah artikel", min: 1, max: 9 },
        ],
      },
      { type: "toc", label: "Daftar isi", single: true, fields: [{ type: "text", name: "title", label: "Judul", max: 60 }] },
      { type: "share", label: "Tombol bagikan", single: true, fields: [{ type: "text", name: "title", label: "Judul", max: 60 }] },
      { type: "author", label: "Profil penulis", single: true, fields: [] },
      { type: "text", label: "Teks", fields: [{ type: "richtext", name: "text", label: "Isi" }] },
      html,
    ],
    defaults: () => ({
      style: { width: "normal", align: "left", head: "soft" },
      blocks: [
        block("breadcrumb", "breadcrumb"),
        block("category", "category"),
        block("title", "title"),
        block("excerpt", "excerpt"),
        block("byline", "byline", { author: true, date: true, reading: true }),
        block("cover", "cover"),
        block("body", "body"),
        block("legal", "legal"),
        block("note", "note", {
          text: "Artikel ini bersifat informasi umum dan bukan pendapat hukum atas kasus tertentu. Ketentuan dapat berubah; hubungi kami untuk menilai situasi Anda.",
        }),
        block("downloads", "downloads", { title: "Unduhan terkait artikel ini" }),
        block("cta", "cta", { title: "Punya kasus serupa?", text: "Konsultasi awal 15 menit tanpa biaya.", button: "Tanya lewat WhatsApp" }),
        block("related", "related", { title: "Artikel terkait", sub: "Bacaan lanjutan dari tim kami.", count: 3 }),
      ],
    }),
  },
};

/** Settings a freshly added widget starts with, where empty fields would look broken. */
export const widgetStart: Partial<Record<PartKey, Record<string, Record<string, unknown>>>> = {
  header: { logo: { height: 38 }, button: { label: "Hubungi kami", target: "whatsapp" }, text: { text: "Teks baru" } },
  footer: {
    brand: { text: "Kantor konsultan pajak di Bandung.", tagline: true, members: true },
    services: { title: "Layanan" },
    links: { title: "Tautan" },
    contact: { title: "Kontak", social: true },
    text: { title: "Judul" },
  },
  post: {
    byline: { author: true, date: true, reading: true },
    note: { text: "Artikel ini bersifat informasi umum dan bukan pendapat hukum atas kasus tertentu." },
    downloads: { title: "Unduhan terkait artikel ini" },
    cta: { title: "Punya kasus serupa?", text: "Konsultasi awal 15 menit tanpa biaya.", button: "Tanya lewat WhatsApp" },
    related: { title: "Artikel terkait", sub: "Bacaan lanjutan dari tim kami.", count: 3 },
    toc: { title: "Daftar isi" },
    share: { title: "Bagikan artikel ini" },
  },
};

export const partKeys = Object.keys(parts) as PartKey[];
export const isPartKey = (key: unknown): key is PartKey => typeof key === "string" && Object.hasOwn(parts, key);
export const widgetOf = (part: PartKey, type: string) => parts[part].widgets.find((w) => w.type === type);

/** The built-in template of each part has a fixed id and applies wherever no other template does. */
export const defaultId = (part: PartKey) => `${part}-default`;
export const isDefaultId = (id: string) => partKeys.some((p) => defaultId(p) === id);

export function defaultDoc(part: PartKey): TemplateDoc {
  return { ...parts[part].defaults(), include: [], exclude: [], seo: { titlePattern: "", descriptionPattern: "" } };
}

export const CONDITION_LABEL: Record<ConditionType, string> = {
  all: "Seluruh website",
  page: "Halaman tertentu",
  services: "Semua halaman layanan",
  resources: "Semua halaman unduhan",
  articles: "Semua artikel",
  category: "Artikel per kategori",
  article: "Artikel tertentu",
};
/** Conditions that need a page, category or article picked. */
export const needsValue = (type: ConditionType) => type === "page" || type === "category" || type === "article";
