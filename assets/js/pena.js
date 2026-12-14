/* Bimbel Contoh: pulpen coret untuk menjelaskan di layar (admin dan guru).
   - Coretan hanya ada di layar ini: tidak disimpan, tidak dikirim ke siswa, hilang saat halaman ditutup.
   - Coretan menempel pada isi halaman (ikut tergulir), digambar ulang di kanvas setinggi layar.
   - Mouse, sentuh, dan stylus. Saat menggambar dengan jari, geser dua jari untuk menggulir.
     Bila stylus terdeteksi, satu jari dipakai untuk menggulir (telapak tangan tidak tercoret).
   Dimuat di materi.html, latihan.html, hasil.html. */
(function () {
  "use strict";
  if (window.__pena) return;
  window.__pena = true;

  const WARNA = [
    { k: "merah", c: "#e5484d", n: "Merah" },
    { k: "biru", c: "#2563eb", n: "Biru" },
    { k: "hijau", c: "#0b8f88", n: "Hijau toska" },
    { k: "gelap", c: "#12302e", n: "Gelap" },
  ];
  const UKURAN = [{ w: 2, n: "Tipis" }, { w: 4, n: "Sedang" }, { w: 8, n: "Tebal" }];
  const STABILO = { c: "#ffcf3f", w: 22 };
  const R_HAPUS = 14;

  const ICON = {
    pen: '<path d="M4 20l1.2-4.3L15.6 5.3a2 2 0 0 1 2.8 0l.3.3a2 2 0 0 1 0 2.8L8.3 18.8z"/><path d="M13.5 7.5l3 3"/>',
    stabilo: '<path d="M9 15l-3 3v2h6l2-2"/><path d="M9 15l6.5-9.5a2 2 0 0 1 2.9-.4l.5.4a2 2 0 0 1 .4 2.9L12 18"/><path d="M9 15l3 3"/>',
    hapus: '<path d="M7 20h10"/><path d="M5.5 14.5l8-8a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L12 18H9z"/><path d="M9.5 10.5l4 4"/>',
    undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12h-2" transform="translate(0,-6)"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    mata: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    mataTutup: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    tutup: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const svg = (k) => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[k] + "</svg>";

  const CSS = `
  .pena-cv { position: fixed; inset: 0; z-index: 15; pointer-events: none; touch-action: auto; }
  .pena-cv.on { pointer-events: auto; touch-action: none; cursor: crosshair; }
  .pena-cv.hapus { cursor: cell; }
  .pena-cv.sembunyi { visibility: hidden; }
  .pena-fab, .pena-bar { font-family: inherit; }
  .pena-fab { position: fixed; top: 76px; right: 16px; z-index: 45; display: inline-flex; align-items: center; gap: 8px;
    border: 0; border-radius: 999px; padding: 10px 16px 10px 12px; background: #12302e; color: #ffffff; font-weight: 700; font-size: .92rem;
    box-shadow: 0 10px 24px -10px rgba(18, 48, 46, .7); cursor: pointer; }
  .pena-fab:hover { background: #1b4643; }
  .pena-fab .dot { width: 8px; height: 8px; border-radius: 50%; background: #16e0d2; display: none; }
  .pena-fab.ada .dot { display: inline-block; }
  .pena-bar { position: fixed; top: 76px; left: 50%; transform: translateX(-50%); z-index: 45; display: none; align-items: center; gap: 4px; width: max-content;
    flex-wrap: wrap; justify-content: center; max-width: calc(100vw - 20px); padding: 6px; border-radius: 16px; background: #12302e; color: #ffffff;
    box-shadow: 0 14px 30px -12px rgba(18, 48, 46, .75); }
  .pena-bar.buka { display: flex; }
  .pena-bar button { border: 0; background: transparent; color: inherit; width: 38px; height: 38px; border-radius: 10px; display: inline-grid; place-items: center; cursor: pointer; }
  .pena-bar button:hover { background: rgba(255, 255, 255, .1); }
  .pena-bar button[aria-pressed="true"] { background: rgba(22, 224, 210, .22); box-shadow: inset 0 0 0 2px #16e0d2; }
  .pena-bar button:focus-visible, .pena-fab:focus-visible { outline: 3px solid #ffcf3f; outline-offset: 2px; }
  .pena-bar button:disabled { opacity: .35; cursor: default; background: transparent; }
  .pena-bar .sw { width: 18px; height: 18px; border-radius: 50%; box-shadow: 0 0 0 2px rgba(255, 255, 255, .85); }
  .pena-bar .uk { border-radius: 50%; background: #ffffff; }
  .pena-bar .sep { width: 1px; height: 26px; background: rgba(255, 255, 255, .18); margin: 0 4px; }
  .pena-bar .selesai { width: auto; padding: 0 14px; font-weight: 700; font-size: .9rem; background: #16e0d2; color: #12302e; }
  .pena-bar .selesai:hover { background: #4ff0e5; }
  .pena-tip { position: fixed; top: 128px; left: 50%; transform: translateX(-50%); z-index: 45; background: rgba(18, 48, 46, .92); color: #ffffff;
    padding: 8px 14px; border-radius: 10px; font-size: .84rem; pointer-events: none; opacity: 0; transition: opacity .3s; max-width: calc(100vw - 32px); text-align: center; }
  .pena-tip.tampil { opacity: 1; }
  @media (max-width: 560px) {
    .pena-bar { top: 70px; gap: 2px; padding: 4px; }
    .pena-bar button { width: 34px; height: 34px; }
    .pena-bar .sep { display: none; }
    .pena-fab { top: 72px; right: 10px; padding: 9px 12px 9px 10px; }
    .pena-fab .lbl { display: none; }
  }
  @media print { .pena-cv, .pena-fab, .pena-bar, .pena-tip { display: none !important; } }
  `;

  async function mulai() {
    if (!window.App || !App.getProfile) return;
    let me = null;
    try { me = await App.getProfile(); } catch (e) { return; }
    if (!me || !(me.isAdmin || me.role === "guru")) return;
    pasang();
  }

  function pasang() {
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    const cv = document.createElement("canvas"); cv.className = "pena-cv"; cv.setAttribute("aria-hidden", "true");
    const ctx = cv.getContext("2d");
    document.body.appendChild(cv);

    const fab = document.createElement("button");
    fab.type = "button"; fab.className = "pena-fab";
    fab.title = "Coret di layar untuk menjelaskan (hanya terlihat di layarmu)";
    fab.innerHTML = svg("pen") + '<span class="lbl">Coret</span><span class="dot" aria-hidden="true"></span>';
    document.body.appendChild(fab);

    const bar = document.createElement("div");
    bar.className = "pena-bar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Alat coret");
    bar.innerHTML =
      '<button type="button" data-alat="pen" title="Pulpen (P)" aria-label="Pulpen">' + svg("pen") + "</button>" +
      '<button type="button" data-alat="stabilo" title="Stabilo (S)" aria-label="Stabilo">' + svg("stabilo") + "</button>" +
      '<button type="button" data-alat="hapus" title="Penghapus (E): sapukan ke coretan" aria-label="Penghapus">' + svg("hapus") + "</button>" +
      '<span class="sep"></span>' +
      WARNA.map((w) => '<button type="button" data-warna="' + w.k + '" title="' + w.n + '" aria-label="Warna ' + w.n + '"><span class="sw" style="background:' + w.c + '"></span></button>').join("") +
      '<span class="sep"></span>' +
      UKURAN.map((u, i) => '<button type="button" data-uk="' + i + '" title="' + u.n + '" aria-label="Ukuran ' + u.n + '"><span class="uk" style="width:' + (4 + u.w * 1.4) + "px;height:" + (4 + u.w * 1.4) + 'px"></span></button>').join("") +
      '<span class="sep"></span>' +
      '<button type="button" data-aksi="undo" title="Urungkan (Ctrl+Z)" aria-label="Urungkan">' + svg("undo") + "</button>" +
      '<button type="button" data-aksi="bersih" title="Hapus semua coretan" aria-label="Hapus semua coretan">' + svg("trash") + "</button>" +
      '<button type="button" data-aksi="lihat" title="Sembunyikan coretan" aria-label="Sembunyikan coretan" aria-pressed="false">' + svg("mataTutup") + "</button>" +
      '<button type="button" class="selesai" data-aksi="selesai" title="Selesai mencoret (Esc). Coretan tetap terlihat.">Selesai</button>';
    document.body.appendChild(bar);

    const tip = document.createElement("div"); tip.className = "pena-tip"; tip.setAttribute("role", "status"); document.body.appendChild(tip);
    let tipT = 0;
    const kabar = (t) => { const r = (bar.classList.contains("buka") ? bar : fab).getBoundingClientRect(); tip.style.top = Math.round(r.bottom + 8) + "px"; tip.textContent = t; tip.classList.add("tampil"); clearTimeout(tipT); tipT = setTimeout(() => tip.classList.remove("tampil"), 2600); };

    // ---------- keadaan ----------
    let aktif = false, alat = "pen", warna = WARNA[0].c, uk = 1, sembunyi = false;
    let coret = [];      // { alat, c, w, pts: [[x,y],...] } dalam koordinat halaman
    let riwayat = [];    // untuk urungkan
    let sedang = null;   // coretan yang sedang digambar
    let menghapus = null; // { items: [] } saat menyapu penghapus
    let dpr = 1, alamat = location.pathname + location.search;
    const sentuh = new Map(); let geser = null, tungguAngkat = false, adaStylus = false;

    const gelap = () => document.documentElement.dataset.theme === "dark";

    function ukurKanvas() {
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
      cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px";
      gambar();
    }

    function jalur(s) {
      const p = s.pts;
      ctx.beginPath();
      if (p.length === 1) { ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(p[0][0] + 0.01, p[0][1]); return; }
      ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length - 1; i++) {
        const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
        ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my);
      }
      const z = p[p.length - 1]; ctx.lineTo(z[0], z[1]);
    }

    function lukis(s) {
      ctx.save();
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (s.alat === "stabilo") {
        ctx.globalAlpha = gelap() ? 0.32 : 0.45;
        if (!gelap()) ctx.globalCompositeOperation = "multiply";
        ctx.lineCap = "butt";
      }
      ctx.strokeStyle = s.c; ctx.lineWidth = s.w;
      jalur(s); ctx.stroke();
      ctx.restore();
    }

    let jadwal = 0;
    function gambar() {
      jadwal = 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (sembunyi) return;
      const sx = scrollX, sy = scrollY, h = innerHeight, w = innerWidth;
      ctx.setTransform(dpr, 0, 0, dpr, -sx * dpr, -sy * dpr);
      const semua = sedang ? coret.concat([sedang]) : coret;
      for (const s of semua) {
        const b = s.bb, m = s.w;
        if (b && (b[3] + m < sy || b[1] - m > sy + h || b[2] + m < sx || b[0] - m > sx + w)) continue;
        lukis(s);
      }
    }
    const minta = () => { if (!jadwal) jadwal = requestAnimationFrame(gambar); };

    function kotak(s) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const [x, y] of s.pts) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
      s.bb = [a, b, c, d];
    }

    function perbarui() {
      fab.classList.toggle("ada", coret.length > 0);
      bar.querySelector('[data-aksi="undo"]').disabled = riwayat.length === 0;
      bar.querySelector('[data-aksi="bersih"]').disabled = coret.length === 0;
      bar.querySelectorAll("[data-alat]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.alat === alat)));
      bar.querySelectorAll("[data-warna]").forEach((b) => {
        const w = WARNA.find((x) => x.k === b.dataset.warna);
        b.setAttribute("aria-pressed", String(alat === "pen" && w.c === warna)); b.disabled = alat !== "pen";
      });
      bar.querySelectorAll("[data-uk]").forEach((b) => { b.setAttribute("aria-pressed", String(Number(b.dataset.uk) === uk)); b.disabled = alat !== "pen"; });
      const lb = bar.querySelector('[data-aksi="lihat"]');
      lb.setAttribute("aria-pressed", String(sembunyi));
      lb.innerHTML = svg(sembunyi ? "mata" : "mataTutup");
      lb.title = sembunyi ? "Tampilkan coretan" : "Sembunyikan coretan"; lb.setAttribute("aria-label", lb.title);
      cv.classList.toggle("on", aktif && !sembunyi);
      cv.classList.toggle("hapus", alat === "hapus");
      cv.classList.toggle("sembunyi", sembunyi);
    }

    function buka() {
      aktif = true; fab.style.display = "none"; bar.classList.add("buka");
      if (sembunyi) sembunyi = false;
      perbarui(); minta();
      kabar(matchMedia("(pointer: coarse)").matches ? "Coret dengan jari atau stylus. Geser dua jari untuk menggulir." : "Coret dengan mouse atau stylus. Roda mouse tetap bisa menggulir. Esc untuk selesai.");
    }
    function tutup() {
      aktif = false; sedang = null; menghapus = null; bar.classList.remove("buka"); fab.style.display = "";
      perbarui(); minta();
    }
    function bersihSemua(diam) {
      if (!coret.length) return;
      if (!diam) riwayat.push({ t: "bersih", s: coret.slice() });
      coret = []; perbarui(); minta();
    }
    function urungkan() {
      const r = riwayat.pop(); if (!r) return;
      if (r.t === "tambah") coret = coret.filter((s) => s !== r.s);
      else if (r.t === "bersih") coret = r.s.concat(coret);
      else if (r.t === "hapus") { for (const it of r.items.slice().sort((a, b) => a.i - b.i)) coret.splice(Math.min(it.i, coret.length), 0, it.s); }
      perbarui(); minta();
    }

    // ---------- alat ----------
    function titik(e) { return [e.clientX + scrollX, e.clientY + scrollY]; }

    function jarakKeRuas(px, py, ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
      let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
      const x = ax + t * dx - px, y = ay + t * dy - py; return Math.sqrt(x * x + y * y);
    }
    function hapusDi(x, y) {
      let kena = false;
      for (let i = coret.length - 1; i >= 0; i--) {
        const s = coret[i], b = s.bb, r = R_HAPUS + s.w / 2;
        if (x < b[0] - r || x > b[2] + r || y < b[1] - r || y > b[3] + r) continue;
        const p = s.pts; let dekat = p.length === 1 && Math.hypot(p[0][0] - x, p[0][1] - y) <= r;
        for (let j = 1; !dekat && j < p.length; j++) if (jarakKeRuas(x, y, p[j - 1][0], p[j - 1][1], p[j][0], p[j][1]) <= r) dekat = true;
        if (dekat) { menghapus.items.push({ i, s }); coret.splice(i, 1); kena = true; }
      }
      if (kena) { perbarui(); minta(); }
    }

    function mulaiCoret(e) {
      const [x, y] = titik(e);
      if (alat === "hapus") { menghapus = { items: [] }; hapusDi(x, y); return; }
      sedang = alat === "stabilo" ? { alat, c: STABILO.c, w: STABILO.w, pts: [[x, y]] } : { alat, c: warna, w: UKURAN[uk].w, pts: [[x, y]] };
      kotak(sedang); minta();
    }
    function lanjutCoret(e) {
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      if (menghapus) { for (const ev of (evs.length ? evs : [e])) { const [x, y] = titik(ev); hapusDi(x, y); } return; }
      if (!sedang) return;
      for (const ev of (evs.length ? evs : [e])) {
        const [x, y] = titik(ev), l = sedang.pts[sedang.pts.length - 1];
        if (Math.abs(x - l[0]) + Math.abs(y - l[1]) < 1.2) continue;
        if (sedang.alat === "stabilo" && sedang.pts.length > 1 && e.shiftKey) sedang.pts[sedang.pts.length - 1] = [x, sedang.pts[0][1]];
        else sedang.pts.push([x, y]);
      }
      kotak(sedang); minta();
    }
    function akhiriCoret() {
      if (menghapus) { if (menghapus.items.length) riwayat.push({ t: "hapus", items: menghapus.items }); menghapus = null; perbarui(); return; }
      if (!sedang) return;
      coret.push(sedang); riwayat.push({ t: "tambah", s: sedang }); sedang = null;
      if (riwayat.length > 300) riwayat.shift();
      perbarui(); minta();
    }
    function batalCoret() { sedang = null; if (menghapus) { for (const it of menghapus.items.reverse()) coret.splice(it.i, 0, it.s); menghapus = null; } perbarui(); minta(); }

    cv.addEventListener("pointerdown", (e) => {
      if (!aktif || sembunyi) return;
      if (e.pointerType === "pen") adaStylus = true;
      if (e.pointerType === "touch") {
        sentuh.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (sentuh.size >= 2 || adaStylus) {
          if (sedang || menghapus) batalCoret();
          geser = { x: rata("x"), y: rata("y") }; tungguAngkat = true;
          return;
        }
        if (tungguAngkat) return;
      } else if (e.button !== 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      mulaiCoret(e);
    });
    function rata(k) { let t = 0; for (const v of sentuh.values()) t += v[k]; return t / sentuh.size; }
    cv.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" && sentuh.has(e.pointerId)) {
        sentuh.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (geser) { const nx = rata("x"), ny = rata("y"); scrollBy({ left: geser.x - nx, top: geser.y - ny, behavior: "instant" }); geser = { x: nx, y: ny }; return; }
      }
      if (sedang || menghapus) lanjutCoret(e);
    });
    const angkat = (e) => {
      if (e.pointerType === "touch") {
        sentuh.delete(e.pointerId);
        if (sentuh.size < 2 && !adaStylus) geser = null;
        if (sentuh.size === 0) { geser = null; tungguAngkat = false; }
        else if (geser) { geser = { x: rata("x"), y: rata("y") }; return; }
      }
      if (e.type === "pointercancel") batalCoret(); else akhiriCoret();
    };
    cv.addEventListener("pointerup", angkat);
    cv.addEventListener("pointercancel", angkat);

    fab.addEventListener("click", buka);
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || b.disabled) return;
      if (b.dataset.alat) { alat = b.dataset.alat; if (alat === "hapus") kabar("Sapukan penghapus ke coretan yang mau dihapus."); }
      else if (b.dataset.warna) { warna = WARNA.find((w) => w.k === b.dataset.warna).c; alat = "pen"; }
      else if (b.dataset.uk) { uk = Number(b.dataset.uk); alat = "pen"; }
      else if (b.dataset.aksi === "undo") urungkan();
      else if (b.dataset.aksi === "bersih") { bersihSemua(); kabar("Semua coretan dihapus. Tekan Urungkan untuk mengembalikan."); }
      else if (b.dataset.aksi === "lihat") { sembunyi = !sembunyi; kabar(sembunyi ? "Coretan disembunyikan." : "Coretan ditampilkan lagi."); }
      else if (b.dataset.aksi === "selesai") { tutup(); return; }
      perbarui(); minta();
    });

    document.addEventListener("keydown", (e) => {
      if (!aktif) return;
      const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "Escape") { tutup(); return; }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); urungkan(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "p") alat = "pen"; else if (k === "s") alat = "stabilo"; else if (k === "e") alat = "hapus"; else return;
      perbarui();
    });

    addEventListener("scroll", minta, { passive: true });
    addEventListener("resize", ukurKanvas);
    new MutationObserver(minta).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    // Pindah ke soal/materi lain di halaman yang sama → coretan lama tidak berlaku lagi
    setInterval(() => {
      const a = location.pathname + location.search;
      if (a !== alamat) { alamat = a; riwayat = []; bersihSemua(true); }
    }, 600);

    ukurKanvas(); perbarui();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mulai); else mulai();
})();
