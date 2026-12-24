/*
 * Yoast-style checks for the article editor. They run in the browser on every change
 * and only advise: an article can be published whatever they say (only the keyword
 * itself is required, see requiredToPublish). Uses DOMParser, so client-side only.
 */
import { articleSearchDescription, articleSearchTitle } from "@/modules/content/seo";

export type Status = "good" | "ok" | "bad";
export const STATUS_LABEL: Record<Status, string> = {
  good: "Baik",
  ok: "Perlu perbaikan",
  bad: "Perlu perhatian",
};

export type Check = {
  id: string;
  group: "seo" | "read";
  status: Status;
  text: string;
  images?: string[];
  links?: { title: string; href: string }[];
};

export type Heading = { level: number; text: string };
export type DocInfo = {
  words: number;
  text: string;
  paragraphs: string[];
  headings: Heading[];
  links: string[];
  images: { src: string; alt: string | null; decorative: boolean }[];
};

export type OtherArticle = {
  slug: string;
  title: string;
  focusKeyword: string;
};

export type SeoInput = {
  title: string;
  seoTitle: string;
  slug: string;
  excerpt: string;
  metaDescription: string;
  focusKeyword: string;
  relatedKeywords: string[];
  body: string;
  hasCover: boolean;
  /** Alternative text typed for the cover; empty falls back to the title. */
  coverAlt?: string;
  others: OtherArticle[];
  siteHost: string;
};

/** Lowercase, no accents, punctuation and hyphens as spaces: "PPh-21 (TER)" → "pph 21 ter". */
export function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function countPhrase(haystack: string, phrase: string) {
  const h = ` ${normalize(haystack)} `;
  const p = ` ${normalize(phrase)} `;
  if (p.trim() === "") return 0;
  let n = 0;
  for (let i = h.indexOf(p); i !== -1; i = h.indexOf(p, i + p.length - 1)) n++;
  return n;
}
const has = (haystack: string, phrase: string) => countPhrase(haystack, phrase) > 0;

export const wordCount = (text: string) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** Reading time at 200 words a minute, at least one minute. */
export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 200));

