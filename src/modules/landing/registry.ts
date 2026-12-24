import { html, linkOptions, url, type Block, type WidgetDef } from "@/modules/builder/widgets";
import type { Field } from "@/modules/cms/fields";


/* Landing pages made in the drag and drop editor. No server imports: the editor uses this in the browser. */

export type LandingDoc = { blocks: Block[]; style: { header: boolean; footer: boolean; panels: boolean } };

export const styleFields: Field[] = [
  { type: "boolean", name: "header", label: "Tampilkan header situs", hint: "Matikan bila pengunjung sebaiknya fokus ke satu ajakan saja." },
  { type: "boolean", name: "footer", label: "Tampilkan footer situs" },
  { type: "boolean", name: "panels", label: "Tampilkan tiga panel foto di atas footer" },
];

/* ---------- Shared settings ---------- */

const visibility: Field = {
  type: "select",
  name: "show",
  label: "Tampil di perangkat",
  options: [
    { value: "", label: "Semua perangkat" },
    { value: "desktop", label: "Desktop dan tablet saja" },
    { value: "mobile", label: "Ponsel saja" },
  ],
};
const background: Field = {
  type: "select",
  name: "background",
  label: "Warna latar",
  options: [
    { value: "", label: "Putih" },
    { value: "soft", label: "Abu muda" },
    { value: "dark", label: "Biru tua" },
    { value: "gold", label: "Kuning" },
  ],
};
const spacing: Field = {
  type: "select",
  name: "space",
  label: "Jarak atas dan bawah",
  options: [
    { value: "", label: "Normal" },
    { value: "small", label: "Rapat" },
    { value: "large", label: "Lega" },
    { value: "none", label: "Tanpa jarak" },
  ],
};
const align: Field = { type: "select", name: "align", label: "Perataan", options: [{ value: "left", label: "Kiri" }, { value: "center", label: "Tengah" }] };
const linkTarget = {
  type: "select",
  name: "target",
  label: "Menuju ke",
  options: [{ value: "whatsapp", label: "Chat WhatsApp kantor" }, { value: "consult", label: "Formulir konsultasi di halaman ini" }, ...linkOptions.filter((o) => o.value !== "whatsapp")],
} as const;
const waMessage: Field = { type: "text", name: "message", label: "Pesan pembuka WhatsApp", max: 200, hint: "Dipakai bila tombol menuju WhatsApp. Kosong = pesan bawaan." };
const heading = (label = "Judul"): Field[] => [
  { type: "text", name: "title", label, max: 90 },
  { type: "text", name: "sub", label: "Kalimat pendukung", max: 200 },
];
/** For sections that bring their own title. */
const ownHeading: Field[] = [
  { type: "text", name: "title", label: "Judul", max: 90, hint: "Kosong = judul bawaan bagian ini." },
  { type: "text", name: "sub", label: "Kalimat pendukung", max: 200, hint: "Kosong = kalimat bawaan." },
];

const BASIC = "Dasar";
const TAXPLUS = "Bagian TaxPlus";
const ADVANCED = "Lanjutan";

