import type { Field } from "@/modules/cms/fields";

/*
 * The site's own pages and what they say until a super admin edits them (menu "Page").
 * No server imports: the admin form and the public client components use the types.
 */

export type PageKey = "home" | "services" | "about" | "articles" | "faq" | "resources" | "forms" | "career" | "contact" | "privacy";

export type PageDef = {
  /** First address; "" is the homepage. */
  slug: string;
  /** Why the address can't be changed; missing = it can. */
  locked?: string;
  /** Name in the menu, footer and breadcrumb. */
  title: string;
  /** Big title in the hero: first line, then the yellow line. Missing = the page has its own hero. */
  heading?: [string, string];
  seoTitle: string;
  /** {whatsapp} becomes the office number from the settings. */
  metaDescription: string;
};

const parentOf = (children: string) => `Alamat ini juga menjadi awal alamat ${children}, jadi belum bisa diubah.`;

export const pageDefs: Record<PageKey, PageDef> = {
  home: {
    slug: "",
    locked: "Beranda selalu berada di alamat utama situs.",
    title: "Beranda",
    // Title and description of the homepage live in Pengaturan → Umum (also the site-wide fallback).
    seoTitle: "",
    metaDescription: "",
  },
  services: {
    slug: "layanan",
    locked: parentOf("setiap halaman layanan"),
    title: "Layanan",
    heading: ["Ada urusan pajak?", "Mulai dari sini."],
    seoTitle: "Layanan Konsultan Pajak",
    metaDescription:
      "Lima layanan TaxPlus Consulting: Tax Compliance, Tax Accounting, Tax Management, Tax Audit, dan Tax Litigation. Pilih layanannya, atau ceritakan masalahnya.",
  },
  about: {
    slug: "tentang-kami",
    title: "Tentang Kami",
    heading: ["Your Trusted", "Tax Partner."],
    seoTitle: "Tentang Kami",
    metaDescription:
      "TaxPlus Consulting, kantor konsultan pajak di Bandung yang dipimpin konsultan berizin dan advokat: profil, tim, legalitas, dan keanggotaan.",
  },
  articles: {
    slug: "artikel",
    locked: parentOf("setiap artikel"),
    title: "Artikel",
    heading: ["Aturan pajak,", "dijelaskan singkat."],
    seoTitle: "Artikel Pajak",
    metaDescription:
      "Ringkasan regulasi pajak terbaru, panduan Coretax, dan pelajaran dari kasus pemeriksaan dan sengketa pajak dari tim TaxPlus Consulting.",
  },
  faq: {
    slug: "faq",
    title: "FAQ",
    heading: ["Pertanyaan pajak", "yang sering diajukan."],
    seoTitle: "FAQ Pajak",
    metaDescription:
      "Jawaban atas pertanyaan yang sering diajukan seputar kepatuhan, pembukuan, pemeriksaan, dan sengketa pajak: NPWP, SPT, PPh, PPN, sanksi, banding, dan perencanaan pajak.",
  },
  resources: {
    slug: "unduhan",
    locked: parentOf("setiap file unduhan"),
    title: "Formulir & Kertas Kerja",
    heading: ["Formulir & kertas kerja", "siap pakai."],
    seoTitle: "Formulir & Kertas Kerja Pajak",
    metaDescription: "Unduh contoh formulir dan kertas kerja pajak dari TaxPlus Consulting. Gratis, cukup isi nama dan email.",
  },
  forms: {
    slug: "formulir-pajak",
    title: "Formulir Pajak",
    heading: ["Formulir pajak yang", "paling sering dicari."],
    seoTitle: "Formulir Pajak",
    metaDescription: "Unduh formulir pajak: pendaftaran NPWP orang pribadi dan badan, SPT Tahunan 1770, 1770 S, 1771, serta bukti potong PPh 21 (1721 A1).",
  },
  career: {
    slug: "karier",
    title: "Karier",
    heading: ["Tumbuh bersama", "TaxPlus."],
    seoTitle: "Karier",
    metaDescription:
      "Tumbuh bersama TaxPlus Consulting. Lowongan Sales Marketing dan Program Magang Pajak & Akuntansi di Bandung, belajar langsung dari praktisi berizin.",
  },
  contact: {
    slug: "kontak",
    title: "Kontak",
    heading: ["Mari bicarakan", "pajak Anda."],
    seoTitle: "Kontak",
    metaDescription:
      "Hubungi TaxPlus Consulting di Bojongsoang, Kabupaten Bandung. Konsultasi awal 15 menit tanpa biaya lewat WhatsApp {whatsapp} atau datang ke kantor.",
  },
  privacy: {
    slug: "kebijakan-privasi",
    title: "Kebijakan Privasi",
    heading: ["Data Anda,", "kami jaga."],
    seoTitle: "Kebijakan Privasi",
    metaDescription: "Cara TaxPlus Consulting mengumpulkan, memakai, dan melindungi data yang Anda kirim melalui situs ini.",
  },
};