export function readDoc(html: string): DocInfo {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const body = doc.body;
  const blockText = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();
  const text = Array.from(body.querySelectorAll("p,li,h1,h2,h3,h4,h5,h6,blockquote,td,th,figcaption"))
    .filter((el) => !el.querySelector("p,li"))
    .map(blockText)
    .join(" ");
  return {
    text,
    words: wordCount(text),
    paragraphs: Array.from(body.querySelectorAll("p")).map(blockText).filter(Boolean),
    headings: Array.from(body.querySelectorAll("h1,h2,h3,h4,h5,h6")).map((h) => ({ level: Number(h.tagName[1]), text: blockText(h) })),
    links: Array.from(body.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") ?? ""),
    images: Array.from(body.querySelectorAll("img")).map((img) => ({
      src: img.getAttribute("src") ?? "",
      alt: img.getAttribute("alt"),
      decorative: img.getAttribute("role") === "presentation",
    })),
  };
}

/** Heading structure problems, shown in the editor outline and in the SEO panel. */
export function outlineIssues(doc: Pick<DocInfo, "headings" | "words">) {
  const issues: string[] = [];
  if (doc.headings.some((h) => h.level === 1)) issues.push("Judul artikel sudah menjadi H1 halaman. Pakai H2 untuk bagian utama di isi artikel.");
  let prev = 1;
  for (const h of doc.headings) {
    if (h.level > prev + 1) {
      issues.push(`Heading melompat dari H${prev} ke H${h.level} ("${h.text.slice(0, 40)}"). Pakai H${prev + 1}.`);
      break;
    }
    prev = h.level;
  }
  if (doc.headings.some((h) => !h.text)) issues.push("Ada heading kosong.");
  if (doc.words > 300 && doc.headings.length === 0) issues.push("Artikel panjang tanpa subjudul. Bagi dengan H2 agar mudah dipindai.");
  return issues;
}

const isInternal = (href: string, host: string) => href.startsWith("/") || href.startsWith("#") || (host !== "" && href.includes(host));

type Add = (id: string, group: Check["group"], status: Status, text: string, extra?: Partial<Check>) => void;

/** Keyword in the SEO title, slug and meta description. */
function addKeywordPlacement(add: Add, { keyword: kw, title, slug, description }: { keyword: string; title: string; slug: string | null; description: string }) {
  if (normalize(title).startsWith(normalize(kw))) add("kw-title", "seo", "good", "Keyword ada di awal judul SEO.");
  else if (has(title, kw)) add("kw-title", "seo", "good", "Keyword ada di judul SEO. Lebih baik lagi bila di awal judul.");
  else add("kw-title", "seo", "bad", "Keyword belum ada di judul SEO.");

  if (slug !== null) {
    const slugWords = new Set(normalize(slug).split(" "));
    if (
      normalize(kw)
        .split(" ")
        .every((w) => slugWords.has(w))
    )
      add("kw-slug", "seo", "good", "Keyword ada di slug.");
    else add("kw-slug", "seo", "ok", `Slug belum memuat keyword. Bila wajar, pakai misalnya "${normalize(kw).replace(/ /g, "-")}".`);
  }

  if (!description) add("kw-meta", "seo", "bad", "Meta description dan Ringkasan masih kosong.");
  else if (has(description, kw)) add("kw-meta", "seo", "good", "Keyword ada di meta description.");
  else add("kw-meta", "seo", "bad", "Keyword belum ada di meta description.");
}

/** Lengths Google shows in full. */
function addLengths(add: Add, { title, description, slug, source }: { title: string; description: string; slug: string; source: string }) {
  if (title.length < 30) add("title-len", "seo", "ok", `Judul SEO ${title.length} karakter. Terlalu pendek; manfaatkan hingga ±60 karakter.`);
  else if (title.length > 60) add("title-len", "seo", "ok", `Judul SEO ${title.length} karakter. Google biasanya memotong setelah ±60 karakter.`);
  else add("title-len", "seo", "good", `Panjang judul SEO pas (${title.length} karakter).`);

  const dl = description.length;
  if (dl === 0) add("meta-len", "seo", "bad", "Meta description kosong.");
  else if (dl < 120) add("meta-len", "seo", "ok", `${source} ${dl} karakter. Terlalu pendek; idealnya 140–160.`);
  else if (dl > 160) add("meta-len", "seo", "ok", `${source} ${dl} karakter. Akan terpotong di Google; idealnya 140–160.`);
  else add("meta-len", "seo", dl >= 140 ? "good" : "ok", `${source} ${dl} karakter${dl >= 140 ? ". Pas." : "; idealnya 140–160."}`);

  if (slug.length > 75) add("slug-len", "seo", "ok", `Slug ${slug.length} karakter. Persingkat agar alamatnya mudah dibaca.`);
}

export type KeywordUse = { name: string; href: string; focusKeyword: string };

/** Checks for a page of the site (menu "Page"), whose texts are not edited here. `title` is the full Google title. */
export function analyzePage(input: { title: string; metaDescription: string; focusKeyword: string; slug: string; slugLocked: boolean; others: KeywordUse[] }): Check[] {
  const checks: Check[] = [];
  const add: Add = (id, group, status, text, extra) => checks.push({ id, group, status, text, ...extra });
  const kw = input.focusKeyword.trim();
  const description = input.metaDescription.trim();
  if (!kw) add("kw", "seo", "bad", "Keyword target belum diisi. Pemeriksaan keyword baru berjalan setelah diisi.");
  else {
    addKeywordPlacement(add, { keyword: kw, title: input.title, slug: input.slugLocked ? null : input.slug, description });
    const reused = input.others.filter((o) => o.focusKeyword && normalize(o.focusKeyword) === normalize(kw));
    if (reused.length)
      add("kw-reuse", "seo", "ok", "Keyword ini sudah dipakai halaman lain, sehingga keduanya bersaing di Google. Pilih keyword lain.", {
        links: reused.map((o) => ({ title: o.name, href: o.href })),
      });
    else add("kw-reuse", "seo", "good", "Keyword belum dipakai halaman atau artikel lain.");
  }
  addLengths(add, { title: input.title, description, slug: input.slug, source: "Meta deskripsi" });
  return checks;
}

export function analyze(input: SeoInput): Check[] {
  const doc = readDoc(input.body);
  const checks: Check[] = [];
  const add = (id: string, group: Check["group"], status: Status, text: string, extra?: Partial<Check>) => checks.push({ id, group, status, text, ...extra });
  const kw = input.focusKeyword.trim();
  const title = articleSearchTitle(input);
  const description = articleSearchDescription(input);

  /* ---------- Keyword ---------- */
  if (!kw) {
    add("kw", "seo", "bad", "Keyword target belum diisi. Wajib diisi sebelum terbit, dan pemeriksaan keyword baru berjalan setelah diisi.");
  } else {
    addKeywordPlacement(add, { keyword: kw, title: input.seoTitle || input.title, slug: input.slug, description });
    const kwWords = normalize(kw).split(" ");

    const intro = doc.paragraphs[0] ?? "";
    if (has(intro, kw)) add("kw-intro", "seo", "good", "Keyword ada di paragraf pembuka.");
    else add("kw-intro", "seo", "ok", "Keyword belum ada di paragraf pembuka. Sebutkan di 1–2 kalimat pertama.");

    const n = countPhrase(doc.text, kw);
    const density = doc.words ? (n * kwWords.length * 100) / doc.words : 0;
    if (n === 0) add("kw-density", "seo", "bad", "Keyword belum muncul di isi artikel.");
    else if (density > 3 && n >= 3)
      add("kw-density", "seo", "bad", `Keyword muncul ${n} kali (${density.toFixed(1)}%). Terlalu sering; kurangi dan pakai variasi kata.`);
    else if (density < 0.5 && doc.words > 300)
      add("kw-density", "seo", "ok", `Keyword baru muncul ${n} kali (${density.toFixed(1)}%). Sebutkan beberapa kali lagi secara wajar.`);
    else add("kw-density", "seo", "good", `Keyword muncul ${n} kali (${density.toFixed(1)}%). Wajar.`);

    const subs = doc.headings.filter((h) => h.level === 2 || h.level === 3);
    const withKw = subs.filter((h) => has(h.text, kw)).length;
    if (subs.length === 0) add("kw-sub", "seo", "ok", "Belum ada subjudul H2/H3.");
    else if (withKw === 0) add("kw-sub", "seo", "ok", "Keyword (atau variasinya) belum ada di subjudul mana pun. Pakai di satu-dua subjudul bila relevan.");
    else if (subs.length > 1 && withKw / subs.length > 0.75)
      add("kw-sub", "seo", "ok", `Keyword ada di ${withKw} dari ${subs.length} subjudul. Terlalu banyak; variasikan.`);
    else add("kw-sub", "seo", "good", `Keyword ada di ${withKw} dari ${subs.length} subjudul.`);

    const reused = input.others.filter((o) => o.focusKeyword && normalize(o.focusKeyword) === normalize(kw));
    if (reused.length) {
      add(
        "kw-reuse",
        "seo",
        "ok",
        "Keyword ini sudah dipakai artikel lain, sehingga keduanya bersaing di Google. Pilih keyword lain atau gabungkan artikelnya.",
        {
          links: reused.map((o) => ({
            title: o.title,
            href: `/artikel/${o.slug}`,
          })),
        },
      );
    }

    const related = input.relatedKeywords.map((k) => k.trim()).filter(Boolean);
    if (related.length) {
      const missing = related.filter((k) => !has(doc.text, k));
      if (missing.length === 0) add("kw-related", "seo", "good", "Semua keyword pendukung muncul di isi artikel.");
      else add("kw-related", "seo", "ok", `Keyword pendukung belum muncul di isi: ${missing.join(", ")}.`);
    }
  }

  /* ---------- Search appearance ---------- */
  addLengths(add, { title, description, slug: input.slug, source: input.metaDescription.trim() ? "Meta description" : "Ringkasan (meta description kosong)" });

  /* ---------- Content ---------- */
  if (doc.words < 150) add("length", "seo", "bad", `Isi artikel ${doc.words} kata. Terlalu tipis; tulis minimal 300 kata.`);
  else if (doc.words < 300) add("length", "seo", "ok", `Isi artikel ${doc.words} kata. Disarankan minimal 300 kata.`);
  else add("length", "seo", "good", `Isi artikel ${doc.words} kata.`);

  const internal = doc.links.filter((h) => isInternal(h, input.siteHost));
  const external = doc.links.filter((h) => /^https?:/.test(h) && !isInternal(h, input.siteHost));
  if (internal.length) add("links-int", "seo", "good", `Ada ${internal.length} tautan internal.`);
  else {
    const words = kw
      ? normalize(kw)
          .split(" ")
          .filter((w) => w.length > 2)
      : [];
    const ideas = input.others.filter((o) => words.some((w) => normalize(`${o.title} ${o.focusKeyword}`).split(" ").includes(w))).slice(0, 3);
    add("links-int", "seo", "ok", "Belum ada tautan internal. Tautkan ke artikel atau layanan terkait.", {
      links: ideas.map((o) => ({
        title: o.title,
        href: `/artikel/${o.slug}`,
      })),
    });
  }
  if (external.length) add("links-ext", "seo", "good", `Ada ${external.length} tautan ke sumber luar.`);
  else add("links-ext", "seo", "ok", "Belum ada tautan ke sumber luar. Bila perlu, rujuk sumber resmi seperti pajak.go.id atau JDIH.");

  const informative = doc.images.filter((i) => !i.decorative);
  const noAlt = informative.filter((i) => !i.alt?.trim());
  if (noAlt.length) {
    add("img-alt", "seo", "ok", `${noAlt.length} dari ${doc.images.length} gambar belum memiliki alternative text. Klik gambarnya di editor untuk mengisi.`, {
      images: noAlt.map((i) => i.src),
    });
  } else if (doc.images.length) add("img-alt", "seo", "good", `Semua ${doc.images.length} gambar sudah memiliki alternative text atau ditandai dekoratif.`);
  if (!input.hasCover) add("cover", "seo", "ok", "Gambar sampul belum diisi. Sampul tampil di kartu artikel dan saat tautan dibagikan.");
  else if (!input.coverAlt?.trim())
    add("cover", "seo", "ok", "Gambar sampul belum punya alternative text, jadi memakai judul artikel. Jelaskan isi sampulnya agar lebih deskriptif.");
  else add("cover", "seo", "good", "Gambar sampul sudah memiliki alternative text.");

  const issues = outlineIssues(doc);
  if (issues.length) issues.forEach((t, i) => add(`outline-${i}`, "seo", "ok", t));
  else if (doc.headings.length) add("outline", "seo", "good", "Struktur heading rapi.");

  /* ---------- Readability ---------- */
  const sentences = doc.paragraphs.flatMap((p) => p.split(/(?<=[.!?])\s+/)).filter((s) => wordCount(s) > 0);
  const long = sentences.filter((s) => wordCount(s) > 25).length;
  if (sentences.length) {
    const share = (long * 100) / sentences.length;
    if (share > 25) add("read-sentence", "read", "ok", `${Math.round(share)}% kalimat lebih dari 25 kata. Pecah kalimat panjang (maksimal 25%).`);
    else add("read-sentence", "read", "good", "Panjang kalimat nyaman dibaca.");
  }
  const longParas = doc.paragraphs.filter((p) => wordCount(p) > 150).length;
  if (longParas) add("read-para", "read", "ok", `${longParas} paragraf lebih dari 150 kata. Pecah menjadi paragraf yang lebih pendek.`);
  else if (doc.paragraphs.length) add("read-para", "read", "good", "Panjang paragraf nyaman dibaca.");

  return checks;
}

export function overall(checks: Check[]): Status {
  if (checks.some((c) => c.status === "bad")) return "bad";
  if (checks.some((c) => c.status === "ok")) return "ok";
  return "good";
}
