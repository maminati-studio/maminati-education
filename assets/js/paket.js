// Halaman daftar paket soal premium (bisa dibuka tanpa login)
(async function () {
  const { sb, $, esc, errMsg, waLink } = App;
  const session = await App.getSession();
  App.renderTopbar(session ? "app" : "public", "paket.html");
  App.renderWaButton();
  if (App.notConfiguredBanner()) return;
  const me = session ? await App.getProfile() : null;
  const page = $("#page");

  const { data, error } = await sb.rpc("list_packages");
  if (error) { page.innerHTML = '<div class="alert alert-error">Daftar paket gagal dimuat. ' + esc(errMsg(error)) + "</div>"; return; }
  const all = (data || []).filter((p) => p.is_active);
  const bundles = all.filter((p) => p.kind === "bundel");
  const singles = all.filter((p) => p.kind === "satuan");
  const kelas = all.filter((p) => p.kind === "kelas");
  const ownedAll = new Set(all.filter((p) => p.owned).map((p) => p.id));

  const promo = (p) => p.price && p.price_strike && p.price_strike > p.price;
  const C = window.CONFIG || {};
  // Hanya satu gateway yang aktif (config PAY_GATEWAY) agar siswa tidak membayar dobel.
  // Mode uji coba (Sandbox): pembayaran online hanya tampil untuk admin.
  const GW = C.PAY_GATEWAY || (C.MIDTRANS_CLIENT_KEY ? "midtrans" : "");
  const gwReady = GW === "doku" || (GW === "midtrans" && !!C.MIDTRANS_CLIENT_KEY);
  const gwProd = GW === "doku" ? !!C.DOKU_PRODUCTION : !!C.MIDTRANS_PRODUCTION;
  const payOnline = gwReady && (gwProd || !!(me && me.isAdmin));
  const MP = C.MANUAL_PAY || null;
  const manualOK = !!(MP && ((MP.bank && MP.bank.length) || (MP.ewallet && MP.ewallet.number)));
  const manual = !payOnline && manualOK;
  // DOKU: siswa memilih cara bayar dulu; biaya layanan tiap cara terlihat sebelum membayar
  const choose = payOnline && GW === "doku";
  // Transfer manual hanya ditawarkan selama QRIS belum aktif (keputusan pengguna 30 Nov 2026)
  let qrisOn = false;
  if (choose) {
    const { data: pmA } = await sb.from("pay_methods").select("code").eq("is_active", true);
    qrisOn = (pmA || []).some((x) => x.code === "qris");
  }
  const manualInChooser = manualOK && !qrisOn;
  const priceHTML = (p) => '<div class="pk-price"><b>' + (p.price ? App.rupiah(p.price) : "Hubungi admin") + "</b>" +
    (promo(p) ? "<s>" + App.rupiah(p.price_strike) + "</s>" : "") + "</div>" +
    (promo(p) ? '<div class="pk-promo">Promo hemat ' + Math.round((1 - p.price / p.price_strike) * 100) + "%</div>" : "");

  const includes = (p) => {
    const li = [];
    if (p.kind === "bundel") li.push(p.children.length + " paket soal" + (p.question_count ? " (" + p.question_count.toLocaleString("id-ID") + " soal)" : ""));
    else {
      if (p.tryouts.length) li.push(p.tryouts.length + " tryout SKD dengan sistem CAT" + (p.question_count ? " (" + p.question_count + " soal)" : ""));
      if (p.topics.length) li.push(p.tryouts.length ? "Latihan per soal dengan kunci dan pembahasan" : "Latihan " + p.topics.length + " topik dengan kunci dan pembahasan");
    }
    if (p.kind === "bundel") { li.push("Semua materi TWK, TIU, dan TKP ikut terbuka"); li.push("Akses 6 bulan, tanpa batas pengerjaan ulang"); }
    else li.push("Akses 6 bulan, boleh dikerjakan ulang tanpa batas");
    return '<ul class="pk-inc">' + li.map((t) => "<li>" + esc(t) + "</li>").join("") + "</ul>";
  };

  const buyBtn = (p, dark) => {
    if (p.owned) return '<a class="btn ' + (dark ? "btn-primary" : "btn-navy") + ' btn-sm" href="tryout.html">Sudah kamu miliki · Mulai tryout</a>';
    if (!me) return '<a class="btn btn-primary btn-sm" href="masuk.html?next=paket">Masuk untuk membeli</a>';
    if (choose && p.price) return '<button type="button" class="btn btn-primary btn-sm" data-choose="' + esc(p.id) + '">Beli paket ini</button>';
    if (payOnline && p.price) return '<button type="button" class="btn btn-primary btn-sm" data-pay="' + esc(p.id) + '">Bayar ' + App.rupiah(p.price) + "</button>";
    if (manual && p.price) return '<button type="button" class="btn btn-primary btn-sm" data-manual="' + esc(p.id) + '">Beli paket ini</button>';
    const msg = "Halo admin Bimbel Contoh, saya ingin membeli " + p.name + (p.price ? " (" + App.rupiah(p.price) + ")" : "") +
      ". Email akun saya: " + me.email;
    return '<a class="btn btn-primary btn-sm" target="_blank" rel="noopener" data-buy="' + esc(p.id) + '" href="' + esc(waLink(msg)) + '">Beli paket ini</a>';
  };

  const bundleHTML = bundles.map((p) =>
    '<section class="pk-bundle pk-card' + (p.owned ? " owned" : "") + '" id="p-' + p.id + '"><div>' +
      '<span class="chip prem">Paling hemat</span><h2 style="margin-top:10px">' + esc(p.name) + "</h2><p>" + esc(p.description) + "</p>" +
      '<div style="margin-top:14px">' + includes(p) + "</div></div>" +
      '<div style="display:grid;gap:12px;justify-items:start">' + priceHTML(p) +
        (singles.length && !p.owned ? '<p style="font-size:.9rem">Dibanding beli satuan: ' + App.rupiah(singles.reduce((s, x) => s + (x.price || 0), 0)) + "</p>" : "") +
        buyBtn(p, true) + "</div></section>").join("");

  // ---------- Paket Kelas: harga dan pendaftaran lewat admin ----------
  const DAYS = ["Senin", "Rabu", "Jumat"];
  const kelasHTML = kelas.map((p) => {
    const msg = "Halo admin Bimbel Contoh, saya ingin tahu harga dan cara daftar " + p.name + " (kelas online " + App.KELAS.jadwal + ")." + (me ? " Email akun saya: " + me.email : "");
    const inc = ["Kelas online langsung bersama pengajar Bimbel Contoh", "Kuis khusus peserta kelas untuk menguji pemahaman"];
    if (p.tryouts.length) inc.push(p.tryouts.length + " tryout SKD dengan sistem CAT");
    if (p.topics.length) inc.push("Latihan " + p.topics.length + " topik dengan kunci dan pembahasan");
    if (p.children && p.children.length) inc.push("Sudah termasuk " + p.children.map((c) => c.name || c).join(", ") +
      (p.question_count ? " (" + p.question_count.toLocaleString("id-ID") + " soal tryout dan latihan)" : ""));
    inc.push("Semua materi TWK, TIU, dan TKP ikut terbuka");
    return '<section class="pk-kelas pk-card' + (p.owned ? " owned" : "") + '" id="kelas">' +
      '<div class="pk-kelas-main"><span id="p-' + p.id + '"></span><span class="chip ' + (p.owned ? "ok" : "prem") + '">' + (p.owned ? "Kamu peserta kelas" : "Belajar bareng pengajar") + "</span>" +
        '<h2>' + esc(p.name) + "</h2><p>" + esc(p.description) + "</p>" +
        '<ul class="pk-inc">' + inc.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul></div>" +
      '<div class="pk-kelas-side"><div class="pk-jadwal" aria-label="Jadwal kelas"><span class="pk-jadwal-k">Jadwal kelas</span>' +
          '<div class="pk-days">' + DAYS.map((d) => "<b>" + d + "</b>").join("") + '</div><span class="pk-time">19.00 WIB</span></div>' +
        (p.owned
          ? '<div class="pk-kelas-acts"><a class="btn btn-primary btn-sm" href="tryout.html?jenis=kuis">Buka kuis</a><a class="btn btn-outline btn-sm" href="dashboard.html#jadwal">Lihat jadwal</a></div>'
          : '<p class="pk-kelas-price">Harga dan info lebih lanjut: <b>chat admin</b></p>' +
            '<a class="btn btn-primary btn-sm" target="_blank" rel="noopener" href="' + esc(waLink(msg)) + '">Chat admin via WhatsApp</a>') +
      "</div></section>";
  }).join("");

  const cardHTML = (p) =>
    '<article class="xcard pk-card' + (p.owned ? " owned" : "") + '" id="p-' + p.id + '">' +
      '<div class="meta">' + (p.owned ? '<span class="chip ok">Milikmu</span>' : '<span class="chip">Satuan</span>') + "</div>" +
      "<h3>" + esc(p.name) + "</h3>" +
      priceHTML(p) + includes(p) + '<div class="acts">' + buyBtn(p) + "</div></article>";

  page.innerHTML =
    (me ? '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' : "") +
    '<div class="pk-head"><h1>Pilih paket belajar</h1><p>Beli hanya paket yang kamu butuhkan, atau ambil semuanya sekaligus. ' +
      "<b>Semua materi belajar</b> terbuka untuk pemilik <b>Semua Paket Soal</b>, <b>Paket Kelas</b>, atau minimal <b>10 paket satuan</b>. Materi pertama di tiap bagian, 10 soal latihan pertama di topik umum, dan satu tryout SKD lengkap (<a href=\"tryout.html\">Paket Belajar 2</a>) tetap gratis.</p></div>" +
    (me && ownedAll.size ? '<div class="alert alert-info">Kamu sudah punya ' + ownedAll.size + " paket. Paket yang sudah dimiliki ditandai <b>Milikmu</b>.</div>" : "") +
    (all.length ? bundleHTML + kelasHTML + (singles.length ? '<h2 class="sec-label">Paket satuan</h2><p class="muted" style="margin:-4px 0 14px">Setiap paket satuan berlaku 6 bulan sejak aktif dan boleh dikerjakan ulang tanpa batas. Kumpulkan minimal 10 paket satuan yang masih aktif untuk membuka semua materi belajar.</p><div class="list-cards">' + singles.map(cardHTML).join("") + "</div>" : "")
                : '<div class="card">Paket sedang disiapkan admin. Hubungi admin lewat tombol WhatsApp untuk info terbaru.</div>') +
    '<h2 class="sec-label" style="margin-top:34px">Cara membeli</h2><ol class="pk-steps">' +
      (choose
        ? "<li><b>Pilih paket</b>Tekan tombol Beli pada paket yang kamu mau. Kamu perlu masuk ke akunmu dulu.</li>" +
          "<li><b>Pilih cara bayar</b>Total tiap cara bayar, termasuk biaya layanannya, terlihat sebelum kamu membayar." + (manualInChooser ? " Transfer manual tanpa biaya layanan." : "") + "</li>" +
          "<li><b>Bayar</b>Ikuti petunjuk di halaman pembayaran. Tagihan berlaku 60 menit.</li>" +
          "<li><b>Paket aktif</b>Otomatis begitu pembayaran berhasil, tanpa kirim bukti." + (manualInChooser ? " Untuk transfer manual, admin mengaktifkan paket setelah bukti dicek." : "") + "</li>"
        : payOnline
        ? "<li><b>Pilih paket</b>Tekan tombol Bayar pada paket yang kamu mau. Kamu perlu masuk ke akunmu dulu.</li>" +
          "<li><b>Scan QRIS</b>Bayar dari aplikasi apa saja: GoPay, OVO, DANA, ShopeePay, atau m-banking (BRI, BNI, Mandiri, BSI, dan lainnya).</li>" +
          "<li><b>Paket aktif otomatis</b>Begitu pembayaran berhasil, paket langsung terbuka di akunmu tanpa perlu kirim bukti bayar.</li>" +
          "<li><b>Ada kendala?</b>Hubungi admin lewat WhatsApp dan sebutkan nomor pesananmu.</li>"
        : manual
        ? "<li><b>Pilih paket</b>Tekan tombol Beli pada paket yang kamu mau. Kamu perlu masuk ke akunmu dulu.</li>" +
          "<li><b>Transfer</b>Bayar sesuai harga paket ke rekening BNI atau e-wallet (GoPay, ShopeePay, DANA, OVO) yang ditampilkan.</li>" +
          "<li><b>Kirim bukti</b>Tekan tombol kirim bukti. WhatsApp admin terbuka dengan nama paket dan email akunmu, lalu lampirkan foto bukti transfer.</li>" +
          "<li><b>Paket aktif</b>Admin mengaktifkan paket di akunmu setelah pembayaran dicek. Muat ulang halaman, tryout dan latihannya langsung terbuka.</li>"
        : "<li><b>Pilih paket</b>Tekan tombol Beli pada paket yang kamu mau. Kamu perlu masuk ke akunmu dulu.</li>" +
          "<li><b>Chat admin</b>Pesan WhatsApp sudah terisi nama paket dan email akunmu. Admin akan mengirim cara pembayaran.</li>" +
          "<li><b>Bayar</b>Selesaikan pembayaran sesuai petunjuk admin, lalu kirim bukti bayar.</li>" +
          "<li><b>Paket aktif</b>Admin mengaktifkan paket di akunmu. Muat ulang halaman, tryout dan latihannya langsung terbuka.</li>") +
    "</ol>" +
    (kelas.length ? '<p class="muted" style="font-size:.9rem;margin-top:14px"><b>Paket Kelas</b> tidak dibeli lewat tombol di atas. Harga dan pendaftarannya lewat chat admin.</p>' : "") +
    '<p class="muted" style="font-size:.88rem;margin-top:14px">Dengan membeli paket, kamu menyetujui <a href="syarat.html">Syarat &amp; Ketentuan serta Kebijakan Pengembalian Dana</a>.</p>' +
    '<div id="pay-hist"></div>';

  // ---------- Jendela bayar: pilih cara bayar (DOKU) dan transfer manual ----------
  if (manual || choose) {
    const dlg = document.createElement("dialog");
    dlg.className = "pay-dlg"; document.body.appendChild(dlg);
    const closeX = '<form method="dialog" class="pay-x"><button aria-label="Tutup">&times;</button></form>';
    const row = (label, show, raw) => '<div class="pay-acc"><div><div class="pay-k">' + esc(label) + '</div><div class="pay-no">' + esc(show) +
      '</div><div class="pay-own">a.n. ' + esc(MP.owner) + '</div></div><button type="button" class="btn btn-outline btn-sm" data-copy="' + esc(raw) + '">Salin</button></div>';
    const manualHTML = (p, canBack) => {
      const msg = "Halo admin Bimbel Contoh, saya sudah transfer " + App.rupiah(p.price) + " untuk " + p.name +
        ". Email akun saya: " + me.email + ". Bukti transfer saya lampirkan.";
      return closeX + (canBack ? '<button type="button" class="pay-back" data-back>&larr; Ganti cara bayar</button>' : "") +
        "<h2>Bayar " + esc(p.name) + "</h2>" +
        '<div class="pay-total"><span>Total transfer</span><b>' + App.rupiah(p.price) + '</b><button type="button" class="btn btn-outline btn-sm" data-copy="' + p.price + '">Salin</button></div>' +
        "<p class=\"muted\" style=\"margin:0 0 10px\">Transfer tepat sesuai nominal ke salah satu tujuan berikut:</p>" +
        (MP.bank || []).map((x) => row("Bank " + x.name, x.show || x.number, x.number)).join("") +
        (MP.ewallet && MP.ewallet.number ? row(MP.ewallet.names, MP.ewallet.show || MP.ewallet.number, MP.ewallet.number) : "") +
        '<ol class="pay-steps"><li>Transfer sesuai nominal di atas.</li><li>Tekan tombol di bawah dan lampirkan foto/screenshot bukti transfer di WhatsApp.</li><li>Admin mengaktifkan paketmu setelah pembayaran dicek.</li></ol>' +
        '<a class="btn btn-primary" style="width:100%;justify-content:center;text-align:center" target="_blank" rel="noopener" href="' + esc(waLink(msg)) + '">Kirim bukti transfer via WhatsApp</a>' +
        '<p class="muted" style="font-size:.8rem;margin:10px 0 0">Pastikan nama penerima <b>' + esc(MP.owner) + '</b>. Admin tidak pernah meminta transfer ke rekening lain.</p>';
    };

    // Pilihan cara bayar. Total = harga paket + biaya layanan cara bayar itu (dari database, sama dengan yang ditagihkan).
    let cur = null; // { p, methods }
    const opt = (code, label, hint, total, fee) =>
      '<label class="pay-opt"><input type="radio" name="pm" value="' + esc(code) + '" data-total="' + total + '">' +
        '<span><b>' + esc(label) + "</b><small>" + esc(hint) + '</small><span class="pay-opt-sum">Total ' + App.rupiah(total) +
        (fee > 0 ? " (termasuk biaya layanan " + App.rupiah(fee) + ")" : " (tanpa biaya layanan)") + "</span></span></label>";
    const manualDest = () => [(MP.bank || []).map((x) => "rekening " + x.name).join(", "), MP.ewallet && MP.ewallet.number ? "e-wallet" : ""].filter(Boolean).join(" atau ");
    const chooserHTML = () => {
      const p = cur.p;
      const opts = cur.methods.map((m) => opt(m.code, m.label, m.hint, m.total, m.fee));
      const qrisNow = cur.methods.some((m) => m.code === "qris");
      if (manualInChooser && !qrisNow) opts.push(opt("manual", "Transfer manual", "Transfer langsung ke " + manualDest() + " Bimbel Contoh, lalu kirim bukti transfer lewat WhatsApp. Paket diaktifkan admin setelah bukti dicek.", p.price, 0));
      if (!opts.length) return closeX + "<h2>Beli " + esc(p.name) + '</h2><div class="alert alert-info" style="margin:0">Pembayaran online sedang tidak tersedia. Silakan hubungi admin lewat tombol WhatsApp.</div>';
      return closeX + "<h2>Pilih cara bayar</h2>" +
        '<p class="pay-for">' + esc(p.name) + ", harga paket " + App.rupiah(p.price) + "</p>" +
        '<div class="pay-opts" role="radiogroup" aria-label="Cara bayar">' + opts.join("") + "</div>" +
        (!cur.methods.some((m) => m.code === "qris") && manualInChooser
          ? '<p class="pay-note"><b>Pembayaran QRIS sedang tidak tersedia untuk sementara.</b> Kalau ingin bayar tanpa biaya layanan, pilih <b>Transfer manual</b>: transfer langsung ke rekening Bimbel Contoh, lalu kirim bukti transfernya lewat WhatsApp.</p>' : "") +
        '<div id="pay-err" role="alert"></div>' +
        '<button type="button" class="btn btn-primary" id="pay-go" style="width:100%;justify-content:center" disabled>Pilih cara bayar dulu</button>' +
        '<p class="muted" style="font-size:.8rem;margin:10px 0 0">Biaya layanan adalah biaya dari penyedia pembayaran, besarnya berbeda untuk tiap cara bayar. Total yang tertulis adalah jumlah akhir yang kamu bayar.</p>';
    };
    const picked = () => dlg.querySelector('input[name="pm"]:checked');

    page.addEventListener("click", async (ev) => {
      const bm = ev.target.closest("[data-manual]");
      if (bm) {
        const p = all.find((x) => x.id === bm.dataset.manual); if (!p) return;
        dlg.innerHTML = manualHTML(p, false); dlg.showModal(); return;
      }
      const bc = ev.target.closest("[data-choose]"); if (!bc) return;
      const p = all.find((x) => x.id === bc.dataset.choose); if (!p) return;
      App.setLoading(bc, true, "Memuat...");
      const { data: ml } = await sb.rpc("list_pay_methods", { p_package: p.id });
      App.setLoading(bc, false);
      cur = { p, methods: Array.isArray(ml) ? ml : [] };
      dlg.innerHTML = chooserHTML(); dlg.showModal();
    });
    dlg.addEventListener("change", (ev) => {
      const r = ev.target.closest('input[name="pm"]'); if (!r) return;
      const go = dlg.querySelector("#pay-go"); if (!go) return;
      go.disabled = false;
      go.textContent = r.value === "manual" ? "Lihat tujuan transfer" : "Lanjut bayar " + App.rupiah(Number(r.dataset.total));
      const er = dlg.querySelector("#pay-err"); if (er) er.innerHTML = "";
    });
    dlg.addEventListener("click", async (ev) => {
      if (ev.target === dlg) return dlg.close();
      const c = ev.target.closest("[data-copy]");
      if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = "Tersalin"; setTimeout(() => (c.textContent = "Salin"), 1500); } catch (e) {} return; }
      if (ev.target.closest("[data-back]") && cur) { dlg.innerHTML = chooserHTML(); return; }
      const go = ev.target.closest("#pay-go"); if (!go || !cur) return;
      const r = picked(); if (!r) return;
      if (r.value === "manual") { dlg.innerHTML = manualHTML(cur.p, true); return; }
      // DOKU Checkout: siswa dibawa ke halaman bayar DOKU, lalu kembali ke halaman ini
      App.setLoading(go, true, "Menyiapkan tagihan...");
      try {
        const { data: res, error: fe } = await sb.functions.invoke("bayar-doku", { body: { package_id: cur.p.id, method: r.value } });
        if (fe || !res || !res.url) throw await fnError(res, fe, "Tagihan gagal dibuat.");
        location.href = res.url;
      } catch (err) {
        App.setLoading(go, false);
        const er = dlg.querySelector("#pay-err");
        if (er) er.innerHTML = '<div class="alert alert-error" style="margin:0 0 12px">' + esc(err.message) + (manualInChooser ? " Kamu bisa mencoba lagi atau memilih transfer manual." : "") + "</div>";
      }
    });
  }

  // ---------- Pembayaran online (Midtrans Snap) ----------
  const loadSnap = () => new Promise((res, rej) => {
    if (window.snap) return res();
    const sc = document.createElement("script");
    sc.src = (C.MIDTRANS_PRODUCTION ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com") + "/snap/snap.js";
    sc.setAttribute("data-client-key", C.MIDTRANS_CLIENT_KEY);
    sc.onload = () => res(); sc.onerror = () => rej(new Error("Halaman pembayaran gagal dimuat. Periksa koneksi internet."));
    document.head.appendChild(sc);
  });
  const waitOwned = async (pkgId) => {
    for (let i = 0; i < 20; i++) {
      const { data: d } = await sb.rpc("list_packages");
      if ((d || []).some((x) => x.id === pkgId && x.owned)) return true;
      await new Promise((r) => setTimeout(r, 3000));
    }
    return false;
  };
  const note = (html, kind) => {
    let n = $("#pay-note");
    if (!n) { n = document.createElement("div"); n.id = "pay-note"; page.prepend(n); }
    n.className = "alert alert-" + (kind || "info"); n.innerHTML = html; n.scrollIntoView({ block: "center" });
  };
  const fnError = async (r, fe, fallback) => {
    let msg = r && r.error;
    if (!msg && fe && fe.context && fe.context.json) { try { msg = (await fe.context.json()).error; } catch (e) {} }
    return new Error(msg || (fe && fe.message) || fallback);
  };
  page.addEventListener("click", async (ev) => {
    const btn = ev.target.closest("[data-pay]"); if (!btn) return;
    const pkgId = btn.dataset.pay;
    App.setLoading(btn, true, "Menyiapkan...");
    try {
      await loadSnap();
      const { data: r, error: fe } = await sb.functions.invoke("bayar", { body: { package_id: pkgId } });
      if (fe || !r || !r.token) {
        let msg = r && r.error;
        if (!msg && fe && fe.context && fe.context.json) { try { msg = (await fe.context.json()).error; } catch (e) {} }
        throw new Error(msg || (fe && fe.message) || "Tagihan gagal dibuat.");
      }
      App.setLoading(btn, false);
      window.snap.pay(r.token, {
        onSuccess: async () => {
          note("Pembayaran berhasil. Sedang mengaktifkan paketmu...", "ok");
          const ok = await waitOwned(pkgId);
          if (ok) { note("Paket sudah aktif. Selamat belajar!", "ok"); setTimeout(() => location.reload(), 1500); }
          else note("Pembayaran diterima, tetapi paket belum aktif. Muat ulang halaman beberapa menit lagi, atau hubungi admin dengan nomor pesanan <b>" + esc(r.order_id) + "</b>.", "info");
        },
        onPending: () => note("Pembayaran belum selesai. Selesaikan pembayaran (QR berlaku 60 menit), paket akan aktif otomatis.", "info"),
        onError: () => note("Pembayaran gagal. Coba lagi atau pilih metode lain.", "error"),
        onClose: () => {},
      });
    } catch (err) {
      App.setLoading(btn, false);
      note(esc(err.message) + ' Kamu juga bisa membeli lewat <a href="' + esc(waLink("Halo admin Bimbel Contoh, saya ingin membeli paket. Email akun saya: " + (me ? me.email : ""))) + '" target="_blank" rel="noopener">WhatsApp admin</a>.', "error");
    }
  });
  const qs = new URLSearchParams(location.search);
  // Tanya status tagihan langsung ke DOKU; hasilnya "paid", "pending", atau "expired"
  const cekDoku = async (orderId) => {
    try {
      const { data } = await sb.functions.invoke("cek-doku", { body: { order_id: orderId } });
      return (data && data.status) || "";
    } catch (_) { return ""; }
  };
  if (me && !(qs.get("bayar") === "doku" && qs.get("order"))) {
    // Tagihan DOKU yang masih "menunggu" (24 jam terakhir) dicek ulang di latar belakang
    (async () => {
      const { data: mine } = await sb.rpc("my_payments");
      const since = Date.now() - 24 * 3600 * 1000;
      const wait = (mine || []).filter((x) => x.provider === "doku" && x.status === "pending" && new Date(x.created_at).getTime() > since).slice(0, 3);
      let paid = false;
      for (const x of wait) if ((await cekDoku(x.order_id)) === "paid") paid = true;
      if (paid) {
        note("Pembayaranmu sudah kami terima dan paket sudah aktif. Memuat ulang halaman...", "ok");
        setTimeout(() => location.reload(), 2000);
      }
    })().catch(() => {});
  }
  if (qs.get("bayar") === "doku" && qs.get("order") && me) {
    // Kembali dari halaman DOKU: cek status pesanan beberapa kali
    const oid = qs.get("order");
    note("Mengecek pembayaran <b>" + esc(oid) + "</b>...", "info");
    (async () => {
      for (let i = 0; i < 15; i++) {
        // Sesekali tanya langsung ke DOKU, untuk jaga-jaga bila notifikasinya terlambat
        if ([0, 3, 7, 11, 14].includes(i)) await cekDoku(oid);
        const { data: h } = await sb.rpc("my_payments");
        const p = (h || []).find((x) => x.order_id === oid);
        if (p && p.status === "paid") {
          note("Pembayaran berhasil dan paket <b>" + esc(p.package) + "</b> sudah aktif. Selamat belajar!", "ok");
          setTimeout(() => { location.href = "paket.html"; }, 2500);
          return;
        }
        if (p && (p.status === "expired" || p.status === "failed")) { note("Tagihan <b>" + esc(oid) + "</b> sudah tidak berlaku. Silakan tekan tombol bayar lagi.", "error"); return; }
        await new Promise((r) => setTimeout(r, 4000));
      }
      note("Pembayaranmu belum kami terima. Jika sudah membayar, paket aktif otomatis dalam beberapa menit; muat ulang halaman ini nanti. Jika ada kendala, hubungi admin dengan nomor pesanan <b>" + esc(oid) + "</b>.", "info");
    })();
  }
  if (qs.get("bayar") === "selesai") note("Terima kasih. Jika pembayaran berhasil, paket aktif otomatis dalam beberapa saat. Muat ulang halaman ini bila belum terlihat.", "info");
  if (me && payOnline) {
    const { data: hist } = await sb.rpc("my_payments");
    const rows = (hist || []).slice(0, 10);
    if (rows.length) {
      const lbl = { pending: "Menunggu pembayaran", paid: "Berhasil", failed: "Gagal", expired: "Kedaluwarsa", refund: "Dikembalikan" };
      $("#pay-hist").innerHTML = '<h2 class="sec-label" style="margin-top:30px">Riwayat pembayaran</h2><div class="card" style="padding:0;overflow:auto"><table class="pk-hist"><thead><tr><th>Tanggal</th><th>Paket</th><th>Nominal</th><th>Status</th></tr></thead><tbody>' +
        rows.map((x) => "<tr><td>" + esc(App.fmtDate(x.created_at, true)) + "<br><small class=\"muted\">" + esc(x.order_id) + "</small></td><td>" + esc(x.package) + "</td><td>" + App.rupiah(x.amount) + (x.fee > 0 ? '<br><small class="muted">termasuk biaya layanan ' + App.rupiah(x.fee) + "</small>" : "") + "</td><td>" +
          esc(lbl[x.status] || x.status) + (x.redirect_url ? ' · <a href="' + esc(x.redirect_url) + '" target="_blank" rel="noopener">Lanjutkan bayar</a>' : "") + "</td></tr>").join("") + "</tbody></table></div>";
    }
  }

  if (location.hash) { const t = document.querySelector(location.hash); if (t) t.scrollIntoView({ block: "center" }); }
  App.enter(page, ".pk-head, .pk-bundle, .xcard, .pk-steps li", { duration: 380 });
})();
