// Panel Admin: Rapor Siswa. Pengajar menulis rapor (penilaian per aspek, catatan, saran),
// data tryout dan latihan diambil otomatis, lalu siswa bisa membuka dan mencetaknya.
(async function () {
  const { sb, $, $$, esc, errMsg, toast } = App;
  App.renderTopbar("app");
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  const me = await App.getProfile(true);
  const page = $("#page");
  if (!me.isAdmin) {
    page.innerHTML = '<div class="card"><h2>Khusus admin</h2><p>Halaman ini hanya bisa dibuka oleh akun admin.</p><a class="btn btn-navy" href="dashboard.html">Kembali</a></div>';
    return;
  }
  const params = new URLSearchParams(location.search);
  const ASPEK = ["TWK", "TIU", "TKP", "Wawasan Kebangsaan", "Pengamalan Pancasila", "Psikotes", "Pengetahuan Umum",
    "Matematika", "Bahasa Indonesia", "Bahasa Inggris", "Kesamaptaan Jasmani", "Kehadiran dan Kedisiplinan"];
  const BIO = ["Email", "Nomor HP / WhatsApp", "Alamat", "Asal sekolah", "Tanggal lahir", "Nama orang tua / wali", "Nomor HP orang tua / wali"];
  const TARGET = ["Bintara", "Tamtama", "Akmil", "Akpol", "CPNS", "PPPK", "Sekolah Kedinasan"];
  const NILAI = RaporView.NILAI.slice().reverse().concat(["Belum dinilai"]);
  const S = { user: null, stats: null, reports: [], editing: null };
  const bulanIni = () => { const d = new Date(); return ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"][d.getMonth()] + " " + d.getFullYear(); };

  page.innerHTML = '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' +
    '<div class="page-head"><div><h1>Rapor Siswa</h1><p>Tulis penilaian pengajar untuk siswa. Nilai tryout dan latihan soal di website ikut masuk otomatis. Rapor yang diterbitkan muncul di beranda siswa dan bisa disimpan sebagai PDF.</p></div></div>' +
    '<section class="card gp-step ar"><h2><i>1</i>Pilih siswa</h2><div id="who">' +
      '<input class="gp-q" id="q" type="search" placeholder="Ketik nama, email, atau nomor HP siswa" autocomplete="off" aria-label="Cari siswa">' +
      '<div class="gp-res" id="res"></div></div></section>' +
    '<section class="card gp-step ar hidden" id="list-box"><h2><i>2</i>Rapor siswa ini</h2><div id="list"></div></section>' +
    '<section class="card gp-step ar hidden" id="form-box"><h2><i>3</i><span id="form-title">Tulis rapor</span></h2><div id="form"></div></section>' +
    '<h2 class="sec-label hidden" id="pv-label" style="margin-top:28px">Pratinjau rapor</h2><div id="preview"></div>';

  // ---------- 1. siswa ----------
  let qTimer, qSeq = 0;
  const userBtn = (u, chosen) => '<button type="button" class="gp-user' + (chosen ? " gp-chosen" : "") + '" data-id="' + esc(u.id) + '">' +
    "<b>" + esc(u.full_name || "(tanpa nama)") + '</b><span class="pick">' + (chosen ? "Ganti" : "Pilih") + "</span>" +
    "<small>" + esc(u.email || "") + (u.phone ? (u.email ? " · " : "") + esc(u.phone) : "") + "</small></button>";
  let found = [];
  async function search(text) {
    const my = ++qSeq;
    if (text.trim().length < 2) { $("#res").innerHTML = ""; return; }
    $("#res").innerHTML = '<div class="small muted">Mencari...</div>';
    const { data, error } = await sb.rpc("admin_find_users", { p_q: text.trim() });
    if (my !== qSeq) return;
    if (error) { $("#res").innerHTML = '<div class="alert alert-error">' + esc(errMsg(error)) + "</div>"; return; }
    found = data || [];
    $("#res").innerHTML = found.length ? found.map((u) => userBtn(u, false)).join("") : '<div class="small muted">Tidak ada akun yang cocok.</div>';
  }
  $("#q").addEventListener("input", (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => search(e.target.value), 300); });
  $("#who").addEventListener("click", (e) => {
    const b = e.target.closest(".gp-user");
    if (!b) return;
    if (b.classList.contains("gp-chosen")) { resetUser(); return; }
    const u = found.find((x) => x.id === b.dataset.id);
    if (u) pickUser(u);
  });
  function resetUser() {
    S.user = null; S.stats = null;
    $("#who").innerHTML = '<input class="gp-q" id="q" type="search" placeholder="Ketik nama, email, atau nomor HP siswa" autocomplete="off" aria-label="Cari siswa"><div class="gp-res" id="res"></div>';
    $("#q").addEventListener("input", (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => search(e.target.value), 300); });
    ["#list-box", "#form-box", "#pv-label"].forEach((s) => $(s).classList.add("hidden"));
    $("#preview").innerHTML = "";
    $("#q").focus();
  }
  async function pickUser(u, openId) {
    S.user = u;
    $("#who").innerHTML = userBtn(u, true);
    $("#list-box").classList.remove("hidden");
    $("#list").innerHTML = '<div class="loading"><span class="spinner"></span></div>';
    const [st, rp] = await Promise.all([
      sb.rpc("report_stats", { p_user: u.id }),
      sb.from("student_reports").select("*").eq("user_id", u.id).order("created_at", { ascending: false }),
    ]);
    if (st.error || rp.error) {
      $("#list").innerHTML = '<div class="alert alert-error">' + esc(errMsg(st.error || rp.error)) + "</div>";
      return;
    }
    S.stats = st.data || {};
    S.reports = rp.data || [];
    renderList();
    const open = openId && S.reports.find((r) => r.id === openId);
    openForm(open || null);
  }

  // ---------- 2. daftar rapor ----------
  function renderList() {
    $("#list").innerHTML = (S.reports.length ? '<div class="ar-list">' + S.reports.map((r) =>
      '<div class="ar-row"><div><b>' + esc(r.period || "(tanpa periode)") + "</b><small>" + RaporView.tgl(r.created_at) +
        (r.is_published ? "" : " · draf, belum terlihat siswa") + "</small></div>" +
      '<div class="ar-btns"><a class="btn btn-sm btn-outline" href="rapor.html?id=' + esc(r.id) + '">Lihat / cetak</a>' +
      '<button class="btn btn-sm btn-outline" type="button" data-edit="' + esc(r.id) + '">Ubah</button>' +
      '<button class="btn btn-sm btn-outline ar-del" type="button" data-del="' + esc(r.id) + '">Hapus</button></div></div>').join("") + "</div>"
      : '<p class="small muted">Siswa ini belum punya rapor.</p>') +
      '<button class="btn btn-navy" type="button" id="new" style="margin-top:12px">Tulis rapor baru</button>';
  }
  $("#list-box").addEventListener("click", async (e) => {
    if (e.target.closest("#new")) { openForm(null); $("#form-box").scrollIntoView({ behavior: "smooth" }); return; }
    const ed = e.target.closest("[data-edit]");
    if (ed) { openForm(S.reports.find((r) => r.id === ed.dataset.edit)); $("#form-box").scrollIntoView({ behavior: "smooth" }); return; }
    const del = e.target.closest("[data-del]");
    if (!del) return;
    if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "Yakin hapus?"; setTimeout(() => { delete del.dataset.sure; del.textContent = "Hapus"; }, 4000); return; }
    del.disabled = true;
    const { error } = await sb.from("student_reports").delete().eq("id", del.dataset.del);
    if (error) { toast(errMsg(error)); del.disabled = false; return; }
    S.reports = S.reports.filter((r) => r.id !== del.dataset.del);
    if (S.editing && S.editing.id === del.dataset.del) openForm(null);
    renderList();
    toast("Rapor dihapus.");
  });

  // ---------- 3. formulir ----------
  const hp = (p) => { p = String(p || "").replace(/\D/g, ""); if (p.startsWith("62")) p = "0" + p.slice(2); return p.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3"); };
  function bioAwal() {
    const prev = S.reports.find((x) => (x.biodata || []).length);
    if (prev) return prev.biodata.map((b) => ({ label: b.label, value: b.value }));
    const u = S.user || {};
    return [{ label: "Email", value: u.email || "" }, { label: "Nomor HP / WhatsApp", value: hp(u.phone) }, { label: "Alamat", value: "" }];
  }
  const bioRow = (b) => '<div class="ar-bio">' +
    '<input class="ar-in" data-k="label" list="ar-bio" placeholder="Data" value="' + esc(b.label || "") + '" aria-label="Nama data">' +
    '<input class="ar-in" data-k="value" placeholder="Isi" value="' + esc(b.value || "") + '" aria-label="Isi data">' +
    '<button type="button" class="ar-x" aria-label="Hapus baris" title="Hapus baris">&times;</button></div>';

  const aspekRow = (a) => '<div class="ar-asp">' +
    '<input class="ar-in" data-k="nama" list="ar-aspek" placeholder="Nama aspek" value="' + esc(a.nama || "") + '" aria-label="Nama aspek">' +
    '<select class="ar-in" data-k="nilai" aria-label="Penilaian">' + NILAI.map((n) => "<option" + (n === (a.nilai || "Belum dinilai") ? " selected" : "") + ">" + esc(n) + "</option>").join("") + "</select>" +
    '<button type="button" class="ar-x" aria-label="Hapus aspek" title="Hapus aspek">&times;</button>' +
    '<textarea class="ar-in" data-k="catatan" rows="2" placeholder="Catatan pengajar untuk aspek ini" aria-label="Catatan aspek">' + esc(a.catatan || "") + "</textarea></div>";

  function openForm(r) {
    S.editing = r;
    const v = r || { period: bulanIni(), target: "", summary: "", aspects: [], saran: [], teacher: "Pengajar Bimbel Contoh", is_published: true };
    $("#form-box").classList.remove("hidden");
    $("#form-title").textContent = r ? "Ubah rapor " + (r.period || "") : "Tulis rapor baru";
    $("#form").innerHTML =
      '<datalist id="ar-aspek">' + ASPEK.map((a) => "<option value=\"" + esc(a) + "\">").join("") + "</datalist>" +
      '<datalist id="ar-bio">' + BIO.map((a) => "<option value=\"" + esc(a) + "\">").join("") + "</datalist>" +
      '<div class="field"><label>Biodata siswa <span class="small muted">(halaman 1 rapor; nama diambil dari akun)</span></label><div id="f-bio">' +
        (r ? (r.biodata || []) : bioAwal()).map(bioRow).join("") + "</div>" +
        '<div class="ar-chips" id="bchips"><span class="small muted">Tambah data:</span>' + BIO.map((a) => '<button type="button" data-b="' + esc(a) + '">' + esc(a) + "</button>").join("") + "</div></div>" +
      '<datalist id="ar-target">' + TARGET.map((a) => "<option value=\"" + esc(a) + "\">").join("") + "</datalist>" +
      '<div class="ar-2"><div class="field"><label for="f-period">Periode</label><input id="f-period" maxlength="60" value="' + esc(v.period) + '" placeholder="Contoh: Desember 2026"></div>' +
      '<div class="field"><label for="f-target">Target seleksi</label><input id="f-target" list="ar-target" maxlength="60" value="' + esc(v.target) + '" placeholder="Contoh: Bintara"></div></div>' +
      '<div class="field"><label for="f-sum">Catatan umum pengajar</label><textarea id="f-sum" rows="5" placeholder="Gambaran umum perkembangan siswa">' + esc(v.summary) + "</textarea></div>" +
      '<div class="field"><label>Penilaian per aspek</label><div id="f-asp">' + (v.aspects || []).map(aspekRow).join("") + "</div>" +
        '<div class="ar-chips" id="chips"><span class="small muted">Tambah aspek:</span>' + ASPEK.map((a) => '<button type="button" data-a="' + esc(a) + '">' + esc(a) + "</button>").join("") +
        '<button type="button" data-a="">Lainnya</button></div></div>' +
      '<div class="field"><label for="f-saran">Saran dan rencana belajar <span class="small muted">(satu saran per baris)</span></label><textarea id="f-saran" rows="5">' + esc((v.saran || []).join("\n")) + "</textarea></div>" +
      '<div class="ar-2"><div class="field"><label for="f-teacher">Nama pengajar</label><input id="f-teacher" maxlength="80" value="' + esc(v.teacher) + '"></div>' +
      '<div class="field ar-checks"><label class="ar-check"><input type="checkbox" id="f-pub"' + (v.is_published ? " checked" : "") + "> Terbitkan, siswa bisa melihat</label>" +
        (r ? '<label class="ar-check"><input type="checkbox" id="f-fresh"> Perbarui nilai tryout dan latihan ke data terbaru</label>' : "") + "</div></div>" +
      '<div id="f-alert" class="hidden"></div>' +
      '<div class="ar-go"><button class="btn btn-primary" type="button" id="save">' + (r ? "Simpan perubahan" : "Simpan rapor") + "</button>" +
      (r ? '<button class="btn btn-outline" type="button" id="cancel">Batal, tulis rapor baru</button>' : "") + "</div>";
    preview();
  }
  function formValue() {
    return {
      period: $("#f-period").value.trim(),
      target: $("#f-target").value.trim(),
      summary: $("#f-sum").value.trim(),
      biodata: $$("#f-bio .ar-bio").map((row) => ({ label: $('[data-k="label"]', row).value.trim(), value: $('[data-k="value"]', row).value.trim() })).filter((b) => b.label),
      aspects: $$("#f-asp .ar-asp").map((row) => {
        const o = {};
        $$(".ar-in", row).forEach((el) => { o[el.dataset.k] = el.value.trim(); });
        return o;
      }).filter((a) => a.nama),
      saran: $("#f-saran").value.split("\n").map((s) => s.trim().replace(/^[-•\d.)\s]+/, "")).filter(Boolean),
      teacher: $("#f-teacher").value.trim() || "Pengajar Bimbel Contoh",
      is_published: $("#f-pub").checked,
    };
  }
  let pvTimer;
  function preview() {
    clearTimeout(pvTimer);
    pvTimer = setTimeout(() => {
      if (!S.user) return;
      const v = formValue();
      const keep = S.editing && !($("#f-fresh") && $("#f-fresh").checked);
      $("#pv-label").classList.remove("hidden");
      $("#preview").innerHTML = RaporView.html(Object.assign({}, v, {
        created_at: S.editing ? S.editing.created_at : new Date().toISOString(),
        stats: keep ? S.editing.stats : S.stats,
      }));
    }, 150);
  }
  $("#form-box").addEventListener("input", preview);
  $("#form-box").addEventListener("change", preview);
  $("#form-box").addEventListener("click", async (e) => {
    const chip = e.target.closest("#chips [data-a]");
    if (chip) {
      $("#f-asp").insertAdjacentHTML("beforeend", aspekRow({ nama: chip.dataset.a }));
      const rows = $$("#f-asp .ar-asp");
      $(chip.dataset.a ? "textarea" : "input", rows[rows.length - 1]).focus();
      preview();
      return;
    }
    const bc = e.target.closest("#bchips [data-b]");
    if (bc) {
      $("#f-bio").insertAdjacentHTML("beforeend", bioRow({ label: bc.dataset.b }));
      const rows = $$("#f-bio .ar-bio");
      $('[data-k="value"]', rows[rows.length - 1]).focus();
      preview();
      return;
    }
    const x = e.target.closest(".ar-x");
    if (x) { x.closest(".ar-asp, .ar-bio").remove(); preview(); return; }
    if (e.target.closest("#cancel")) { openForm(null); return; }
    if (e.target.closest("#save")) save(e.target.closest("#save"));
  });

  async function save(btn) {
    const v = formValue();
    const al = $("#f-alert");
    al.className = "hidden";
    if (!v.period) { al.className = "alert alert-error"; al.textContent = "Isi periode rapor dulu, misalnya Desember 2026."; return; }
    if (!v.summary && !v.aspects.length) { al.className = "alert alert-error"; al.textContent = "Isi catatan umum atau minimal satu aspek penilaian."; return; }
    btn.disabled = true; btn.textContent = "Menyimpan...";
    const fresh = !S.editing || ($("#f-fresh") && $("#f-fresh").checked);
    if (fresh) {
      const st = await sb.rpc("report_stats", { p_user: S.user.id });
      if (!st.error) S.stats = st.data || {};
      v.stats = S.stats;
    }
    let res;
    if (S.editing) {
      v.updated_at = new Date().toISOString();
      res = await sb.from("student_reports").update(v).eq("id", S.editing.id).select().single();
    } else {
      v.user_id = S.user.id;
      res = await sb.from("student_reports").insert(v).select().single();
    }
    btn.disabled = false;
    if (res.error) { btn.textContent = S.editing ? "Simpan perubahan" : "Simpan rapor"; al.className = "alert alert-error"; al.textContent = errMsg(res.error); return; }
    const r = res.data;
    S.reports = [r].concat(S.reports.filter((x) => x.id !== r.id)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    renderList();
    openForm(r);
    $("#f-alert").className = "alert alert-ok";
    $("#f-alert").innerHTML = "Rapor tersimpan" + (r.is_published ? " dan sudah bisa dilihat siswa." : " sebagai draf.") +
      ' <a href="rapor.html?id=' + esc(r.id) + '">Buka untuk cetak atau simpan PDF</a>';
    toast("Rapor tersimpan.");
  }

  // Buka langsung dari tautan ?u=<id siswa>&r=<id rapor>
  if (params.get("u")) {
    const { data } = await sb.from("profiles").select("id, full_name, phone").eq("id", params.get("u")).maybeSingle();
    if (data) pickUser(data, params.get("r"));
  }
})();
