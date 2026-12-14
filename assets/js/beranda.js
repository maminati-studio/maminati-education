// =====================================================================
//  Beranda Bimbel Contoh: simulator CAT, kalkulator, fitur, strategi
// =====================================================================
(function () {
  const { $, $$, esc, sb, renderTopbar, renderWaButton, waLink } = App;
  renderTopbar("public");
  renderWaButton();

  const C = window.CONFIG;
  const waNum = (C.WHATSAPP || "").replace(/\D/g, "");
  $("#hero-wa").href = waLink("Halo Bimbel Contoh, saya mau tanya info bimbel.");
  $("#foot-wa").href = waLink();
  $("#foot-wa").textContent = "+" + waNum.replace(/^(\d{2})(\d{3})(\d{4})(\d+)$/, "$1 $2-$3-$4");
  $("#foot-ig").href = "https://instagram.com/" + C.INSTAGRAM;
  $("#foot-ig").textContent = "@" + C.INSTAGRAM;
  $("#year").textContent = new Date().getFullYear();

  // ===================================================================
  // 1. SIMULATOR CAT (soal contoh buatan Bimbel Contoh)
  // ===================================================================
  // pts: poin tiap pilihan A-E. TWK/TIU: benar 5, salah 0. TKP: 1-5.
  const QUESTIONS = [
    { sec: "TWK", q: "Sila ketiga Pancasila dilambangkan dengan...",
      o: ["Bintang", "Rantai", "Pohon beringin", "Kepala banteng", "Padi dan kapas"], pts: [0, 0, 5, 0, 0],
      ex: "Sila ketiga, Persatuan Indonesia, dilambangkan dengan pohon beringin." },
    { sec: "TWK", q: "Rumusan Pancasila sebagai dasar negara tercantum dalam Pembukaan UUD 1945 alinea ke...",
      o: ["Pertama", "Kedua", "Ketiga", "Keempat", "Penutup"], pts: [0, 0, 0, 5, 0],
      ex: "Alinea keempat memuat tujuan negara dan rumusan dasar negara Pancasila." },
    { sec: "TIU", q: "Lanjutkan deret berikut: 2, 5, 11, 23, 47, ...",
      o: ["71", "89", "94", "95", "96"], pts: [0, 0, 0, 5, 0],
      ex: "Polanya dikali 2 lalu ditambah 1: 47 × 2 + 1 = 95." },
    { sec: "TIU", q: "Semua peserta yang lulus SKD mengikuti SKB. Rina tidak mengikuti SKB. Kesimpulan yang tepat adalah...",
      o: ["Rina lulus SKD", "Rina tidak lulus SKD", "Rina mungkin lulus SKD", "Rina belum mendaftar", "Tidak dapat disimpulkan"], pts: [0, 5, 0, 0, 0],
      ex: "Jika lulus SKD maka ikut SKB. Rina tidak ikut SKB, jadi Rina tidak lulus SKD." },
    { sec: "TKP", q: "Rekan kerja meminta bantuan menyelesaikan tugasnya, padahal pekerjaan Anda sendiri harus selesai hari ini. Sikap Anda...",
      o: ["Menolak karena itu bukan tugas saya", "Membantunya dan menunda pekerjaan saya", "Menyarankan dia meminta tolong orang lain",
          "Menyelesaikan pekerjaan saya dulu, lalu membantu jika masih ada waktu", "Mengatur waktu agar pekerjaan saya tetap selesai sambil membantunya semampu saya"],
      pts: [1, 2, 3, 4, 5],
      ex: "Jawaban terbaik tetap menyelesaikan tanggung jawab sendiri sekaligus menunjukkan kerja sama." },
    { sec: "TKP", q: "Seorang warga datang mengurus berkas saat jam layanan hampir habis dan antrean masih panjang. Sikap Anda...",
      o: ["Memintanya datang lagi besok", "Melayaninya lebih dulu karena kasihan", "Menyerahkannya kepada petugas lain",
          "Melayani semua antrean meski melewati jam layanan", "Melayani sesuai urutan antrean dan memberi tahu perkiraan waktunya dengan ramah"],
      pts: [2, 1, 3, 4, 5],
      ex: "Pelayanan publik yang baik itu adil (sesuai antrean) dan jelas informasinya." },
  ];
  const MAX = { TWK: 10, TIU: 10, TKP: 10 };
  // Ambang batas SKD dibandingkan secara proporsional: 65/150, 80/175, 166/225
  const PG_RATIO = { TWK: 65 / 150, TIU: 80 / 175, TKP: 166 / 225 };
  const DURATION = 180;

  const cat = { idx: 0, ans: {}, doubt: {}, left: DURATION, timer: null, started: false, done: false };
  const body = $("#cat-body");
  const timerEl = $("#cat-timer");

  function fmt(s) { return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }

  function startTimer() {
    if (cat.started) return;
    cat.started = true;
    cat.timer = setInterval(() => {
      cat.left--;
      timerEl.textContent = fmt(Math.max(cat.left, 0));
      timerEl.classList.toggle("low", cat.left <= 30);
      if (cat.left <= 0) finish();
    }, 1000);
  }

  function renderQuestion() {
    const Q = QUESTIONS[cat.idx];
    const last = cat.idx === QUESTIONS.length - 1;
    body.innerHTML =
      '<div class="cat-grid">' + QUESTIONS.map((_, i) =>
        '<button type="button" data-go="' + i + '" class="' +
          (cat.doubt[i] ? "doubt" : cat.ans[i] !== undefined ? "done" : "") + (i === cat.idx ? " cur" : "") +
          '" aria-label="Soal ' + (i + 1) + '">' + (i + 1) + "</button>").join("") + "</div>" +
      '<div class="cat-q"><span class="sec">' + Q.sec + "</span><p>" + (cat.idx + 1) + ". " + esc(Q.q) + "</p>" +
      '<div class="cat-opts" role="radiogroup">' + Q.o.map((t, i) =>
        '<button type="button" role="radio" aria-checked="' + (cat.ans[cat.idx] === i) + '" data-opt="' + i + '"' +
        (cat.ans[cat.idx] === i ? ' class="sel"' : "") + "><b>" + "ABCDE"[i] + "</b><span>" + esc(t) + "</span></button>").join("") +
      "</div></div>" +
      '<div class="cat-foot">' +
        '<button type="button" class="btn btn-outline" data-nav="-1"' + (cat.idx === 0 ? " disabled" : "") + ">Sebelumnya</button>" +
        '<button type="button" class="btn btn-amber' + (cat.doubt[cat.idx] ? " on" : "") + '" data-doubt>Ragu-ragu</button>' +
        (last ? '<button type="button" class="btn btn-navy" data-finish>Selesai</button>'
              : '<button type="button" class="btn btn-navy" data-nav="1">Selanjutnya</button>') +
      "</div>";
  }

  body.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t || cat.done) return;
    if (t.dataset.restart !== undefined) return;
    startTimer();
    const before = cat.idx;
    let fx = "";
    if (t.dataset.go !== undefined) cat.idx = +t.dataset.go;
    else if (t.dataset.opt !== undefined) { cat.ans[cat.idx] = +t.dataset.opt; fx = "opt"; }
    else if (t.dataset.nav !== undefined) cat.idx = Math.min(Math.max(cat.idx + +t.dataset.nav, 0), QUESTIONS.length - 1);
    else if (t.dataset.doubt !== undefined) { cat.doubt[cat.idx] = !cat.doubt[cat.idx]; fx = "doubt"; }
    else if (t.dataset.finish !== undefined) {
      const empty = QUESTIONS.length - Object.keys(cat.ans).length;
      if (empty > 0 && !cat.warned) {
        cat.warned = true;
        t.textContent = empty + " kosong, tetap selesai?";
        return;
      }
      return finish();
    }
    cat.warned = false;
    renderQuestion();
    // gerak kecil: soal bergeser sesuai arah, pilihan "memantul" saat dipilih
    if (cat.idx !== before) {
      const dx = cat.idx > before ? 20 : -20;
      App.animate($(".cat-q", body), [{ opacity: 0, transform: "translateX(" + dx + "px)" }, { opacity: 1, transform: "none" }], { duration: 280 });
    } else if (fx === "opt") {
      App.animate($(".cat-opts .sel b", body), [{ transform: "scale(.5)" }, { transform: "scale(1.2)" }, { transform: "scale(1)" }], { duration: 320 });
      App.animate($(".cat-grid .cur", body), [{ transform: "scale(.82)" }, { transform: "scale(1)" }], { duration: 260 });
    } else if (fx === "doubt") {
      App.animate($(".cat-grid .cur", body), [{ transform: "scale(.82)" }, { transform: "scale(1)" }], { duration: 260 });
    }
  });

  function finish() {
    if (cat.done) return;
    cat.done = true;
    clearInterval(cat.timer);
    const score = { TWK: 0, TIU: 0, TKP: 0 };
    QUESTIONS.forEach((Q, i) => { if (cat.ans[i] !== undefined) score[Q.sec] += Q.pts[cat.ans[i]]; });
    const rows = ["TWK", "TIU", "TKP"].map((s) => {
      const pct = score[s] / MAX[s];
      const ok = pct >= PG_RATIO[s];
      return { s, v: score[s], pct, ok };
    });
    const weak = rows.filter((r) => !r.ok).map((r) => r.s);
    const verdict = weak.length === 0
      ? "Ketiga subtes di atas ambang. Pertahankan dengan tryout lengkap 110 soal."
      : "Perlu diperkuat: " + (weak.length > 2 ? weak.slice(0, -1).join(", ") + ", dan " + weak[weak.length - 1] : weak.join(" dan ")) + ". Satu subtes di bawah ambang sudah cukup membuat gugur.";

    body.innerHTML =
      '<div class="board">' +
        "<h3>Hasil cek kesiapan</h3>" +
        '<p class="legend">Garis merah = ambang batas SKD yang disetarakan ke 2 soal per subtes.</p>' +
        rows.map((r) =>
          '<div class="row-s"><div><div class="lbl">' + r.s + '</div><div class="st ' + (r.ok ? "st-ok" : "st-no") + '">' +
          (r.ok ? "Aman" : "Belum aman") + '</div></div>' +
          '<div class="bar"><i style="width:0" data-w="' + Math.round(r.pct * 100) + '%"></i><u style="left:' + (PG_RATIO[r.s] * 100).toFixed(1) + '%"></u></div>' +
          '<div class="val">' + r.v + "/" + MAX[r.s] + "</div></div>").join("") +
        '<p style="margin:14px 0 4px;font-weight:600">' + verdict + "</p>" +
        '<p class="small muted" style="margin:0 0 14px">Ini hanya gambaran dari 6 soal contoh, bukan prediksi nilai ujian.</p>' +
        '<div class="row"><a class="btn btn-primary" href="daftar.html">Daftar untuk tryout lengkap</a>' +
        '<button type="button" class="btn btn-outline" data-review>Lihat pembahasan</button>' +
        '<button type="button" class="btn btn-outline" data-restart>Ulangi</button></div>' +
        '<ol class="review hidden" id="cat-review">' + QUESTIONS.map((Q, i) => {
          const best = Q.pts.indexOf(Math.max(...Q.pts));
          const mine = cat.ans[i];
          return "<li><span class=\"k\">" + Q.sec + ".</span> Jawabanmu: " + (mine === undefined ? "kosong" : "ABCDE"[mine] + " (" + Q.pts[mine] + " poin)") +
                 ". Terbaik: " + "ABCDE"[best] + ". " + esc(Q.ex) + "</li>";
        }).join("") + "</ol>" +
      "</div>";
    requestAnimationFrame(() => requestAnimationFrame(() => $$(".board .bar i", body).forEach((i) => (i.style.width = i.dataset.w))));
    App.enter($(".board", body), null, { duration: 380 });
    $("[data-review]", body).addEventListener("click", () => $("#cat-review").classList.toggle("hidden"));
    $("[data-restart]", body).addEventListener("click", () => {
      Object.assign(cat, { idx: 0, ans: {}, doubt: {}, left: DURATION, started: false, done: false, warned: false });
      timerEl.textContent = fmt(DURATION); timerEl.classList.remove("low");
      renderQuestion();
      App.animate($(".cat-q", body), [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 300 });
    });
  }
  renderQuestion();

  // ===================================================================
  // 2. KALKULATOR NILAI SKD
  // ===================================================================
  const PG = { TWK: 65, TIU: 80, TKP: 166 };
  const inputs = { TWK: $("#c-twk"), TIU: $("#c-tiu"), TKP: $("#c-tkp") };
  function clamp(el) {
    const v = Math.round(+el.value || 0);
    el.value = Math.min(Math.max(v, +el.min), +el.max);
  }
  let lastTotal = null, lastOk = null;
  function calc() {
    Object.values(inputs).forEach(clamp);
    const v = { TWK: inputs.TWK.value * 5, TIU: inputs.TIU.value * 5, TKP: +inputs.TKP.value };
    const total = v.TWK + v.TIU + v.TKP;
    const fails = Object.keys(PG).filter((k) => v[k] < PG[k]);
    $("#c-out").innerHTML =
      '<div class="row between"><div><div class="small muted">Total nilai</div><div class="big"><span id="c-total">' + (lastTotal === null ? total : lastTotal) + '</span> <span class="small muted">/ 550</span></div></div>' +
      '<div class="verdict ' + (fails.length ? "st-no" : "st-ok") + '">' + (fails.length ? "Belum lolos ambang" : "Lolos semua ambang") + "</div></div>" +
      '<div class="chips">' + Object.keys(PG).map((k) =>
        '<span class="' + (v[k] >= PG[k] ? "chip-ok" : "chip-no") + '">' + k + " " + v[k] +
        (v[k] >= PG[k] ? "" : " (kurang " + (PG[k] - v[k]) + ")") + "</span>").join("") + "</div>";
    if (lastTotal !== null && lastTotal !== total) App.countUp($("#c-total"), total, { from: lastTotal, dur: 320 });
    const ok = fails.length === 0;
    if (lastOk !== null && lastOk !== ok) App.animate($("#c-out .verdict"), [{ transform: "scale(.8)", opacity: 0 }, { transform: "scale(1.08)", opacity: 1 }, { transform: "scale(1)" }], { duration: 380 });
    lastTotal = total; lastOk = ok;
  }
  $("#calc").addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]");
    if (!b) return;
    const input = $("input", b.parentElement);
    input.value = +input.value + +b.dataset.step;
    calc();
  });
  Object.values(inputs).forEach((el) => el.addEventListener("input", () => { if (el.value !== "") calc(); }));
  Object.values(inputs).forEach((el) => el.addEventListener("blur", calc));
  calc();

  // ===================================================================
  // 3. FITUR BERTAB (contoh tampilan, data ilustrasi)
  // ===================================================================
  const FEATURES = [
    { t: "Materi per bab", d: "Materi TWK, TIU, TKP, dan seleksi lainnya disusun per bab. Baca langsung atau unduh PDF.",
      m: '<div class="mock"><h4>TIU: Deret Angka</h4>' +
         '<div class="li"><span>1. Pola penjumlahan dan perkalian</span><span class="tag">Gratis</span></div>' +
         '<div class="li"><span>2. Deret bertingkat</span><span class="lock">Premium</span></div>' +
         '<div class="li"><span>3. Deret huruf dan campuran</span><span class="lock">Premium</span></div>' +
         '<div class="li"><span>4. Trik cepat menebak pola</span><span class="lock">Premium</span></div></div>' },
    { t: "Latihan soal", d: "Jawab soal per topik. Kunci dan pembahasan langsung muncul setelah kamu menjawab.",
      m: '<div class="mock"><h4>Soal 3 dari 20</h4><p style="margin:0 0 10px">Lanjutkan deret: 3, 6, 12, 24, ...</p>' +
         '<div class="li"><span>A. 36</span></div><div class="li"><span><b>B. 48</b></span><span class="ok">Benar, +5</span></div>' +
         '<div class="ex"><b>Pembahasan:</b> setiap suku dikali 2, jadi 24 &times; 2 = 48.</div></div>' },
    { t: "Tryout sistem CAT", d: "Simulasi ujian lengkap dengan timer, nomor soal, dan tanda ragu-ragu. Nilai dihitung otomatis.",
      m: '<div class="mock"><div class="row between" style="margin-bottom:10px"><h4 style="margin:0">Tryout SKD #1</h4><span class="cat-timer num" style="background:var(--navy);color:#ffffff">78:12</span></div>' +
         '<div class="cat-grid" style="grid-template-columns:repeat(10,1fr)">' +
         Array.from({ length: 30 }, (_, i) => '<button type="button" tabindex="-1" class="' + (i < 17 ? (i === 6 || i === 12 ? "doubt" : "done") : "") + (i === 17 ? " cur" : "") + '">' + (i + 1) + "</button>").join("") +
         '</div><p class="small muted" style="margin:0">Navy = sudah dijawab, kuning = ragu-ragu.</p></div>' },
    { t: "Riwayat nilai", d: "Lihat perkembangan nilaimu dari tryout ke tryout, lengkap dengan pembahasan tiap soal.",
      m: '<div class="mock"><h4>Perkembangan total nilai</h4>' + sparkline([352, 371, 365, 398, 412]) +
         '<div class="li"><span>Tryout SKD #5</span><span class="ok num">412 &middot; Lolos</span></div>' +
         '<div class="li"><span>Tryout SKD #4</span><span class="num">398</span></div></div>' },
    { t: "Kelas online", d: "Jadwal kelas dan link Zoom atau Google Meet muncul di dashboard. Tombolnya aktif saat kelas akan dimulai.",
      m: '<div class="mock"><h4>Jadwal kelas online</h4>' +
         '<div class="li"><span><b>TIU: Penalaran logis</b><br><span class="small muted">Jumat, 19.30 WITA</span></span><span class="btn btn-primary btn-sm">Gabung</span></div>' +
         '<div class="li"><span><b>TWK: Pilar negara</b><br><span class="small muted">Minggu, 19.30 WITA</span></span><span class="btn btn-outline btn-sm">Link kelas</span></div></div>' },
    { t: "Tanya admin", d: "Ada kendala atau pertanyaan soal materi dan pembayaran? Tombol WhatsApp ada di setiap halaman.",
      m: '<div class="mock"><h4>WhatsApp admin</h4><p style="margin:0 0 12px">Hubungi admin Bimbel Contoh langsung dari website, tanpa menyimpan nomor.</p>' +
         '<a class="btn btn-primary" target="_blank" rel="noopener" href="' + waLink("Halo admin Bimbel Contoh, saya mau bertanya.") + '">Chat admin</a></div>' },
  ];
  function sparkline(vals) {
    const w = 400, h = 110, lo = 300, hi = 450;
    const pts = vals.map((v, i) => [20 + (i * (w - 40)) / (vals.length - 1), h - 14 - ((v - lo) / (hi - lo)) * (h - 28)]);
    const pg = h - 14 - ((311 - lo) / (hi - lo)) * (h - 28);
    return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Grafik nilai naik dari 352 ke 412">' +
      '<line x1="10" x2="' + (w - 10) + '" y1="' + pg + '" y2="' + pg + '" stroke="#e5484d" stroke-dasharray="4 4"/>' +
      '<polyline fill="none" style="stroke:var(--strong)" stroke-width="3" pathLength="1" points="' + pts.map((p) => p.join(",")).join(" ") + '"/>' +
      pts.map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="#16e0d2" style="stroke:var(--strong)" stroke-width="2"/>').join("") + "</svg>";
  }
  const tabs = $("#feat-tabs");
  tabs.innerHTML = FEATURES.map((f, i) =>
    '<button type="button" role="tab" id="ft-' + i + '" aria-selected="' + (i === 0) + '" data-i="' + i + '"><b>' + f.t + "</b><span>" + f.d + "</span></button>").join("");
  function showFeature(i, moved) {
    $$("button", tabs).forEach((b) => b.setAttribute("aria-selected", String(+b.dataset.i === i)));
    const stage = $("#feat-stage");
    stage.innerHTML = FEATURES[i].m + '<span class="cap">Contoh tampilan</span>';
    if (moved) {
      App.animate($(".mock", stage), [{ opacity: 0, transform: "translateY(12px) scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 320 });
      App.enter($(".mock", stage), ".li, .ex", { duration: 300 });
      const line = $(".spark polyline", stage);
      if (line) {
        App.animate(line, [{ strokeDasharray: "1", strokeDashoffset: 1 }, { strokeDasharray: "1", strokeDashoffset: 0 }], { duration: 900, easing: "ease-out" });
        $$(".spark circle", stage).forEach((c, k) => App.animate(c, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 150 + k * 170, fill: "backwards" }));
      }
    }
    $("#feat-stage").setAttribute("aria-labelledby", "ft-" + i);
    $("#feat-desc-m").textContent = FEATURES[i].d;
  }
  tabs.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) showFeature(+b.dataset.i, true); });
  tabs.addEventListener("keydown", (e) => {
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const cur = +$('[aria-selected="true"]', tabs).dataset.i;
    const n = (cur + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1) + FEATURES.length) % FEATURES.length;
    showFeature(n, true); $("#ft-" + n).focus();
  });
  showFeature(0);

  // ===================================================================
  // 4. STRATEGI 3 FASE
  // ===================================================================
  const PHASES = [
    { t: "Pahami dasarnya", d: "Kuasai konsep TWK, TIU, dan TKP sebelum mengejar kecepatan.",
      l: ["Baca materi per bab dari yang paling dasar", "Kenali tipe soal yang sering muncul", "Tentukan target nilai tiap subtes", "Susun jadwal belajar harian"] },
    { t: "Perkuat titik lemah", d: "Latihan per topik dan pelajari setiap kesalahan sampai paham.",
      l: ["Latihan soal per topik dengan pembahasan", "Ulangi topik yang nilainya masih rendah", "Tanyakan soal sulit di kelas online", "Latih strategi menjawab TKP"] },
    { t: "Simulasi dan evaluasi", d: "Biasakan diri dengan ujian 100 menit, lalu perbaiki dari hasilnya.",
      l: ["Kerjakan tryout lengkap dengan timer", "Bandingkan nilai dengan ambang batas", "Pantau perkembangan di riwayat nilai", "Atur strategi waktu untuk hari ujian"] },
  ];
  $("#phases").innerHTML = PHASES.map((p, i) =>
    '<div class="phase' + (i === 0 ? " on" : "") + '"><button type="button" data-p="' + i + '" aria-expanded="' + (i === 0) + '" aria-controls="phase-detail">' +
    '<div class="dot">' + (i + 1) + "</div></button><div><button type=\"button\" data-p=\"" + i + '"><h3>' + p.t + "</h3></button><p>" + p.d + "</p></div></div>").join("");
  let curPhase = 0;
  // garis kemajuan berhenti tepat di bulatan tahap yang dipilih (mendatar di layar lebar, tegak di HP)
  function phaseLine() {
    const box = $("#phases"), dots = $$(".phase .dot", box);
    if (!dots.length) return;
    const b = box.getBoundingClientRect(), d0 = dots[0].getBoundingClientRect(), d = dots[curPhase].getBoundingClientRect();
    const vertical = Math.abs(d0.left - dots[dots.length - 1].getBoundingClientRect().left) < 4;
    const len = (vertical ? b.height : b.width) - 48;
    const pos = vertical ? d.top - d0.top : d.left - d0.left;
    box.style.setProperty("--p", len > 0 ? Math.min(1, Math.max(0, pos / len)).toFixed(4) : 0);
  }
  window.addEventListener("resize", phaseLine);
  function showPhase(i, moved) {
    curPhase = i;
    $$(".phase").forEach((el, j) => { el.classList.toggle("on", j <= i); el.classList.toggle("cur", j === i); });
    phaseLine();
    $$("#phases button").forEach((b) => b.setAttribute("aria-expanded", String(+b.dataset.p === i)));
    $("#phase-detail").innerHTML = "<b>Tahap " + (i + 1) + ": " + PHASES[i].t + '</b><ul style="margin-top:10px">' +
      PHASES[i].l.map((x) => "<li>" + x + "</li>").join("") + "</ul>";
    if (moved) {
      App.animate($("#phase-detail b"), [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
      App.enter($("#phase-detail"), "li", { duration: 320 });
    }
  }
  $("#phases").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) showPhase(+b.dataset.p, true); });
  showPhase(0);

  // ===================================================================
  // 5. DATA DARI DATABASE: kelas & acara terdekat
  // ===================================================================
  (async function () {
    if (!sb) return;
    const [{ data: classes }, { data: settings }] = await Promise.all([
      sb.from("classes").select("name, description").order("sort_order"),
      sb.from("settings").select("key, value"),
    ]);
    if (classes && classes.length) {
      $("#prog").innerHTML = classes.map((c) =>
        '<a href="daftar.html"><span class="n">' + esc(c.name) + '</span><span class="d">' + esc(c.description) + '</span><span class="go">Daftar</span></a>').join("");
    }
    const S = Object.fromEntries((settings || []).map((r) => [r.key, r.value]));
    const at = S.event_at ? new Date(S.event_at) : null;
    if (S.event_title && at && !isNaN(at) && at > Date.now()) {
      $("#event-title").textContent = S.event_title;
      $("#event-when").textContent = at.toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
      $("#event-band").classList.remove("hidden");
      const tick = () => {
        let s = Math.max(0, Math.floor((at - Date.now()) / 1000));
        const parts = [["hari", Math.floor(s / 86400)], ["jam", Math.floor(s / 3600) % 24], ["menit", Math.floor(s / 60) % 60], ["detik", s % 60]];
        $("#event-cd").innerHTML = parts.map(([l, v]) => "<span>" + String(v).padStart(2, "0") + "<small>" + l + "</small></span>").join("");
      };
      tick(); setInterval(tick, 1000);
    }
  })();

  // ===================================================================
  // BERITA DARI DATABASE (tabel news): ditambahkan harian lewat sesi admin,
  // tanpa mengunggah ulang website. Kartu lama tetap ada di HTML.
  // ===================================================================
  (async function newsFromDb() {
    const box = $("#berita .news");
    if (!box || !sb) return;
    try {
      const { data, error } = await sb.from("news").select("slug, tag, title, summary, published_on")
        .eq("is_published", true).order("published_on", { ascending: false }).order("created_at", { ascending: false }).limit(5);
      if (error || !data || !data.length) return;
      const tgl = (d) => new Date(d + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
      box.insertAdjacentHTML("afterbegin", data.map((n) => '<a class="news-item" href="berita.html?s=' + encodeURIComponent(n.slug) + '">' +
        '<span class="news-meta"><span class="news-tag">' + esc(n.tag) + '</span><time datetime="' + esc(n.published_on) + '">' + tgl(n.published_on) + "</time></span>" +
        '<span class="news-title">' + esc(n.title) + '</span><span class="news-sum">' + esc(n.summary) + '</span><span class="news-go">Baca selengkapnya</span></a>').join(""));
      // beranda cukup 6 kartu terbaru; selebihnya ada di halaman Semua berita
      $$(".news-item", box).slice(6).forEach((el) => (el.style.display = "none"));
      if (!$("#news-all")) box.insertAdjacentHTML("afterend", '<p id="news-all" class="news-all"><a class="btn btn-outline" href="berita.html">Lihat semua berita</a></p>');
    } catch (e) { /* tabel belum ada: kartu lama tetap tampil */ }
  })();

  // ===================================================================
  // GERAK: muncul saat digulir, angka berjalan, penanda menu aktif
  // ===================================================================
  const revealEls = $$("[data-reveal]");
  const onReveal = (el) => {
    el.classList.add("in");
    // setelah selesai, atribut dilepas agar tidak mengganggu efek hover elemen di dalamnya
    setTimeout(() => { el.removeAttribute("data-reveal"); el.classList.remove("in"); }, 1300);
    if (el.id === "calc" && lastTotal !== null) App.countUp($("#c-total"), lastTotal, { from: 0, dur: 900 });
    if (el.id === "phases") setTimeout(phaseLine, 60);
    $$(".cu", el).forEach((n) => App.countUp(n, +n.dataset.to, { dur: 1100 }));
  };
  if ("IntersectionObserver" in window && !App.reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting && e.boundingClientRect.top >= 0) return;
        io.unobserve(e.target); onReveal(e.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach((el) => io.observe(el));
    window.__reveal = true;
  } else {
    document.documentElement.classList.remove("anim");
  }

  // menu atas menandai bagian yang sedang dibaca
  const navLinks = $$(".topbar .nav a").filter((a) => (a.getAttribute("href") || "").includes("#"));
  if ("IntersectionObserver" in window && navLinks.length) {
    const byId = Object.fromEntries(navLinks.map((a) => [a.getAttribute("href").split("#")[1], a]));
    const seen = new Set();
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id)));
      const cur = Object.keys(byId).filter((id) => seen.has(id)).pop();
      navLinks.forEach((a) => a.classList.toggle("active", a === byId[cur]));
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(byId).forEach((id) => { const sec = document.getElementById(id); if (sec) spy.observe(sec); });
  }

  // cahaya di hero mengikuti kursor (hanya perangkat berkursor)
  const hero = $(".h2-hero");
  if (hero && !App.reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let raf = 0;
    hero.addEventListener("pointermove", (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = hero.getBoundingClientRect();
        hero.style.setProperty("--mx", (e.clientX - r.left) + "px");
        hero.style.setProperty("--my", (e.clientY - r.top) + "px");
      });
    });
  }

  // Di HP (tanpa kursor): ketuk foto untuk efek membesar
  const photo = $(".abdi-photo");
  if (photo) photo.addEventListener("click", () => photo.classList.toggle("tapped"));


  // ===================================================================
  // 7. KALENDER CPNS 2026: tandai tahap selesai / sedang berjalan
  // ===================================================================
  (function kalender() {
    const list = $("#kal"); if (!list) return;
    const d = new Date(); const today = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const items = $$("li", list); const now = [];
    items.forEach((li) => {
      if (li.dataset.to < today) li.classList.add("done");
      else if (li.dataset.from <= today) { li.classList.add("now"); now.push($(".kal-what", li).textContent); }
    });
    const days = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5);
    let label = now.join(" & ");
    if (!label) {
      const next = items.find((li) => li.dataset.from > today);
      label = today < items[0].dataset.from ? "Menunggu pengumuman" : next ? "Berikutnya: " + $(".kal-what", next).textContent + " (" + $(".kal-when", next).textContent + ")" : "Seleksi selesai";
    }
    const reg = items[1].dataset.from, regEnd = items[1].dataset.to;
    if (today < reg) { const n = days(today, reg); label += n === 1 ? " · pendaftaran dibuka besok" : " · pendaftaran dibuka " + n + " hari lagi"; }
    else if (today <= regEnd) { const n = days(today, regEnd); label = "Pendaftaran di SSCASN · " + (n === 0 ? "ditutup hari ini" : n === 1 ? "ditutup besok" : "ditutup " + n + " hari lagi"); }
    $("#kal-now-t").textContent = label;
    const skd = "2027-02-02", skdEnd = "2027-02-21";
    if (today < skd) {
      const n = days(today, skd); $("#kal-skd-n").textContent = n;
      if (App.countUp && !App.reduceMotion) App.countUp($("#kal-skd-n"), n);
    } else if (today <= skdEnd) {
      $("#kal-skd-n").textContent = "SKD"; $("#kal-skd-l").innerHTML = "sedang berlangsung<br><small>cek jadwalmu di SSCASN</small>";
    } else { $(".kal-skd").remove(); }
  })();

  // ===================================================================
  // 6. SAPAAN WHATSAPP (muncul sekali per kunjungan)
  // ===================================================================
  let shown = false;
  try { shown = sessionStorage.getItem("wa_bubble") === "1"; } catch (e) {}
  if (!shown) {
    setTimeout(() => {
      const d = document.createElement("div");
      d.className = "wa-bubble";
      d.innerHTML = "<b>Admin Bimbel Contoh</b>Ada yang ingin ditanyakan soal kelas atau paket belajar? Chat kami lewat WhatsApp.<button type=\"button\" aria-label=\"Tutup\">&times;</button>";
      document.body.appendChild(d);
      $("button", d).addEventListener("click", () => d.remove());
      try { sessionStorage.setItem("wa_bubble", "1"); } catch (e) {}
    }, 6000);
  }
})();
