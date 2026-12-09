import { z } from "zod";
import { optionalJourney } from "@/modules/journey/schema";

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .optional()
    .transform((v) => v || undefined);

/** Download form on /unduhan/[slug]: name and email required, company and WhatsApp optional, two separate consents. */
export const downloadSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120),
  name: z.string().trim().min(2, "Isi nama lengkap Anda.").max(100, "Nama terlalu panjang."),
  email: z
    .email("Masukkan alamat email yang benar.")
    .max(200)
    .transform((v) => v.toLowerCase()),
  company: optionalText(150, "Nama perusahaan terlalu panjang."),
  whatsapp: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined)
    .refine((v) => !v || /^\+?[0-9\s-]{9,20}$/.test(v), "Isi nomor WhatsApp yang valid, contoh 0812-3456-7890."),
  consentData: z.literal(true, { error: "Centang persetujuan pemrosesan data untuk melanjutkan." }),
  consentNews: z.boolean().default(false),
  /** Honeypot: hidden from people, filled by bots. */
  website: z.string().max(0).optional(),
  journey: optionalJourney,
});

export type DownloadInput = z.infer<typeof downloadSchema>;
export type DownloadField = Exclude<keyof DownloadInput, "slug" | "website" | "journey">;
export type DownloadFieldErrors = Partial<Record<DownloadField, string[]>>;
