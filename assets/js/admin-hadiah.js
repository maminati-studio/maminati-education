// Panel Admin: Beri Paket. Cara cepat mengaktifkan paket (6 bulan) untuk
// siswa yang sudah membayar, atau memberi paket sebagai hadiah.
(async function () {
  const { sb, $, $$, esc, errMsg, fmtDate, toast, rupiah } = App;
  App.renderTopbar("app");
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  const me = await App.getProfile(true);
  const page = $("#page");
  if (!me.isAdmin) {
    page.innerHTML = '<div class="card"><h2>Khusus admin</h2><p>Halaman ini hanya bisa dibuka oleh akun admin.</p><a class="btn btn-navy" href="dashboard.html">Kembali</a></div>';
    return;
  }
  const MONTHS = 6;
  const params = new URLSearchParams(location.search);
  const S = { user: null, pkg: params.get("paket") || "", type: "beli" };
  let PK = [];
  const dateOnly = (d) => fmtDate(d, false);
  const untilGuess = () => { const d = new Date(); d.setMonth(d.getMonth() + MONTHS); return d; };

  page.innerHTML = '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' +
    '<div class="page-head"><div><h1>Beri Paket</h1><p>Aktifkan paket untuk siswa yang sudah membayar, atau berikan sebagai hadiah. Paket berlaku ' + MONTHS + ' bulan.</p></div></div>' +
    '<div id="form">' +
      '<section class="card gp-step"><h2><i>1</i>Pilih siswa</h2>' +
        '<div id="who"><input class="gp-q" id="q" type="search" placeholder="Ketik nama, email, atau nomor HP siswa" autocomplete="off" aria-label="Cari siswa">' +
        '<div class="gp-res" id="res"></div></div></section>' +
      '<section class="card gp-step"><h2><i>2</i>Pilih paket</h2><div class="gp-pk" id="pk"><div class="loading"><span class="spinner"></span></div></div></section>' +
      '<section class="card gp-step"><h2><i>3</i>Jenis</h2>' +
        '<div class="gp-type" id="type">' +
          '<button type="button" data-t="beli" aria-pressed="true"><b>Sudah membayar</b><span>Dihitung sebagai pendapatan</span></button>' +
          '<button type="button" data-t="bonus" aria-pressed="false"><b>Hadiah</b><span>Gratis, tidak dihitung pendapatan</span></button></div>' +
        '<div class="gp-more"><div class="field" id="amt-f"><label for="amt">Nominal dibayar (Rp)</label><input id="amt" type="number" min="0" step="500"></div>' +
          '<div class="field"><label for="note">Catatan (boleh kosong)</label><input id="note" maxlength="120" placeholder="Contoh: transfer BNI 26/11"></div></div>' +
        '<div class="gp-go"><div id="alert" class="hidden"></div><p id="sum"></p>' +
          '<button class="btn btn-primary btn-block" id="go" type="button" disabled>Berikan paket</button></div></section>' +
    "</div>" +
    '<div id="done" class="hidden"></div>' +
    '<h2 class="sec-label" style="margin-top:30px">Terakhir diberikan</h2><div class="card gp-wrap" id="hist"><div class="loading"><span class="spinner"></span></div></div>';

  // ---------- 1. siswa ----------
  let qTimer, qSeq = 0;
  function userCard(u, chosen) {
    const own = (u.paket || []).map((p) => esc(p.name) + (p.until ? " s.d. " + dateOnly(p.until) : "")).join(", ");
    return '<button type="button" class="gp-user' + (chosen ? " gp-chosen" : "") + '" data-email="' + esc(u.email) + '">' +
      "<b>" + esc(u.full_name || "(tanpa nama)") + '</b><span class="pick">' + (chosen ? "Ganti" : "Pilih") + "</span>" +
      "<small>" + esc(u.email) + (u.phone ? " · " + esc(u.phone) : "") + "</small>" +
      (own ? '<span class="own">Paket aktif: ' + own + "</span>" : "") + "</button>";
  }
  let found = [];
  async function search(text) {
    const my = ++qSeq;
    if (text.trim().length < 2) { $("#res").innerHTML = ""; return; }
    $("#res").innerHTML = '<div class="small muted">Mencari...</div>';
    const { data, error } = await sb.rpc("admin_find_users", { p_q: text.trim() });
    if (my !== qSeq) return;
    if (error) { $("#res").innerHTML = '<div class="alert alert-error">' + esc(errMsg(error)) + "</div>"; return; }
    found = data || [];
    $("#res").innerHTML = found.length ? found.map((u) => userCard(u, false)).join("")
      : '<div class="small muted">Tidak ada akun yang cocok. Pastikan siswa sudah daftar di bimbel.example.com, lalu cek ejaan nama/email.</div>';
  }
  function renderWho() {
    if (S.user) {
      $("#who").innerHTML = userCard(S.user, true);
    } else {
      $("#who").innerHTML = '<input class="gp-q" id="q" type="search" placeholder="Ketik nama, email, atau nomor HP siswa" autocomplete="off" aria-label="Cari siswa"><div class="gp-res" id="res"></div>';
      $("#q").addEventListener("input", (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => search(e.target.value), 250); });
    }
    sync();
  }
  $("#who").addEventListener("click", (e) => {
    const b = e.target.closest(".gp-user"); if (!b) return;
    if (b.classList.contains("gp-chosen")) { S.user = null; renderWho(); $("#q").focus(); return; }
    S.user = found.find((u) => u.email === b.dataset.email) || null;
    renderWho();
  });

  // ---------- 2. paket ----------
  async function loadPackages() {
    const { data, error } = await sb.rpc("list_packages");
    if (error) { $("#pk").innerHTML = '<div class="alert alert-error">' + esc(errMsg(error)) + "</div>"; return; }
    const rank = (p) => (p.is_active ? 0 : 2) + (p.kind === "bundel" ? 0 : 1);
    PK = (data || []).slice().sort((a, b) => rank(a) - rank(b));
    if (!PK.some((p) => p.id === S.pkg)) S.pkg = (PK.find((p) => p.kind === "bundel" && p.is_active) || PK[0] || {}).id || "";
    $("#pk").innerHTML = PK.map((p) => '<label><input type="radio" name="pk" value="' + p.id + '"' + (p.id === S.pkg ? " checked" : "") + ">" +
      "<span>" + esc(p.name) + (p.is_active ? "" : ' <span class="off">(disembunyikan)</span>') + "</span>" +
      '<span class="pr">' + rupiah(p.price) + "</span></label>").join("") || '<p class="small muted">Belum ada paket.</p>';
    setAmount(); sync();
  }
  $("#pk").addEventListener("change", (e) => { if (e.target.name === "pk") { S.pkg = e.target.value; setAmount(); sync(); } });
  function setAmount() { const p = PK.find((x) => x.id === S.pkg); $("#amt").value = p ? p.price || 0 : ""; }

  // ---------- 3. jenis ----------
  $("#type").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    S.type = b.dataset.t;
    $$("#type button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $("#amt-f").classList.toggle("hidden", S.type !== "beli");
    sync();
  });

  function sync() {
    const p = PK.find((x) => x.id === S.pkg);
    const ok = !!(S.user && p);
    $("#go").disabled = !ok;
    $("#sum").innerHTML = ok
      ? "<b>" + esc(p.name) + "</b> untuk <b>" + esc(S.user.full_name || S.user.email) + "</b>, " + (S.type === "beli" ? "sudah membayar" : "hadiah") +
        ". Aktif " + MONTHS + " bulan (perkiraan s.d. " + dateOnly(untilGuess()) + ")."
      : "Pilih siswa dan paket dulu.";
  }

  $("#go").addEventListener("click", async () => {
    const p = PK.find((x) => x.id === S.pkg); if (!S.user || !p) return;
    App.hideAlert($("#alert"));
    App.setLoading($("#go"), true);
    const { data, error } = await sb.rpc("admin_gift_package", {
      p_email: S.user.email, p_package: p.id, p_source: S.type,
      p_amount: S.type === "beli" ? Math.max(0, parseInt($("#amt").value, 10) || 0) : 0,
      p_months: MONTHS, p_note: $("#note").value.trim(),
    });
    App.setLoading($("#go"), false);
    if (error) { App.showAlert($("#alert"), errMsg(error)); return; }
    $("#form").classList.add("hidden");
    $("#done").classList.remove("hidden");
    $("#done").innerHTML = '<div class="card gp-ok"><h2>Paket sudah aktif</h2>' +
      "<p><b>" + esc(data.package) + "</b> untuk <b>" + esc(data.name || S.user.email) + "</b> berlaku sampai <b>" + dateOnly(data.until) + "</b>.</p>" +
      '<p class="small muted">Minta siswa memuat ulang halamannya. Paket langsung terbuka.</p>' +
      '<button class="btn btn-navy" id="again" type="button">Beri paket lagi</button></div>';
    $("#again").addEventListener("click", reset);
    toast("Paket berhasil diberikan.");
    loadHistory();
  });
  function reset() {
    S.user = null; $("#note").value = "";
    $("#done").classList.add("hidden"); $("#form").classList.remove("hidden");
    renderWho(); setAmount(); $("#q").focus();
  }

  // ---------- riwayat ----------
  async function loadHistory() {
    const { data, error } = await sb.rpc("admin_list_grants", { p_limit: 15 });
    if (error) { $("#hist").innerHTML = '<div class="alert alert-error">' + esc(errMsg(error)) + "</div>"; return; }
    const SRC = { beli: "Membayar", bonus: "Hadiah", admin: "Internal" };
    const rows = data || [];
    $("#hist").innerHTML = rows.length ? '<table class="gp-hist"><thead><tr><th>Tanggal</th><th>Siswa</th><th>Paket</th><th>Jenis</th><th>Berlaku s.d.</th></tr></thead><tbody>' +
      rows.map((r) => "<tr><td>" + dateOnly(r.created_at) + "</td><td>" + esc(r.full_name || r.email) + '<br><span class="small muted">' + esc(r.email) + "</span></td><td>" + esc(r.package_name) +
        "</td><td>" + (SRC[r.source] || r.source) + (r.source === "beli" && r.amount ? "<br>" + rupiah(r.amount) : "") + "</td><td>" + (r.ends_at ? dateOnly(r.ends_at) : "Selamanya") + "</td></tr>").join("") +
      "</tbody></table>" : '<p class="small muted" style="margin:0">Belum ada paket yang diberikan.</p>';
  }

  renderWho();
  loadPackages();
  loadHistory();
  // Dari tautan dengan ?email=..., langsung cari siswanya
  const pre = params.get("email");
  if (pre) { $("#q").value = pre; await search(pre); if (found.length === 1) { S.user = found[0]; renderWho(); } }
})();
