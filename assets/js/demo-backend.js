// =====================================================================
//  MODE DEMO: tiruan kecil supabase-js yang berjalan di browser.
//  Aktif bila CONFIG.DEMO_MODE = true. Semua data FIKTIF dan disimpan
//  di localStorage browser ini saja (tidak ada server, tidak ada email).
//
//  Akun demo:  siswa@contoh.id / demo1234   (siswa, akun gratis)
//              admin@contoh.id / admin1234  (admin)
//
//  Ini bukan pengganti database sungguhan. Untuk dipakai siswa sungguhan,
//  sambungkan ke Supabase (lihat README.md dan supabase/README.md).
// =====================================================================
(function () {
  "use strict";
  const C = (window.CONFIG = window.CONFIG || {});
  if (!C.DEMO_MODE) return;
  C.SUPABASE_URL = "https://demo.invalid";
  C.SUPABASE_KEY = "demo";

  const KEY = "bimbel_demo_db_v1";
  const now = () => new Date();
  const iso = (d) => new Date(d).toISOString();
  const ago = (min) => iso(Date.now() - min * 60e3);
  const later = (min) => iso(Date.now() + min * 60e3);
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36));
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const today = () => new Date().toISOString().slice(0, 10);

  // ---------------------------------------------------------------
  //  DATA CONTOH (fiktif)
  // ---------------------------------------------------------------
  const L = ["A", "B", "C", "D", "E"];
  const mcq = (id, topic, section, body, opts, key, explanation) => ({
    id, topic_id: topic, section, body, explanation,
    options: opts.map((t, i) => ({ id: id + "-" + L[i], label: L[i], body: t, points: section === "TKP" ? key[i] : i === key ? 5 : 0 })),
  });
  const T = { pilar: "t-pilar", nasional: "t-nasional", deret: "t-deret", logika: "t-logika", layanan: "t-layanan", kerja: "t-kerja" };
  const QUESTIONS = [
    mcq("q01", T.pilar, "TWK", "Rumusan Pancasila sebagai dasar negara yang berlaku tercantum dalam ...",
      ["Pembukaan UUD NRI 1945 alinea keempat", "Pasal 1 UUD NRI 1945", "Ketetapan MPR tahun 1966", "Dekrit Presiden 5 Juli 1959", "Piagam Jakarta"], 0,
      "Alinea keempat Pembukaan UUD NRI 1945 memuat tujuan negara dan rumusan dasar negara."),
    mcq("q02", T.pilar, "TWK", "Lembaga yang berwenang menguji undang-undang terhadap UUD NRI 1945 adalah ...",
      ["Mahkamah Agung", "Mahkamah Konstitusi", "Komisi Yudisial", "Dewan Perwakilan Rakyat", "Majelis Permusyawaratan Rakyat"], 1,
      "Pengujian undang-undang terhadap UUD adalah wewenang Mahkamah Konstitusi (Pasal 24C UUD NRI 1945)."),
    mcq("q03", T.nasional, "TWK", "Semboyan Bhinneka Tunggal Ika diambil dari kitab ...",
      ["Negarakertagama", "Pararaton", "Sutasoma", "Arjunawiwaha", "Bharatayudha"], 2,
      "Semboyan itu berasal dari Kakawin Sutasoma karya Mpu Tantular."),
    mcq("q04", T.nasional, "TWK", "Sikap yang paling mencerminkan cinta tanah air dalam kegiatan sehari-hari adalah ...",
      ["Menolak semua produk dari luar negeri", "Memakai produk dalam negeri yang bermutu baik", "Hanya bergaul dengan teman satu daerah", "Mengikuti upacara bila diwajibkan saja", "Menyimpan bendera di rumah"], 1,
      "Mengutamakan produk dalam negeri yang bermutu adalah wujud nyata cinta tanah air tanpa menutup diri."),
    mcq("q05", T.deret, "TIU", "Lanjutkan deret berikut: 2, 5, 11, 23, 47, ...",
      ["93", "94", "95", "96", "97"], 2, "Polanya dikali 2 lalu ditambah 1: 47 × 2 + 1 = 95."),
    mcq("q06", T.deret, "TIU", "Harga 3 buku tulis Rp27.000. Harga 5 buku yang sama adalah ...",
      ["Rp40.000", "Rp42.000", "Rp45.000", "Rp48.000", "Rp54.000"], 2, "Satu buku Rp9.000, jadi 5 buku Rp45.000."),
    mcq("q07", T.logika, "TIU", "Semua peserta membawa kartu ujian. Sebagian peserta adalah siswa kelas pagi. Simpulan yang tepat adalah ...",
      ["Semua siswa kelas pagi membawa kartu ujian", "Sebagian siswa kelas pagi membawa kartu ujian", "Tidak ada siswa kelas pagi yang membawa kartu", "Sebagian peserta tidak membawa kartu ujian", "Semua yang membawa kartu adalah siswa kelas pagi"], 1,
      "Siswa kelas pagi yang menjadi peserta pasti membawa kartu, sehingga sebagian siswa kelas pagi membawa kartu."),
    mcq("q08", T.logika, "TIU", "PANAS : TERMOMETER = TEKANAN UDARA : ...",
      ["Higrometer", "Barometer", "Anemometer", "Speedometer", "Seismograf"], 1, "Termometer mengukur suhu, barometer mengukur tekanan udara."),
    mcq("q09", T.layanan, "TKP", "Seorang warga datang mengurus layanan, tetapi berkasnya belum lengkap. Sikap Anda ...",
      ["Menolak dan meminta warga datang lagi", "Menjelaskan berkas yang kurang dengan ramah dan memberi daftar tertulis", "Menerima berkas apa adanya", "Meminta rekan lain melayani", "Menyarankan warga mencari informasi sendiri"], [2, 5, 1, 3, 2],
      "Menjelaskan kekurangan dengan jelas dan memberi daftar tertulis membantu warga menyelesaikan urusannya."),
    mcq("q10", T.layanan, "TKP", "Antrean layanan sangat panjang dan beberapa warga mulai mengeluh. Tindakan Anda ...",
      ["Mengabaikan keluhan agar pekerjaan cepat selesai", "Meminta warga bersabar tanpa penjelasan", "Menjelaskan perkiraan waktu dan mengatur antrean dengan tertib", "Menutup loket lebih awal", "Melayani kenalan lebih dulu"], [2, 3, 5, 1, 1],
      "Memberi informasi yang jelas dan menjaga ketertiban antrean adalah pelayanan yang paling baik."),
    mcq("q11", T.kerja, "TKP", "Rekan satu tim belum menyelesaikan bagiannya menjelang tenggat. Sikap Anda ...",
      ["Melaporkannya ke atasan tanpa bicara dulu", "Menanyakan kendalanya dan menawarkan bantuan agar target tercapai", "Mengerjakan semuanya sendiri diam-diam", "Membiarkannya karena bukan tugas saya", "Mengeluhkan rekan itu kepada tim"], [3, 5, 4, 1, 1],
      "Mencari tahu kendala dan bekerja sama paling mendukung tercapainya target tim."),
    mcq("q12", T.kerja, "TKP", "Kantor mulai memakai aplikasi baru yang belum Anda kuasai. Sikap Anda ...",
      ["Tetap memakai cara lama", "Menunggu pelatihan resmi saja", "Mempelajarinya lewat panduan dan bertanya kepada rekan yang paham", "Meminta rekan mengerjakan bagian saya", "Menganggap aplikasi itu tidak penting"], [1, 3, 5, 2, 1],
      "Belajar mandiri dan bertanya menunjukkan kemampuan beradaptasi dengan teknologi."),
  ];

  const KISI = (window.KISI && window.KISI.topics) || {};
  const kisiId = (section, name) => Object.keys(KISI).find((k) => KISI[k].section === section && KISI[k].name === name) || section + "-" + name;

  function seed() {
    const sId = "u-siswa", aId = "u-admin";
    const exams = [
      { id: "e-mini", title: "Tryout Mini SKD (gratis)", kind: "tryout", description: "12 soal contoh: 4 TWK, 4 TIU, 4 TKP. Cocok untuk mencoba ruang ujian.", duration_minutes: 12, passing: { TWK: 10, TIU: 10, TKP: 14 }, is_free: true, is_published: true, sort_order: 1 },
      { id: "e-premium", title: "Tryout SKD Premium #1 (contoh)", kind: "tryout", description: "Contoh tryout berbayar. Buka dengan Paket Tryout Contoh.", duration_minutes: 12, passing: { TWK: 10, TIU: 10, TKP: 14 }, is_free: false, is_published: true, sort_order: 2 },
      { id: "e-kuis", title: "Kuis Kelas: Deret Angka (contoh)", kind: "kuis", description: "Kuis khusus peserta Paket Kelas.", duration_minutes: 5, passing: {}, is_free: false, is_published: true, sort_order: 3 },
    ];
    const exam_questions = [];
    QUESTIONS.forEach((q, i) => { exam_questions.push({ exam_id: "e-mini", question_id: q.id, ord: i }); exam_questions.push({ exam_id: "e-premium", question_id: q.id, ord: i }); });
    ["q05", "q06"].forEach((id, i) => exam_questions.push({ exam_id: "e-kuis", question_id: id, ord: i }));
    return {
      users: [
        { id: sId, email: "siswa@contoh.id", password: "demo1234", meta: { full_name: "Budi Santoso" } },
        { id: aId, email: "admin@contoh.id", password: "admin1234", meta: { full_name: "Admin Contoh" } },
      ],
      profiles: [
        { id: sId, full_name: "Budi Santoso", phone: "6280000000001", city: "Kota Contoh", role: "siswa", daily_target: 20, created_at: ago(60 * 24 * 12) },
        { id: aId, full_name: "Admin Contoh", phone: "6280000000002", city: "Kota Contoh", role: "admin", daily_target: 20, created_at: ago(60 * 24 * 40) },
      ],
      classes: [
        { id: "c1", name: "CPNS", description: "Persiapan SKD CPNS: TWK, TIU, TKP", sort_order: 1, is_active: true },
        { id: "c2", name: "Kedinasan", description: "Persiapan sekolah kedinasan (STAN, IPDN, STIS, dll.)", sort_order: 2, is_active: true },
        { id: "c3", name: "Akmil", description: "Persiapan seleksi Akademi Militer", sort_order: 3, is_active: true },
      ],
      class_members: [{ id: uid(), class_id: "c1", user_id: sId }],
      subscriptions: [],
      announcements: [{ id: uid(), title: "Selamat datang di mode demo", body: "Semua data di sini fiktif dan hanya tersimpan di browser ini.", created_at: ago(90), class_id: null }],
      spotlights: [
        { title: "Mulai dari tryout mini", body: "Kerjakan Tryout Mini SKD gratis untuk mencoba ruang ujian sistem CAT.", cta_text: "Buka tryout", cta_url: "tryout.html", theme: "navy", sort_order: 1 },
        { title: "Latihan per topik", body: "Setiap jawaban langsung diberi kunci dan pembahasan.", cta_text: "Latihan soal", cta_url: "latihan.html", theme: "teal", sort_order: 2 },
      ],
      schedules: [
        { id: "s1", class_name: "CPNS", title: "TIU: Deret angka", starts_at: later(60 * 26), meeting_url: "https://meet.example.com/kelas-contoh" },
        { id: "s2", class_name: "CPNS", title: "TWK: Pilar negara", starts_at: later(60 * 74), meeting_url: "https://meet.example.com/kelas-contoh" },
      ],
      settings: [{ key: "event_title", value: "Tryout Akbar Contoh" }, { key: "event_at", value: later(60 * 24 * 3) }],
      news: [
        { slug: "contoh-pengumuman", tag: "Info", title: "Contoh berita: jadwal tryout akbar bulan ini", summary: "Ini berita fiktif untuk mode demo. Admin menulis berita lewat tabel news di Supabase.", body: "Ini **berita contoh** untuk mode demo.\n\nDi situs sungguhan, berita disimpan di tabel `news` dan tampil otomatis di beranda serta halaman Berita.", sources: [{ name: "Sumber contoh", url: "https://example.com" }], published_on: today(), is_published: true, created_at: ago(30) },
        { slug: "contoh-tips-skd", tag: "Tips", title: "Contoh berita: tiga kebiasaan belajar sebelum SKD", summary: "Belajar sedikit tapi rutin, kerjakan tryout berwaktu, dan pelajari pembahasan.", body: "1. Belajar sedikit tapi rutin setiap hari.\n2. Kerjakan tryout dengan waktu penuh.\n3. Baca pembahasan dari soal yang salah.", sources: [], published_on: today(), is_published: true, created_at: ago(60) },
      ],
      topics: [
        { id: T.pilar, section: "TWK", name: "Pilar negara (contoh)", premium_only: false, sort_order: 1 },
        { id: T.nasional, section: "TWK", name: "Nasionalisme (contoh)", premium_only: true, sort_order: 2 },
        { id: T.deret, section: "TIU", name: "Deret dan hitungan (contoh)", premium_only: false, sort_order: 3 },
        { id: T.logika, section: "TIU", name: "Silogisme dan analogi (contoh)", premium_only: true, sort_order: 4 },
        { id: T.layanan, section: "TKP", name: "Pelayanan publik (contoh)", premium_only: false, sort_order: 5 },
        { id: T.kerja, section: "TKP", name: "Jejaring kerja (contoh)", premium_only: true, sort_order: 6 },
      ],
      questions: clone(QUESTIONS),
      materials: [
        { id: "m1", topic_id: kisiId("TWK", "Pengantar TWK"), section: "TWK", title: "Mengenal TWK", summary: "Format, penilaian, dan cara belajar TWK.", minutes: 4, is_free: true,
          body: "## Format TWK\n\nTWK berisi **30 soal**. Jawaban benar bernilai 5 dan salah bernilai 0, sehingga nilai maksimalnya 150.\n\n## Cara belajar\n\n- Pahami empat konsensus kebangsaan.\n- Latih soal cerita tentang nasionalisme dan integritas.\n- Baca pembahasan dari setiap soal yang salah." },
        { id: "m2", topic_id: kisiId("TIU", "Deret angka"), section: "TIU", title: "Pola deret angka", summary: "Cara cepat menemukan pola penjumlahan, perkalian, dan deret bertingkat.", minutes: 6, is_free: true,
          body: "## Langkah mencari pola\n\n1. Hitung selisih antarsuku.\n2. Jika selisihnya tidak tetap, coba perbandingannya.\n3. Jika belum ketemu, cek pola bertingkat atau dua deret yang berselang.\n\nContoh: 2, 5, 11, 23, 47. Setiap suku = suku sebelumnya × 2 + 1, jadi suku berikutnya **95**." },
        { id: "m3", topic_id: kisiId("TKP", "Pelayanan publik"), section: "TKP", title: "Pelayanan publik", summary: "Ciri jawaban bernilai tinggi pada soal pelayanan publik.", minutes: 5, is_free: false,
          body: "## Ciri jawaban bernilai 5\n\n- Mengutamakan kepentingan warga tanpa melanggar aturan.\n- Memberi informasi yang jelas dan solusi.\n- Bersikap ramah dan adil kepada semua orang." },
        { id: "m4", topic_id: kisiId("TIU", "Silogisme"), section: "TIU", title: "Silogisme dasar", summary: "Menarik simpulan dari dua premis dengan kata semua, sebagian, dan tidak ada.", minutes: 5, is_free: false,
          body: "## Aturan singkat\n\n- Semua A adalah B, semua B adalah C → semua A adalah C.\n- Semua A adalah B, sebagian C adalah A → sebagian C adalah B." },
      ],
      exams, exam_questions,
      attempts: [],
      packages: [
        { id: "p-tryout", name: "Paket Tryout Contoh", kind: "satuan", price: 25000, price_strike: 40000, description: "Satu tryout premium dan latihan Nasionalisme.", is_active: true, sort_order: 1, tryout_ids: ["e-premium"], topic_ids: [T.nasional], child_ids: [] },
        { id: "p-latihan", name: "Paket Latihan Contoh", kind: "satuan", price: 15000, price_strike: null, description: "Latihan Silogisme dan Jejaring kerja.", is_active: true, sort_order: 2, tryout_ids: [], topic_ids: [T.logika, T.kerja], child_ids: [] },
        { id: "p-semua", name: "Semua Paket Soal (contoh)", kind: "bundel", price: 35000, price_strike: 40000, description: "Gabungan semua paket satuan.", is_active: true, sort_order: 3, tryout_ids: [], topic_ids: [], child_ids: ["p-tryout", "p-latihan"] },
        { id: "p-kelas", name: "Paket Kelas (contoh)", kind: "kelas", price: 0, price_strike: null, description: "Kelas online terjadwal. Harga lewat chat admin.", is_active: true, sort_order: 4, tryout_ids: [], topic_ids: [], child_ids: ["p-semua"] },
      ],
      user_packages: [],
      payments: [],
      pay_methods: [],
      student_reports: [],
      practice: {},           // jawaban latihan: {userId: {questionId: {option, earned, at}}}
      session: null,
    };
  }

  // ---------------------------------------------------------------
  //  PENYIMPANAN
  // ---------------------------------------------------------------
  let mem = null;
  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = mem; }
    const db = raw ? JSON.parse(raw) : seed();
    if (!raw) save(db);
    return db;
  }
  function save(db) { const s = JSON.stringify(db); mem = s; try { localStorage.setItem(KEY, s); } catch (e) {} }
  window.DemoBackend = { reset() { try { localStorage.removeItem(KEY); } catch (e) {} mem = null; location.reload(); } };

  const me = (db) => db.session && db.profiles.find((p) => p.id === db.session.user.id);
  const isAdmin = (db) => { const p = me(db); return !!p && p.role === "admin"; };
  const err = (message) => ({ data: null, error: { message } });
  const ok = (data) => ({ data, error: null });

  // paket yang aktif untuk user (termasuk isi bundel)
  function ownedPackageIds(db, userId) {
    const t = Date.now();
    const direct = db.user_packages.filter((g) => g.user_id === userId && (!g.ends_at || new Date(g.ends_at) > t)).map((g) => g.package_id);
    const out = new Set();
    const add = (id) => { if (out.has(id)) return; out.add(id); const p = db.packages.find((x) => x.id === id); (p && p.child_ids || []).forEach(add); };
    direct.forEach(add);
    return out;
  }
  function access(db) {
    const p = me(db);
    if (!p) return { admin: false, owned: new Set() };
    return { admin: p.role === "admin", owned: ownedPackageIds(db, p.id) };
  }
  const examUnlocked = (db, ex) => {
    const a = access(db);
    if (a.admin || ex.is_free) return true;
    if (ex.kind === "kuis") return [...a.owned].some((id) => (db.packages.find((p) => p.id === id) || {}).kind === "kelas");
    return db.packages.some((p) => a.owned.has(p.id) && p.tryout_ids.includes(ex.id));
  };
  const topicUnlocked = (db, t) => {
    const a = access(db);
    if (a.admin || !t.premium_only) return true;
    return db.packages.some((p) => a.owned.has(p.id) && p.topic_ids.includes(t.id));
  };
  const materiOpen = (db) => {
    const a = access(db);
    if (a.admin) return true;
    return [...a.owned].some((id) => { const k = (db.packages.find((p) => p.id === id) || {}).kind; return k === "bundel" || k === "kelas"; }) ||
      [...a.owned].filter((id) => (db.packages.find((p) => p.id === id) || {}).kind === "satuan").length >= 10;
  };
  // soal hasil impor menyimpan pilihan jawaban di tabel question_options
  const withOptions = (db, q) => (q && !q.options ? Object.assign({}, q, { options: (db.question_options || []).filter((o) => o.question_id === q.id)
    .sort((a, b) => (a.label > b.label ? 1 : -1)) }) : q);
  const examQuestions = (db, exId) => db.exam_questions.filter((x) => x.exam_id === exId).sort((a, b) => (a.ord ?? a.position ?? 0) - (b.ord ?? b.position ?? 0))
    .map((x) => withOptions(db, db.questions.find((q) => q.id === x.question_id))).filter(Boolean);
  const topicQuestions = (db, topicId) => db.questions.filter((q) => q.topic_id === topicId && q.in_practice !== false).map((q) => withOptions(db, q));
  const strip = (q, withKey) => ({ id: q.id, section: q.section, body: q.body,
    options: q.options.map((o) => (withKey ? { id: o.id, label: o.label, body: o.body, points: o.points } : { id: o.id, label: o.label, body: o.body })) });
  const maxPts = (q) => Math.max(...q.options.map((o) => o.points));

  function score(db, att) {
    const ex = db.exams.find((e) => e.id === att.exam_id);
    const qs = examQuestions(db, att.exam_id);
    const sec = {};
    qs.forEach((q) => {
      const a = att.answers[q.id];
      const o = a && q.options.find((x) => x.id === a.option);
      sec[q.section] = (sec[q.section] || 0) + (o ? o.points : 0);
    });
    const total = Object.values(sec).reduce((s, v) => s + v, 0);
    const passing = ex.passing || {};
    const passed = Object.keys(passing).length ? Object.entries(passing).every(([k, v]) => (sec[k] || 0) >= v) : null;
    return { section_scores: sec, score_total: total, passed };
  }
  function finish(db, att) {
    if (att.finished_at) return;
    Object.assign(att, score(db, att), { finished_at: iso(Math.min(Date.now(), new Date(att.deadline_at).getTime())) });
  }
  // tutup otomatis pengerjaan yang waktunya habis
  function sweep(db) { db.attempts.forEach((a) => { if (!a.finished_at && new Date(a.deadline_at) < now()) finish(db, a); }); }

  // ---------------------------------------------------------------
  //  PEMBANGUN QUERY (bagian kecil dari API supabase-js)
  // ---------------------------------------------------------------
  const OWN = { profiles: "id", subscriptions: "user_id", class_members: "user_id", attempts: "user_id", user_packages: "user_id", student_reports: "user_id", payments: "user_id" };
  const ADMIN_WRITE = ["packages", "package_items", "exams", "news", "student_reports", "user_packages", "topics", "materials", "questions", "question_options", "exam_questions", "settings", "spotlights", "announcements"];

  function parseRels(cols) {
    const rels = [];
    String(cols || "*").replace(/(\w+)(!inner)?\(([^)]*)\)/g, (_, name, inner) => { rels.push({ name, inner: !!inner }); return ""; });
    return rels;
  }
  const getPath = (r, col) => col.split(".").reduce((v, k) => (v == null ? v : v[k]), r);

  function query(table) {
    const st = { op: "select", cols: "*", opts: {}, payload: null, filters: [], order: [], limit: null, single: null, returning: false };
    function run() {
      const db = load(); sweep(db);
      if (!db[table]) db[table] = [];
      const admin = isAdmin(db), p = me(db);
      if (st.op !== "select" && ADMIN_WRITE.includes(table) && !admin && !(table === "class_members")) return err("Hanya admin yang boleh mengubah data ini (mode demo).");
      if (st.op === "insert" || st.op === "upsert") {
        const arr = (Array.isArray(st.payload) ? st.payload : [st.payload]).map((r) => Object.assign({ id: uid(), created_at: iso(now()) }, r));
        if (table === "class_members" && p) arr.forEach((r) => (r.user_id = r.user_id || p.id));
        const keys = String((st.upsertOpts && st.upsertOpts.onConflict) || "id").split(",");
        if (st.op === "upsert") arr.forEach((r) => { if (keys[0] !== "id") delete r.id; const i = db[table].findIndex((x) => keys.every((k) => x[k] === r[k])); if (i >= 0) db[table][i] = Object.assign(db[table][i], r); else db[table].push(r); });
        else db[table].push(...arr);
        save(db);
        return finalize(clone(arr));
      }
      let rows = db[table].map((r) => Object.assign({}, r));
      if (OWN[table] && !admin) rows = rows.filter((r) => p && r[OWN[table]] === p.id);
      if (table === "student_reports" && !admin) rows = rows.filter((r) => r.is_published);
      if (table === "materials" && !admin && !materiOpen(db)) rows = rows.map((r) => (r.is_free ? r : Object.assign({}, r, { body: null })));
      // relasi tertanam, misalnya classes(id, name) atau exams!inner(...)
      for (const rel of parseRels(st.cols)) {
        const fk = rel.name.replace(/s$/, "") + "_id";
        rows = rows.map((r) => Object.assign(r, { [rel.name]: (db[rel.name] || []).find((x) => x.id === r[fk]) || null }));
        if (rel.inner) rows = rows.filter((r) => r[rel.name]);
      }
      for (const f of st.filters) rows = rows.filter(f);
      if (st.op === "update" || st.op === "delete") {
        const ids = new Set(rows.map((r) => r.id ?? JSON.stringify(r)));
        const match = (r) => ids.has(r.id ?? JSON.stringify(r));
        if (st.op === "update") db[table].forEach((r) => { if (match(r)) Object.assign(r, st.payload); });
        else db[table] = db[table].filter((r) => !match(r));
        save(db);
        return finalize(db[table].filter(match).map(clone));
      }
      for (const o of st.order.slice().reverse()) rows.sort((a, b) => { const x = getPath(a, o.col), y = getPath(b, o.col); return (x > y ? 1 : x < y ? -1 : 0) * (o.asc ? 1 : -1); });
      const count = rows.length;
      if (st.limit != null) rows = rows.slice(0, st.limit);
      if (st.opts.head) return { data: null, count, error: null };
      return Object.assign(finalize(rows), st.opts.count ? { count } : {});
    }
    function finalize(rows) {
      if (st.single === "single") return rows.length === 1 ? ok(rows[0]) : err("JSON object requested, multiple (or no) rows returned");
      if (st.single === "maybe") return ok(rows[0] || null);
      return ok(rows);
    }
    const q = {
      select(cols, opts) { if (st.op === "select") st.cols = cols || "*"; else st.returning = true; st.opts = opts || {}; return q; },
      insert(p) { st.op = "insert"; st.payload = p; return q; },
      upsert(p, o) { st.op = "upsert"; st.payload = p; st.upsertOpts = o || {}; return q; },
      update(p) { st.op = "update"; st.payload = p; return q; },
      delete() { st.op = "delete"; return q; },
      eq(c, v) { st.filters.push((r) => getPath(r, c) === v); return q; },
      neq(c, v) { st.filters.push((r) => getPath(r, c) !== v); return q; },
      gt(c, v) { st.filters.push((r) => getPath(r, c) > v); return q; },
      gte(c, v) { st.filters.push((r) => getPath(r, c) >= v); return q; },
      lt(c, v) { st.filters.push((r) => getPath(r, c) < v); return q; },
      lte(c, v) { st.filters.push((r) => getPath(r, c) <= v); return q; },
      in(c, arr) { st.filters.push((r) => (arr || []).includes(getPath(r, c))); return q; },
      is(c, v) { st.filters.push((r) => (getPath(r, c) ?? null) === v); return q; },
      not(c, opr, v) { st.filters.push((r) => (opr === "is" ? (getPath(r, c) ?? null) !== v : getPath(r, c) !== v)); return q; },
      ilike(c, pat) { const re = new RegExp("^" + String(pat).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$", "i"); st.filters.push((r) => re.test(getPath(r, c) || "")); return q; },
      or() { return q; },
      order(col, o) { st.order.push({ col, asc: !(o && o.ascending === false) }); return q; },
      limit(n) { st.limit = n; return q; },
      range(a, b) { st.limit = b - a + 1; return q; },
      single() { st.single = "single"; return q; },
      maybeSingle() { st.single = "maybe"; return q; },
      then(res, rej) { return Promise.resolve().then(run).then(res, rej); },
    };
    return q;
  }

  // ---------------------------------------------------------------
  //  FUNGSI RPC (meniru fungsi database di Supabase)
  // ---------------------------------------------------------------
  const MASK = ["Ra**a Pu***i", "Di*a Ha****a", "An**s Wi****o", "Sa*i Ra***i", "Fa**l Ak***r", "Ni*a Sa***a"];
  const RPC = {
    track: () => ok(null),
    mark_active: () => ok(null),
    my_packages(db) {
      const p = me(db); if (!p) return ok({ packages: [] });
      const ids = ownedPackageIds(db, p.id);
      return ok({ packages: db.packages.filter((x) => ids.has(x.id)).map((x) => ({ id: x.id, name: x.name, kind: x.kind,
        ends_at: (db.user_packages.find((g) => g.user_id === p.id && g.package_id === x.id) || {}).ends_at || null })) });
    },
    my_today_stats(db) {
      const p = me(db) || {};
      const prac = Object.values((db.practice[p.id] || {}));
      const t = today();
      const fin = db.attempts.filter((a) => a.user_id === p.id && a.finished_at);
      const answeredAttempts = fin.reduce((s, a) => s + Object.keys(a.answers).length, 0);
      return ok({ answered_today: prac.filter((x) => x.at.slice(0, 10) === t).length + fin.filter((a) => a.finished_at.slice(0, 10) === t).reduce((s, a) => s + Object.keys(a.answers).length, 0),
        target: p.daily_target || 20, streak: prac.length || fin.length ? 1 : 0, total_answered: prac.length + answeredAttempts, tryouts_done: fin.length });
    },
    recent_activity(db) {
      return ok([
        { name: MASK[0], activity: "menyelesaikan Tryout Mini SKD", at: ago(4) },
        { name: MASK[1], activity: "berlatih soal Deret dan hitungan", at: ago(17) },
        { name: MASK[2], activity: "membaca materi Pola deret angka", at: ago(48) },
      ]);
    },
    my_schedules(db) {
      const p = me(db), a = access(db);
      const kelas = a.admin || [...a.owned].some((id) => (db.packages.find((x) => x.id === id) || {}).kind === "kelas");
      return ok(p ? db.schedules.map((s) => Object.assign({}, s, { meeting_url: kelas ? s.meeting_url : null, locked: !kelas })) : []);
    },
    leaderboard(db, a) {
      const p = me(db);
      const base = MASK.map((n, i) => ({ rank: i + 1, name: n, city: "Kota Contoh", value: [1840, 1520, 1210, 990, 760, 420][i], is_me: false }));
      if (a.p_kind === "akurasi") base.forEach((r, i) => (r.value = [86.5, 82.1, 79.4, 75, 71.3, 68.2][i]));
      if (a.p_kind === "streak") base.forEach((r, i) => (r.value = [21, 14, 9, 7, 4, 2][i]));
      if (p) base.push({ rank: 12, name: p.full_name || "Kamu", city: p.city || "", value: a.p_kind === "akurasi" ? 70 : 12, is_me: true, period: "minggu ini" });
      return ok(base);
    },
    list_packages(db) {
      const a = access(db);
      const exTitle = (id) => (db.exams.find((e) => e.id === id) || {}).title;
      const tpName = (id) => (db.topics.find((t) => t.id === id) || {}).name;
      const qCount = (pk) => pk.tryout_ids.reduce((s, id) => s + examQuestions(db, id).length, 0) + pk.topic_ids.reduce((s, id) => s + topicQuestions(db, id).length, 0) +
        pk.child_ids.reduce((s, id) => s + qCount(db.packages.find((x) => x.id === id) || { tryout_ids: [], topic_ids: [], child_ids: [] }), 0);
      return ok(db.packages.slice().sort((x, y) => x.sort_order - y.sort_order).map((pk) => ({
        id: pk.id, name: pk.name, kind: pk.kind, price: pk.price, price_strike: pk.price_strike, description: pk.description, is_active: pk.is_active,
        question_count: qCount(pk), owned: a.owned.has(pk.id),
        tryouts: pk.tryout_ids.map((id) => ({ id, title: exTitle(id) })), topics: pk.topic_ids.map((id) => ({ id, name: tpName(id) })),
        children: pk.child_ids.map((id) => ({ id, name: (db.packages.find((x) => x.id === id) || {}).name })),
      })));
    },
    list_pay_methods: () => ok([]),
    my_payments: () => ok([]),
    list_exams(db, a) {
      const p = me(db);
      return ok(db.exams.filter((e) => e.kind === a.p_kind && e.is_published).sort((x, y) => (x.sort_order ?? 99) - (y.sort_order ?? 99)).map((e) => {
        const mine = db.attempts.filter((t) => p && t.user_id === p.id && t.exam_id === e.id);
        const fin = mine.filter((t) => t.finished_at);
        const ongoing = mine.find((t) => !t.finished_at && new Date(t.deadline_at) > now());
        return { id: e.id, title: e.title, kind: e.kind, description: e.description, duration_minutes: e.duration_minutes, passing: e.passing, is_free: e.is_free,
          question_count: examQuestions(db, e.id).length, locked: !examUnlocked(db, e),
          packages: db.packages.filter((pk) => pk.tryout_ids.includes(e.id)).map((pk) => ({ id: pk.id, name: pk.name, price: pk.price })),
          ongoing_attempt: ongoing ? ongoing.id : null, attempts_done: fin.length, best_score: fin.length ? Math.max(...fin.map((t) => t.score_total)) : null };
      }));
    },
    start_attempt(db, a) {
      const p = me(db), ex = db.exams.find((e) => e.id === a.p_exam);
      if (!p) return err("Sesi Anda sudah berakhir. Silakan masuk lagi.");
      if (!ex) return err("Tryout tidak ditemukan.");
      if (!examUnlocked(db, ex)) return err("Tryout ini termasuk paket premium.");
      const open = db.attempts.find((t) => t.user_id === p.id && t.exam_id === ex.id && !t.finished_at);
      if (open) return ok(open.id);
      const n = db.attempts.filter((t) => t.user_id === p.id && t.exam_id === ex.id).length;
      const att = { id: uid(), exam_id: ex.id, user_id: p.id, attempt_no: n + 1, started_at: iso(now()), deadline_at: later(ex.duration_minutes), finished_at: null, score_total: null, passed: null, section_scores: null, answers: {} };
      db.attempts.push(att); save(db);
      return ok(att.id);
    },
    get_attempt(db, a) {
      const p = me(db), att = db.attempts.find((t) => t.id === a.p_attempt);
      if (!att || !p || (att.user_id !== p.id && !isAdmin(db))) return err("Pengerjaan tidak ditemukan.");
      const ex = db.exams.find((e) => e.id === att.exam_id);
      return ok({ id: att.id, title: ex.title, server_now: iso(now()), deadline_at: att.deadline_at, finished_at: att.finished_at,
        questions: examQuestions(db, att.exam_id).map((q) => Object.assign(strip(q, false), { answer: (att.answers[q.id] || {}).option || null, doubtful: !!(att.answers[q.id] || {}).doubtful })) });
    },
    save_answer(db, a) {
      const att = db.attempts.find((t) => t.id === a.p_attempt); const p = me(db);
      if (!att || !p || att.user_id !== p.id) return err("Pengerjaan tidak ditemukan.");
      if (att.finished_at) return err("Pengerjaan sudah selesai.");
      if (new Date(att.deadline_at) < now()) { finish(db, att); save(db); return ok("expired"); }
      if (a.p_option) att.answers[a.p_question] = { option: a.p_option, doubtful: !!a.p_doubtful }; else delete att.answers[a.p_question];
      save(db); return ok("ok");
    },
    finish_attempt(db, a) {
      const att = db.attempts.find((t) => t.id === a.p_attempt); const p = me(db);
      if (!att || !p || att.user_id !== p.id) return err("Pengerjaan tidak ditemukan.");
      if (att.finished_at) return err("Pengerjaan sudah selesai.");
      finish(db, att); save(db); return ok(null);
    },
    get_attempt_review(db, a) {
      const att = db.attempts.find((t) => t.id === a.p_attempt); const p = me(db);
      if (!att || !p || (att.user_id !== p.id && !isAdmin(db))) return err("Pengerjaan tidak ditemukan.");
      if (!att.finished_at) return err("Pengerjaan belum selesai.");
      const ex = db.exams.find((e) => e.id === att.exam_id);
      return ok({ id: att.id, exam_id: ex.id, title: ex.title, attempt_no: att.attempt_no, started_at: att.started_at, finished_at: att.finished_at,
        score_total: att.score_total, passed: att.passed, section_scores: att.section_scores, passing: ex.passing,
        questions: examQuestions(db, ex.id).map((q) => { const ans = (att.answers[q.id] || {}).option || null; const o = q.options.find((x) => x.id === ans);
          return Object.assign(strip(q, true), { answer: ans, earned: o ? o.points : 0, explanation: q.explanation }); }) });
    },
    exam_leaderboard(db, a) {
      const p = me(db);
      const best = {};
      db.attempts.filter((t) => t.exam_id === a.p_exam && t.finished_at).forEach((t) => { best[t.user_id] = Math.max(best[t.user_id] ?? -1, t.score_total); });
      const rows = [{ name: MASK[3], score_total: 52 }, { name: MASK[4], score_total: 47 }, { name: MASK[5], score_total: 38 }]
        .concat(Object.entries(best).map(([u, s]) => ({ name: (db.profiles.find((x) => x.id === u) || {}).full_name || "Peserta", score_total: s, is_me: p && u === p.id })));
      rows.sort((x, y) => y.score_total - x.score_total);
      return ok(rows.slice(0, a.p_limit || 10).map((r, i) => Object.assign({ rank: i + 1, is_me: false }, r)));
    },
    list_practice_topics(db) {
      const p = me(db), done = (p && db.practice[p.id]) || {};
      return ok(db.topics.slice().sort((x, y) => x.sort_order - y.sort_order).map((t) => {
        const qs = topicQuestions(db, t.id);
        return { id: t.id, section: t.section, name: t.name, premium_only: t.premium_only, total: qs.length, done: qs.filter((q) => done[q.id]).length,
          locked: !topicUnlocked(db, t), packages: db.packages.filter((pk) => pk.topic_ids.includes(t.id)).map((pk) => ({ id: pk.id, name: pk.name, price: pk.price })) };
      }));
    },
    get_practice_questions(db, a) {
      const t = db.topics.find((x) => x.id === a.p_topic);
      if (!t) return err("Topik tidak ditemukan.");
      if (!topicUnlocked(db, t)) return err("Topik ini termasuk paket premium.");
      return ok(topicQuestions(db, t.id).map((q, i) => Object.assign(strip(q, false), { number: i + 1 })));
    },
    check_practice_answer(db, a) {
      const p = me(db), q = withOptions(db, db.questions.find((x) => x.id === a.p_question));
      if (!p || !q) return err("Soal tidak ditemukan.");
      const t = db.topics.find((x) => x.id === q.topic_id);
      if (t && !topicUnlocked(db, t)) return err("Topik ini termasuk paket premium.");
      const o = q.options.find((x) => x.id === a.p_option);
      (db.practice[p.id] = db.practice[p.id] || {})[q.id] = { option: a.p_option, earned: o ? o.points : 0, at: iso(now()) };
      save(db);
      return ok({ earned: o ? o.points : 0, max_points: maxPts(q), options: strip(q, true).options, explanation: q.explanation });
    },
    list_all_materials(db) {
      const open = materiOpen(db);
      return ok(db.materials.map((m) => ({ id: m.id, topic_id: m.topic_id, section: m.section, title: m.title, summary: m.summary, minutes: m.minutes, is_free: m.is_free, locked: !m.is_free && !open })));
    },
    my_materi_access(db) {
      const a = access(db);
      return ok([{ open: materiOpen(db), satuan: [...a.owned].filter((id) => (db.packages.find((p) => p.id === id) || {}).kind === "satuan").length, need: 10 }]);
    },
    search_materials(db, a) {
      const words = String(a.p_q || "").toLowerCase().split(/\s+/).filter(Boolean);
      const open = materiOpen(db);
      return ok(db.materials.map((m) => {
        const text = (m.title + " " + m.summary + " " + m.body).toLowerCase();
        const hits = words.reduce((s, w) => s + (text.split(w).length - 1), 0);
        const i = words.length ? text.indexOf(words[0]) : -1;
        return { id: m.id, title: m.title, summary: m.summary, section: m.section, hits, locked: !m.is_free && !open,
          snippet: i >= 0 && (m.is_free || open) ? m.body.replace(/[#*\n]+/g, " ").slice(Math.max(0, i - 40), i + 120) : "" };
      }).filter((r) => r.hits > 0).sort((x, y) => y.hits - x.hits));
    },
    report_stats(db, a) {
      const fin = db.attempts.filter((t) => t.user_id === a.p_user && t.finished_at);
      const ex = (id) => db.exams.find((e) => e.id === id) || {};
      return ok({ profil: db.profiles.find((x) => x.id === a.p_user) || {},
        tryout: fin.map((t) => ({ title: ex(t.exam_id).title, finished_at: t.finished_at, score_total: t.score_total, passed: t.passed, section_scores: t.section_scores })),
        latihan: [] });
    },
    // ---------- admin ----------
    admin_find_users(db, a) {
      if (!isAdmin(db)) return err("Khusus admin.");
      const qq = String(a.p_q || "").toLowerCase();
      return ok(db.profiles.map((p) => ({ id: p.id, email: (db.users.find((u) => u.id === p.id) || {}).email, full_name: p.full_name, phone: p.phone,
        paket: db.packages.filter((pk) => ownedPackageIds(db, p.id).has(pk.id)).map((pk) => pk.name).join(", ") }))
        .filter((u) => !qq || (u.email + " " + u.full_name + " " + u.phone).toLowerCase().includes(qq)));
    },
    admin_list_accounts(db) {
      if (!isAdmin(db)) return err("Khusus admin.");
      return ok(db.profiles.map((p) => ({ id: p.id, email: (db.users.find((u) => u.id === p.id) || {}).email, full_name: p.full_name, phone: p.phone, city: p.city, role: p.role,
        created_at: p.created_at, last_sign_in_at: ago(5), last_active: ago(5), confirmed: true, source: "Langsung",
        packages: db.user_packages.filter((g) => g.user_id === p.id).map((g) => ({ name: (db.packages.find((x) => x.id === g.package_id) || {}).name, source: g.source, amount: g.amount, created_at: g.created_at, ends_at: g.ends_at, active: !g.ends_at || new Date(g.ends_at) > now() })) })));
    },
    admin_list_grants(db, a) {
      if (!isAdmin(db)) return err("Khusus admin.");
      return ok(db.user_packages.slice().reverse().slice(0, a.p_limit || 50).map((g) => {
        const u = db.users.find((x) => x.id === g.user_id) || {}, pr = db.profiles.find((x) => x.id === g.user_id) || {};
        return { id: g.id, email: u.email, full_name: pr.full_name, package_name: (db.packages.find((x) => x.id === g.package_id) || {}).name, source: g.source, amount: g.amount, note: g.note, created_at: g.created_at, ends_at: g.ends_at, active: !g.ends_at || new Date(g.ends_at) > now() };
      }));
    },
    admin_grant_package(db, a) { return grant(db, a.p_email, a.p_package, a.p_source, a.p_amount, a.p_note, a.p_days ? a.p_days * 1440 : null); },
    admin_gift_package(db, a) { return grant(db, a.p_email, a.p_package, a.p_source, a.p_amount, a.p_note, (a.p_months || 6) * 30 * 1440); },
    admin_ensure_topic_package: (db) => (isAdmin(db) ? ok(null) : err("Khusus admin.")),
    admin_ensure_exam_package: (db) => (isAdmin(db) ? ok(null) : err("Khusus admin.")),
    admin_stats(db, a) {
      if (!isAdmin(db)) return err("Khusus admin.");
      return ok({ total: 0, hari_ini: 0, aktif_hari_ini: 0, akun_total: db.profiles.length, akun_admin: db.profiles.filter((p) => p.role === "admin").length,
        pendaftar: [], premium_aktif: 0, pemilik_paket: [], pembelian: [], paket_laris: [], halaman: [], sumber_daftar: [], sumber_pengunjung: [], daily: [] });
    },
  };
  function grant(db, email, pkgId, source, amount, note, minutes) {
    if (!isAdmin(db)) return err("Khusus admin.");
    const u = db.users.find((x) => x.email === String(email || "").trim().toLowerCase());
    if (!u) return err("Email belum terdaftar.");
    if (!db.packages.some((p) => p.id === pkgId)) return err("Paket tidak ditemukan.");
    const g = { id: uid(), user_id: u.id, package_id: pkgId, source: source || "admin", amount: amount || 0, note: note || "", created_at: iso(now()), ends_at: minutes ? later(minutes) : null };
    db.user_packages.push(g); save(db);
    return ok(g.id);
  }

  // ---------------------------------------------------------------
  //  AUTH
  // ---------------------------------------------------------------
  const listeners = [];
  const emit = (ev, s) => listeners.forEach((cb) => { try { cb(ev, s); } catch (e) {} });
  const sessionFor = (u) => ({ access_token: "demo", user: { id: u.id, email: u.email, user_metadata: u.meta || {} } });
  const auth = {
    async getSession() { return ok({ session: load().session }); },
    async getUser() { const s = load().session; return ok({ user: s ? s.user : null }); },
    async signUp({ email, password, options }) {
      const db = load(); email = String(email).trim().toLowerCase();
      if (db.users.some((u) => u.email === email)) return ok({ user: { id: "x", identities: [] }, session: null });
      const meta = (options && options.data) || {};
      const u = { id: uid(), email, password, meta };
      db.users.push(u);
      db.profiles.push({ id: u.id, full_name: meta.full_name || "", phone: meta.phone || "", city: meta.city || "", role: "siswa", daily_target: 20, created_at: iso(now()) });
      db.session = sessionFor(u); save(db); emit("SIGNED_IN", db.session);
      return ok({ user: Object.assign({ identities: [{}] }, db.session.user), session: db.session });
    },
    async signInWithPassword({ email, password }) {
      const db = load(); const u = db.users.find((x) => x.email === String(email).trim().toLowerCase() && x.password === password);
      if (!u) return { data: {}, error: { message: "Invalid login credentials" } };
      db.session = sessionFor(u); save(db); emit("SIGNED_IN", db.session);
      return ok({ session: db.session, user: db.session.user });
    },
    async signOut() { const db = load(); db.session = null; save(db); emit("SIGNED_OUT", null); return { error: null }; },
    async resetPasswordForEmail() { return ok({}); },
    async updateUser(attrs) {
      const db = load(); if (!db.session) return err("Auth session missing!");
      const u = db.users.find((x) => x.id === db.session.user.id);
      if (attrs.password) u.password = attrs.password;
      if (attrs.email) u.email = attrs.email;
      if (attrs.data) { u.meta = Object.assign({}, u.meta, attrs.data); }
      db.session = sessionFor(u); save(db); emit("USER_UPDATED", db.session);
      return ok({ user: db.session.user });
    },
    onAuthStateChange(cb) {
      listeners.push(cb);
      setTimeout(() => cb("INITIAL_SESSION", load().session), 0);
      return { data: { subscription: { unsubscribe() { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1); } } } };
    },
  };

  const client = {
    auth,
    from: query,
    async rpc(name, args) {
      const db = load(); sweep(db);
      const fn = RPC[name];
      if (!fn) return err("Fungsi " + name + " tidak tersedia di mode demo.");
      try { return fn(db, args || {}); } catch (e) { return err(String(e && e.message || e)); }
    },
    functions: { async invoke() { return err("Pembayaran online tidak tersedia di mode demo."); } },
    storage: { from() { return { async upload() { return err("Unggah berkas tidak tersedia di mode demo."); }, getPublicUrl() { return { data: { publicUrl: "" } }; } }; } },
    channel() { const ch = { on() { return ch; }, subscribe() { return ch; } }; return ch; },
    removeChannel() {},
  };
  window.supabase = { createClient: () => client };

  // ---------------------------------------------------------------
  //  PITA "MODE DEMO"
  // ---------------------------------------------------------------
  function banner() {
    if (document.getElementById("demo-band")) return;
    const b = document.createElement("div");
    b.id = "demo-band";
    b.setAttribute("role", "note");
    b.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:9999;max-width:340px;background:#fff8e1;color:#4a3a00;border:1px solid #f0d27a;border-radius:12px;padding:10px 12px;font:13px/1.45 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.12)";
    b.innerHTML = "<b>Mode demo.</b> Data fiktif, tersimpan di browser ini saja. Akun: <code>siswa@contoh.id</code> / <code>demo1234</code> atau <code>admin@contoh.id</code> / <code>admin1234</code>. " +
      '<button type="button" style="margin-left:4px;border:0;background:none;color:#7a5b00;text-decoration:underline;cursor:pointer;font:inherit">Atur ulang data</button> ' +
      '<button type="button" aria-label="Tutup" style="border:0;background:none;cursor:pointer;font:inherit;float:right">✕</button>';
    const [rs, cl] = b.querySelectorAll("button");
    rs.onclick = () => window.DemoBackend.reset();
    cl.onclick = () => b.remove();
    document.body.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", banner); else banner();
})();
