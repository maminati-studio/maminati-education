// Ruang ujian CAT: timer server, grid nomor, ragu-ragu, simpan otomatis
(async function () {
  const { sb, $, $$, esc, toast, errMsg } = App;
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  Rich.loadKatex();

  const attemptId = new URLSearchParams(location.search).get("a");
  const page = $("#page");
  const fail = (m) => { page.innerHTML = '<div class="container" style="padding-top:30px"><div class="card" style="max-width:560px"><h2>Ruang ujian tidak bisa dibuka</h2><p>' + esc(m) + '</p><a class="btn btn-navy" href="tryout.html">Kembali ke daftar tryout</a></div></div>'; };
  if (!attemptId) return fail("Alamat halaman tidak lengkap.");

  const { data: A, error } = await sb.rpc("get_attempt", { p_attempt: attemptId });
  if (error) return fail(errMsg(error));
  if (A.finished_at) { location.replace("hasil.html?a=" + attemptId); return; }

  const Q = A.questions;
  const offset = new Date(A.server_now).getTime() - Date.now();   // jam server - jam HP
  const deadline = new Date(A.deadline_at).getTime();
  const posKey = "ujian-pos-" + attemptId;
  let cur = Math.min(+(sessionStorage.getItem(posKey) || 0), Q.length - 1);
  let finishing = false;

  page.innerHTML =
    '<header class="cat-bar"><div class="container">' +
      '<div class="ttl"><b>' + esc(A.title) + '</b><span>' + Q.length + ' soal · jawaban tersimpan otomatis</span></div>' +
      '<div class="timer" id="timer" role="timer" aria-label="Sisa waktu">--:--</div>' +
      '<button class="btn btn-primary btn-sm" id="btn-finish">Selesai</button>' +
    "</div></header>" +
    '<div class="container cat-wrap">' +
      '<section class="qcard" aria-live="polite">' +
        '<div class="qhead"><div><span class="no" id="q-no"></span> <span class="sec-tag" id="q-sec"></span></div><span class="save-st" id="save-st"></span></div>' +
        '<div class="q-text" id="q-body"></div>' +
        '<div class="opts" id="q-opts" role="radiogroup" aria-label="Pilihan jawaban"></div>' +
      "</section>" +
      '<aside class="side" id="side"><h3>Nomor soal</h3><div class="ngrid" id="ngrid"></div>' +
        '<div class="legend"><span><i style="background:var(--navy);border-color:var(--navy)"></i>Dijawab</span><span><i style="background:var(--amber);border-color:var(--amber)"></i>Ragu-ragu</span><span><i></i>Belum</span></div>' +
        '<p class="small muted" id="counts" style="margin:10px 0 0"></p></aside>' +
    "</div>" +
    '<nav class="cat-nav"><div class="container">' +
      '<button class="btn btn-outline" id="btn-prev">&larr; Sebelumnya</button>' +
      '<button class="btn btn-doubt" id="btn-doubt">Ragu-ragu</button>' +
      '<button class="btn btn-navy" id="btn-next">Berikutnya &rarr;</button>' +
    '</div><div class="container" style="padding-top:0;padding-bottom:10px;display:flex;justify-content:center"><button class="btn btn-outline btn-sm grid-toggle" id="btn-grid">Lihat nomor soal</button></div></nav>';

  // ---------- grid nomor ----------
  const ngrid = $("#ngrid");
  let lastSec = null;
  ngrid.innerHTML = Q.map((q, i) => {
    const sep = q.section !== lastSec ? '<span class="sep">' + esc(q.section) + "</span>" : "";
    lastSec = q.section;
    return sep + '<button data-i="' + i + '" aria-label="Soal ' + (i + 1) + '">' + (i + 1) + "</button>";
  }).join("");
  function paintGrid() {
    $$("button", ngrid).forEach((b) => {
      const q = Q[+b.dataset.i];
      b.className = (q.doubtful ? "doubt" : q.answer ? "done" : "") + (+b.dataset.i === cur ? " cur" : "");
    });
    const done = Q.filter((q) => q.answer).length, doubt = Q.filter((q) => q.doubtful).length;
    $("#counts").textContent = done + " dijawab · " + doubt + " ragu-ragu · " + (Q.length - done) + " belum";
  }

  // ---------- tampilkan soal ----------
  function show(i) {
    cur = Math.max(0, Math.min(Q.length - 1, i));
    sessionStorage.setItem(posKey, cur);
    const q = Q[cur];
    $("#q-no").textContent = "Soal " + (cur + 1);
    $("#q-sec").textContent = q.section;
    Rich.put($("#q-body"), q.body);
    const imgOpts = q.options.every((o) => /^!\[\]\(/.test(o.body.trim()));
    const box = $("#q-opts");
    box.className = "opts" + (imgOpts ? " img-opts" : "");
    box.innerHTML = q.options.map((o) =>
      '<button class="opt' + (q.answer === o.id ? " sel" : "") + '" role="radio" aria-checked="' + (q.answer === o.id) + '" data-o="' + o.id + '">' +
      '<span class="lt">' + esc(o.label) + '</span><span class="ob">' + Rich.render(o.body) + "</span></button>").join("");
    Rich.typeset(box);
    $("#btn-doubt").classList.toggle("on", !!q.doubtful);
    $("#btn-doubt").textContent = q.doubtful ? "Batal ragu" : "Ragu-ragu";
    $("#btn-prev").disabled = cur === 0;
    $("#btn-next").textContent = cur === Q.length - 1 ? "Selesai" : "Berikutnya →";
    paintGrid();
    window.scrollTo(0, 0);
  }

  // ---------- simpan jawaban (berurutan per soal, ulang bila gagal) ----------
  const chains = {};
  let pending = 0;
  const st = $("#save-st");
  function save(q) {
    pending++; st.className = "save-st"; st.textContent = "Menyimpan...";
    const run = async () => {
      for (let tries = 0; tries < 4; tries++) {
        const { data, error } = await sb.rpc("save_answer", { p_attempt: attemptId, p_question: q.id, p_option: q.answer, p_doubtful: !!q.doubtful });
        if (!error) { if (data === "expired") return timeUp(); return; }
        if (/sudah selesai/i.test(error.message)) return location.replace("hasil.html?a=" + attemptId);
        await new Promise((r) => setTimeout(r, 800 * (tries + 1)));
      }
      throw new Error("gagal");
    };
    chains[q.id] = (chains[q.id] || Promise.resolve()).then(run).then(() => {
      pending--; if (!pending) { st.textContent = "Tersimpan"; }
    }).catch(() => {
      pending--; st.className = "save-st err"; st.textContent = "Belum tersimpan, periksa internet";
      toast("Jawaban soal belum tersimpan. Periksa internet lalu pilih jawabannya sekali lagi.", 5000);
    });
    return chains[q.id];
  }

  $("#q-opts").addEventListener("click", (e) => {
    const b = e.target.closest(".opt");
    if (!b || finishing) return;
    const q = Q[cur];
    q.answer = q.answer === b.dataset.o ? null : b.dataset.o;   // klik lagi = batal pilih
    $$(".opt", $("#q-opts")).forEach((x) => { const on = x.dataset.o === q.answer; x.classList.toggle("sel", on); x.setAttribute("aria-checked", on); });
    paintGrid(); save(q);
  });
  $("#btn-doubt").addEventListener("click", () => { const q = Q[cur]; q.doubtful = !q.doubtful; show(cur); save(q); });
  $("#btn-prev").addEventListener("click", () => show(cur - 1));
  $("#btn-next").addEventListener("click", () => cur === Q.length - 1 ? askFinish() : show(cur + 1));
  ngrid.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { show(+b.dataset.i); closeGrid(); } });
  $("#btn-grid").addEventListener("click", () => { $("#side").classList.add("open"); const s = document.createElement("div"); s.className = "scrim"; s.onclick = closeGrid; document.body.appendChild(s); });
  function closeGrid() { $("#side").classList.remove("open"); $$(".scrim").forEach((s) => s.remove()); }
  document.addEventListener("keydown", (e) => {
    if ($(".dlg") || e.target.closest("input,textarea")) return;
    if (e.key === "ArrowRight") show(cur + 1);
    else if (e.key === "ArrowLeft") show(cur - 1);
    else if (/^[a-e]$/i.test(e.key)) { const b = $$(".opt", $("#q-opts"))[e.key.toLowerCase().charCodeAt(0) - 97]; if (b) b.click(); }
  });

  // ---------- selesai ----------
  $("#btn-finish").addEventListener("click", askFinish);
  function askFinish() {
    if ($(".dlg")) return;
    const done = Q.filter((q) => q.answer).length, doubt = Q.filter((q) => q.doubtful).length;
    const dlg = document.createElement("div");
    dlg.className = "dlg";
    dlg.innerHTML = '<div class="box" role="dialog" aria-modal="true" aria-labelledby="fin-t"><h2 id="fin-t">Selesaikan ujian?</h2>' +
      '<div class="sum"><div><b>' + done + "</b>dijawab</div><div><b>" + doubt + "</b>ragu-ragu</div><div><b>" + (Q.length - done) + "</b>kosong</div></div>" +
      "<p class=\"small muted\">" + (Q.length - done ? "Soal yang kosong bernilai 0. " : "") + "Setelah selesai, jawaban tidak bisa diubah lagi.</p>" +
      '<div class="acts"><button class="btn btn-outline" data-x>Periksa lagi</button><button class="btn btn-navy" data-go>Ya, selesai</button></div></div>';
    document.body.appendChild(dlg);
    dlg.querySelector("[data-x]").focus();
    dlg.addEventListener("click", (ev) => {
      if (ev.target === dlg || ev.target.closest("[data-x]")) dlg.remove();
      else if (ev.target.closest("[data-go]")) finish(ev.target.closest("[data-go]"));
    });
  }
  async function finish(btn) {
    if (finishing) return;
    finishing = true;
    if (btn) App.setLoading(btn, true, "Menghitung nilai...");
    await Promise.all(Object.values(chains).map((p) => p.catch(() => {})));
    const { error } = await sb.rpc("finish_attempt", { p_attempt: attemptId });
    if (error && !/sudah selesai/i.test(error.message)) {
      finishing = false; if (btn) App.setLoading(btn, false); toast(errMsg(error)); return;
    }
    sessionStorage.removeItem(posKey);
    location.replace("hasil.html?a=" + attemptId);
  }
  function timeUp() {
    if (finishing) return;
    $$(".dlg").forEach((d) => d.remove());
    const dlg = document.createElement("div");
    dlg.className = "dlg";
    dlg.innerHTML = '<div class="box"><h2>Waktu habis</h2><p>Jawabanmu sudah tersimpan. Nilai sedang dihitung...</p></div>';
    document.body.appendChild(dlg);
    finish();
  }

  // ---------- timer ----------
  const tEl = $("#timer");
  function tick() {
    const left = Math.max(0, Math.floor((deadline - (Date.now() + offset)) / 1000));
    const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
    tEl.textContent = (h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(s).padStart(2, "0");
    tEl.classList.toggle("low", left <= 300);
    if (left <= 0) { clearInterval(timer); timeUp(); }
  }
  const timer = setInterval(tick, 1000);
  tick();
  show(cur);
})();
