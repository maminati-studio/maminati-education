// Daftar tryout/kuis + riwayat pengerjaan
(async function () {
  const { sb, $, esc, fmtDate, toast, errMsg, waLink } = App;
  App.renderTopbar("app");
  App.renderWaButton();
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  const me = await App.getProfile();

  const kind = new URLSearchParams(location.search).get("jenis") === "kuis" ? "kuis" : "tryout";
  const NAME = kind === "kuis" ? "Kuis" : "Tryout";
  const page = $("#page");

  const [{ data: exams, error }, { data: hist }] = await Promise.all([
    sb.rpc("list_exams", { p_kind: kind }),
    sb.from("attempts").select("id, attempt_no, started_at, finished_at, deadline_at, score_total, passed, exams!inner(id, title, kind)")
      .eq("user_id", me.id).eq("exams.kind", kind).order("started_at", { ascending: false }).limit(30),
  ]);
  if (error) { page.innerHTML = '<div class="alert alert-error">' + esc(errMsg(error)) + "</div>"; return; }
  // Tryout gratis selalu tampil paling atas (urutan lain tetap)
  exams.sort((a, b) => (b.is_free ? 1 : 0) - (a.is_free ? 1 : 0));

  const ORDER = ["TWK", "TIU", "TKP", "TOTAL"];
  const rank = (k) => (ORDER.indexOf(k.toUpperCase()) + 1 || 99);
  const passTxt = (p) => p && Object.keys(p).length
    ? Object.entries(p).sort((a, b) => rank(a[0]) - rank(b[0])).map(([k, v]) => k + " " + v).join(" · ") : "";

  const card = (e) => {
    let act;
    if (e.locked && kind === "kuis") {
      act = '<p class="lock-note">Kuis ini khusus peserta <b>Paket Kelas</b>.</p><div class="acts"><a class="btn btn-primary btn-sm" href="paket.html#kelas">Info Paket Kelas</a></div>';
    } else if (e.locked) {
      const pk = (e.packages || [])[0];
      act = '<p class="lock-note">' + (pk ? "Termasuk <b>" + esc(pk.name) + "</b>" + (pk.price ? " · " + App.rupiah(pk.price) : "") + "." : "Tryout ini termasuk paket premium.") + "</p>" +
        '<div class="acts"><a class="btn btn-primary btn-sm" href="paket.html' + (pk ? "#p-" + pk.id : "") + '">Lihat paket</a></div>';
    } else if (e.ongoing_attempt) {
      act = '<div class="acts"><a class="btn btn-navy btn-sm" href="ujian.html?a=' + e.ongoing_attempt + '">Lanjutkan pengerjaan</a></div>';
    } else if (!e.question_count) {
      act = '<p class="lock-note">Soal sedang disiapkan.</p>';
    } else {
      act = '<div class="acts"><button class="btn btn-navy btn-sm" data-start="' + e.id + '">' +
        (e.attempts_done ? "Kerjakan lagi" : "Mulai " + NAME.toLowerCase()) + "</button></div>";
    }
    return '<article class="xcard">' +
      '<div class="meta">' + (kind === "kuis" ? (e.locked ? '<span class="chip prem">Khusus peserta kelas</span>' : '<span class="chip ok">Terbuka</span>') : e.is_free ? '<span class="chip ok">Gratis</span>' : e.locked ? '<span class="chip prem">Paket premium</span>' : '<span class="chip ok">Terbuka</span>') +
        (e.attempts_done ? '<span class="chip">Dikerjakan ' + e.attempts_done + "x</span>" : "") + "</div>" +
      "<h3>" + esc(e.title) + "</h3>" +
      (e.description ? "<p>" + esc(e.description) + "</p>" : "") +
      '<div class="meta"><span class="chip">' + e.question_count + ' soal</span><span class="chip">' + e.duration_minutes + " menit</span>" +
        (passTxt(e.passing) ? '<span class="chip">Ambang: ' + esc(passTxt(e.passing)) + "</span>" : "") + "</div>" +
      (e.best_score != null ? "<p>Nilai terbaikmu: <b style=\"color:var(--strong)\">" + e.best_score + "</b></p>" : "") +
      act + "</article>";
  };

  const histRow = (a) => {
    const done = !!a.finished_at;
    const expired = !done && new Date(a.deadline_at) < new Date();
    return '<div class="hist-row"><div><div class="t">' + esc(a.exams.title) + " · percobaan ke-" + a.attempt_no + "</div>" +
      '<div class="d">' + fmtDate(a.started_at) + (done ? (a.passed === true ? ' · <span class="chip ok">Lolos ambang</span>' : a.passed === false ? ' · <span class="chip no">Belum lolos</span>' : "") : expired ? " · waktu habis" : " · sedang dikerjakan") + "</div></div>" +
      '<div class="sc">' + (done ? a.score_total : "–") + "</div>" +
      (done || expired ? '<a class="btn btn-outline btn-sm" href="hasil.html?a=' + a.id + '">Hasil &amp; pembahasan</a>'
                       : '<a class="btn btn-navy btn-sm" href="ujian.html?a=' + a.id + '">Lanjutkan</a>') + "</div>";
  };

  page.innerHTML =
    '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' +
    '<div class="page-head"><div><h1>' + NAME + "</h1><p>" +
      (kind === "kuis" ? "Kuis singkat untuk peserta kelas, untuk menguji pemahaman setelah sesi kelas." : "Simulasi SKD dengan sistem CAT: waktu berjalan di server, nilai keluar begitu selesai.") + "</p></div></div>" +
    (kind === "kuis" && !App.isKelas(me)
      ? '<div class="alert alert-info" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between"><span>Kuis hanya untuk peserta <b>Paket Kelas</b>. Kelas online berlangsung ' + esc(App.KELAS.jadwal) + '.</span><a class="btn btn-primary btn-sm" href="paket.html#kelas">Info Paket Kelas</a></div>' : "") +
    (exams.length ? '<div class="list-cards">' + exams.map(card).join("") + "</div>"
                  : '<div class="card">' + (kind === "kuis" ? "Belum ada kuis yang dibuka. Kuis dibagikan pengajar untuk peserta kelas setelah sesi kelas." : "Belum ada tryout yang dibuka. Pantau terus pengumuman di beranda.") + "</div>") +
    '<h2 class="sec-label" id="riwayat">Riwayat ' + NAME.toLowerCase() + "</h2>" +
    (hist && hist.length ? '<div class="hist">' + hist.map(histRow).join("") + "</div>"
                         : '<div class="card muted">Belum ada riwayat. Nilai setiap percobaan akan tersimpan di sini.</div>');
  App.enter(page, ".page-head, .xcard, .hist > *", { duration: 400 });

  page.addEventListener("click", (e) => {
    const b = e.target.closest("[data-start]");
    if (!b) return;
    const ex = exams.find((x) => x.id === b.dataset.start);
    const dlg = document.createElement("div");
    dlg.className = "dlg";
    dlg.innerHTML = '<div class="box" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t">Mulai ' + esc(ex.title) + "?</h2>" +
      "<p>Ada <b>" + ex.question_count + " soal</b> dengan waktu <b>" + ex.duration_minutes + " menit</b>. Begitu dimulai, waktu terus berjalan walaupun halaman ditutup. Jawabanmu tersimpan otomatis.</p>" +
      '<div class="acts"><button class="btn btn-outline" data-x>Nanti dulu</button><button class="btn btn-navy" data-go>Mulai sekarang</button></div></div>';
    document.body.appendChild(dlg);
    dlg.querySelector("[data-go]").focus();
    dlg.addEventListener("click", async (ev) => {
      if (ev.target === dlg || ev.target.closest("[data-x]")) { dlg.remove(); return; }
      const go = ev.target.closest("[data-go]");
      if (!go) return;
      App.setLoading(go, true, "Menyiapkan soal...");
      const { data, error } = await sb.rpc("start_attempt", { p_exam: ex.id });
      if (error) { App.setLoading(go, false); dlg.remove(); toast(errMsg(error)); return; }
      location.href = "ujian.html?a=" + data;
    });
  });
  if (location.hash === "#riwayat") $("#riwayat").scrollIntoView();
})();
