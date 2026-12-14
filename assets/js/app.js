// =====================================================================
//  Bimbel Contoh - fungsi bersama untuk semua halaman
// =====================================================================
(function () {
  const C = window.CONFIG || {};
  const configured = C.SUPABASE_URL && !C.SUPABASE_URL.startsWith("ISI_") &&
                     C.SUPABASE_KEY && !C.SUPABASE_KEY.startsWith("ISI_");

  const sb = configured ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY) : null;

  // ---------- utilitas ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function fmtDate(d, withTime = true) {
    if (!d) return "-";
    const opt = { day: "numeric", month: "long", year: "numeric" };
    if (withTime) Object.assign(opt, { hour: "2-digit", minute: "2-digit" });
    return new Date(d).toLocaleString("id-ID", opt);
  }

  let toastTimer;
  function toast(msg, ms = 3200) {
    let el = $(".toast");
    if (!el) { el = document.createElement("div"); el.className = "toast"; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), ms);
  }

  function showAlert(box, msg, type = "error") {
    if (!box) return;
    box.className = "alert alert-" + type;
    box.textContent = msg;
    box.classList.remove("hidden");
  }
  function hideAlert(box) { if (box) box.classList.add("hidden"); }

  function setLoading(btn, on, text) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.textContent; btn.disabled = true; btn.textContent = text || "Memproses..."; }
    else { btn.disabled = false; if (btn.dataset.label) btn.textContent = btn.dataset.label; }
  }

  // Menerjemahkan pesan error dari Supabase ke bahasa Indonesia
  function errMsg(err) {
    const m = (err && (err.message || err.error_description || String(err))) || "";
    const map = [
      [/invalid login credentials/i, "Email atau password salah."],
      [/email not confirmed/i, "Email belum dikonfirmasi. Buka email Anda dan klik link konfirmasi."],
      [/already registered|already been registered|user already exists/i, "Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa Password."],
      [/password should be at least|password.*(short|length)/i, "Password minimal 8 karakter."],
      [/weak password|password is known to be weak/i, "Password terlalu mudah ditebak. Gunakan kombinasi huruf dan angka."],
      [/for security purposes|rate limit|too many requests/i, "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi."],
      [/unable to validate email|invalid email|email address.*invalid/i, "Format email tidak valid."],
      [/new password should be different/i, "Password baru harus berbeda dari password lama."],
      [/failed to fetch|network/i, "Tidak bisa terhubung ke server. Periksa koneksi internet Anda."],
      [/jwt expired|session.*(missing|expired)/i, "Sesi Anda sudah berakhir. Silakan masuk lagi."],
    ];
    for (const [re, txt] of map) if (re.test(m)) return txt;
    return m || "Terjadi kesalahan. Coba lagi.";
  }

  // ---------- sesi & profil ----------
  async function getSession() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data.session;
  }

  // Wajib login: jika belum, arahkan ke halaman masuk
  async function requireAuth() {
    const session = await getSession();
    if (!session) {
      const next = encodeURIComponent(location.pathname.split("/").pop() + location.search);
      location.replace("masuk.html?next=" + next);
      return new Promise(() => {}); // berhenti di sini
    }
    return session;
  }

  // Sudah login? langsung ke dashboard
  async function redirectIfLoggedIn() {
    const session = await getSession();
    if (session) location.replace(safeNext() || "dashboard.html");
  }

  function safeNext() {
    const n = new URLSearchParams(location.search).get("next");
    // Cloudflare Pages membuang ".html" dari alamat, jadi keduanya diterima
    return n && /^[a-z0-9_\-]+(\.html)?(\?[^#]*)?$/i.test(n) ? n : null;
  }

  // Catat "aktif hari ini" sekali per hari per akun (admin ikut dicatat, terpisah dari siswa)
  function markActive(isLogin) {
    try {
      const d = new Date(); const key = "oa_act_" + d.getFullYear() + (d.getMonth() + 1) + d.getDate();
      if (!isLogin && localStorage.getItem(key) === "1") return Promise.resolve();
      return sb.rpc("mark_active", { p_login: !!isLogin }).then(({ error }) => { if (!error) localStorage.setItem(key, "1"); }, () => {});
    } catch (e) { return Promise.resolve(); }
  }

  const rupiah = (n) => "Rp" + Number(n || 0).toLocaleString("id-ID");
  // Paket Kelas: jadwal tetap kelas online dan cek peserta kelas
  const KELAS = { jadwal: "Senin, Rabu, dan Jumat pukul 19.00 WIB" };
  const isKelas = (me) => !!me && (me.isAdmin || (me.packages || []).some((p) => p.kind === "kelas"));

  let profileCache = null;
  async function getProfile(force = false) {
    if (profileCache && !force) return profileCache;
    const session = await getSession();
    if (!session) return null;
    const uid = session.user.id;
    const [{ data: profile }, { data: subs }, { data: members }, { data: pk }] = await Promise.all([
      sb.from("profiles").select("*").eq("id", uid).maybeSingle(),
      sb.from("subscriptions").select("starts_at, ends_at").eq("user_id", uid).order("ends_at", { ascending: false }),
      sb.from("class_members").select("class_id, classes(id, name)").eq("user_id", uid),
      sb.rpc("my_packages").then((r) => r, () => ({ data: null })),
    ]);
    const now = Date.now();
    const active = (subs || []).find((s) => new Date(s.starts_at) <= now && new Date(s.ends_at) >= now);
    const packages = (pk && pk.packages) || [];
    profileCache = {
      id: uid,
      email: session.user.email,
      full_name: profile?.full_name || session.user.user_metadata?.full_name || "",
      phone: profile?.phone || "",
      city: profile?.city || "",
      daily_target: profile?.daily_target || 20,
      role: profile?.role || "siswa",
      isAdmin: profile?.role === "admin",
      premiumUntil: active ? active.ends_at : null,
      packages,
      // punya paket apa pun (atau premium lama). Catatan: akses MATERI sejak 3 Des 2026 diatur di database
      // (can_read_materi: Semua Paket Soal, Paket Kelas, atau minimal 10 paket satuan).
      hasAccess: profile?.role === "admin" || !!active || packages.length > 0,
      classes: (members || []).map((m) => m.classes).filter(Boolean),
    };
    if (profileCache.isAdmin) { try { localStorage.setItem("oa_notrack", "1"); } catch (e) {} }
    markActive(false);
    return profileCache;
  }

  // Saat daftar, kelas yang dipilih disimpan sementara; dipasang saat pertama login
  async function applyPendingClasses() {
    const session = await getSession();
    if (!session) return;
    const wanted = session.user.user_metadata?.classes;
    if (!Array.isArray(wanted) || !wanted.length) return;
    const { data: have } = await sb.from("class_members").select("class_id").eq("user_id", session.user.id);
    const haveIds = new Set((have || []).map((r) => r.class_id));
    const rows = wanted.filter((id) => !haveIds.has(id)).map((id) => ({ class_id: id, user_id: session.user.id }));
    if (rows.length) await sb.from("class_members").insert(rows);
    await sb.auth.updateUser({ data: { classes: [] } });
  }

  async function logout() {
    if (sb) await sb.auth.signOut();
    location.replace("index.html");
  }

  // ---------- kerangka tampilan ----------
  const WA_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.2h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.09c-.24.68-1.42 1.3-1.95 1.34-.5.05-.97.23-3.27-.68-2.77-1.09-4.52-3.92-4.66-4.1-.13-.18-1.11-1.48-1.11-2.83 0-1.34.7-2 .95-2.28.25-.27.54-.34.72-.34h.52c.17 0 .4-.06.62.48.23.55.79 1.9.86 2.04.07.14.11.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.52 1.9 1.05.93 1.93 1.22 2.2 1.36.27.14.43.11.59-.07.16-.18.68-.79.86-1.07.18-.27.36-.23.61-.14.25.09 1.59.75 1.86.89.27.14.45.2.52.32.07.11.07.66-.17 1.34Z"/></svg>';

  function waLink(text) {
    const num = (C.WHATSAPP || "").replace(/\D/g, "");
    return "https://wa.me/" + num + (text ? "?text=" + encodeURIComponent(text) : "");
  }

  function renderWaButton() {
    if ($(".wa-float")) return;
    const a = document.createElement("a");
    a.className = "wa-float";
    a.href = waLink("Halo Bimbel Contoh, saya mau bertanya.");
    a.target = "_blank";
    a.rel = "noopener";
    a.setAttribute("aria-label", "Hubungi admin lewat WhatsApp");
    a.innerHTML = WA_ICON + "<span>Tanya Admin</span>";
    document.body.appendChild(a);
  }

  // mode: "public" (pengunjung) atau "app" (sudah login)
  function renderTopbar(mode, active) {
    const header = document.createElement("header");
    header.className = "topbar";
    const links = mode === "app"
      ? [["dashboard.html", "Beranda"], ["paket.html", "Paket"], ["profil.html", "Profil"]]
      : [["index.html#fitur", "Fitur"], ["index.html#skd", "Format SKD"], ["index.html#program", "Program"], ["paket.html", "Paket"], ["index.html#faq", "Tanya jawab"], ["index.html#berita", "Berita"]];
    const right = mode === "app"
      ? '<a href="#" id="nav-logout">Keluar</a>'
      : '<a href="masuk.html">Masuk</a><a class="btn btn-primary btn-sm" href="daftar.html">Daftar gratis</a>';
    header.innerHTML =
      '<div class="container">' +
        '<a class="brand" href="' + (mode === "app" ? "dashboard.html" : "index.html") + '"><span class="brandmark"><img src="assets/img/logo-mark.png" alt="Bimbel Contoh"><span>Bimbel<br>Contoh</span></span></a>' +
        '<div class="right-tools">' +
          '<nav class="nav">' +
            links.map(([h, t]) => '<a href="' + h + '"' + (active === h ? ' class="active"' : "") + ">" + t + "</a>").join("") +
            right +
          "</nav>" + themeButtonHTML() +
          '<button class="menu-toggle" aria-label="Buka menu">&#9776;</button>' +
        "</div>" +
      "</div>";
    document.body.prepend(header);
    $(".menu-toggle", header).addEventListener("click", () => $(".nav", header).classList.toggle("open"));
    const lo = $("#nav-logout", header);
    if (lo) lo.addEventListener("click", (e) => { e.preventDefault(); logout(); });
    $$(".nav a", header).forEach((a) => a.addEventListener("click", () => $(".nav", header).classList.remove("open")));

    // bayangan saat halaman digulir + garis kemajuan baca (halaman publik)
    let bar = null;
    if (mode !== "app") { bar = document.createElement("i"); bar.className = "progress"; header.appendChild(bar); }
    let queued = false;
    const onScroll = () => {
      if (queued) return; queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const y = window.scrollY || 0;
        header.classList.toggle("scrolled", y > 8);
        if (bar) {
          const h = document.documentElement.scrollHeight - window.innerHeight;
          bar.style.transform = "scaleX(" + (h > 200 ? Math.min(1, y / h) : 0) + ")";
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // ---------- gerak (animasi kecil) ----------
  const reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const EASE = "cubic-bezier(.2,.7,.2,1)";
  function animate(el, frames, opts) {
    if (reduceMotion || !el || !el.animate) return null;
    try { return el.animate(frames, Object.assign({ duration: 280, easing: EASE }, opts)); } catch (e) { return null; }
  }
  // Memunculkan beberapa elemen satu per satu (dipakai sekali saat halaman pertama tampil)
  function enter(root, sel, opt) {
    if (!root) return;
    const els = (sel ? $$(sel, root) : Array.from(root.children)).filter((el) => !el.classList.contains("hidden"));
    els.slice(0, 16).forEach((el, i) => animate(el,
      [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }],
      Object.assign({ duration: 420, delay: i * 55, fill: "backwards" }, opt)));
  }
  // Angka berjalan dari nilai awal ke nilai akhir
  function countUp(el, to, opt) {
    if (!el) return;
    const o = opt || {}, from = o.from || 0, dur = o.dur || 900, fmt = o.fmt || ((v) => String(v));
    if (reduceMotion || from === to || !window.requestAnimationFrame) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    el.textContent = fmt(from);
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // Serpihan perayaan singkat (sekali, lalu hilang sendiri)
  function confetti(fromEl) {
    if (reduceMotion || !document.body.animate) return;
    const box = document.createElement("div"); box.className = "confetti"; box.setAttribute("aria-hidden", "true");
    const r = fromEl ? fromEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 3, width: 0, height: 0 };
    const ox = r.left + r.width / 2, oy = r.top + r.height / 2;
    const colors = ["#16e0d2", "#ffb020", "#2a9d93", "#ffffff", "#12b76a"];
    for (let i = 0; i < 44; i++) {
      const p = document.createElement("i");
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 120 + Math.random() * 260;
      const dx = Math.cos(ang) * v, dy = Math.sin(ang) * v, rot = (Math.random() - 0.5) * 900;
      p.style.cssText = "left:" + ox + "px;top:" + oy + "px;background:" + colors[i % colors.length] + (i % 3 === 0 ? ";border-radius:50%;height:9px" : "");
      box.appendChild(p);
      p.animate([
        { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
        { transform: "translate(" + dx + "px," + dy + "px) rotate(" + rot * 0.4 + "deg)", opacity: 1, offset: 0.3, easing: "cubic-bezier(.4,0,.8,.6)" },
        { transform: "translate(" + dx * 1.35 + "px," + (dy + 520) + "px) rotate(" + rot + "deg)", opacity: 0 },
      ], { duration: 1700 + Math.random() * 900, easing: "cubic-bezier(.1,.8,.3,1)", fill: "forwards" });
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 2800);
  }

  // ---------- mode gelap ----------
  const THEME_KEY = "oa_theme";
  const isDark = () => document.documentElement.dataset.theme === "dark";
  function themeButtonHTML(extra) {
    const dark = isDark();
    return '<button type="button" class="theme-btn' + (extra || "") + '" aria-pressed="' + dark + '" aria-label="' + (dark ? "Ganti ke mode terang" : "Ganti ke mode gelap") +
      '" title="' + (dark ? "Mode terang" : "Mode gelap") + '">' +
      '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>' +
      '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
      "</button>";
  }
  function setTheme(dark) {
    const root = document.documentElement;
    if (!reduceMotion) { root.classList.add("theme-fade"); setTimeout(() => root.classList.remove("theme-fade"), 400); }
    if (dark) root.dataset.theme = "dark"; else delete root.dataset.theme;
    try { localStorage.setItem(THEME_KEY, dark ? "dark" : "light"); } catch (e) {}
    $$(".theme-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(dark));
      b.setAttribute("aria-label", dark ? "Ganti ke mode terang" : "Ganti ke mode gelap");
      b.title = dark ? "Mode terang" : "Mode gelap";
      b.classList.remove("spin"); void b.offsetWidth; b.classList.add("spin");
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? "#060e0d" : "#ffffff";
  }
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest(".theme-btn")) setTheme(!isDark()); });
  if (isDark()) { const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = "#060e0d"; }
  // Halaman tanpa kepala halaman (masuk, daftar, lupa password) mendapat tombol melayang di pojok kanan atas
  function ensureThemeButton() {
    if (document.querySelector(".theme-btn") || document.body.classList.contains("cat-room")) return;
    const wrap = document.createElement("div");
    wrap.innerHTML = themeButtonHTML(" float");
    document.body.appendChild(wrap.firstChild);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(ensureThemeButton, 0));
  else setTimeout(ensureThemeButton, 0);

  function notConfiguredBanner() {
    if (configured) return false;
    const div = document.createElement("div");
    div.className = "alert alert-warn";
    div.style.cssText = "margin:0;border-radius:0;text-align:center";
    div.textContent = "Website belum disambungkan ke Supabase. Isi file assets/js/config.js terlebih dahulu (lihat PANDUAN).";
    document.body.prepend(div);
    // Ganti tulisan "Memuat..." agar tidak terlihat macet
    $$("main .loading").forEach((el) => {
      el.outerHTML = '<div class="card" style="max-width:560px"><h2>Halaman ini belum bisa dibuka</h2>' +
        '<p>Halaman ini butuh data dari Supabase (akun, nilai, jadwal), sedangkan website belum disambungkan. ' +
        'Ikuti <b>Langkah 1 sampai 4</b> di file <b>PANDUAN.md</b>, lalu buka lagi lewat alamat website.</p>' +
        '<a class="btn btn-navy" href="index.html">Kembali ke beranda</a></div>';
    });
    return true;
  }

  // Ikon (emoji sederhana, tanpa file gambar tambahan)
  const PASSWORD_MIN = 8;

  function initPasswordToggles(root = document) {
    $$(".pw-wrap", root).forEach((w) => {
      const input = $("input", w);
      const b = $("button", w);
      b.addEventListener("click", () => {
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        b.textContent = show ? "Sembunyikan" : "Lihat";
      });
    });
  }

  // ---------- statistik kunjungan (tanpa cookie & tanpa data pribadi) ----------
  // Pengunjung hanya diberi kode acak di perangkatnya. Sumber dibaca dari ?dari=... atau situs asal.
  const store = {
    get(s, k) { try { return s.getItem(k); } catch (e) { return null; } },
    set(s, k, v) { try { s.setItem(k, v); } catch (e) {} },
  };
  const LS = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const SS = (() => { try { return window.sessionStorage; } catch (e) { return null; } })();
  const PARAM_SRC = [[/^(wa|whatsapp)$/, "whatsapp"], [/^(ig|instagram)$/, "instagram"], [/^(fb|facebook)$/, "facebook"],
    [/^(tt|tiktok)$/, "tiktok"], [/^(x|twitter)$/, "x"], [/^(yt|youtube)$/, "youtube"], [/^(tg|telegram)$/, "telegram"]];
  const REF_SRC = [[/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
    [/^(t\.co|(.+\.)?twitter\.com|(.+\.)?x\.com)$/, "x"], [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
    [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"], [/(^|\.)(t\.me|telegram\.org)$/, "telegram"], [/(^|\.)threads\.(net|com)$/, "threads"],
    [/(^|\.)google\./, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"]];

  function detectSource() {
    const q = new URLSearchParams(location.search);
    const p = (q.get("dari") || q.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
    if (p) { for (const [re, n] of PARAM_SRC) if (re.test(p)) return n; return p; }
    let host = "";
    try { host = new URL(document.referrer).hostname.replace(/^www\./, ""); } catch (e) {}
    if (!host || host === location.hostname.replace(/^www\./, "")) return "";
    for (const [re, n] of REF_SRC) if (re.test(host)) return n;
    return host.slice(0, 40);
  }
  const landing = detectSource();
  if (landing) {
    store.set(SS, "oa_ss", landing);
    store.set(LS, "oa_src", JSON.stringify({ s: landing, t: Date.now() }));
  }
  const sessionSource = () => store.get(SS, "oa_ss") || "langsung";
  // Sumber yang dicatat saat mendaftar: asal kunjungan terakhir dalam 30 hari
  function signupSource() {
    try {
      const v = JSON.parse(store.get(LS, "oa_src") || "null");
      if (v && Date.now() - v.t < 30 * 864e5) return v.s;
    } catch (e) {}
    return "langsung";
  }
  function visitorId() {
    let v = store.get(LS, "oa_vid");
    if (!v || !/^[0-9a-f-]{36}$/.test(v)) {
      v = (crypto.randomUUID ? crypto.randomUUID() :
        "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & 15) >> (c / 4)).toString(16)));
      store.set(LS, "oa_vid", v);
    }
    return v;
  }
  function pagePath() {
    const p = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/");
    return p || "/";
  }
  // Perangkat admin tidak ikut dihitung agar angka tidak tercampur kunjungan sendiri
  const noTrack = () => store.get(LS, "oa_notrack") === "1";
  function track(kind) {
    if (!sb || noTrack()) return Promise.resolve();
    return sb.rpc("track", { p_visitor: visitorId(), p_kind: kind, p_source: sessionSource(), p_path: pagePath() })
      .then(() => {}, () => {});
  }
  if (sb) {
    setTimeout(() => track("kunjungan"), 400);
    document.addEventListener("click", (e) => {
      const a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
      if (a) track("klik_wa");
    }, true);
  }

  window.App = {
    sb, configured, $, $$, esc, fmtDate, toast, showAlert, hideAlert, setLoading, errMsg,
    getSession, requireAuth, redirectIfLoggedIn, safeNext, getProfile, applyPendingClasses, logout,
    renderTopbar, renderWaButton, waLink, notConfiguredBanner, initPasswordToggles, PASSWORD_MIN,
    track, markActive, rupiah, KELAS, isKelas, signupSource, animate, enter, countUp, confetti, reduceMotion,
  };
})();
