// Hasil tryout: nilai per bagian, ambang batas, peringkat, dan pembahasan per soal
(async function () {
  const { sb, $, $$, esc, fmtDate, errMsg, toast } = App;
  App.renderTopbar("app");
  App.renderWaButton();
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  Rich.loadKatex();

  const attemptId = new URLSearchParams(location.search).get("a");
  const page = $("#page");
  const { data: R, error } = await sb.rpc("get_attempt_review", { p_attempt: attemptId });
  if (error) { page.innerHTML = '<div class="card" style="max-width:560px"><h2>Hasil belum bisa dibuka</h2><p>' + esc(errMsg(error)) + '</p><a class="btn btn-navy" href="tryout.html">Kembali</a></div>'; return; }

  const Q = R.questions;
  const secs = [...new Set(Q.map((q) => q.section))];   // urutan sesuai nomor soal
  const maxOf = (q) => Math.max(...q.options.map((o) => o.points));
  const secMax = (s) => Q.filter((q) => q.section === s).reduce((t, q) => t + maxOf(q), 0);
  const scores = R.section_scores || {};
  const passing = R.passing || {};
  const totalMax = Q.reduce((t, q) => t + maxOf(q), 0);
  // status per soal
  Q.forEach((q) => {
    const mx = maxOf(q);
    q.state = !q.answer ? "empty" : q.earned === mx ? "ok" : q.earned === 0 ? "no" : "mid";
  });
  const durMin = Math.round((new Date(R.finished_at) - new Date(R.started_at)) / 60000);

  const bar = (s) => {
    const mx = secMax(s), sc = scores[s] || 0, pg = passing[s];
    const under = pg != null && sc < pg;
    return '<div class="sbar"><div class="top"><span>' + esc(s) + "</span><b>" + sc + " / " + mx + "</b></div>" +
      '<div class="track"><div class="fill' + (under ? " under" : "") + '" style="width:' + (mx ? (sc / mx) * 100 : 0) + '%"></div>' +
      (pg != null ? '<div class="pg" style="left:' + Math.min(100, (pg / mx) * 100) + '%" title="Ambang batas ' + pg + '"></div>' : "") + "</div>" +
      (pg != null ? '<div class="note">Ambang batas ' + pg + (under ? " · kurang " + (pg - sc) : " · lolos") + "</div>" : "") + "</div>";
  };
  const counts = (st) => Q.filter((q) => q.state === st).length;

  page.innerHTML =
    '<a class="crumb" href="tryout.html#riwayat">&larr; Riwayat tryout</a>' +
    '<div class="page-head"><div><h1>' + esc(R.title) + "</h1><p>Percobaan ke-" + R.attempt_no + " · " + fmtDate(R.finished_at) + " · " + durMin + " menit</p></div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-navy btn-sm" id="again">Kerjakan lagi</button></div></div>' +
    '<section class="score-hero"><div><div class="big"><span id="score-num">' + R.score_total + "</span> <small>/ " + totalMax + "</small></div>" +
      (R.passed === true ? '<span class="st pass">Lolos semua ambang batas</span>' : R.passed === false ? '<span class="st fail">Belum lolos ambang batas</span>' : "") +
      '<p class="small" style="color:#9fb9b6;margin:10px 0 0">' + counts("ok") + " benar/maksimal · " + counts("mid") + " sebagian · " + counts("no") + " salah · " + counts("empty") + " kosong</p></div>" +
      '<div class="sbars">' + secs.map(bar).join("") + "</div></section>" +
    '<h2 class="sec-label">Peringkat tryout ini</h2><div class="card" id="lb"><div class="loading"><span class="spinner"></span> Memuat peringkat...</div></div>' +
    '<h2 class="sec-label" id="pembahasan">Pembahasan</h2>' +
    '<div class="rv-wrap"><aside class="side"><div class="filters" id="filters">' +
      [["all", "Semua"], ...secs.map((s) => [s, s]), ["wrong", "Salah & kosong"]].map(([k, t], i) => '<button data-f="' + k + '"' + (i ? "" : ' class="on"') + ">" + t + "</button>").join("") +
      '</div><div class="ngrid" id="ngrid"></div>' +
      '<div class="legend"><span><i style="background:var(--green);border-color:var(--green)"></i>Benar/maks</span><span><i style="background:#8fd3b6;border-color:#8fd3b6"></i>Sebagian (TKP)</span><span><i style="background:var(--red);border-color:var(--red)"></i>Salah</span><span><i></i>Kosong</span></div></aside>' +
      '<section class="qcard" id="rv"></section></div>';

  // ---------- gerak pembuka: nilai berjalan, batang terisi, perayaan kecil jika lolos ----------
  App.enter(page, ".page-head, .score-hero", { duration: 450 });
  App.countUp($("#score-num"), R.score_total, { dur: 1200 });
  if (!App.reduceMotion) {
    $$(".sbar .fill", page).forEach((f, i) => {
      const w = f.style.width; f.style.width = "0";
      setTimeout(() => { f.style.transition = "width .9s cubic-bezier(.2,.7,.2,1)"; f.style.width = w; }, 250 + i * 140);
    });
    App.animate($(".score-hero .st", page), [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1.08)", offset: 0.7 }, { opacity: 1, transform: "scale(1)" }], { duration: 500, delay: 1150, fill: "backwards" });
  }
  if (R.passed === true) {
    let seen = false;
    try { seen = sessionStorage.getItem("oa_cf_" + attemptId) === "1"; sessionStorage.setItem("oa_cf_" + attemptId, "1"); } catch (e) {}
    if (!seen) setTimeout(() => App.confetti($(".score-hero .big", page)), 1250);
  }

  // ---------- peringkat ----------
  sb.rpc("exam_leaderboard", { p_exam: R.exam_id, p_limit: 10 }).then(({ data, error }) => {
    const box = $("#lb");
    if (error || !data || !data.length) { box.innerHTML = '<p class="muted" style="margin:0">Peringkat belum tersedia.</p>'; return; }
    box.innerHTML = '<ol class="lb">' + data.map((r) => '<li class="' + (r.is_me ? "me" : "") + '"><span class="r">' + r.rank + "</span><span>" + esc(r.name) + (r.is_me ? " (kamu)" : "") + '</span><span class="s">' + r.score_total + "</span></li>").join("") + "</ol>" +
      '<p class="small muted" style="margin:10px 0 0">Dihitung dari nilai terbaik setiap peserta.</p>';
    App.enter(box, ".lb li", { duration: 320 });
  });

  // ---------- pembahasan ----------
  let filter = "all", cur = 0;
  const visible = () => Q.map((q, i) => i).filter((i) => filter === "all" || (filter === "wrong" ? ["no", "empty"].includes(Q[i].state) : Q[i].section === filter));
  function paintGrid() {
    const v = visible();
    $("#ngrid").innerHTML = v.length ? v.map((i) => '<button data-i="' + i + '" class="' + ({ ok: "r-ok", no: "r-no", mid: "r-mid", empty: "" }[Q[i].state]) + (i === cur ? " cur" : "") + '">' + (i + 1) + "</button>").join("")
      : '<p class="small muted">Tidak ada soal di kelompok ini.</p>';
  }
  function show(i) {
    cur = i;
    const q = Q[i], mx = maxOf(q), isTkp = q.options.every((o) => o.points > 0);
    const verdict = q.state === "empty" ? '<span class="verdict no">Tidak dijawab · 0 poin</span>'
      : q.state === "ok" ? '<span class="verdict ok">' + (isTkp ? "Skor maksimal" : "Benar") + " · " + q.earned + " poin</span>"
      : q.state === "mid" ? '<span class="verdict mid">Skor ' + q.earned + " dari " + mx + "</span>"
      : '<span class="verdict no">Salah · 0 poin</span>';
    const imgOpts = q.options.every((o) => /^!\[\]\(/.test(o.body.trim()));
    const rv = $("#rv");
    rv.innerHTML = '<div class="qhead"><div><span class="no">Soal ' + (i + 1) + '</span> <span class="sec-tag">' + esc(q.section) + "</span></div>" + verdict + "</div>" +
      '<div class="q-text">' + Rich.render(q.body) + "</div>" +
      '<div class="opts' + (imgOpts ? " img-opts" : "") + '">' + q.options.map((o) => {
        const best = o.points === mx, mine = o.id === q.answer;
        const cls = best ? " right" : mine ? " wrong" : "";
        return '<div class="opt' + cls + (mine ? " sel" : "") + '"><span class="lt">' + esc(o.label) + '</span><span class="ob">' + Rich.render(o.body) +
          (mine ? '<div class="small" style="font-weight:700;margin-top:4px">Jawabanmu</div>' : "") + "</span>" +
          (isTkp ? '<span class="pts">' + o.points + "</span>" : best ? '<span class="pts">Kunci</span>' : "") + "</div>";
      }).join("") + "</div>" +
      '<div class="expl"><h4>Pembahasan</h4><div class="q-text">' + Rich.render(q.explanation || "Pembahasan belum tersedia.") + "</div></div>" +
      '<div class="pr-nav"><button class="btn btn-outline btn-sm" id="pv">&larr; Sebelumnya</button><button class="btn btn-navy btn-sm" id="nx">Berikutnya &rarr;</button></div>';
    Rich.typeset(rv);
    const v = visible(), k = v.indexOf(i);
    $("#pv").disabled = k <= 0; $("#nx").disabled = k === -1 || k >= v.length - 1;
    $("#pv").onclick = () => { show(v[k - 1]); rv.scrollIntoView({ block: "start" }); };
    $("#nx").onclick = () => { show(v[k + 1]); rv.scrollIntoView({ block: "start" }); };
    paintGrid();
  }
  $("#ngrid").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { show(+b.dataset.i); if (innerWidth < 900) $("#rv").scrollIntoView({ block: "start" }); } });
  $("#filters").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    filter = b.dataset.f; $$("#filters button").forEach((x) => x.classList.toggle("on", x === b));
    const v = visible(); if (v.length) show(v.includes(cur) ? cur : v[0]); else { paintGrid(); }
  });
  show(0);

  $("#again").addEventListener("click", async (e) => {
    App.setLoading(e.target, true, "Menyiapkan...");
    const { data, error } = await sb.rpc("start_attempt", { p_exam: R.exam_id });
    if (error) { App.setLoading(e.target, false); toast(errMsg(error)); return; }
    location.href = "ujian.html?a=" + data;
  });
})();
