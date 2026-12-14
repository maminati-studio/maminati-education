// =====================================================================
//  Dashboard siswa Bimbel Contoh
// =====================================================================
(async function () {
  const { $, $$, esc, sb, fmtDate, toast, errMsg, requireAuth, getProfile, applyPendingClasses,
          renderTopbar, renderWaButton, notConfiguredBanner, waLink } = App;
  renderTopbar("app", "dashboard.html");
  renderWaButton();
  if (notConfiguredBanner()) return;
  await requireAuth();
  await applyPendingClasses();
  const me = await getProfile(true);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nf = new Intl.NumberFormat("id-ID");

  // ---------- ikon (garis, 24x24) ----------
  const I = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  const ICON = {
    materi: I('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M8 7h8M8 11h6"/>'),
    latihan: I('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    tryout: I('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6M12 2v3"/>'),
    kuis: I('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
    grafik: I('<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-7"/>'),
    kelas: I('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>'),
    piala: I('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>'),
    paket: I('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    hadiah: I('<rect x="3" y="8" width="18" height="13" rx="1.5"/><path d="M12 8v13M3 12h18M12 8c-1.5-3-6-3.5-6-1s4 1 6 1c2 0 6 1.5 6-1s-4.5-2-6 1"/>'),
    stat: I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    rapor: I('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h3M8 17h3"/><path d="m13.5 15.5 1.5 1.5 3-3"/>'),
    akun: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5.5 5.5 0 0 1 3.5 6"/>'),
    admin: I('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
    cpns: I('<path d="M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M2 10l10-6 10 6"/>'),
    kedinasan: I('<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6"/>'),
    akmil: I('<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/><path d="m12 8 1.2 2.6 2.8.3-2.1 1.9.6 2.8L12 14.2l-2.5 1.4.6-2.8L8 10.9l2.8-.3z"/>'),
    api: I('<path d="M12 22c4.4 0 7-2.8 7-6.5 0-3.3-2.3-5.4-4-7.5-.5 2-1.6 3-3 3.5.3-3-1-6-4-8.5 0 4-4 6.5-4 12 0 4 3.2 7 8 7z"/>'),
    trophy: I('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>'),
  };

  // ---------- kerangka halaman ----------
  const firstName = (me.full_name || "Siswa").split(" ")[0];
  const status = me.isAdmin ? '<span class="badge badge-teal">Admin</span>'
    : me.packages.length ? '<span class="badge badge-gold">' + me.packages.length + " paket aktif</span>"
    : me.premiumUntil ? '<span class="badge badge-gold">Premium s.d. ' + fmtDate(me.premiumUntil, false) + "</span>"
    : '<span class="badge">Akun Gratis</span>';

  $("#page").innerHTML =
    '<section class="spot">' +
      '<div class="hello"><div><h1>Halo, ' + esc(firstName) + '!</h1><p>Belajar hari ini, mengabdi esok hari.</p></div>' +
        '<div class="row">' + status + "</div></div>" +
      '<div class="slides" id="slides"><div class="slide navy"><h3>Memuat...</h3></div></div>' +
    "</section>" +

    '<section class="panel plan" id="plan" data-open="true">' +
      '<button class="plan-head" type="button" aria-expanded="true" aria-controls="plan-body">' +
        '<span class="ico">' + ICON.api + '</span><span><b>Rencana Hari Ini</b><small>' +
        new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + "</small></span>" +
        '<svg class="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m18 15-6-6-6 6"/></svg>' +
      "</button>" +
      '<div class="plan-body" id="plan-body"><div class="loading"><span class="spinner"></span></div></div>' +
    "</section>" +

    '<div class="live" id="live" aria-live="polite"><span class="av">OA</span><div class="txt"><div>Memuat aktivitas...</div></div><span class="pill">Live</span></div>' +

    '<a class="panel rpcard hidden" id="rapor-card" href="rapor.html"></a>' +
    '<h2 class="sec-t" id="menu">Menu Belajar</h2>' +
    '<nav class="panel menu" id="menu-grid"></nav>' +

    '<h2 class="sec-t">Layanan Belajar</h2>' +
    '<div class="panel svc" id="svc"></div>' +

    '<div class="two" style="margin-top:28px">' +
      '<div class="panel" id="jadwal"><h3>Jadwal Kelas Online</h3><div id="schedules"><div class="loading"><span class="spinner"></span></div></div></div>' +
      '<div class="panel"><h3>Pengumuman</h3><div id="announcements"><div class="loading"><span class="spinner"></span></div></div></div>' +
    "</div>" +

    '<section class="panel lb" id="lb" style="margin-top:28px"></section>';
  App.enter($("#page"), null, { duration: 450 });

  // Rapor dari pengajar (muncul bila sudah ada rapor yang diterbitkan)
  sb.from("student_reports").select("period, created_at").eq("user_id", me.id).eq("is_published", true)
    .order("created_at", { ascending: false }).limit(1).then(({ data }) => {
      const r = data && data[0];
      if (!r) return;
      const baru = Date.now() - new Date(r.created_at).getTime() < 21 * 864e5;
      $("#rapor-card").innerHTML = '<span class="ico">' + ICON.rapor + "</span><span><b>" + (baru ? "Rapor belajarmu sudah terbit" : "Rapor belajar") +
        "</b><small>" + esc(r.period || "") + ", dari pengajar Bimbel Contoh</small></span><span class=\"go\">Lihat rapor</span>";
      $("#rapor-card").classList.remove("hidden");
    }, () => {});

  // ---------- menu belajar ----------
  const MENU = [
    { k: "materi", t: "Materi", href: "materi.html", c: "t-navy" },
    { k: "latihan", t: "Latihan Soal", href: "latihan.html", c: "" },
    { k: "tryout", t: "Tryout", href: "tryout.html", c: "t-teal" },
    { k: "kuis", t: "Kuis", href: App.isKelas(me) ? "tryout.html?jenis=kuis" : "paket.html#kelas", c: "t-gold", tag: App.isKelas(me) ? "" : "Kelas" },
    { k: "grafik", t: "Riwayat & Nilai", href: "tryout.html#riwayat", c: "t-navy" },
    { k: "kelas", t: "Kelas Online", href: "#jadwal", c: "t-rose" },
    { k: "piala", t: "Peringkat", href: "#peringkat", c: "t-gold" },
    { k: "paket", t: me.packages.length ? "Paket Saya" : "Beli Paket", href: "paket.html", c: "t-teal", tag: me.hasAccess ? "" : "Premium" },
  ];
  if (me.isAdmin) MENU.push({ k: "stat", t: "Statistik (Admin)", href: "statistik.html", c: "t-teal" },
                            { k: "akun", t: "Daftar Akun (Admin)", href: "admin-akun.html", c: "t-navy" },
                            { k: "hadiah", t: "Beri Paket (Admin)", href: "admin-hadiah.html", c: "t-teal" },
                            { k: "rapor", t: "Rapor Siswa (Admin)", href: "admin-rapor.html", c: "t-rose" },
                            { k: "paket", t: "Kelola Paket (Admin)", href: "admin-paket.html", c: "t-gold" },
                            { k: "admin", t: "Impor Soal (Admin)", href: "admin-impor.html", c: "t-rose" });
  $("#menu-grid").innerHTML = MENU.map((m) =>
    '<a class="mi ' + m.c + (m.soon ? " soon" : "") + '" href="' + esc(m.href) + '"' + (m.ext ? ' target="_blank" rel="noopener"' : "") +
    (m.soon ? ' aria-disabled="true" data-soon="1"' : "") + ">" +
      (m.soon ? '<span class="tag soon">Segera</span>' : m.tag ? '<span class="tag">' + m.tag + "</span>" : "") +
      '<span class="tile">' + ICON[m.k] + "</span>" + m.t + "</a>").join("");
  $("#menu-grid").addEventListener("click", (e) => {
    const a = e.target.closest("[data-soon]");
    if (a) { e.preventDefault(); toast("Fitur " + a.textContent.replace("Segera", "").trim() + " sedang disiapkan."); }
  });

  // ---------- layanan belajar (kelas) ----------
  const { data: allClasses } = await sb.from("classes").select("id, name, description").order("sort_order");
  const mine = new Set(me.classes.map((c) => c.id));
  const classIcon = (n) => /akmil|militer|polri|tni/i.test(n) ? ICON.akmil : /dinas|stan|ipdn|stis/i.test(n) ? ICON.kedinasan : ICON.cpns;
  $("#svc").innerHTML = (allClasses || []).map((c) =>
    '<a href="profil.html#kelas" class="' + (mine.has(c.id) ? "mine" : "") + '"><span class="tile">' + classIcon(c.name) + "</span><span>" +
    esc(c.name) + "<small>" + (mine.has(c.id) ? "Kelasmu" : "Gabung kelas") + "</small></span></a>").join("") ||
    '<p class="empty" style="margin:0">Belum ada kelas.</p>';

  // ---------- spotlight ----------
  (async () => {
    const { data } = await sb.from("spotlights").select("title, body, cta_text, cta_url, theme").order("sort_order");
    const list = data && data.length ? data : [{ title: "Selamat datang di Bimbel Contoh", body: "Mulai belajar dari menu di bawah.", theme: "navy" }];
    const href = (u) => u === "wa" ? waLink("Halo admin Bimbel Contoh, saya mau bertanya.") : /^(https?:\/\/|#|[a-z0-9_-]+\.html)/i.test(u || "") ? u : "#";
    $("#slides").innerHTML =
      '<div class="slide-track" id="track">' + list.map((s) =>
        '<div class="slide ' + esc(s.theme || "navy") + '"><h3>' + esc(s.title) + "</h3>" + (s.body ? "<p>" + esc(s.body) + "</p>" : "") +
        (s.cta_text ? '<a class="btn btn-sm" href="' + esc(href(s.cta_url)) + '"' + (/^https?:/.test(href(s.cta_url)) ? ' target="_blank" rel="noopener"' : "") + ">" + esc(s.cta_text) + "</a>" : "") +
        "</div>").join("") + "</div>" +
      (list.length > 1 ? '<div class="dots" id="dots">' + list.map((_, i) => '<button type="button" aria-label="Banner ' + (i + 1) + '"' + (i === 0 ? ' aria-current="true"' : "") + "></button>").join("") + "</div>" : "");
    const track = $("#track");
    const dots = $$("#dots button");
    const setDot = () => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      dots.forEach((d, j) => d.setAttribute("aria-current", String(i === j)));
      const cur = track.children[i];
      if ($("#dots")) $("#dots").classList.toggle("dark", !!cur && !cur.classList.contains("navy"));
    };
    track.addEventListener("scroll", () => requestAnimationFrame(setDot));
    dots.forEach((d, i) => d.addEventListener("click", () => track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" })));
    if (list.length > 1 && !reduceMotion) {
      let paused = false;
      $("#slides").addEventListener("pointerenter", () => (paused = true));
      $("#slides").addEventListener("pointerleave", () => (paused = false));
      setInterval(() => {
        if (paused || document.hidden) return;
        const i = (Math.round(track.scrollLeft / track.clientWidth) + 1) % list.length;
        track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
      }, 6000);
    }
  })();

  // ---------- rencana hari ini ----------
  const plan = $("#plan");
  try { if (localStorage.getItem("plan_open") === "false") { plan.dataset.open = "false"; $(".plan-head", plan).setAttribute("aria-expanded", "false"); } } catch (e) {}
  $(".plan-head", plan).addEventListener("click", () => {
    const open = plan.dataset.open !== "true";
    plan.dataset.open = String(open);
    $(".plan-head", plan).setAttribute("aria-expanded", String(open));
    try { localStorage.setItem("plan_open", String(open)); } catch (e) {}
  });

  async function renderPlan() {
    const { data: s, error } = await sb.rpc("my_today_stats");
    if (error || !s) { $("#plan-body").innerHTML = '<p class="empty" style="padding-top:14px">Gagal memuat rencana hari ini.</p>'; return; }
    const target = s.target || 20, done = s.answered_today || 0;
    const pct = Math.min(done / target, 1);
    const R = 54, L = 2 * Math.PI * R;
    const msg = done >= target ? "Target hari ini tercapai. Mantap, pertahankan besok!"
      : done === 0 ? "Belum ada soal yang dikerjakan hari ini. Mulai dari latihan singkat."
      : "Tinggal " + (target - done) + " soal lagi untuk mencapai target hari ini.";
    $("#plan-body").innerHTML =
      '<div class="ring"><svg width="128" height="128" viewBox="0 0 128 128"><circle cx="64" cy="64" r="' + R + '" fill="none" style="stroke:var(--line)" stroke-width="12"/>' +
        '<circle cx="64" cy="64" r="' + R + '" fill="none" stroke="' + (pct >= 1 ? "#12b76a" : "#2a9d93") + '" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + L + '" stroke-dashoffset="' + (L * (1 - pct)) + '" id="ring-arc"/></svg>' +
        '<div class="c"><div><b id="ring-num">' + done + "</b><br><span>dari " + target + " soal</span></div></div></div>" +
      '<div class="plan-info">' +
        '<span class="streak">' + ICON.api.replace("<svg ", '<svg width="16" height="16" ') + " " + (s.streak || 0) + " hari berturut-turut</span>" +
        "<p>" + msg + "</p>" +
        '<div class="chips" role="group" aria-label="Target soal per hari"><span class="small muted">Target per hari:</span>' +
          [10, 20, 30, 50].map((n) => '<button type="button" class="chip" data-target="' + n + '" aria-pressed="' + (n === target) + '">' + n + "</button>").join("") +
        "</div>" +
        '<p class="small" style="margin-bottom:0">Total ' + nf.format(s.total_answered || 0) + " soal dijawab &middot; " + (s.tryouts_done || 0) + " tryout selesai</p>" +
      "</div>";
    // lingkaran target terisi dari kosong, angka ikut berjalan
    App.animate($("#ring-arc"), [{ strokeDashoffset: L }, { strokeDashoffset: L * (1 - pct) }], { duration: 900, easing: "cubic-bezier(.2,.7,.2,1)" });
    App.countUp($("#ring-num"), done, { dur: 800 });
  }
  $("#plan-body").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-target]");
    if (!b) return;
    const { error } = await sb.from("profiles").update({ daily_target: +b.dataset.target }).eq("id", me.id);
    if (error) return toast(errMsg(error));
    toast("Target harian diubah menjadi " + b.dataset.target + " soal.");
    renderPlan();
  });
  renderPlan();

  // ---------- aktivitas langsung ----------
  (async () => {
    const { data } = await sb.rpc("recent_activity", { p_limit: 12 });
    const live = $("#live");
    const ago = (t) => {
      const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000));
      return m < 1 ? "baru saja" : m < 60 ? m + " menit lalu" : m < 1440 ? Math.floor(m / 60) + " jam lalu" : Math.floor(m / 1440) + " hari lalu";
    };
    if (!data || !data.length) {
      $(".txt", live).innerHTML = "<div><b>Belum ada aktivitas minggu ini.</b></div><small>Jadilah yang pertama mengerjakan latihan hari ini.</small>";
      return;
    }
    let i = 0;
    const show = () => {
      const a = data[i % data.length];
      const initials = a.name.replace(/\*/g, "").split(" ").map((w) => w[0] || "").join("").slice(0, 2).toUpperCase();
      $(".av", live).textContent = initials || "OA";
      $(".txt", live).innerHTML = "<div><b>" + esc(a.name) + "</b> baru saja " + esc(a.activity) + "</div><small>" + ago(a.at) + "</small>";
      i++;
    };
    show();
    if (data.length > 1 && !reduceMotion) setInterval(() => { if (!document.hidden) show(); }, 4500);
  })();

  // ---------- jadwal & pengumuman ----------
  // Tautan di isi pengumuman (mis. "bimbel.example.com/berita-x" atau "https://...") dibuat bisa diklik.
  const linkify = (s) => s.replace(/(https?:\/\/[^\s<]+|bimbel\.example\.com\/[^\s<]*)/g, (u) => {
    const clean = u.replace(/[.,)]+$/, ""), rest = u.slice(clean.length);
    const href = /^https?:/.test(clean) ? clean : clean.replace(/^bimbel\.example\.com/, "");
    const ext = /^https?:/.test(clean) && !/bimbel\.example\.com/.test(clean);
    return '<a href="' + href + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" + clean + "</a>" + rest;
  });
  (async () => {
    const { data: sch, error: e1 } = await sb.rpc("my_schedules");
    $("#schedules").innerHTML = e1 ? '<p class="empty">Gagal memuat jadwal.</p>'
      : !sch?.length ? ""
      : '<ul class="list">' + sch.map((s) => {
          const diff = new Date(s.starts_at) - Date.now();
          const live = diff < 15 * 60e3 && diff > -3 * 3600e3;
          const action = s.locked ? '<a class="badge badge-gold" href="paket.html">Untuk pemilik paket</a>'
            : s.meeting_url ? '<a class="btn btn-sm ' + (live ? "btn-primary" : "btn-outline") + '" href="' + esc(s.meeting_url) + '" target="_blank" rel="noopener">' + (live ? "Gabung sekarang" : "Link kelas") + "</a>"
            : '<span class="muted small">Link menyusul</span>';
          return '<li class="row between"><div><b>' + esc(s.title) + '</b><br><span class="muted small">' + fmtDate(s.starts_at) +
                 (s.class_name ? ", " + esc(s.class_name) : "") + "</span></div>" + action + "</li>";
        }).join("") + "</ul>";
    const rutin = App.isKelas(me)
      ? '<div class="kelas-rutin"><b>Jadwal rutin kelas</b><span>' + esc(App.KELAS.jadwal) + '</span><small>Link kelas dibagikan admin. Pantau juga pengumuman di samping.</small></div>'
      : '<div class="kelas-rutin"><b>Kelas online ' + esc(App.KELAS.jadwal) + '</b><span>Khusus peserta Paket Kelas, termasuk kuis setelah kelas.</span><a class="btn btn-sm btn-primary" href="paket.html#kelas">Info Paket Kelas</a></div>';
    if (!e1) $("#schedules").innerHTML = rutin + $("#schedules").innerHTML;
    const { data: ann, error: e2 } = await sb.from("announcements").select("title, body, created_at").order("created_at", { ascending: false }).limit(5);
    $("#announcements").innerHTML = e2 ? '<p class="empty">Gagal memuat pengumuman.</p>'
      : !ann?.length ? '<p class="empty">Belum ada pengumuman.</p>'
      : '<ul class="list">' + ann.map((a) => "<li><b>" + esc(a.title) + '</b><br><span class="muted small">' + fmtDate(a.created_at, false) + "</span>" +
          (a.body ? '<p class="small" style="margin:6px 0 0;white-space:pre-line">' + linkify(esc(a.body)) + "</p>" : "") + "</li>").join("") + "</ul>" +
          '<p class="small" style="margin:10px 0 0"><a href="index.html#berita">Lihat semua pengumuman</a></p>';
  })();

  // ---------- leaderboard ----------
  const KINDS = [
    { k: "rajin", t: "Paling Rajin", d: "Jumlah soal yang pernah dijawab dari semua latihan dan tryout.", u: (v) => nf.format(v) + " soal" },
    { k: "streak", t: "Streak", d: "Jumlah hari berturut-turut mengerjakan soal, sampai hari ini atau kemarin.", u: (v) => v + " hari" },
    { k: "ambis", t: "Paling Ambis", d: "Jumlah tryout dan kuis yang diselesaikan dalam 30 hari terakhir.", u: (v) => v + " tryout" },
    { k: "akurasi", t: "Akurasi", d: "Persentase poin yang didapat dari semua soal yang dijawab. Minimal 30 soal.", u: (v) => String(v).replace(".", ",") + "%" },
  ];
  const lbState = { kind: "rajin", cls: "" };
  $("#lb").innerHTML =
    '<div class="lb-top" id="peringkat"><h3>' + ICON.trophy.replace("<svg ", '<svg width="20" height="20" style="color:#f59f00" ') + "Leaderboard</h3>" +
      '<select id="lb-scope" aria-label="Lingkup peringkat"><option value="">Seluruh siswa</option>' +
      me.classes.map((c) => '<option value="' + esc(c.id) + '">Kelas ' + esc(c.name) + "</option>").join("") + "</select></div>" +
    '<div class="chips" role="group" aria-label="Jenis peringkat">' +
      KINDS.map((k) => '<button type="button" class="chip" data-kind="' + k.k + '" aria-pressed="' + (k.k === "rajin") + '">' + k.t + "</button>").join("") + "</div>" +
    '<p class="desc" id="lb-desc"></p><div id="lb-list"><div class="loading"><span class="spinner"></span></div></div>';

  async function renderLb() {
    const K = KINDS.find((x) => x.k === lbState.kind);
    $("#lb-desc").textContent = K.d;
    $$("#lb [data-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === lbState.kind)));
    const { data, error } = await sb.rpc("leaderboard", { p_kind: lbState.kind, p_class: lbState.cls || null });
    if (error) { $("#lb-list").innerHTML = '<p class="empty">Gagal memuat peringkat.</p>'; return; }
    if (!data?.length) { $("#lb-list").innerHTML = '<p class="empty">Belum ada data. Kerjakan latihan atau tryout untuk masuk peringkat.</p>'; return; }
    const top = data.filter((r) => r.rank <= 10);
    const meRow = data.find((r) => r.is_me && r.rank > 10);
    const row = (r) => '<li class="' + (r.rank <= 3 ? "r" + r.rank : "") + (r.is_me ? " me" : "") + '"><span class="rk">' + r.rank + "</span>" +
      '<span class="nm">' + esc(r.name) + (r.is_me ? " (kamu)" : "") + (r.city ? "<small>" + esc(r.city) + "</small>" : "") + "</span>" +
      '<span class="vv">' + K.u(r.value) + "</span></li>";
    $("#lb-list").innerHTML = "<ol>" + top.map(row).join("") + (meRow ? '<li class="gap" aria-hidden="true">...</li>' + row(meRow) : "") + "</ol>" +
      '<p class="foot">' + (data.some((r) => r.is_me && r.rank <= 10) ? "Kamu masuk 10 besar. Pertahankan!" : "Terus belajar dan latihan untuk masuk 10 besar.") + "</p>";
  }
  $("#lb").addEventListener("click", (e) => { const b = e.target.closest("[data-kind]"); if (b) { lbState.kind = b.dataset.kind; renderLb(); } });
  $("#lb-scope").addEventListener("change", (e) => { lbState.cls = e.target.value; renderLb(); });
  renderLb();
})();