export const pageKeys = Object.keys(pageDefs) as PageKey[];
/** Pages rendered by src/app/(site)/[...path], at whatever slug they have now. */
export const movablePages = pageKeys.filter((k) => !pageDefs[k].locked);

export const isPageKey = (key: string): key is PageKey => Object.hasOwn(pageDefs, key);

/** Where each page is and what it is called right now; passed to client components as a prop. */
export type PageLinks = Record<PageKey, { href: string; title: string }>;

/** Lowercase words joined by single hyphens. */
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** First path segments that belong to the app or to files under /public. */
export const RESERVED_SLUGS = ["admin", "api", "artikel", "layanan", "unduhan", "formulir", "images", "video", "theme-preview", "page-preview"];

/* ---------- Admin form ---------- */

const seoFields = {
  focusKeyword: {
    type: "text",
    name: "focusKeyword",
    label: "Keyword target",
    max: 80,
    hint: "Kata yang diketik orang di Google. Dipakai untuk pemeriksaan di bawah, tidak ditampilkan di situs.",
  },
  seoTitle: { type: "text", name: "seoTitle", label: "SEO title (judul di Google)", required: true, max: 90 },
  slug: { type: "text", name: "slug", label: "Slug (alamat halaman)", required: true, max: 80 },
  metaDescription: { type: "textarea", name: "metaDescription", label: "Meta deskripsi", required: true, rows: 3, max: 320 },
  shareImage: { type: "image", name: "shareImage", label: "Gambar saat dibagikan", hint: "Tampil saat tautan dikirim lewat WhatsApp atau media sosial. Ideal 1200 × 630. Kosong = gambar bawaan situs." },
  noindex: { type: "boolean", name: "noindex", label: "Sembunyikan halaman ini dari Google", hint: "Halaman tetap bisa dibuka lewat tautan, tetapi hilang dari hasil pencarian dan sitemap." },
} as const satisfies Record<string, Field>;

export function fieldsFor(key: PageKey): Field[] {
  const def = pageDefs[key];
  return [
    { type: "text", name: "title", label: "Judul halaman", required: true, max: 40, hint: "Nama halaman di menu, footer, dan breadcrumb." },
    ...(def.heading
      ? ([
          { type: "text", name: "heading", label: "Judul besar di halaman (H1), baris pertama", required: true, max: 60 },
          { type: "text", name: "headingMark", label: "Judul besar, baris kedua (kuning)", max: 60 },
        ] satisfies Field[])
      : []),
    seoFields.focusKeyword,
    seoFields.seoTitle,
    ...(def.locked ? [] : [seoFields.slug]),
    seoFields.metaDescription,
    seoFields.shareImage,
    // Hiding the homepage would take the whole business off Google by accident.
    ...(key === "home" ? [] : [seoFields.noindex]),
  ];
}

/** Service pages keep their data in the "services" collection; the page title and texts are edited there. */
export const serviceFields: Field[] = [
  seoFields.focusKeyword,
  { ...seoFields.seoTitle, required: false, max: 45, hint: "Maksimal 45 karakter; nama TaxPlus ditambahkan otomatis. Kosong = nama dan subjudul layanan." },
  seoFields.slug,
  seoFields.metaDescription,
  seoFields.shareImage,
  seoFields.noindex,
];
