// Panel Admin: statistik pengunjung, akun baru, login admin/siswa, pembelian paket, dan sumber kunjungan.
(async function () {
  const { sb, $, $$, esc, errMsg } = App;
  App.renderTopbar("app");
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  const me = await App.getProfile(true);
  const page = $("#page");
  if (!me.isAdmin) {
    page.innerHTML = '<div class="card"><h2>Khusus admin</h2><p>Halaman ini hanya bisa dibuka oleh akun admin.</p><a class="btn btn-navy" href="dashboard.html">Kembali</a></div>';
    return;
  }

  // ---------- tanggal (zona WITA) ----------
  const TZ = "Asia/Makassar";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diffDays = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 864e5);
  const fmtDay = (s, opt) => new Date(s + "T00:00:00Z").toLocaleDateString("id-ID", Object.assign({ timeZone: "UTC" }, opt));
  const fmtDT = (s) => s ? new Date(s).toLocaleString("id-ID", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";
  const nf = (n) => Number(n || 0).toLocaleString("id-ID");

  const PERIODS = [
    { k: "hari", t: "Hari ini", r: () => [today, today] },
    { k: "kemarin", t: "Kemarin", r: () => [addDays(today, -1), addDays(today, -1)] },
    { k: "7", t: "7 hari", r: () => [addDays(today, -6), today] },
    { k: "30", t: "30 hari", r: () => [addDays(today, -29), today] },
  ];
  const SRC = { whatsapp: "WhatsApp", instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", x: "X (Twitter)", youtube: "YouTube",
    telegram: "Telegram", threads: "Threads", google: "Google", bing: "Bing", linkedin: "LinkedIn", langsung: "Langsung" };
  const srcName = (s) => SRC[s] || s;
  const PAGES = { "/": "Beranda", "/daftar": "Daftar", "/masuk": "Masuk", "/dashboard": "Dashboard", "/tryout": "Tryout", "/ujian": "Ruang ujian",
    "/hasil": "Hasil tryout", "/latihan": "Latihan soal", "/profil": "Profil", "/lupa-password": "Lupa password", "/reset-password": "Buat password baru", "/privasi": "Kebijakan privasi", "/paket": "Paket", "/materi": "Materi" };
  const pageName = (p) => PAGES[p] || p;
  const METRICS = [
    { k: "pengunjung", t: "Pengunjung" }, { k: "daftar", t: "Akun baru" }, { k: "masuk_siswa", t: "Login siswa" },
    { k: "aktif_siswa", t: "Siswa aktif" }, { k: "masuk_admin", t: "Login admin" }, { k: "beli", t: "Pembelian" },
    { k: "pendapatan", t: "Pendapatan (Rp)" }, { k: "klik_wa", t: "Klik WhatsApp" },
  ];
  const rp = (n) => App.rupiah(n);
  const ROLE = { admin: "Admin", siswa: "Siswa" };

  const base = location.origin;
  const LINKS = [["WhatsApp", "wa"], ["Instagram", "ig"], ["TikTok", "tiktok"], ["Facebook", "fb"], ["X (Twitter)", "x"], ["YouTube", "yt"]];

  page.innerHTML = '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' +
    '<div class="page-head"><div><h1>Statistik</h1><p>Pengunjung, pendaftar, login, dan asal pengunjung website. Waktu memakai WITA.</p></div>' +
    '<div class="row" id="totals"></div></div>' +
    '<div class="st-bar"><div class="filters" id="periods">' +
      PERIODS.map((p, i) => '<button type="button" data-k="' + p.k + '"' + (i === 0 ? ' class="on"' : "") + ">" + p.t + "</button>").join("") +
    '</div><div class="st-range"><label for="d1">Dari</label><input type="date" id="d1"><label for="d2">sampai</label><input type="date" id="d2"></div></div>' +
    '<p class="st-note">Kunjungan dari perangkat admin tidak dihitung sebagai pengunjung. Login dan keaktifan admin dicatat terpisah dari siswa. Login dan aktif dihitung per orang per hari.</p>' +
    '<div id="today"></div><div id="alert" class="hidden"></div><div id="body"><div class="loading"><span class="spinner"></span> Memuat...</div></div>';

  let from, to, data, prev, metric = "pengunjung", first = true;

  async function load() {
    $("#d1").value = from; $("#d2").value = to;
    $("#d1").max = $("#d2").max = today;
    App.hideAlert($("#alert"));
    const len = diffDays(from, to) + 1;
    const [a, b] = await Promise.all([
      sb.rpc("admin_stats", { p_from: from, p_to: to }),
      sb.rpc("admin_stats", { p_from: addDays(from, -len), p_to: addDays(from, -1) }),
    ]);
    if (a.error || b.error) { App.showAlert($("#alert"), "Statistik gagal dimuat: " + errMsg(a.error || b.error)); $("#body").innerHTML = ""; return; }
    data = a.data; prev = b.data;
    render();
  }

  const sum = (d, k) => (d.daily || []).reduce((s, r) => s + (r[k] || 0), 0);
  const kpiVal = (d, k) => ["pengunjung", "aktif_siswa", "aktif_admin"].includes(k) ? (d.total[k] || 0) : sum(d, k);

  function render() {
    $("#totals").innerHTML = '<span class="chip">Total akun: ' + nf(data.akun_total) + "</span>" +
      '<span class="chip">Admin: ' + nf(data.akun_admin) + "</span>" +
      '<span class="chip prem">Pemilik paket: ' + nf(data.pemilik_paket) + "</span>" +
      (data.premium_aktif ? '<span class="chip">Premium lama: ' + nf(data.premium_aktif) + "</span>" : "");
    renderToday();
    const len = diffDays(from, to) + 1;
    const prevLabel = len === 1 ? (from === today ? "Kemarin" : "Hari sebelumnya") : len + " hari sebelumnya";
    const KPIS = [["pengunjung", "Pengunjung"], ["halaman", "Halaman dibuka"], ["daftar", "Akun baru"],
      ["masuk_siswa", "Login siswa"], ["aktif_siswa", "Siswa aktif"], ["masuk_admin", "Login admin"], ["aktif_admin", "Admin aktif"],
      ["beli", "Pembelian paket"], ["pendapatan", "Pendapatan"], ["klik_wa", "Klik WhatsApp"]];
    let html = '<div class="kpis">' + KPIS.map(([k, t]) => {
      const v = kpiVal(data, k), p = kpiVal(prev, k), d = v - p;
      const f = k === "pendapatan" ? rp : nf;
      const cmp = d === 0 ? "(sama)" : d > 0 ? '<b class="up">▲ naik ' + f(d) + "</b>" : '<b class="down">▼ turun ' + f(-d) + "</b>";
      return '<div class="kpi"><div class="lbl">' + t + '</div><div class="num' + (k === "pendapatan" ? " rp" : "") + '" data-v="' + v + '"' + (k === "pendapatan" ? ' data-rp="1"' : "") + ">" + f(v) + '</div><div class="cmp">' + prevLabel + ": " + f(p) + "<br>" + cmp + "</div></div>";
    }).join("") + "</div>";

    if (len > 1) {
      html += '<div class="card st-card" style="margin-bottom:16px"><div class="st-head"><div><h2>Per hari</h2><p class="sub" id="ch-sub"></p></div>' +
        '<div class="filters" id="metrics" style="margin:0">' + METRICS.map((m) => '<button type="button" data-k="' + m.k + '"' + (m.k === metric ? ' class="on"' : "") + ">" + m.t + "</button>").join("") + "</div></div>" +
        '<div class="chart" id="chart"></div><button type="button" class="mini-toggle" id="tbl-toggle">Lihat sebagai tabel</button><div id="tbl" class="hidden st-scroll"></div></div>';
    }

    const totalV = data.total.pengunjung || 0;
    const totalD = sum(data, "daftar");
    html += '<div class="st-grid">' +
      card("Asal pengunjung", "\"Langsung\" berarti alamat diketik sendiri, dari bookmark, atau dari aplikasi yang tidak memberi tahu asalnya (sering terjadi pada WhatsApp).", hbars(data.sumber_pengunjung, totalV, (r) => srcName(r.source))) +
      card("Asal pendaftar", "Dari mana pendaftar baru pertama kali datang.", hbars(data.sumber_daftar, totalD, (r) => srcName(r.source))) +
      card("Halaman paling sering dibuka", "", hbars(data.halaman, sum(data, "halaman"), (r) => pageName(r.path))) +
      "</div>";

    const buys = data.pembelian || [];
    const SRC_P = { beli: "Pembelian", bonus: "Bonus", admin: "Internal" };
    html += '<div class="st-grid st-buy">' +
      card("Paket terlaris", "Jumlah pembelian per paket pada periode ini.", hbars((data.paket_laris || []).map((r) => Object.assign({}, r, { source: r.name })), sum(data, "beli"), (r) => r.name + " · " + rp(r.rp))) +
      '<div class="card st-card"><div class="st-head"><div><h2>Paket diaktifkan</h2><p class="sub">' + nf(buys.length) + ' transaksi pada periode ini. Kelola di <a href="admin-paket.html">Kelola Paket</a>.</p></div></div>' +
        (buys.length ? '<div class="st-scroll"><table class="st-table"><thead><tr><th>Waktu</th><th>Siswa</th><th>Paket</th><th>Jenis</th><th class="n">Nominal</th></tr></thead><tbody>' +
          buys.map((r) => "<tr><td>" + fmtDT(r.created_at) + "</td><td>" + esc(r.full_name || "-") + '<br><span class="small muted">' + esc(r.email) + "</span></td><td>" + esc(r.package_name) +
            "</td><td>" + (SRC_P[r.source] || r.source) + '</td><td class="n">' + rp(r.amount) + "</td></tr>").join("") + "</tbody></table></div>"
          : '<p class="empty">Belum ada paket yang diaktifkan pada periode ini.</p>') + "</div></div>";

    const reg = data.pendaftar || [];
    html += '<div class="card st-card"><div class="st-head"><div><h2>Pendaftar dalam periode ini</h2><p class="sub">' + nf(reg.length) + " akun" + (reg.length >= 100 ? " (100 terbaru)" : "") +
      ". Password tidak pernah tersimpan dalam bentuk asli, jadi tidak bisa dilihat siapa pun.</p></div>" +
      (reg.length ? '<button type="button" class="btn btn-sm btn-navy" id="csv">Unduh CSV</button>' : "") + "</div>" +
      (reg.length ? '<div class="st-scroll"><table class="st-table"><thead><tr><th>Nama</th><th>Email</th><th>WhatsApp</th><th>Asal</th><th>Daftar</th><th>Login terakhir</th><th>Status</th></tr></thead><tbody>' +
        reg.map((r) => "<tr><td>" + esc(r.full_name || "-") + "</td><td>" + esc(r.email || "-") + "</td><td>" +
          (r.phone ? '<a href="https://wa.me/' + esc(r.phone) + '" target="_blank" rel="noopener">' + esc(r.phone) + "</a>" : "-") + "</td><td>" + esc(srcName(r.source)) +
          "</td><td>" + fmtDT(r.created_at) + "</td><td>" + fmtDT(r.last_sign_in_at) + "</td><td>" + (r.paket ? '<span class="chip prem">' + esc(r.paket) + "</span>" : r.premium ? '<span class="chip prem">Premium lama</span>' : '<span class="chip">Gratis</span>') + "</td></tr>").join("") +
        "</tbody></table></div>" : '<p class="empty">Belum ada pendaftar pada periode ini.</p>') + "</div>";

    html += '<div class="card st-card" style="margin-top:16px"><h2>Link khusus untuk dibagikan</h2><p class="sub">Pakai link ini di setiap platform agar asal pengunjung tercatat, terutama WhatsApp yang sering tidak terbaca otomatis.</p>' +
      '<ul class="links">' + LINKS.map(([n, k]) => '<li><span class="nm">' + n + "</span><code>" + base + "/?dari=" + k + '</code><button type="button" data-copy="' + base + "/?dari=" + k + '">Salin</button></li>').join("") + "</ul></div>";
    $("#body").innerHTML = html;
    $$("#body .kpi .num").forEach((el) => App.countUp(el, +el.dataset.v, { dur: 600, fmt: el.dataset.rp ? rp : nf }));
    if (first) { first = false; App.enter($("#body"), ".kpi, .st-card", { duration: 380 }); }
    $$(".hbars .fill").forEach((f) => App.animate(f, [{ width: "0%" }, { width: f.style.width }], { duration: 600 }));
    if (len > 1) drawChart(true);
  }

  // Ringkasan HARI INI (selalu hari ini, apa pun periode yang dipilih)
  function renderToday() {
    const h = data.hari_ini || {};
    const act = data.aktif_hari_ini || [];
    const tile = (v, l, s) => '<div class="kpi"><div class="lbl">' + l + '</div><div class="num">' + v + "</div>" + (s ? '<div class="cmp">' + s + "</div>" : "") + "</div>";
    $("#today").innerHTML = '<div class="card st-card" style="margin-bottom:16px"><div class="st-head"><div><h2>Hari ini, ' +
        fmtDay(today, { weekday: "long", day: "numeric", month: "long" }) + '</h2><p class="sub">Diperbarui setiap kali halaman dibuka.</p></div>' +
        '<button type="button" class="btn btn-sm btn-outline" id="refresh">Muat ulang</button></div>' +
      '<div class="kpis" style="margin:0">' +
        tile(nf(h.masuk_siswa), "Login siswa", nf(h.aktif_siswa) + " siswa aktif") +
        tile(nf(h.masuk_admin), "Login admin", nf(h.aktif_admin) + " admin aktif") +
        tile(nf(h.daftar), "Akun baru") +
        tile(nf(h.beli), "Paket terjual", rp(h.pendapatan)) +
        tile(nf(h.pengunjung), "Pengunjung") +
      "</div>" +
      '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">Siapa saja yang aktif hari ini (' + nf(act.length) + ")</summary>" +
        (act.length ? '<div class="st-scroll" style="margin-top:10px"><table class="st-table"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Pertama</th><th>Terakhir</th><th class="n">Login</th></tr></thead><tbody>' +
          act.map((r) => "<tr><td>" + esc(r.full_name || "-") + "</td><td>" + esc(r.email) + "</td><td>" + (r.role === "admin" ? '<span class="chip prem">Admin</span>' : '<span class="chip">Siswa</span>') +
            "</td><td>" + fmtDT(r.first_at) + "</td><td>" + fmtDT(r.last_at) + '</td><td class="n">' + nf(r.logins) + "</td></tr>").join("") + "</tbody></table></div>"
          : '<p class="empty">Belum ada pengguna yang aktif hari ini.</p>') + "</details></div>";
  }

  function card(title, sub, inner) {
    return '<div class="card st-card"><h2>' + title + "</h2>" + (sub ? '<p class="sub">' + sub + "</p>" : "") + inner + "</div>";
  }
  function hbars(rows, total, name) {
    if (!rows || !rows.length) return '<p class="empty">Belum ada data pada periode ini.</p>';
    const max = Math.max(...rows.map((r) => r.n));
    return '<ul class="hbars">' + rows.map((r) =>
      "<li><span>" + esc(name(r)) + '</span><span class="track"><span class="fill" style="width:' + (100 * r.n / max).toFixed(1) + '%"></span></span>' +
      '<span class="val">' + nf(r.n) + (total ? " <small>" + Math.round(100 * r.n / total) + "%</small>" : "") + "</span></li>").join("") + "</ul>";
  }

  // ---------- grafik batang per hari ----------
  function niceMax(m) {
    if (m <= 4) return 4;
    const p = Math.pow(10, Math.floor(Math.log10(m))), f = m / p;
    return (f <= 2 ? 2 : f <= 4 ? 4 : f <= 5 ? 5 : 10) * p;
  }
  function drawChart(grow) {
    const box = $("#chart"); if (!box) return;
    const rows = data.daily, m = METRICS.find((x) => x.k === metric);
    $("#ch-sub").textContent = m.t + " per hari, " + fmtDay(from, { day: "numeric", month: "short" }) + " sampai " + fmtDay(to, { day: "numeric", month: "short", year: "numeric" }) + ".";
    const W = Math.max(box.clientWidth, 280), H = 220, L = 34, B = 24, T = 8;
    const top = niceMax(Math.max(...rows.map((r) => r[metric]), 1));
    const n = rows.length, slot = (W - L) / n, bw = Math.max(Math.min(slot - 2, 36), 2);
    const y = (v) => T + (H - T - B) * (1 - v / top);
    const step = Math.ceil(n / Math.floor((W - L) / 46));
    let s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Grafik ' + esc(m.t) + ' per hari"><g class="grid">';
    [0, top / 2, top].forEach((v) => { s += '<line x1="' + L + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="ylab" x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + nf(v) + "</text>"; });
    s += "</g>";
    rows.forEach((r, i) => {
      const x = L + i * slot + (slot - bw) / 2, v = r[metric], yy = y(v), h = H - B - yy, rad = Math.min(4, bw / 2, h);
      s += v > 0 ? '<path class="bar" data-b="' + i + '" d="M' + x + "," + (H - B) + "V" + (yy + rad) + "Q" + x + "," + yy + " " + (x + rad) + "," + yy + "H" + (x + bw - rad) +
        "Q" + (x + bw) + "," + yy + " " + (x + bw) + "," + (yy + rad) + "V" + (H - B) + 'Z"/>' : '<rect class="bar" data-b="' + i + '" x="' + x + '" y="' + (H - B - 1) + '" width="' + bw + '" height="1" opacity=".35"/>';
      if ((n - 1 - i) % step === 0)
        s += '<text class="xlab" x="' + (x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + fmtDay(r.day, { day: "numeric", month: "numeric" }) + "</text>";
    });
    rows.forEach((r, i) => { s += '<rect class="hit" data-i="' + i + '" x="' + (L + i * slot) + '" y="' + T + '" width="' + slot + '" height="' + (H - T - B) + '"/>'; });
    box.innerHTML = s + '</svg><div class="tip hidden" id="tip"></div>';
    if (grow) $$(".bar", box).forEach((b, i) => App.animate(b, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 500, delay: Math.min(i * 12, 360), fill: "backwards" }));
    const tip = $("#tip", box);
    $$(".hit", box).forEach((h) => {
      const i = +h.dataset.i, r = rows[i];
      const show = () => {
        $$(".bar.hl", box).forEach((b) => b.classList.remove("hl"));
        const bar = box.querySelector('[data-b="' + i + '"]'); if (bar) bar.classList.add("hl");
        tip.innerHTML = fmtDay(r.day, { weekday: "long", day: "numeric", month: "short" }) + "<br><b>" + nf(r[metric]) + "</b> " + m.t.toLowerCase();
        const sc = box.clientWidth / W;
        tip.style.left = Math.min(Math.max((+h.getAttribute("x") + slot / 2) * sc, 60), box.clientWidth - 60) + "px";
        tip.style.top = y(r[metric]) * sc + "px";
        tip.classList.remove("hidden");
      };
      h.addEventListener("mouseenter", show);
      h.addEventListener("touchstart", show, { passive: true });
    });
    box.addEventListener("mouseleave", () => { tip.classList.add("hidden"); $$(".bar.hl", box).forEach((b) => b.classList.remove("hl")); });

    $("#tbl").innerHTML = '<table class="st-table"><thead><tr><th>Tanggal</th>' + METRICS.map((x) => '<th class="n">' + x.t + "</th>").join("") + '<th class="n">Admin aktif</th></tr></thead><tbody>' +
      rows.slice().reverse().map((r) => "<tr><td>" + fmtDay(r.day, { weekday: "short", day: "numeric", month: "short" }) + "</td>" +
        METRICS.map((x) => '<td class="n">' + nf(r[x.k]) + "</td>").join("") + '<td class="n">' + nf(r.aktif_admin) + "</td></tr>").join("") + "</tbody></table>";
  }

  // ---------- interaksi ----------
  function setPeriod(k) {
    const p = PERIODS.find((x) => x.k === k); [from, to] = p.r();
    $$("#periods button").forEach((b) => b.classList.toggle("on", b.dataset.k === k));
    load();
  }
  $("#periods").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setPeriod(b.dataset.k); });
  const onRange = () => {
    let a = $("#d1").value, b = $("#d2").value; if (!a || !b) return;
    if (a > b) [a, b] = [b, a];
    if (diffDays(a, b) > 366) a = addDays(b, -366);
    from = a; to = b; $$("#periods button").forEach((x) => x.classList.remove("on")); load();
  };
  $("#today").addEventListener("click", (e) => { if (e.target.id === "refresh") load(); });
  $("#d1").addEventListener("change", onRange); $("#d2").addEventListener("change", onRange);

  $("#body").addEventListener("click", async (e) => {
    const mb = e.target.closest("#metrics button");
    if (mb) { metric = mb.dataset.k; $$("#metrics button").forEach((b) => b.classList.toggle("on", b === mb)); drawChart(true); return; }
    if (e.target.id === "tbl-toggle") { const t = $("#tbl"); t.classList.toggle("hidden"); e.target.textContent = t.classList.contains("hidden") ? "Lihat sebagai tabel" : "Sembunyikan tabel"; return; }
    const cp = e.target.closest("[data-copy]");
    if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); App.toast("Link disalin"); } catch (err) { App.toast(cp.dataset.copy); } return; }
    if (e.target.id === "csv") downloadCsv();
  });
  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (data && $("#chart")) drawChart(); }, 150); });

  function downloadCsv() {
    const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const rows = [["Nama", "Email", "WhatsApp", "Asal", "Tanggal daftar", "Login terakhir", "Status"]].concat(
      (data.pendaftar || []).map((r) => [r.full_name, r.email, r.phone, srcName(r.source), fmtDT(r.created_at), fmtDT(r.last_sign_in_at), r.paket || (r.premium ? "Premium lama" : "Gratis")]));
    const blob = new Blob(["﻿" + rows.map((r) => r.map(q).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "pendaftar-" + from + "-sd-" + to + ".csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  setPeriod("hari");
})();
