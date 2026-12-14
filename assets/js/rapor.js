// Rapor Belajar: siswa melihat rapor dari pengajar, lalu bisa dicetak atau disimpan sebagai PDF.
(async function () {
  const { sb, $, esc, errMsg } = App;
  App.renderTopbar("app");
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  const me = await App.getProfile(true);
  const page = $("#page");
  const id = new URLSearchParams(location.search).get("id");

  let q = sb.from("student_reports").select("*").order("created_at", { ascending: false });
  q = id ? q.eq("id", id) : q.eq("user_id", me.id).eq("is_published", true);
  const { data, error } = await q;
  if (error) {
    page.innerHTML = '<div class="card"><h2>Rapor belum bisa dibuka</h2><p>' + esc(errMsg(error)) + '</p><a class="btn btn-navy" href="dashboard.html">Kembali</a></div>';
    return;
  }
  const list = data || [];
  if (!list.length) {
    page.innerHTML = '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' +
      '<div class="card" style="max-width:640px"><h2>Belum ada rapor</h2>' +
      "<p>Rapor ditulis oleh pengajar setelah menilai perkembangan belajarmu di kelas. Begitu rapor diterbitkan, rapor akan muncul di halaman ini dan bisa disimpan sebagai PDF.</p>" +
      '<a class="btn btn-navy" href="tryout.html">Kerjakan tryout dulu</a></div>';
    return;
  }

  const back = me.isAdmin && id ? "admin-rapor.html?u=" + encodeURIComponent(list[0].user_id) : "dashboard.html";
  page.innerHTML = '<a class="crumb" href="' + back + '">&larr; Kembali</a>' +
    '<div class="rp-bar-top">' +
      (list.length > 1 ? '<label class="small">Periode <select id="per">' +
        list.map((r, i) => '<option value="' + i + '">' + esc(r.period || RaporView.tgl(r.created_at)) + "</option>").join("") + "</select></label>"
        : "<b>" + esc(list[0].period || "Rapor") + "</b>") +
      '<div class="rp-actions">' +
        (me.isAdmin && id ? '<a class="btn btn-outline" href="admin-rapor.html?u=' + encodeURIComponent(list[0].user_id) + "&r=" + encodeURIComponent(id) + '">Ubah rapor</a>' : "") +
        '<button class="btn btn-navy" id="print" type="button">Cetak / Simpan PDF</button></div></div>' +
    (me.isAdmin && id && !list[0].is_published ? '<div class="alert alert-info no-print" style="max-width:820px;margin:0 auto 14px">Rapor ini masih draf dan belum terlihat oleh siswa.</div>' : "") +
    '<div id="sheet"></div>';

  const show = (i) => { $("#sheet").innerHTML = RaporView.html(list[i]); document.title = "Rapor " + ((list[i].stats || {}).profil || {}).full_name + " - " + (list[i].period || ""); };
  show(0);
  if ($("#per")) $("#per").addEventListener("change", (e) => show(+e.target.value));
  $("#print").addEventListener("click", () => window.print());
})();
