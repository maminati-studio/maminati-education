// =====================================================================
//  PENGATURAN SITUS
//  Salin nilai milik Anda sendiri ke berkas ini sebelum dipasang.
//  Berkas ini HANYA boleh berisi kunci publik. Jangan pernah menaruh
//  kunci "service_role", "secret", Server Key Midtrans, atau kunci DOKU di sini.
// =====================================================================
window.CONFIG = {
  // Mode demo: true = situs berjalan tanpa Supabase, memakai data fiktif
  // yang disimpan di browser (localStorage). Ubah ke false setelah Supabase siap.
  DEMO_MODE: true,

  // Supabase -> Project Settings -> API: "Project URL" dan kunci "anon public"/"publishable".
  SUPABASE_URL: "ISI_URL_SUPABASE",
  SUPABASE_KEY: "ISI_KUNCI_PUBLISHABLE",

  // Nomor WhatsApp admin (format 62..., tanpa + dan spasi). Kosong = tombol WA membuka WhatsApp tanpa tujuan.
  WHATSAPP: "",
  INSTAGRAM: "akun.contoh",
  TIKTOK: "akun.contoh",

  // Pembayaran Midtrans: isi CLIENT KEY (bukan Server Key). Kosong = tidak dipakai.
  MIDTRANS_CLIENT_KEY: "",
  MIDTRANS_PRODUCTION: false,

  // Gateway pembayaran online yang dipakai siswa: "doku", "midtrans", atau "" (tidak ada).
  // Keduanya butuh Supabase Edge Function di sisi server (lihat supabase/README.md).
  PAY_GATEWAY: "",
  DOKU_PRODUCTION: false,

  // Transfer manual (ditampilkan setelah siswa login dan menekan Beli). Semua nilai di bawah FIKTIF.
  MANUAL_PAY: {
    owner: "Nama Pemilik Rekening",
    bank: [{ name: "Bank Contoh", number: "0000000000", show: "000 000 0000" }],
    ewallet: { names: "Dompet digital", number: "080000000000", show: "0800 0000 0000" },
  },
};