const base: WidgetDef[] = [
  {
    type: "text",
    label: "Judul & teks",
    group: BASIC,
    fields: [{ type: "text", name: "title", label: "Judul", max: 120 }, { type: "richtext", name: "text", label: "Isi" }, align, background, spacing],
    start: { title: "Judul bagian", text: "<p>Tulis isi bagian ini.</p>", align: "left" },
  },
  {
    type: "image",
    label: "Gambar",
    group: BASIC,
    fields: [
      { type: "image", name: "image", label: "Gambar", alt: true },
      { type: "text", name: "caption", label: "Keterangan di bawah gambar", max: 200 },
      { type: "select", name: "width", label: "Lebar", options: [{ value: "", label: "Selebar isi" }, { value: "small", label: "Sedang" }, { value: "full", label: "Selebar layar" }] },
      { type: "url", name: "link", label: "Tautan saat diklik", placeholder: "/kontak atau https://…" },
      background,
      spacing,
    ],
  },
  {
    type: "imagetext",
    label: "Gambar + teks",
    group: BASIC,
    fields: [
      { type: "image", name: "image", label: "Gambar", alt: true },
      { type: "select", name: "side", label: "Posisi gambar", options: [{ value: "left", label: "Kiri" }, { value: "right", label: "Kanan" }] },
      { type: "text", name: "title", label: "Judul", max: 120 },
      { type: "richtext", name: "text", label: "Isi" },
      { type: "text", name: "label", label: "Teks tombol", max: 60, hint: "Kosong = tanpa tombol." },
      linkTarget,
      url,
      waMessage,
      background,
      spacing,
    ],
    start: { side: "left", title: "Judul bagian", text: "<p>Tulis isi bagian ini.</p>", target: "whatsapp" },
  },
  {
    type: "buttons",
    label: "Tombol",
    group: BASIC,
    fields: [
      {
        type: "objects",
        name: "items",
        label: "Tombol",
        itemLabel: "tombol",
        titleField: "label",
        fields: [
          { type: "text", name: "label", label: "Teks tombol", required: true, max: 60 },
          linkTarget,
          url,
          waMessage,
          { type: "select", name: "look", label: "Gaya", options: [{ value: "gold", label: "Kuning" }, { value: "navy", label: "Biru tua" }, { value: "line", label: "Garis tepi" }] },
        ],
      },
      align,
      background,
      spacing,
    ],
    start: { align: "center", space: "small", items: [{ label: "Konsultasi gratis", target: "whatsapp", url: "", message: "", look: "gold" }] },
  },
  {
    type: "columns",
    label: "Kolom",
    group: BASIC,
    fields: [
      ...heading(),
      { type: "select", name: "count", label: "Jumlah kolom di desktop", options: [{ value: "3", label: "3 kolom" }, { value: "2", label: "2 kolom" }, { value: "4", label: "4 kolom" }] },
      { type: "select", name: "look", label: "Gaya kolom", options: [{ value: "card", label: "Kartu" }, { value: "plain", label: "Polos" }] },
      {
        type: "objects",
        name: "items",
        label: "Isi kolom",
        itemLabel: "kolom",
        titleField: "title",
        fields: [
          { type: "image", name: "image", label: "Gambar", alt: true },
          { type: "text", name: "title", label: "Judul", max: 90 },
          { type: "richtext", name: "text", label: "Isi" },
          { type: "text", name: "label", label: "Teks tautan", max: 60, hint: "Kosong = tanpa tautan." },
          linkTarget,
          url,
        ],
      },
      background,
      spacing,
    ],
    start: {
      count: "3",
      look: "card",
      items: ["Kolom pertama", "Kolom kedua", "Kolom ketiga"].map((title) => ({ image: null, title, text: "<p>Tulis isi kolom ini.</p>", label: "", target: "whatsapp", url: "" })),
    },
  },
  {
    type: "video",
    label: "Video YouTube",
    group: BASIC,
    fields: [...heading(), { type: "url", name: "video", label: "Alamat video YouTube", placeholder: "https://www.youtube.com/watch?v=…" }, background, spacing],
  },
  {
    type: "divider",
    label: "Jarak & garis",
    group: BASIC,
    fields: [{ type: "number", name: "height", label: "Tinggi (px)", min: 0, max: 300 }, { type: "boolean", name: "line", label: "Tampilkan garis" }],
    start: { height: 48, line: false },
  },
  {
    type: "hero",
    label: "Hero",
    group: TAXPLUS,
    single: true,
    fields: [
      { type: "text", name: "kicker", label: "Teks kecil di atas judul", max: 60 },
      { type: "text", name: "title", label: "Judul besar (H1), baris pertama", required: true, max: 80 },
      { type: "text", name: "mark", label: "Judul besar, baris kedua (kuning)", max: 80 },
      { type: "textarea", name: "sub", label: "Kalimat pendukung", rows: 3, max: 300 },
      { type: "image", name: "photo", label: "Foto latar", hint: "Kosong = latar biru bergerak." },
      { type: "text", name: "label", label: "Teks tombol kuning", max: 60, hint: "Kosong = tanpa tombol." },
      linkTarget,
      url,
      waMessage,
      { type: "text", name: "label2", label: "Teks tombol kedua", max: 60, hint: "Kosong = tanpa tombol kedua. Tombol ini menuju halaman Kontak." },
    ],
    start: { kicker: "TaxPlus Consulting", title: "Judul landing page", mark: "Anda di sini.", sub: "Satu kalimat yang menjelaskan apa yang pengunjung dapatkan.", label: "Konsultasi awal gratis · 15 menit", target: "whatsapp", label2: "Hubungi kami" },
  },
  { type: "stats", label: "Angka TaxPlus", group: TAXPLUS, single: true, fields: [] },
  {
    type: "services",
    label: "Layanan",
    group: TAXPLUS,
    single: true,
    fields: [...heading(), { type: "select", name: "look", label: "Tampilan", options: [{ value: "boxes", label: "Kotak besar" }, { value: "rows", label: "Daftar dengan cakupan" }] }],
    start: { title: "Layanan kami", sub: "Lima layanan untuk seluruh siklus pajak perusahaan." },
  },
  { type: "why", label: "Mengapa TaxPlus?", group: TAXPLUS, single: true, fields: [] },
  { type: "flow", label: "Cara kerja", group: TAXPLUS, single: true, fields: [waMessage] },
  { type: "sectors", label: "Sektor usaha", group: TAXPLUS, single: true, fields: ownHeading },
  { type: "team", label: "Tim", group: TAXPLUS, single: true, fields: [{ type: "boolean", name: "full", label: "Tampilkan semua anggota tim", hint: "Mati = pimpinan dan partner saja." }] },
  { type: "clients", label: "Logo klien", group: TAXPLUS, single: true, fields: [] },
  { type: "reviews", label: "Ulasan Google", group: TAXPLUS, single: true, fields: ownHeading },
  {
    type: "faq",
    label: "FAQ",
    group: TAXPLUS,
    fields: [
      ...heading(),
      { type: "select", name: "source", label: "Pertanyaan", options: [{ value: "own", label: "Tulis sendiri" }, { value: "home", label: "Sama dengan beranda" }] },
      {
        type: "objects",
        name: "items",
        label: "Pertanyaan sendiri",
        itemLabel: "pertanyaan",
        titleField: "question",
        hint: "Hanya dipakai bila pilihan di atas \"Tulis sendiri\".",
        fields: [
          { type: "text", name: "question", label: "Pertanyaan", required: true, max: 200 },
          { type: "textarea", name: "answer", label: "Jawaban", required: true, rows: 4, max: 2000, hint: "**teks** menjadi tebal." },
        ],
      },
      background,
    ],
    start: { title: "Pertanyaan yang sering diajukan", source: "home" },
  },
  {
    type: "articles",
    label: "Artikel",
    group: TAXPLUS,
    fields: [...heading(), { type: "text", name: "category", label: "Kategori", max: 60, hint: "Nama kategori artikel, misalnya PPh. Kosong = semua kategori." }, { type: "number", name: "count", label: "Jumlah artikel", min: 1, max: 9 }, background],
    start: { title: "Artikel terbaru", sub: "Aturan pajak terbaru, dijelaskan singkat.", count: 3, background: "soft" },
  },
  { type: "consult", label: "Formulir konsultasi", group: TAXPLUS, single: true, fields: ownHeading },
  {
    type: "cta",
    label: "Pita ajakan WhatsApp",
    group: TAXPLUS,
    fields: [{ type: "text", name: "title", label: "Judul", required: true, max: 120 }, waMessage],
    start: { title: "Diskusikan kebutuhan pajak perusahaan Anda" },
  },
  { type: "members", label: "Keanggotaan (Member of)", group: TAXPLUS, single: true, fields: [] },
  { type: "location", label: "Lokasi kantor", group: TAXPLUS, single: true, fields: ownHeading },
  { type: "instagram", label: "Instagram", group: TAXPLUS, single: true, fields: ownHeading },
  { type: "downloads", label: "Unduh profil", group: TAXPLUS, single: true, fields: ownHeading },
  { type: "social", label: "Media sosial", group: TAXPLUS, single: true, fields: ownHeading },
  {
    ...html,
    group: ADVANCED,
    fields: [
      ...html.fields,
      { type: "select", name: "width", label: "Lebar", options: [{ value: "", label: "Selebar isi" }, { value: "full", label: "Selebar layar" }], hint: "Pilih selebar layar untuk membuat satu halaman penuh dengan kode sendiri." },
    ],
    start: {
      html: '<div class="kotak">\n  <b>Judul</b>\n  <p>Tulis HTML Anda di sini.</p>\n</div>',
      css: ".kotak {\n  padding: 24px;\n  border: 2px dashed #0D2354;\n  border-radius: 12px;\n}\n@media (max-width: 640px) {\n  .kotak { padding: 16px; }\n}",
    },
  },
];

