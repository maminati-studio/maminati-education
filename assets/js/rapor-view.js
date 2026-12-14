// Tampilan lembar rapor (dipakai halaman rapor siswa dan panel admin).
// Saat dicetak / disimpan PDF: halaman 1 biodata, halaman 2 catatan pengajar, halaman 3 tentang Bimbel Contoh.
(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const tgl = (d) => { if (!d) return ""; const x = new Date(d); return x.getDate() + " " + BULAN[x.getMonth()] + " " + x.getFullYear(); };
  const tglPendek = (d) => { const x = new Date(d); return x.getDate() + " " + BULAN[x.getMonth()].slice(0, 3) + " " + x.getFullYear(); };
  const C = window.CONFIG || {};
  const WA = C.WHATSAPP || "620000000000";
  const waTampil = "0" + WA.slice(2).replace(/(\d{3})(\d{4})(\d+)/, "$1-$2-$3");
  const IG = C.INSTAGRAM || "akun.contoh";
  const TT = C.TIKTOK || "akun.contoh";

  // Skala penilaian: teks selalu tampil, titik hanya pelengkap
  const NILAI = ["Tahap Dasar", "Perlu Ditingkatkan", "Cukup Baik", "Baik", "Sangat Baik"];
  const level = (v) => NILAI.findIndex((n) => n.toLowerCase() === String(v || "").trim().toLowerCase()) + 1;

  function meter(v) {
    const n = level(v);
    if (!n) return '<span class="rp-badge rp-l0">' + esc(v || "Belum dinilai") + "</span>";
    let dots = "";
    for (let i = 1; i <= 5; i++) dots += '<i class="' + (i <= n ? "on" : "") + '"></i>';
    return '<span class="rp-badge rp-l' + n + '">' + esc(NILAI[n - 1]) + '</span><span class="rp-dots" aria-hidden="true">' + dots + "</span>";
  }

  function tryoutTable(list, depan) {
    if (!list || !list.length)
      return '<p class="rp-empty">' + esc(depan) + " belum menyelesaikan tryout di website. Setelah tryout dikerjakan, nilainya otomatis masuk ke rapor berikutnya.</p>";
    const keys = [];
    list.forEach((t) => Object.keys(t.section_scores || {}).forEach((k) => { if (!keys.includes(k)) keys.push(k); }));
    return '<table class="rp-tbl"><thead><tr><th>Tanggal</th><th>Paket</th>' + keys.map((k) => '<th class="n">' + esc(k) + "</th>").join("") +
      '<th class="n">Total</th><th>Hasil</th></tr></thead><tbody>' +
      list.map((t) => "<tr><td>" + tglPendek(t.finished_at) + "</td><td>" + esc(t.title) + "</td>" +
        keys.map((k) => '<td class="n">' + esc((t.section_scores || {})[k] ?? "-") + "</td>").join("") +
        '<td class="n"><b>' + esc(t.score_total ?? "-") + "</b></td><td>" +
        (t.passed === true ? '<span class="rp-ok">Lolos ambang batas</span>' : t.passed === false ? '<span class="rp-no">Belum lolos</span>' : "-") +
        "</td></tr>").join("") + "</tbody></table>";
  }

  function latihanTable(list, depan) {
    if (!list || !list.length)
      return '<p class="rp-empty">' + esc(depan) + " belum mengerjakan latihan soal di website.</p>";
    return '<table class="rp-tbl"><thead><tr><th>Bagian</th><th class="n">Soal dikerjakan</th><th class="n">Benar</th><th>Ketepatan</th></tr></thead><tbody>' +
      list.map((l) => {
        const p = l.soal ? Math.round((l.benar / l.soal) * 100) : 0;
        return "<tr><td>" + esc(l.section) + '</td><td class="n">' + l.soal + '</td><td class="n">' + l.benar +
          '</td><td><span class="rp-bar"><i style="width:' + p + '%"></i></span> ' + p + "%</td></tr>";
      }).join("") + "</tbody></table>";
  }

  const rows = (list) => '<dl class="rp-bio">' + list.filter((x) => x && x[0]).map((x) =>
    "<div><dt>" + esc(x[0]) + "</dt><dd>" + (x[1] ? esc(x[1]).replace(/\n/g, "<br>") : '<span class="rp-dash">-</span>') + "</dd></div>").join("") + "</dl>";

  const ICO = (p) => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>";
  const SOS = [
    { qr: "qr-wa.svg", t: "WhatsApp", v: waTampil, s: "Tanya kelas dan pendaftaran", i: ICO('<path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z"/><path d="M8.5 9.5c.5 2.5 2.5 4.5 5 5l1.3-1.3 2 1-.6 1.6c-3.8.2-8-4-7.8-7.8L10 7.4l1 2z"/>') },
    { qr: "qr-ig.svg", t: "Instagram", v: "@" + IG, s: "Info seleksi dan tips belajar", i: ICO('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".8" fill="currentColor"/>') },
    { qr: "qr-tiktok.svg", t: "TikTok", v: "@" + TT, s: "Ikuti untuk konten terbaru", i: ICO('<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.8 2.4 4.6 5 5"/>') },
    { qr: "qr-web.svg", t: "Website", v: "bimbel.example.com", s: "Tryout, latihan, dan materi", i: ICO('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>') },
  ];

  // r: baris student_reports
  function html(r) {
    const st = r.stats || {};
    const pr = st.profil || {};
    const nama = pr.full_name || "Siswa";
    const depan = nama.split(" ")[0];
    const kelas = (pr.kelas || []).join(", ");
    const bio = (r.biodata || []).filter((b) => b && b.label);
    const aspek = (r.aspects || []).filter((a) => a && (a.nama || a.catatan));
    const saran = (r.saran || []).filter((s) => String(s || "").trim());
    const kepala = (judul, no) => '<div class="rp-run"><span>Rapor Belajar, ' + esc(nama) + "</span><span>" + esc(judul) + ", halaman " + no + " dari 3</span></div>";

    return '<article class="rp-sheet">' +
      // ---------- Halaman 1: biodata ----------
      '<div class="rp-page rp-p1">' +
        '<header class="rp-head"><img src="assets/img/logo-mark.png" alt="" width="52" height="52">' +
          '<div class="rp-brand"><b>Bimbel Contoh</b><span>Bimbingan belajar</span></div>' +
          '<div class="rp-title"><h1>Rapor Belajar</h1><span>' + esc(r.period || "") + "</span></div></header>" +
        '<div class="rp-hero"><small>Rapor ini diberikan kepada</small><b>' + esc(nama) + "</b>" +
          (r.target ? "<span>Persiapan seleksi " + esc(r.target) + "</span>" : "") + "</div>" +
        '<section class="rp-sec"><h2>Biodata siswa</h2>' +
          rows([["Nama lengkap", nama]].concat(bio.map((b) => [b.label, b.value]))) + "</section>" +
        '<section class="rp-sec"><h2>Program belajar</h2>' +
          rows([["Target seleksi", r.target], ["Kelas di Bimbel Contoh", kelas], ["Periode rapor", r.period],
                ["Tanggal rapor", tgl(r.created_at || new Date())], ["Pengajar", r.teacher || "Pengajar Bimbel Contoh"]]) + "</section>" +
        '<section class="rp-sec"><h2>Hasil tryout di website</h2>' + tryoutTable(st.tryout, depan) + "</section>" +
        '<section class="rp-sec"><h2>Latihan soal di website</h2>' + latihanTable(st.latihan, depan) + "</section>" +
      "</div>" +

      // ---------- Halaman 2: catatan pengajar ----------
      '<div class="rp-page rp-p2">' + kepala("Catatan pengajar", 2) +
        (r.summary ? '<section class="rp-sec"><h2>Catatan pengajar</h2>' + String(r.summary).split(/\n{2,}/).map((p) => "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>").join("") + "</section>" : "") +
        (aspek.length ? '<section class="rp-sec"><h2>Penilaian</h2><div class="rp-asp">' +
          aspek.map((a) => '<div class="rp-a"><div class="rp-a-top"><b>' + esc(a.nama) + "</b>" + meter(a.nilai) + "</div>" +
            (a.catatan ? "<p>" + esc(a.catatan) + "</p>" : "") + "</div>").join("") +
          '</div><p class="rp-scale">Skala: Tahap Dasar, Perlu Ditingkatkan, Cukup Baik, Baik, Sangat Baik.</p></section>' : "") +
        (saran.length ? '<section class="rp-sec"><h2>Saran dan rencana belajar</h2><ol class="rp-saran">' +
          saran.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ol></section>" : "") +
        '<footer class="rp-foot">' +
          '<div class="rp-signs"><div class="rp-sign"><span>Mengetahui,<br>Orang tua / wali</span><b>&nbsp;</b><small>Nama dan tanda tangan</small></div>' +
          '<div class="rp-sign"><span>Hormat kami,<br>Pengajar</span><b>' + esc(r.teacher || "Pengajar Bimbel Contoh") + "</b><small>Bimbel Contoh</small></div></div></footer>" +
      "</div>" +

      // ---------- Halaman 3: tentang Bimbel Contoh ----------
      '<div class="rp-page rp-p3">' + kepala("Tentang Bimbel Contoh", 3) +
        '<div class="rp-promo">' +
          '<div class="rp-pr-top"><div class="rp-pr-txt"><img src="assets/img/logo-mark.png" alt="" width="44" height="44">' +
            "<h2>Terus belajar bersama Bimbel Contoh</h2>" +
            "<p>Bimbingan belajar persiapan seleksi CPNS, sekolah kedinasan, serta TNI dan Polri. Belajar terarah bersama pengajar, lalu berlatih mandiri kapan saja lewat website.</p></div>" +
            '<img class="rp-pr-foto" src="assets/img/pengajar-kelas.webp" alt="Pengajar Bimbel Contoh mengajar di kelas" width="840" height="937"></div>' +
          '<ul class="rp-pr-list">' +
            "<li><b>Kelas online bersama pengajar</b><span>Senin, Rabu, dan Jumat pukul 19.00 WIB, lengkap dengan rapor perkembangan belajar.</span></li>" +
            "<li><b>Tryout sistem CAT</b><span>Suasana seperti ujian sungguhan, nilai langsung keluar, dan pembahasan setiap soal.</span></li>" +
            "<li><b>Video animasi pembahasan</b><span>Soal hitungan dijelaskan langkah demi langkah seperti di papan tulis.</span></li>" +
            "<li><b>Materi dan latihan per topik</b><span>Ringkasan materi, contoh soal, dan latihan yang bisa diulang tanpa batas.</span></li>" +
          "</ul>" +
          '<h3 class="rp-pr-h">Ikuti dan hubungi kami</h3><p class="rp-pr-sub">Pindai kode QR dengan kamera ponsel.</p>' +
          '<div class="rp-sos">' + SOS.map((s) => '<div class="rp-so"><img src="assets/img/' + s.qr + '" alt="Kode QR ' + esc(s.t) + '" width="96" height="96">' +
            '<div><span class="rp-so-i">' + s.i + "</span><small>" + esc(s.t) + "</small><b>" + esc(s.v) + "</b><span class=\"rp-so-s\">" + esc(s.s) + "</span></div></div>").join("") + "</div>" +
          '<div class="rp-pr-cta"><b>Ada saudara atau teman yang juga sedang bersiap ikut seleksi?</b>' +
            "<span>Ajak mereka mencoba tryout gratis di bimbel.example.com, atau chat admin di WhatsApp " + esc(waTampil) + " untuk info kelas.</span></div>" +
        "</div>" +
      "</div>" +
      "</article>";
  }

  window.RaporView = { html, NILAI, tgl };
})();
