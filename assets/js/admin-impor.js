// Panel Admin: impor paket soal (.json) ke database. Aman diulang: data dengan ID sama diperbarui, bukan digandakan.
(async function () {
  const { sb, $, esc, errMsg } = App;
  App.renderTopbar("app");
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  const me = await App.getProfile(true);
  const page = $("#page");
  if (!me.isAdmin) {
    page.innerHTML = '<div class="card"><h2>Khusus admin</h2><p>Halaman ini hanya bisa dibuka oleh akun admin.</p><a class="btn btn-navy" href="dashboard.html">Kembali</a></div>';
    return;
  }

  page.innerHTML = '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' +
    '<div class="page-head"><div><h1>Impor paket soal & materi</h1><p>Unggah file paket soal atau paket materi (.json) dari tim Bimbel Contoh.</p></div></div>' +
    '<div class="card"><div class="field"><label for="file">File paket (.json)</label><input type="file" id="file" accept=".json,application/json"></div>' +
    '<div id="info"></div><div id="alert" class="hidden"></div>' +
    '<button class="btn btn-navy hidden" id="go">Impor ke database</button>' +
    '<div id="progress" class="hidden" style="margin-top:14px"><div class="prog"><i id="bar" style="width:0"></i></div><p class="small muted" id="ptext" style="margin-top:6px"></p></div></div>';

  let pkg = null;
  $("#file").addEventListener("change", async (e) => {
    App.hideAlert($("#alert")); $("#go").classList.add("hidden"); $("#info").innerHTML = "";
    const f = e.target.files[0]; if (!f) return;
    try {
      pkg = JSON.parse(await f.text());
      if (pkg.format === "bimbel-materi" && Array.isArray(pkg.materials)) {
        const per = {};
        pkg.materials.forEach((m) => { const t = pkg.topics.find((x) => x.id === m.topic_id); per[t ? t.section : "?"] = (per[t ? t.section : "?"] || 0) + 1; });
        $("#info").innerHTML = '<div class="alert alert-info"><b>Paket materi</b> · ' + pkg.materials.length + " materi (" +
          Object.entries(per).map(([k, v]) => k + " " + v).join(", ") + ") · " + pkg.materials.filter((m) => m.is_free).length + " gratis, sisanya untuk pemilik paket</div>";
        $("#go").classList.remove("hidden");
        return;
      }
      if (pkg.format === "bimbel-bank" && Array.isArray(pkg.questions) && Array.isArray(pkg.topics)) {
        const per = {};
        pkg.questions.forEach((q) => { const t = pkg.topics.find((x) => x.id === q.topic_id); const k = t ? t.section + " · " + t.name : "?"; per[k] = (per[k] || 0) + 1; });
        $("#info").innerHTML = '<div class="alert alert-info"><b>' + esc(pkg.title || "Bank soal per topik") + "</b> · " + pkg.questions.length + " soal latihan di " + pkg.topics.length + " topik<br>" +
          Object.entries(per).map(([k, v]) => esc(k) + ": " + v).join("<br>") + "<br>10 soal pertama tiap topik gratis, sisanya untuk pemilik paket " + esc(pkg.package_name || "") + ".</div>";
        $("#go").classList.remove("hidden");
        return;
      }
      if (pkg.format !== "bimbel-paket" || !pkg.exam || !Array.isArray(pkg.questions)) throw new Error("bukan paket soal atau paket materi Bimbel Contoh");
    } catch (err) { pkg = null; App.showAlert($("#alert"), "File tidak bisa dibaca: " + err.message); return; }
    const per = {};
    pkg.questions.forEach((q) => (per[q.section] = (per[q.section] || 0) + 1));
    $("#info").innerHTML = '<div class="alert alert-info"><b>' + esc(pkg.exam.title) + "</b> · " + pkg.questions.length + " soal (" +
      Object.entries(per).map(([k, v]) => k + " " + v).join(", ") + ") · " + pkg.exam.duration_minutes + " menit · " +
      (pkg.exam.is_free ? "gratis" : "paket premium") + "<br>Latihan: " + pkg.topics.length + " topik" + (pkg.topics.some((t) => t.premium_only) ? " (khusus premium)" : "") + "</div>";
    $("#go").classList.remove("hidden");
  });

  $("#go").addEventListener("click", async () => {
    const btn = $("#go"); App.setLoading(btn, true, "Mengimpor...");
    $("#progress").classList.remove("hidden"); App.hideAlert($("#alert"));
    const steps = 3 + Math.ceil(((pkg.questions || []).length) / 25) * 2;
    let done = 0;
    const tick = (t) => { done++; $("#bar").style.width = Math.round((done / steps) * 100) + "%"; $("#ptext").textContent = t; };
    const up = async (table, rows, conflict) => {
      const { error } = await sb.from(table).upsert(rows, { onConflict: conflict });
      if (error) throw new Error(table + ": " + errMsg(error));
    };
    if (pkg.format === "bimbel-materi") {
      try {
        const steps = 1 + Math.ceil(pkg.materials.length / 5); let n = 0;
        const t2 = (t) => { n++; $("#bar").style.width = Math.round((n / steps) * 100) + "%"; $("#ptext").textContent = t; };
        await up("topics", pkg.topics.map((t) => ({ id: t.id, section: t.section, name: t.name, sort_order: t.sort_order, premium_only: false, class_id: null })), "id");
        t2("Kelompok materi tersimpan");
        for (let i = 0; i < pkg.materials.length; i += 5) {
          await up("materials", pkg.materials.slice(i, i + 5).map((m) => ({ id: m.id, topic_id: m.topic_id, title: m.title, summary: m.summary || "", body: m.body,
            minutes: m.minutes || 0, is_free: !!m.is_free, sort_order: m.sort_order, created_at: m.created_at })), "id");
          t2("Materi " + Math.min(i + 5, pkg.materials.length) + " dari " + pkg.materials.length);
        }
        const { count } = await sb.from("materials").select("id", { count: "exact", head: true }).in("topic_id", pkg.topics.map((t) => t.id));
        App.showAlert($("#alert"), "Berhasil. Sekarang ada " + count + " materi di website.", "ok");
        btn.classList.add("hidden");
      } catch (err) {
        App.showAlert($("#alert"), "Impor berhenti: " + err.message + ". Coba klik Impor lagi; data yang sudah masuk tidak akan dobel.");
        App.setLoading(btn, false);
      }
      return;
    }
    if (pkg.format === "bimbel-bank") {
      try {
        await up("topics", pkg.topics.map((t) => ({ id: t.id, section: t.section, name: t.name, sort_order: t.sort_order, premium_only: false, class_id: null })), "id");
        tick("Topik latihan tersimpan");
        for (let i = 0; i < pkg.questions.length; i += 25) {
          const part = pkg.questions.slice(i, i + 25);
          await up("questions", part.map((q) => ({ id: q.id, topic_id: q.topic_id, section: q.section, body: q.body, explanation: q.explanation || "", in_practice: true, created_at: q.created_at })), "id");
          await up("question_options", part.flatMap((q) => q.options.map((o) => ({ id: o.id, question_id: q.id, label: o.label, body: o.body, points: o.points }))), "id");
          tick("Soal " + Math.min(i + 25, pkg.questions.length) + " dari " + pkg.questions.length);
          tick("Soal " + Math.min(i + 25, pkg.questions.length) + " dari " + pkg.questions.length);
        }
        let note = "";
        if (pkg.package_name) {
          const { error: ke } = await sb.rpc("admin_ensure_topic_package", { p_name: pkg.package_name, p_topics: pkg.topics.map((t) => t.id) });
          note = ke ? " Paket penjualannya belum dibuat (" + errMsg(ke) + ")." : " Topik sudah dimasukkan ke paket \"" + pkg.package_name + "\". Atur harga dan tampilkan lewat menu Kelola Paket.";
        }
        tick("Selesai");
        App.showAlert($("#alert"), "Berhasil. " + pkg.questions.length + " soal latihan di " + pkg.topics.length + " topik sudah masuk." + note, "ok");
        btn.classList.add("hidden");
      } catch (err) {
        App.showAlert($("#alert"), "Impor berhenti: " + err.message + ". Coba klik Impor lagi; data yang sudah masuk tidak akan dobel.");
        App.setLoading(btn, false);
      }
      return;
    }
    try {
      const e = pkg.exam;
      await up("topics", pkg.topics.map((t) => ({ id: t.id, section: t.section, name: t.name, sort_order: t.sort_order, premium_only: !!t.premium_only, class_id: t.class_id || null })), "id");
      tick("Topik latihan tersimpan");
      await up("exams", [{ id: e.id, kind: e.kind, title: e.title, description: e.description || "", duration_minutes: e.duration_minutes, passing: e.passing || {}, is_free: !!e.is_free, is_published: false, class_id: e.class_id || null }], "id");
      tick("Tryout tersimpan (belum terbit)");
      for (let i = 0; i < pkg.questions.length; i += 25) {
        const part = pkg.questions.slice(i, i + 25);
        await up("questions", part.map((q) => ({ id: q.id, topic_id: q.topic_id, section: q.section, body: q.body, explanation: q.explanation || "", in_practice: q.in_practice !== false, created_at: q.created_at })), "id");
        await up("question_options", part.flatMap((q) => q.options.map((o) => ({ id: o.id, question_id: q.id, label: o.label, body: o.body, points: o.points }))), "id");
        tick("Soal " + Math.min(i + 25, pkg.questions.length) + " dari " + pkg.questions.length);
        await up("exam_questions", part.map((q) => ({ exam_id: e.id, question_id: q.id, position: q.position })), "exam_id,question_id");
        tick("Soal " + Math.min(i + 25, pkg.questions.length) + " dari " + pkg.questions.length + " masuk ke tryout");
      }
      // terbitkan setelah semua soal masuk, supaya siswa tidak melihat tryout setengah jadi
      const { error: pe } = await sb.from("exams").update({ is_published: !!e.is_published }).eq("id", e.id);
      if (pe) throw new Error(errMsg(pe));
      const { count } = await sb.from("exam_questions").select("question_id", { count: "exact", head: true }).eq("exam_id", e.id);
      // paket premium: tryout berbayar otomatis dibuatkan paket satuan (harga & tampil diatur di Kelola Paket)
      let pkgNote = "";
      if (!e.is_free) {
        const { error: ke } = await sb.rpc("admin_ensure_exam_package", { p_exam: e.id, p_topics: pkg.topics.filter((t) => t.premium_only).map((t) => t.id) });
        pkgNote = ke ? " Paket penjualannya belum dibuat (" + errMsg(ke) + ")." : " Paket penjualannya sudah dibuat dan masih disembunyikan. Atur harga lalu tampilkan lewat menu Kelola Paket.";
      }
      tick("Selesai");
      App.showAlert($("#alert"), "Berhasil. " + esc(e.title) + " sekarang berisi " + count + " soal" + (e.is_published ? " dan sudah terbit." : ".") + pkgNote, "ok");
      btn.classList.add("hidden");
    } catch (err) {
      App.showAlert($("#alert"), "Impor berhenti: " + err.message + ". Coba klik Impor lagi; data yang sudah masuk tidak akan dobel.");
      App.setLoading(btn, false);
    }
  });
})();
