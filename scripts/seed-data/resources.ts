/*
 * The ten files in the menu "FAQ & Unduhan" (prototype v59, data RES), drafts dated
 * 30 November 2026 awaiting the client's review. `file` is the name in the folder given to
 * scripts/import-resources.ts, which uploads it to Vercel Blob and stores each entry as a draft.
 */
export type ResourceSeed = {
  slug: string;
  title: string;
  kind: "Formulir" | "Kertas kerja";
  format: "XLSX" | "PDF" | "DOCX";
  summary: string;
  contents: string[];
  audience: string[];
  service: string;
  articles: string[];
  direct: boolean;
  versionDate: string;
  file: string;
};

export const resources: ResourceSeed[] = [
  {
    slug: "kalkulator-pph-final-umkm",
    title: "Kalkulator PPh final UMKM 0,5% setelah PP 20/2026",
    kind: "Kertas kerja",
    format: "XLSX",
    summary:
      "Cek apakah usaha Anda masih boleh memakai tarif 0,5%, lalu hitung PPh final per bulan termasuk bagian omzet Rp500 juta yang bebas pajak untuk orang pribadi.",
    contents: [
      "Cek kelayakan: jenis wajib pajak, jangka waktu, batas Rp4,8 miliar, dan pengecualian jasa pekerjaan bebas",
      "Omzet per bulan dan omzet kumulatif",
      "PPh final 0,5% per bulan dengan bagian Rp500 juta bebas pajak untuk orang pribadi",
      "Peringatan bila omzet tahun ini melewati Rp4,8 miliar",
    ],
    audience: [
      "Pemilik toko, brand fashion, F&B, dan usaha dagang",
      "PT perorangan dan koperasi",
      "PT atau CV lama yang ingin tahu kapan masa tarif finalnya habis",
    ],
    service: "tax-compliance",
    articles: [
      "pp-20-2026-umkm",
      "umkm-500-juta",
      "umkm-pt-cv-pembukuan",
      "pajak-kreator-freelancer",
    ],
    direct: false,
    versionDate: "2026-11-30",
    file: "kalkulator-pph-final-umkm.xlsx",
  },
  {
    slug: "simulasi-pph-21-ter",
    title: "Simulasi PPh 21 TER dan hitung ulang Desember",
    kind: "Kertas kerja",
    format: "XLSX",
    summary:
      "Hitung potongan PPh 21 bulanan dengan TER, lalu lihat hasil hitung ulang Desember sebelum slip gaji terbit.",
    contents: [
      "Lembar Simulasi: penghasilan per bulan, kategori TER otomatis dari status PTKP",
      "Potongan Januari sampai November dengan TER (PP 58/2023)",
      "Hitung ulang Desember dengan tarif Pasal 17, biaya jabatan, iuran, dan PTKP",
      "Lembar Tabel: PTKP dan seluruh lapisan TER kategori A, B, C",
    ],
    audience: [
      "Staf HR dan payroll",
      "Pemilik usaha yang menggaji pegawai sendiri",
    ],
    service: "tax-compliance",
    articles: [
      "pph-ter-desember",
      "kategori-ter-pph-21-ptkp",
      "pph-21-thr-bonus",
      "pph-21-pegawai-harian",
    ],
    direct: false,
    versionDate: "2026-11-30",
    file: "simulasi-pph-21-ter.xlsx",
  },
  {
    slug: "daftar-nominatif-entertainment",
    title: "Template daftar nominatif biaya promosi dan entertainment",
    kind: "Kertas kerja",
    format: "XLSX",
    summary:
      "Template pencatatan biaya promosi dan jamuan yang rapi, siap dilampirkan saat SPT Tahunan.",
    contents: [
      "Lembar Biaya Promosi dengan kolom Lampiran PMK 02/PMK.03/2010",
      "Lembar Entertainment: tempat, jenis kegiatan, relasi, jabatan, perusahaan, jenis usaha",
      "Rekap per bulan untuk dicocokkan dengan buku besar",
    ],
    audience: [
      "Bagian keuangan perusahaan",
      "Usaha dengan biaya pemasaran rutin",
    ],
    service: "tax-compliance",
    articles: ["pph-entertainment", "biaya-tidak-boleh-dikurangkan"],
    direct: false,
    versionDate: "2026-11-30",
    file: "daftar-nominatif-entertainment.xlsx",
  },
  {
    slug: "rekonsiliasi-fiskal",
    title: "Kertas kerja rekonsiliasi fiskal PPh Badan",
    kind: "Kertas kerja",
    format: "XLSX",
    summary:
      "Susun koreksi fiskal dari laba komersial sampai PPh terutang, lengkap dengan fasilitas tarif Pasal 31E yang wajib dipakai badan beromzet sampai Rp50 miliar.",
    contents: [
      "Dari laba komersial ke penghasilan kena pajak lewat koreksi positif dan negatif",
      "Fasilitas Pasal 31E dihitung otomatis dari peredaran bruto",
      "Lembar Penyusutan: kelompok harta, garis lurus atau saldo menurun, selisih komersial dan fiskal",
      "Lembar Kompensasi: rugi dipakai dari tahun tertua, tanda hangus setelah 5 tahun",
    ],
    audience: ["Akuntan perusahaan", "Pemilik usaha yang menyiapkan SPT Badan"],
    service: "tax-accounting",
    articles: [
      "biaya-tidak-boleh-dikurangkan",
      "penyusutan-fiskal",
      "kompensasi-kerugian-fiskal",
    ],
    direct: false,
    versionDate: "2026-11-30",
    file: "rekonsiliasi-fiskal.xlsx",
  },
  {
    slug: "ekualisasi-omzet",
    title: "Kertas kerja ekualisasi omzet: laporan keuangan, PPN, dan PPh",
    kind: "Kertas kerja",
    format: "XLSX",
    summary:
      "Cocokkan omzet di laporan keuangan, SPT Masa PPN, dan SPT PPh sebelum kantor pajak menanyakannya.",
    contents: [
      "Omzet per bulan dari laporan keuangan, SPT Masa PPN, dan dasar PPh",
      "Selisih dan status Cocok atau Cek otomatis dengan toleransi",
      "Lembar Penjelas: penyebab selisih dan sisa yang belum terjelaskan",
    ],
    audience: ["Perusahaan PKP", "Usaha yang sedang menyiapkan pemeriksaan"],
    service: "tax-accounting",
    articles: [
      "ppn-pajak-masukan",
      "faktur-pajak-isi-minimal",
      "sp2dk-14-hari",
    ],
    direct: false,
    versionDate: "2026-11-30",
    file: "ekualisasi-omzet.xlsx",
  },
  {
    slug: "daftar-transaksi-afiliasi",
    title: "Daftar transaksi afiliasi untuk uji ambang dokumentasi",
    kind: "Kertas kerja",
    format: "XLSX",
    summary:
      "Kumpulkan seluruh transaksi dengan pihak afiliasi dalam satu tabel, lalu uji apakah ambang dokumen induk dan dokumen lokal terlewati.",
    contents: [
      "Daftar pihak afiliasi dengan tanda negara bertarif PPh lebih rendah",
      "Transaksi per jenis: barang berwujud, jasa, bunga, barang tidak berwujud, lainnya",
      "Uji ambang PMK 172/2023 Pasal 16 dengan hasil wajib atau tidak",
      "Tenggat ketersediaan dokumen",
    ],
    audience: ["Grup usaha", "Perusahaan dengan transaksi antarperusahaan"],
    service: "tax-management",
    articles: ["transfer-pricing-dokumen", "pajak-dividen"],
    direct: false,
    versionDate: "2026-11-30",
    file: "daftar-transaksi-afiliasi.xlsx",
  },
  {
    slug: "checklist-sp2dk",
    title: "Checklist dokumen tanggapan SP2DK",
    kind: "Formulir",
    format: "PDF",
    summary:
      "Daftar periksa dokumen yang perlu disiapkan sebelum menanggapi SP2DK, dari pembacaan surat sampai tanggapan tertulis.",
    contents: [
      "Hitung tenggat 14 hari dan perpanjangan 7 hari (PMK 111/2025)",
      "Daftar data pembanding",
      "Langkah rekonsiliasi dan keputusan pembetulan SPT",
      "Isi surat tanggapan dan pengarsipan",
    ],
    audience: ["Wajib pajak yang baru menerima SP2DK"],
    service: "tax-audit",
    articles: [
      "sp2dk-14-hari",
      "sphp-pembahasan-akhir",
      "pmk-15-2025-pemeriksaan",
    ],
    direct: false,
    versionDate: "2026-11-30",
    file: "checklist-sp2dk.pdf",
  },
  {
    slug: "checklist-keberatan-banding",
    title: "Checklist persiapan keberatan dan banding",
    kind: "Formulir",
    format: "PDF",
    summary:
      "Daftar periksa tenggat, dokumen, dan dalil sebelum mengajukan keberatan atau banding.",
    contents: [
      "Tabel tenggat keberatan, banding, dan gugatan beserta risiko sanksinya",
      "Hal yang dihitung sebelum memutuskan keberatan",
      "Syarat formal surat keberatan dan banding",
    ],
    audience: ["Wajib pajak yang tidak setuju dengan ketetapan pajak"],
    service: "tax-litigation",
    articles: [
      "keberatan-denda-30",
      "banding-pengadilan-pajak",
      "membaca-skpkb-sanksi",
      "gugatan-pajak",
    ],
    direct: false,
    versionDate: "2026-11-30",
    file: "checklist-keberatan-banding.pdf",
  },
  {
    slug: "dokumen-spt-tahunan-op",
    title: "Daftar dokumen SPT Tahunan orang pribadi",
    kind: "Formulir",
    format: "PDF",
    summary:
      "Daftar periksa dokumen yang perlu dikumpulkan sebelum melapor SPT Tahunan orang pribadi.",
    contents: [
      "Tenggat, perpanjangan, dan denda",
      "Akses Coretax",
      "Dokumen penghasilan, harta, utang, dan keluarga",
      "Pengurang, kredit pajak, dan pemeriksaan sebelum kirim",
    ],
    audience: ["Karyawan, profesional, dan figur publik"],
    service: "tax-compliance",
    articles: [
      "spt-tahunan-tenggat-denda",
      "coretax-spt-tahunan",
      "pajak-kreator-freelancer",
    ],
    direct: false,
    versionDate: "2026-11-30",
    file: "dokumen-spt-tahunan-op.pdf",
  },
  {
    slug: "formulir-data-klien",
    title: "Formulir data awal untuk konsultasi",
    kind: "Formulir",
    format: "DOCX",
    summary:
      "Isi data usaha dan kebutuhan pajak Anda sebelum konsultasi, supaya pertemuan pertama langsung ke pokok masalah.",
    contents: [
      "Data penghubung dan profil usaha",
      "Kewajiban pajak rutin yang berjalan",
      "Surat atau masalah pajak yang sedang dihadapi",
      "Kebutuhan layanan dan persetujuan pemrosesan data",
    ],
    audience: ["Calon klien TaxPlus"],
    service: "tax-compliance",
    articles: [],
    direct: true,
    versionDate: "2026-11-30",
    file: "formulir-data-klien.docx",
  },
];