/** Every widget can be limited to some devices. */
export const landingWidgets: readonly WidgetDef[] = base.map((w) => ({ ...w, fields: [...w.fields, visibility] }));

const style = { header: true, footer: true, panels: true };
export const blankDoc = (): LandingDoc => ({ blocks: [], style });

/** A finished-looking service landing page to edit. */
export function starterDoc(): LandingDoc {
  const block = (type: string, props: Record<string, unknown> = {}): Block => ({ id: type, type, props: { ...landingWidgets.find((w) => w.type === type)!.start, ...props } });
  return {
    style: { ...style, panels: false },
    blocks: [
      block("hero"),
      block("stats"),
      block("columns", { title: "Yang Anda dapatkan", sub: "Tuliskan tiga manfaat utama.", background: "" }),
      block("flow"),
      block("reviews"),
      block("faq"),
      block("consult"),
    ],
  };
}

/** "Pendampingan SP2DK!" → "pendampingan-sp2dk" */
export const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");


/* ---------- Title and SEO ---------- */

export const landingFields: Field[] = [
  { type: "text", name: "title", label: "Judul halaman", required: true, max: 60, hint: "Nama halaman di daftar Page dan breadcrumb." },
  { type: "text", name: "focusKeyword", label: "Keyword target", max: 80, hint: "Kata yang diketik orang di Google. Dipakai untuk pemeriksaan di bawah, tidak ditampilkan di situs." },
  { type: "text", name: "seoTitle", label: "SEO title (judul di Google)", max: 90, hint: "Kosong = judul halaman." },
  { type: "text", name: "slug", label: "Slug (alamat halaman)", required: true, max: 80 },
  { type: "textarea", name: "metaDescription", label: "Meta deskripsi", rows: 3, max: 320 },
  { type: "image", name: "shareImage", label: "Gambar saat dibagikan", hint: "Tampil saat tautan dikirim lewat WhatsApp atau media sosial. Ideal 1200 × 630. Kosong = gambar bawaan situs." },
  { type: "boolean", name: "noindex", label: "Sembunyikan halaman ini dari Google", hint: "Halaman tetap bisa dibuka lewat tautan, tetapi hilang dari hasil pencarian dan sitemap. Cocok untuk halaman khusus iklan." },
];

/** Admin and Theme Builder key of a landing page. */
export const landingKey = (id: string) => `landing-${id}`;
export const landingIdOf = (key: string) => (key.startsWith("landing-") ? key.slice(8) : null);
