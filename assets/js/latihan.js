// Latihan soal: daftar topik, lalu kerjakan satu per satu dengan kunci & pembahasan langsung
(async function () {
  const { sb, $, $$, esc, errMsg, toast, waLink } = App;
  App.renderTopbar("app");
  App.renderWaButton();
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  const me = await App.getProfile();
  const page = $("#page");
  const topicId = new URLSearchParams(location.search).get("topik");
  // Tombol menuju halaman paket; tampilkan nama & harga paket yang memuat latihan ini
  const pkgCta = (pkgs) => {
    const pk = (pkgs || [])[0];
    return '<a class="btn btn-primary btn-sm" href="paket.html' + (pk ? "#p-" + pk.id : "") + '">' +
      (pk && pk.price ? "Buka paket · " + App.rupiah(pk.price) : "Lihat paket") + "</a>";
  };

  const SET = 15; // jumlah soal per sesi latihan
  if (!topicId) return listTopics();
  return practice(topicId);

  // ---------- daftar topik ----------
  async function listTopics() {
    const { data, error } = await sb.rpc("list_practice_topics");
    if (error) { page.innerHTML = '<div class="alert alert-error">' + esc(errMsg(error)) + "</div>"; return; }
    const groups = {};
    data.forEach((t) => (groups[t.section] = groups[t.section] || []).push(t));
    const order = ["SKD", "TWK", "TIU", "TKP"];
    const LABEL = { SKD: "SKD lengkap (TWK, TIU, TKP)" };
    const rank = (s) => (order.indexOf(s) === -1 ? 99 : order.indexOf(s));
    const keys = Object.keys(groups).sort((a, b) => rank(a) - rank(b));
    const card = (t) => {
      const pct = t.total ? Math.round((Math.min(t.done, t.total) / t.total) * 100) : 0;
      return '<article class="xcard"><div class="meta">' + (t.premium_only ? (t.locked ? '<span class="chip prem">Paket premium</span>' : '<span class="chip ok">Terbuka</span>') : '<span class="chip ok">10 soal gratis</span>') +
        '<span class="chip">' + t.total + " soal</span>" + (t.total > SET ? '<span class="chip">' + Math.ceil(t.total / SET) + " set × " + SET + " soal</span>" : "") + "</div><h3>" + esc(t.name) + "</h3>" +
        (t.locked ? '<p class="lock-note">Latihan ini termasuk paket premium.</p><div class="acts">' + pkgCta(t.packages) + "</div>"
          : '<div><div class="prog" aria-label="Progres ' + pct + ' persen"><i style="width:' + pct + '%"></i></div><p class="small" style="margin-top:6px">' + Math.min(t.done, t.total) + " dari " + t.total + " soal sudah pernah dijawab</p></div>" +
            '<div class="acts"><a class="btn btn-navy btn-sm" href="latihan.html?topik=' + t.id + '">' + (t.done ? "Lanjut latihan" : "Mulai latihan") + "</a></div>") +
        "</article>";
    };
    page.innerHTML = '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' +
      '<div class="page-head"><div><h1>Latihan Soal</h1><p>Setiap sesi berisi ' + SET + ' soal tanpa batas waktu. Kunci dan pembahasan langsung muncul setelah kamu menjawab.</p></div></div>' +
      (keys.length ? keys.map((k) => '<h2 class="sec-label">' + esc(LABEL[k] || k) + '</h2><div class="list-cards">' + groups[k].map(card).join("") + "</div>").join("")
                   : '<div class="card">Belum ada latihan soal. Admin sedang menyiapkannya.</div>');
    App.enter(page, ".page-head, .sec-label, .xcard", { duration: 400 });
  }

  // ---------- mode latihan ----------
  async function practice(id) {
    Rich.loadKatex();
    const [{ data, error }, { data: topic }] = await Promise.all([
      sb.rpc("get_practice_questions", { p_topic: id }),
      sb.from("topics").select("name, section").eq("id", id).maybeSingle(),
    ]);
    const back = '<a class="crumb" href="latihan.html">&larr; Semua latihan</a>';
    if (error) { page.innerHTML = back + '<div class="alert alert-error">' + esc(errMsg(error)) + "</div>"; return; }
    const ALLQ = data.questions;
    const name = topic ? topic.name : "Latihan";
    if (!ALLQ.length) {
      page.innerHTML = back + '<div class="card" style="max-width:600px"><h2>' + esc(name) + "</h2>" +
        (data.locked ? "<p>Latihan ini berisi " + data.total + " soal dan termasuk paket premium.</p>" + pkgCta(data.packages) : "<p>Belum ada soal di topik ini.</p>") + "</div>";
      return;
    }
    const key = "latihan-" + id;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch (e) { saved = {}; }
    const S = saved.ans || {};   // id soal -> {opt, earned, max, options, explanation}
    const nSet = Math.ceil(ALLQ.length / SET);
    const fromUrl = parseInt(new URLSearchParams(location.search).get("set"), 10);
    let setNo = Math.min(Math.max(1, fromUrl || saved.set || 1), nSet);
    let Q = ALLQ.slice((setNo - 1) * SET, setNo * SET);
    let cur = saved.set === setNo ? Math.min(saved.cur || 0, Q.length - 1) : 0;
    const persist = () => { try { localStorage.setItem(key, JSON.stringify({ cur, set: setNo, ans: S })); } catch (e) {} };
    function goSet(n) {
      setNo = Math.min(Math.max(1, n), nSet); Q = ALLQ.slice((setNo - 1) * SET, setNo * SET); cur = 0;
      const u = new URL(location.href); u.searchParams.set("set", setNo); history.replaceState(null, "", u);
      sets(); show(0); $("#qc").scrollIntoView({ block: "start" });
    }
    function sets() {
      if (nSet < 2) { $("#sets").innerHTML = ""; return; }
      $("#sets").innerHTML = '<span class="sets-k">Pilih set (' + SET + ' soal per set)</span><div class="sets-row">' +
        Array.from({ length: nSet }, (_, i) => {
          const part = ALLQ.slice(i * SET, (i + 1) * SET), done = part.filter((q) => S[q.id]).length;
          return '<button type="button" data-set="' + (i + 1) + '" class="' + (i + 1 === setNo ? "cur" : "") + (done === part.length ? " full" : "") + '" aria-pressed="' + (i + 1 === setNo) + '">' +
            "Set " + (i + 1) + "<small>" + done + "/" + part.length + "</small></button>";
        }).join("") + "</div>";
    }

    page.innerHTML = back +
      '<div class="pr-wrap"><div class="page-head" style="margin-top:0"><div><h1 style="font-size:1.4rem">' + esc(name) + '</h1><p id="pr-sub"></p></div>' +
        '<button class="btn btn-outline btn-sm" id="reset">Ulangi set ini</button></div>' +
      '<div class="pr-sets" id="sets"></div>' +
      (data.locked ? '<div class="alert alert-info">Kamu sedang memakai ' + ALLQ.length + " soal gratis. Masih ada " + data.locked + ' soal lagi untuk pemilik paket. <a href="paket.html">Lihat paket</a></div>' : "") +
      '<div class="pr-stats" id="stats"></div>' +
      '<details class="card" style="padding:14px 16px;margin-bottom:14px"><summary style="cursor:pointer;font-weight:700">Lompat ke nomor soal</summary><div class="ngrid" id="ngrid" style="margin-top:10px"></div></details>' +
      '<section class="qcard" id="qc"></section></div>';

    function stats() {
      const done = Q.filter((q) => S[q.id]);
      const earned = done.reduce((t, q) => t + S[q.id].earned, 0), max = done.reduce((t, q) => t + S[q.id].max, 0);
      const right = done.filter((q) => S[q.id].earned === S[q.id].max).length;
      $("#pr-sub").textContent = (nSet > 1 ? "Set " + setNo + " dari " + nSet + " · " : "") + Q.length + " soal · dijawab " + done.length;
      $("#stats").innerHTML = '<span class="chip">Poin ' + earned + " / " + max + '</span><span class="chip ok">' + right + " benar/maksimal</span>" +
        '<span class="chip no">' + (done.length - right) + " belum maksimal</span>";
      let last = null;
      const multi = new Set(Q.map((q) => q.section)).size > 1;
      $("#ngrid").innerHTML = Q.map((q, i) => {
        const s = S[q.id];
        const sep = multi && q.section !== last ? '<span class="sep">' + esc(q.section) + "</span>" : "";
        last = q.section;
        return sep + '<button data-i="' + i + '" class="' + (s ? (s.earned === s.max ? "r-ok" : s.earned ? "r-mid" : "r-no") : "") + (i === cur ? " cur" : "") + '">' + q.number + "</button>";
      }).join("");
    }

    function show(i) {
      cur = Math.max(0, Math.min(Q.length - 1, i)); persist();
      const q = Q[cur], s = S[q.id];
      const imgOpts = q.options.every((o) => /^!\[\]\(/.test(o.body.trim()));
      const qc = $("#qc");
      let verdict = "";
      if (s) verdict = s.earned === s.max ? '<span class="verdict ok">' + (s.isTkp ? "Skor maksimal " : "Benar · ") + s.earned + " poin</span>"
        : s.earned ? '<span class="verdict mid">Skor ' + s.earned + " dari " + s.max + "</span>" : '<span class="verdict no">Belum tepat</span>';
      qc.innerHTML = '<div class="qhead"><div><span class="no">Soal ' + q.number + '</span> <span class="sec-tag">' + esc(q.section) + "</span></div>" + verdict + "</div>" +
        '<div class="q-text">' + Rich.render(q.body) + "</div>" +
        '<div class="opts' + (imgOpts ? " img-opts" : "") + '" id="opts">' + q.options.map((o) => {
          let cls = "", pts = "";
          if (s) {
            const p = s.options.find((x) => x.id === o.id).points;
            if (p === s.max) cls = " right"; else if (o.id === s.opt) cls = " wrong";
            pts = s.isTkp ? '<span class="pts">' + p + "</span>" : p === s.max ? '<span class="pts">Kunci</span>' : "";
          }
          return '<button class="opt' + cls + (s && o.id === s.opt ? " sel" : "") + '" data-o="' + o.id + '"' + (s ? " disabled" : "") + '><span class="lt">' + esc(o.label) + '</span><span class="ob">' + Rich.render(o.body) + "</span>" + pts + "</button>";
        }).join("") + "</div>" +
        (s ? '<div class="expl"><h4>Pembahasan</h4><div class="q-text">' + Rich.render(s.explanation || "Pembahasan belum tersedia.") + "</div></div>" : '<p class="small muted" style="margin:12px 0 0">Pilih satu jawaban untuk melihat kunci dan pembahasannya.</p>') +
        '<div class="pr-nav"><button class="btn btn-outline btn-sm" id="pv"' + (cur ? "" : " disabled") + '>&larr; Sebelumnya</button>' +
        (cur < Q.length - 1 ? '<button class="btn btn-navy btn-sm" id="nx">Soal berikutnya &rarr;</button>'
          : '<button class="btn btn-primary btn-sm" id="fin">Selesai, lihat hasil</button>') + "</div>";
      Rich.typeset(qc);
      $("#pv").onclick = () => show(cur - 1);
      if ($("#nx")) $("#nx").onclick = () => { show(cur + 1); qc.scrollIntoView({ block: "start" }); };
      if ($("#fin")) $("#fin").onclick = () => result();
      stats(); sets();
    }

    // Ringkasan akhir set: skor, soal yang belum dijawab, dan langkah berikutnya
    function result() {
      persist(); stats(); sets();
      const done = Q.filter((q) => S[q.id]);
      const earned = done.reduce((t, q) => t + S[q.id].earned, 0), max = done.reduce((t, q) => t + S[q.id].max, 0);
      const right = done.filter((q) => S[q.id].earned === S[q.id].max).length;
      const miss = Q.map((q, i) => [q, i]).filter(([q]) => !S[q.id]);
      const lastFree = data.locked && setNo === nSet;
      const qc = $("#qc");
      qc.innerHTML = '<div class="res"><h2>Hasil ' + (nSet > 1 ? "set " + setNo : "latihan") + "</h2>" +
        '<div class="res-grid"><div><b>' + done.length + " / " + Q.length + '</b><span>soal dijawab</span></div><div><b>' + right + '</b><span>benar / skor maksimal</span></div><div><b>' + earned + " / " + max + "</b><span>poin</span></div></div>" +
        (miss.length ? "<p>Masih ada <b>" + miss.length + " soal</b> yang belum dijawab. Ketuk nomornya untuk mengerjakan:</p>" +
            '<div class="ngrid">' + miss.map(([q, i]) => '<button type="button" data-go="' + i + '">' + q.number + "</button>").join("") + "</div>"
          : "<p>Semua soal di " + (nSet > 1 ? "set ini" : "latihan ini") + " sudah kamu jawab. Pembahasan tiap soal tetap bisa dibuka lagi.</p>") +
        (lastFree ? '<div class="alert alert-info" style="margin-top:14px">Ini soal gratis terakhir di topik ini. Masih ada ' + data.locked + " soal lagi untuk pemilik paket. " + pkgCta(data.packages) + "</div>" : "") +
        '<div class="pr-nav"><button class="btn btn-outline btn-sm" id="r-back">&larr; Lihat lagi soalnya</button>' +
        (setNo < nSet ? '<button class="btn btn-primary btn-sm" id="r-next">Lanjut ke set ' + (setNo + 1) + " &rarr;</button>"
          : '<a class="btn btn-navy btn-sm" href="latihan.html">Kembali ke daftar latihan</a>') + "</div></div>";
      qc.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => show(+b.dataset.go)));
      $("#r-back").onclick = () => show(0);
      if ($("#r-next")) $("#r-next").onclick = () => goSet(setNo + 1);
      qc.scrollIntoView({ block: "start" });
    }

    $("#qc").addEventListener("click", async (e) => {
      const b = e.target.closest(".opt:not(:disabled)");
      if (!b) return;
      const q = Q[cur];
      $$(".opt", $("#qc")).forEach((x) => (x.disabled = true));
      b.classList.add("sel");
      const { data: r, error } = await sb.rpc("check_practice_answer", { p_question: q.id, p_option: b.dataset.o });
      if (error) { toast(errMsg(error)); $$(".opt", $("#qc")).forEach((x) => (x.disabled = false)); b.classList.remove("sel"); return; }
      S[q.id] = { opt: b.dataset.o, earned: r.earned, max: r.max_points, options: r.options, explanation: r.explanation, isTkp: r.options.every((o) => o.points > 0) };
      persist(); show(cur);
    });
    $("#ngrid").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { show(+b.dataset.i); $("#ngrid").closest("details").open = false; } });
    $("#reset").addEventListener("click", () => { Q.forEach((q) => delete S[q.id]); show(0); toast(nSet > 1 ? "Set " + setNo + " diulang dari awal." : "Latihan diulang dari awal."); });
    $("#sets").addEventListener("click", (e) => { const b = e.target.closest("[data-set]"); if (b) goSet(+b.dataset.set); });
    show(cur);
  }
})();
