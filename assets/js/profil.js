// Profil siswa: identitas, statistik belajar, nilai terbaik, dan pengaturan akun
(async function () {
  const { $, $$, esc, sb, fmtDate, toast, showAlert, hideAlert, setLoading, errMsg, waLink, logout, PASSWORD_MIN } = App;
  App.renderTopbar("app", "profil.html");
  App.renderWaButton();
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  let me = await App.getProfile(true);
  const page = $("#page");

  const [{ data: classes }, { data: st }, { data: prof }, { data: hist }] = await Promise.all([
    sb.from("classes").select("id, name, description").order("sort_order"),
    sb.rpc("my_today_stats"),
    sb.from("profiles").select("created_at").eq("id", me.id).maybeSingle(),
    sb.from("attempts").select("id, finished_at, score_total, passed, section_scores, exams!inner(title, kind, passing)")
      .eq("user_id", me.id).eq("exams.kind", "tryout").not("finished_at", "is", null)
      .order("finished_at", { ascending: false }).limit(30),
  ]);
  const S = st || {};
  const H = hist || [];
  const nf = new Intl.NumberFormat("id-ID");

  // ---------- ikon ----------
  const I = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  const IC = {
    fire: I('<path d="M12 22c4 0 7-2.7 7-7 0-3-1.6-5.3-3.2-7-.4 1.7-1.5 3-2.8 3.4C13.5 8 12 5 9 2c0 4-4 6.3-4 11 0 4.3 3 9 7 9z"/>'),
    pen: I('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    clock: I('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>'),
    star: I('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    user: I('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    target: I('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    book: I('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>'),
    lock: I('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    chat: I('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.1A8 8 0 1 1 21 12z"/>'),
    shield: I('<path d="M12 3 5 6v6c0 4.4 3 7.7 7 9 4-1.3 7-4.6 7-9V6z"/>'),
    out: I('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>'),
    chev: I('<path d="m9 6 6 6-6 6"/>'),
  };

  // ---------- data turunan ----------
  const initials = (me.full_name || me.email).trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const myClasses = me.classes.map((c) => c.name);
  const best = H.reduce((b, a) => (b == null || a.score_total > b.score_total ? a : b), null);
  const SEC_MAX = { TWK: 150, TIU: 175, TKP: 225 };
  const since = prof?.created_at ? new Date(prof.created_at).toLocaleDateString("id-ID", { month: "long", year: "numeric" }) : "";
  const fmtPhone = (p) => (p ? "+" + p.replace(/^(\d{2})(\d{3})(\d{4})(\d+)$/, "$1 $2-$3-$4") : "Belum diisi");

  // ---------- kartu identitas ----------
  const hero =
    '<section class="pf-hero"><div class="pf-id">' +
      '<div class="pf-ava' + (me.hasAccess && !me.isAdmin ? " prem" : "") + '" aria-hidden="true">' + esc(initials) + "</div>" +
      '<div style="min-width:0"><h1 id="hero-name">' + esc(me.full_name || "Siswa Bimbel Contoh") + '</h1><div class="em">' + esc(me.email) + "</div>" +
        '<div class="pf-tags">' +
          (me.packages.length ? '<span class="pf-tag prem">' + me.packages.length + " paket</span>" : me.premiumUntil ? '<span class="pf-tag prem">Premium</span>' : '<span class="pf-tag free">Akun gratis</span>') +
          (me.isAdmin ? '<span class="pf-tag">Admin</span>' : "") +
          myClasses.map((n) => '<span class="pf-tag">' + esc(n) + "</span>").join("") +
          (me.city ? '<span class="pf-tag">' + esc(me.city) + "</span>" : "") +
        "</div></div></div>" +
      '<div class="pf-cta">' + (me.packages.length
        ? "<span>Paket aktif: <b>" + me.packages.map((p) => esc(p.name)).join(", ") + "</b>" + (since ? " · bergabung sejak " + since : "") + "</span>" +
          '<a class="btn btn-ghost-light btn-sm" href="paket.html">Tambah paket</a>'
        : me.premiumUntil
        ? "<span>Premium aktif sampai <b>" + fmtDate(me.premiumUntil, false) + "</b>" + (since ? " · bergabung sejak " + since : "") + "</span>" +
          '<a class="btn btn-ghost-light btn-sm" href="paket.html">Lihat paket</a>'
        : "<span>Beli <b>paket soal</b> untuk membuka tryout, latihan, dan semua materi." + (since ? " Bergabung sejak " + since + "." : "") + "</span>" +
          '<a class="btn btn-primary btn-sm" href="paket.html">Lihat paket</a>') +
      "</div></section>";

  // ---------- statistik ----------
  const stat = (cls, ic, v, l) => '<div class="pf-stat"><div class="ic ' + cls + '">' + ic + '</div><div class="v" data-v="' + v + '">' + nf.format(v) + '</div><div class="l">' + l + "</div></div>";
  const stats = '<section class="pf-stats" aria-label="Statistik belajar">' +
    stat("ic-fire", IC.fire, S.streak || 0, "Hari berturut-turut") +
    stat("ic-pen", IC.pen, S.total_answered || 0, "Soal dijawab") +
    stat("ic-clock", IC.clock, S.tryouts_done || 0, "Tryout selesai") +
    stat("ic-star", IC.star, best ? best.score_total : 0, "Nilai tertinggi") + "</section>";

  // ---------- nilai terbaik & riwayat ----------
  let perf;
  if (best) {
    const sc = best.section_scores || {}, pg = best.exams.passing || {};
    const bars = Object.keys(SEC_MAX).filter((k) => sc[k] != null).map((k) => {
      const v = sc[k], mx = SEC_MAX[k], p = pg[k], under = p != null && v < p;
      return '<div class="pf-bar"><div class="top"><span>' + k + "</span><b>" + v + " / " + mx + "</b></div>" +
        '<div class="tr"><div class="fl' + (under ? " under" : "") + '" data-w="' + ((v / mx) * 100).toFixed(1) + '%" style="width:0"></div>' +
        (p != null ? '<div class="pg" style="left:' + ((p / mx) * 100).toFixed(1) + '%" title="Ambang batas ' + p + '"></div>' : "") + "</div></div>";
    }).join("");
    perf = '<section class="pf-card"><div class="pf-head"><h2>Nilai terbaik</h2><a href="tryout.html#riwayat">Semua riwayat</a></div>' +
      '<p class="sub">Garis gelap menandai ambang batas tiap subtes.</p>' +
      '<div class="pf-best"><div><div class="big"><span id="best-num">' + best.score_total + "</span> <small>/ 550</small></div>" +
        '<div class="t">' + esc(best.exams.title) + "<br>" + fmtDate(best.finished_at, false) + "</div></div>" +
        '<div class="pf-bars">' + bars + "</div></div>" +
      '<ul class="pf-hist">' + H.slice(0, 3).map((a) =>
        '<li><a href="hasil.html?a=' + esc(a.id) + '"><span><b>' + esc(a.exams.title) + '</b><br><span class="d">' + fmtDate(a.finished_at) + "</span></span>" +
        (a.passed === true ? '<span class="ok">Lolos</span>' : a.passed === false ? '<span class="no">Belum lolos</span>' : "<span></span>") +
        '<span class="s">' + a.score_total + "</span></a></li>").join("") + "</ul></section>";
  } else {
    perf = '<section class="pf-card"><h2>Nilai terbaik</h2><div class="pf-empty"><p>Belum ada tryout yang selesai. Nilai terbaik dan perkembanganmu akan muncul di sini.</p>' +
      '<a class="btn btn-navy btn-sm" href="tryout.html">Coba tryout</a></div></section>';
  }

  // ---------- menu pengaturan ----------
  const item = (id, ic, title, sub, panel, extra) =>
    '<div class="pf-item" id="it-' + id + '"><button type="button" class="pf-row' + (extra || "") + '" aria-expanded="false" aria-controls="pn-' + id + '">' +
      '<span class="ic">' + ic + '</span><span class="tx"><b>' + title + '</b><small id="sub-' + id + '">' + sub + "</small></span>" +
      '<span class="chev">' + IC.chev + "</span></button>" +
      '<div class="pf-panel" id="pn-' + id + '">' + panel + "</div></div>";
  const link = (ic, title, sub, href, ext, cls) =>
    '<div class="pf-item"><a class="pf-row' + (cls || "") + '" href="' + href + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" +
      '<span class="ic">' + ic + '</span><span class="tx"><b>' + title + "</b><small>" + sub + '</small></span><span class="chev">' + IC.chev + "</span></a></div>";

  const target = S.target || me.daily_target || 20;
  const menu =
    '<section class="pf-card pf-menu"><h2>Akun</h2>' +
    item("data", IC.user, "Data diri", esc([me.full_name, fmtPhone(me.phone)].filter(Boolean).join(" · ")),
      '<div id="a1" class="hidden"></div><form id="f-profile" novalidate>' +
        '<div class="field"><label for="name">Nama lengkap</label><input id="name" maxlength="80" autocomplete="name" value="' + esc(me.full_name) + '"></div>' +
        '<div class="field"><label for="email">Email</label><input id="email" value="' + esc(me.email) + '" disabled><div class="hint">Email tidak bisa diubah. Hubungi admin jika perlu.</div></div>' +
        '<div class="field"><label for="phone">Nomor WhatsApp</label><input id="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="Contoh: 081234567890" value="' + esc(me.phone) + '"></div>' +
        '<div class="field"><label for="city">Kota/Kabupaten</label><input id="city" maxlength="60" placeholder="Contoh: Kota Makassar" value="' + esc(me.city) + '"><div class="hint">Ditampilkan di leaderboard.</div></div>' +
        '<button class="btn btn-navy" id="b1" type="submit">Simpan perubahan</button></form>') +
    item("target", IC.target, "Target belajar harian", target + " soal per hari",
      '<p class="small muted" style="margin:0 0 10px">Target ini dipakai di "Rencana Hari Ini" pada beranda.</p>' +
      '<div class="tgt" role="group" aria-label="Target soal per hari">' + [10, 20, 30, 50, 100].map((n) =>
        '<button type="button" data-target="' + n + '" aria-pressed="' + (n === target) + '">' + n + " soal</button>").join("") + "</div>") +
    item("kelas", IC.book, "Kelas saya", myClasses.length ? esc(myClasses.join(", ")) : "Belum ikut kelas",
      '<p class="small muted" style="margin:0 0 10px">Centang kelas lain jika ingin bergabung. Untuk keluar dari kelas, hubungi admin.</p>' +
      '<div id="classes">' + (classes || []).map((c) => {
        const has = me.classes.some((m) => m.id === c.id);
        return '<label class="check"><input type="checkbox" value="' + esc(c.id) + '"' + (has ? " checked disabled" : "") +
          '><span><b>' + esc(c.name) + '</b><br><span class="muted small">' + esc(c.description) + "</span></span></label>";
      }).join("") + '</div><button class="btn btn-navy" id="b2" type="button">Gabung kelas terpilih</button>') +
    item("pw", IC.lock, "Keamanan", "Ganti password",
      '<div id="a3" class="hidden"></div><form id="f-pw" novalidate>' +
        '<div class="field"><label for="pw1">Password baru</label><div class="pw-wrap"><input id="pw1" type="password" autocomplete="new-password"><button type="button">Lihat</button></div><div class="hint">Minimal ' + PASSWORD_MIN + " karakter.</div></div>" +
        '<div class="field"><label for="pw2">Ulangi password baru</label><input id="pw2" type="password" autocomplete="new-password"></div>' +
        '<button class="btn btn-navy" id="b3" type="submit">Ganti password</button></form>') +
    "</section>" +
    '<section class="pf-card pf-menu"><h2>Bantuan</h2>' +
    link(IC.chat, "Hubungi admin", "Tanya kelas, pembelian paket, atau kendala akun", waLink("Halo admin Bimbel Contoh, saya butuh bantuan. Email akun saya: " + me.email), true) +
    link(IC.shield, "Kebijakan privasi", "Data yang kami simpan dan hak kamu", "privasi.html") +
    '<div class="pf-item"><button type="button" class="pf-row danger" id="logout"><span class="ic">' + IC.out + '</span><span class="tx"><b>Keluar dari akun</b><small>Kamu bisa masuk lagi kapan saja</small></span></button></div>' +
    "</section>" +
    '<p class="pf-foot">Bimbel Contoh · Belajar hari ini. Siap seleksi esok hari.</p>';

  page.innerHTML = hero + stats + perf + menu;
  App.initPasswordToggles(page);

  // ---------- gerak pembuka ----------
  App.enter(page, null, { duration: 420 });
  $$(".pf-stat .v").forEach((el) => App.countUp(el, +el.dataset.v, { dur: 900, fmt: (v) => nf.format(v) }));
  if (best) App.countUp($("#best-num"), best.score_total, { dur: 1000 });
  setTimeout(() => $$(".pf-bar .fl").forEach((f) => (f.style.width = f.dataset.w)), App.reduceMotion ? 0 : 300);

  // ---------- buka/tutup menu ----------
  page.addEventListener("click", (e) => {
    const row = e.target.closest("button.pf-row[aria-controls]");
    if (!row) return;
    const it = row.parentElement, open = it.dataset.open !== "true";
    $$(".pf-item[data-open='true']").forEach((x) => { if (x !== it) { x.dataset.open = "false"; $("button.pf-row", x).setAttribute("aria-expanded", "false"); } });
    it.dataset.open = String(open);
    row.setAttribute("aria-expanded", String(open));
    if (open) { const f = $("input:not([disabled])", it); if (f && matchMedia("(hover: hover)").matches) f.focus({ preventScroll: true }); }
  });
  if (location.hash === "#kelas") $("#it-kelas .pf-row").click();

  // ---------- simpan data diri ----------
  $("#f-profile").addEventListener("submit", async (e) => {
    e.preventDefault();
    const box = $("#a1"); hideAlert(box);
    const name = $("#name").value.trim();
    let phone = $("#phone").value.replace(/\D/g, "");
    if (phone.startsWith("0")) phone = "62" + phone.slice(1);
    if (name.length < 3) return showAlert(box, "Nama lengkap minimal 3 huruf.");
    if (phone && !/^62\d{8,13}$/.test(phone)) return showAlert(box, "Nomor WhatsApp tidak valid. Contoh: 081234567890");
    const city = $("#city").value.trim();
    setLoading($("#b1"), true, "Menyimpan...");
    const { error } = await sb.from("profiles").update({ full_name: name, phone, city }).eq("id", me.id);
    setLoading($("#b1"), false);
    if (error) return showAlert(box, errMsg(error));
    $("#phone").value = phone;
    $("#hero-name").textContent = name;
    $("#sub-data").textContent = name + " · " + fmtPhone(phone);
    showAlert(box, "Data diri tersimpan.", "ok");
  });

  // ---------- target harian ----------
  $("#pn-target").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-target]");
    if (!b || b.getAttribute("aria-pressed") === "true") return;
    const n = +b.dataset.target;
    const { error } = await sb.from("profiles").update({ daily_target: n }).eq("id", me.id);
    if (error) return toast(errMsg(error));
    $$("#pn-target [data-target]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $("#sub-target").textContent = n + " soal per hari";
    toast("Target harian diubah menjadi " + n + " soal.");
  });

  // ---------- gabung kelas ----------
  $("#b2").addEventListener("click", async () => {
    const ids = $$("#classes input:checked:not(:disabled)").map((i) => i.value);
    if (!ids.length) return toast("Centang kelas yang ingin diikuti terlebih dahulu.");
    setLoading($("#b2"), true, "Menyimpan...");
    const { error } = await sb.from("class_members").insert(ids.map((id) => ({ class_id: id, user_id: me.id })));
    setLoading($("#b2"), false);
    if (error) return toast(errMsg(error));
    $$("#classes input:checked").forEach((i) => (i.disabled = true));
    me = await App.getProfile(true);
    $("#sub-kelas").textContent = me.classes.map((c) => c.name).join(", ");
    toast("Berhasil bergabung ke kelas.");
  });

  // ---------- ganti password ----------
  $("#f-pw").addEventListener("submit", async (e) => {
    e.preventDefault();
    const box = $("#a3"); hideAlert(box);
    const p1 = $("#pw1").value, p2 = $("#pw2").value;
    if (p1.length < PASSWORD_MIN) return showAlert(box, "Password minimal " + PASSWORD_MIN + " karakter.");
    if (p1 !== p2) return showAlert(box, "Kedua password tidak sama.");
    setLoading($("#b3"), true, "Menyimpan...");
    const { error } = await sb.auth.updateUser({ password: p1 });
    setLoading($("#b3"), false);
    if (error) return showAlert(box, errMsg(error));
    $("#f-pw").reset();
    showAlert(box, "Password berhasil diganti.", "ok");
  });

  $("#logout").addEventListener("click", logout);
})();
