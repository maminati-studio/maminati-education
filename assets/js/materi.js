// Materi belajar: daftar materi per bagian (TWK, TIU, TKP) dan halaman baca
(async function () {
  const { sb, $, $$, esc, errMsg, waLink } = App;
  App.renderTopbar("app", "materi.html");
  App.renderWaButton();
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  const me = await App.getProfile();
  const page = $("#page");

  const { data: list, error } = await sb.rpc("list_all_materials");
  if (error) { page.innerHTML = '<div class="alert alert-error">Materi gagal dimuat: ' + esc(errMsg(error)) + "</div>"; return; }
  const ALL = list || [];
  // Aturan materi Premium (3 Des 2026): Semua Paket Soal, Paket Kelas, atau minimal 10 paket satuan.
  let ACC = null;
  try { const r = await sb.rpc("my_materi_access"); if (!r.error && r.data && r.data[0]) ACC = r.data[0]; } catch (e) { /* abaikan */ }
  const RULE_HTML = "Materi bertanda <b>Premium</b> terbuka untuk pemilik <b>Semua Paket Soal</b>, <b>Paket Kelas</b>, atau minimal <b>10 paket satuan</b>.";
  const RULE_TXT = "Materi Premium terbuka untuk pemilik Semua Paket Soal, Paket Kelas, atau minimal 10 paket satuan.";
  const PROG = ACC && !ACC.open && ACC.satuan > 0
    ? " Kamu sudah punya " + ACC.satuan + " dari " + (ACC.need || 10) + " paket satuan." : "";
  // Kategori materi mengikuti kisi-kisi SKD 2026 (assets/js/kisi-data.js, dibuat oleh build materi)
  const KISI = window.KISI || { topics: {} };
  const kat = (m) => KISI.topics[m.topic_id] || null;
  const SECS = [
    ["TWK", "Tes Wawasan Kebangsaan", "Nasionalisme, integritas, bela negara, empat konsensus kebangsaan, dan bahasa Indonesia."],
    ["TIU", "Tes Intelegensi Umum", "Kemampuan verbal, numerik, dan figural, lengkap dengan trik cepat."],
    ["TKP", "Tes Karakteristik Pribadi", "Cara memilih sikap terbaik dalam situasi kerja dan sosial."],
  ];
  const DONE_KEY = "oa_mat_done_" + me.id;
  const done = (() => { try { return new Set(JSON.parse(localStorage.getItem(DONE_KEY) || "[]")); } catch (e) { return new Set(); } })();
  const saveDone = () => { try { localStorage.setItem(DONE_KEY, JSON.stringify([...done])); } catch (e) {} };
  const id = new URLSearchParams(location.search).get("id");

  const ICON_CLOCK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-2px"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

  if (id) return reader(id);
  return listing();

  function norm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }

  // ================= DAFTAR =================
  function listing() {
    const nDone = ALL.filter((m) => done.has(m.id)).length;
    const pct = ALL.length ? Math.round((nDone / ALL.length) * 100) : 0;
    const anyLocked = ALL.some((m) => m.locked);
    page.innerHTML =
      '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' +
      '<div class="mt-top"><div><h1>Materi belajar</h1><p>Pelajari konsepnya dulu, lalu uji pemahamanmu dengan contoh soal di setiap materi.</p></div>' +
      (ALL.length ? '<div class="mt-prog" aria-label="Kemajuan belajar"><div class="row1"><span>Kemajuanmu</span><span>' + nDone + " dari " + ALL.length + " materi</span></div>" +
        '<div class="tr"><i style="width:' + pct + '%"></i></div></div>' : "") + "</div>" +
      (ALL.length ? '<div class="mt-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>' +
        '<input type="search" id="mt-q" placeholder="Cari kata di judul atau isi materi, misalnya: sumpah pemuda, deret, KKN" aria-label="Cari materi" autocomplete="off">' +
        '<button type="button" id="mt-x" class="hidden" aria-label="Hapus pencarian">&times;</button></div>' : "") +
      '<div class="filters" id="secf" role="group" aria-label="Pilih bagian">' +
        ['<button type="button" class="on" data-s="">Semua</button>'].concat(SECS.map(([k]) => '<button type="button" data-s="' + k + '">' + k + "</button>")).join("") +
      "</div>" +
      (ALL.length && Object.keys(KISI.topics).length ? '<p class="mt-kisi-note">Materi dikelompokkan sesuai kisi-kisi SKD 2026 dalam <a href="' + esc(KISI.link || "#") + '">' + esc(KISI.source || "KepmenPANRB Nomor 674 Tahun 2026") + "</a>.</p>" : "") +
      (ALL.length ? SECS.map(([k, name, desc]) => {
        const items = ALL.filter((m) => m.section === k);
        if (!items.length) return "";
        const d = items.filter((m) => done.has(m.id)).length;
        // kelompokkan per kategori (topik) dengan urutan yang sama seperti daftar
        const groups = [];
        items.forEach((m) => {
          const last = groups[groups.length - 1];
          if (last && last.tid === m.topic_id) last.items.push(m); else groups.push({ tid: m.topic_id, k: kat(m), items: [m] });
        });
        let no = 0, grp = "";
        const li = (m) => {
          no++;
          const isDone = done.has(m.id), c = kat(m);
          const st = m.locked ? '<span class="mt-st lock">Premium</span>'
            : isDone ? '<span class="mt-st ok">Selesai ✓</span>'
            : m.is_free && !(ACC ? ACC.open : me.hasAccess) ? '<span class="mt-st free">Gratis</span>'
            : '<span class="mt-st min">' + (m.minutes || 5) + " mnt</span>";
          return '<li class="mt-item' + (isDone ? " done" : "") + '" data-q="' + esc(norm(m.title + " " + m.summary + " " + k + " " + name + " " + (c ? c.name + " " + c.group : ""))) + '"><a href="materi.html?id=' + m.id + '"' + (m.locked ? ' data-locked="1"' : "") + ">" +
            '<span class="mt-num">' + (isDone ? "✓" : no) + "</span><span><b>" + esc(m.title) + "</b><small>" + esc(m.summary) + "</small></span>" + st + "</a></li>";
        };
        const body = groups.map((g) => {
          if (!g.k) return '<ul class="mt-list">' + g.items.map(li).join("") + "</ul>";
          const gd = g.items.filter((m) => done.has(m.id)).length;
          let head = "";
          if (g.k.group && g.k.group !== grp) head = '<h3 class="mt-grp">' + esc(g.k.group) + "</h3>";
          grp = g.k.group || "";
          return head + '<div class="mt-kat' + (g.k.group ? " in-grp" : "") + '"><div class="mt-kat-h"><h3>' + esc(g.k.name) + "</h3><span>" + gd + "/" + g.items.length + "</span></div>" +
            '<p class="mt-kat-d">' + esc(g.k.desc) + "</p>" +
            '<ul class="mt-list">' + g.items.map(li).join("") + "</ul></div>";
        }).join("");
        return '<section class="mt-sec sec-' + k + '" data-sec="' + k + '"><div class="mt-sec-h"><h2>' + k + " · " + name + "</h2><span>" + d + "/" + items.length + " selesai</span></div>" +
          '<p class="small muted" style="margin:-6px 0 12px">' + desc + "</p>" + body + "</section>";
      }).join("") : '<div class="card">Materi sedang disiapkan admin. Cek lagi nanti, ya.</div>') +
      '<div id="mt-results" class="mt-results hidden" aria-live="polite"></div>' +
      (anyLocked ? '<div class="alert alert-info mt-lock-note">' + RULE_HTML + esc(PROG) + ' ' +
        '<a href="paket.html">Lihat paket</a>.</div>' : "");

    let secSel = "", qTimer, qSeq = 0, lastRows = null, lastWords = [];
    const qEl = $("#mt-q"), xEl = $("#mt-x"), resEl = $("#mt-results");
    const mark = (text, words) => {
      const ws = words.filter((w) => w.length >= 2).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      if (!ws.length) return esc(text);
      return String(text).split(new RegExp("(" + ws.join("|") + ")", "gi")).map((part, i) => (i % 2 ? "<mark>" + esc(part) + "</mark>" : esc(part))).join("");
    };
    function showList(on) {
      $$(".mt-sec").forEach((sec) => sec.classList.toggle("hidden", !on || (!!secSel && sec.dataset.sec !== secSel)));
      resEl.classList.toggle("hidden", on);
    }
    function renderResults() {
      const rows = (lastRows || []).filter((r) => !secSel || r.section === secSel);
      const q = lastWords.join(" ");
      if (!rows.length) {
        resEl.innerHTML = '<div class="card mt-none"><b>Tidak ada materi yang membahas "' + esc(q) + '".</b> Coba kata lain yang lebih pendek' + (secSel ? ", atau pilih <b>Semua</b>" : "") + ".</div>";
        return;
      }
      resEl.innerHTML = '<p class="mt-rcount">' + rows.length + " materi membahas <b>" + esc(q) + "</b></p>" +
        '<ul class="mt-rlist">' + rows.map((r) => {
          const href = "materi.html?id=" + r.id + (r.locked ? "" : "&q=" + encodeURIComponent(q));
          return '<li><a href="' + href + '"' + (r.locked ? ' data-locked="1"' : "") + ">" +
            '<span class="mt-rsec sec-' + esc(r.section) + '">' + esc(r.section) + "</span>" +
            "<b>" + mark(r.title, lastWords) + "</b>" +
            (r.locked ? '<span class="mt-rsnip lock">Kata ini ada di materi Premium. Isi terbuka untuk pemilik Semua Paket Soal, Paket Kelas, atau minimal 10 paket satuan.</span>'
              : r.snippet ? '<span class="mt-rsnip">' + mark(r.snippet, lastWords) + "</span>"
              : '<span class="mt-rsnip">' + mark(r.summary || "", lastWords) + "</span>") +
            (r.hits > 1 && !r.locked ? '<span class="mt-rhits">' + r.hits + " kali disebut</span>" : "") +
            "</a></li>";
        }).join("") + "</ul>";
    }
    async function runSearch(text) {
      const my = ++qSeq;
      const { data, error } = await sb.rpc("search_materials", { p_q: text });
      if (my !== qSeq) return;
      if (error) { resEl.innerHTML = '<div class="alert alert-error">Pencarian gagal. ' + esc(errMsg(error)) + "</div>"; return; }
      lastRows = data || [];
      renderResults();
    }
    function applyFilter() {
      const text = qEl ? qEl.value.trim() : "";
      if (xEl) xEl.classList.toggle("hidden", !text);
      clearTimeout(qTimer);
      if (text.length < 2) { qSeq++; lastRows = null; showList(true); return; }
      showList(false);
      lastWords = text.toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
      if (!lastRows) resEl.innerHTML = '<div class="loading"><span class="spinner"></span> Mencari di isi materi...</div>';
      qTimer = setTimeout(() => runSearch(text), 300);
    }
    $("#secf").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      $$("#secf button").forEach((x) => x.classList.toggle("on", x === b));
      secSel = b.dataset.s || "";
      if (qEl && qEl.value.trim().length >= 2 && lastRows) renderResults(); else showList(true);
    });
    if (qEl) {
      qEl.addEventListener("input", applyFilter);
      qEl.addEventListener("keydown", (e) => { if (e.key === "Escape") { qEl.value = ""; applyFilter(); } });
      xEl.addEventListener("click", () => { qEl.value = ""; applyFilter(); qEl.focus(); });
    }
    page.addEventListener("click", (e) => {
      const a = e.target.closest("a[data-locked]");
      if (!a) return;
      e.preventDefault();
      App.toast(RULE_TXT + PROG);
    });
    App.enter(page, ".mt-top, .filters, .mt-kat-h, .mt-item", { duration: 380 });
  }

  // Tandai kata yang dicari di isi materi, lalu gulir ke temuan pertama
  function highlightIn(root, q) {
    const words = String(q || "").toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
    if (!words.length) return;
    const re = new RegExp("(" + words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
    const has = new RegExp(re.source, "i");
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest("script, style, .katex, mark") ? NodeFilter.FILTER_REJECT : has.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const frag = document.createDocumentFragment();
      n.nodeValue.split(re).forEach((part, i) => {
        if (i % 2) { const m = document.createElement("mark"); m.className = "rd-hit"; m.textContent = part; frag.appendChild(m); }
        else if (part) frag.appendChild(document.createTextNode(part));
      });
      n.replaceWith(frag);
    });
    const first = root.querySelector("mark.rd-hit");
    if (first) {
      const det = first.closest("details"); if (det) det.open = true;
      setTimeout(() => first.scrollIntoView({ block: "center", behavior: App.reduceMotion ? "auto" : "smooth" }), 250);
      App.toast("Kata yang kamu cari ditandai kuning.");
    }
  }

  // Perbesar infografis (terutama di HP)
  function zoomImg(im) {
    const ov = document.createElement("div");
    ov.className = "img-zoom"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Gambar diperbesar");
    ov.innerHTML = '<button type="button" class="iz-x" aria-label="Tutup">&times;</button><div class="iz-sc"><img alt=""></div>';
    ov.querySelector("img").src = im.src; ov.querySelector("img").alt = im.alt;
    const close = () => { ov.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = (ev) => { if (ev.key === "Escape") close(); };
    ov.addEventListener("click", (ev) => { if (ev.target === ov || ev.target.closest(".iz-x")) close(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(ov); ov.querySelector(".iz-x").focus();
  }

  // ================= HALAMAN BACA =================
  async function reader(mid) {
    const meta = ALL.find((m) => m.id === mid);
    if (!meta) { page.innerHTML = '<div class="card"><h2>Materi tidak ditemukan</h2><a class="btn btn-navy" href="materi.html">Lihat semua materi</a></div>'; return; }
    const sec = SECS.find((s) => s[0] === meta.section) || [meta.section, meta.section];
    const same = ALL.filter((m) => m.section === meta.section);
    const idx = same.findIndex((m) => m.id === mid);
    const ck = kat(meta);
    const prev = ALL[ALL.indexOf(meta) - 1], next = ALL[ALL.indexOf(meta) + 1];
    document.title = meta.title + " - Materi Bimbel Contoh";

    if (meta.locked) {
      page.innerHTML = '<a class="crumb" href="materi.html">&larr; Semua materi</a>' +
        '<div class="sec-' + meta.section + '"><div class="rd-head"><div class="kick">' + meta.section + (ck ? " · " + esc(ck.name) : "") + " · Materi " + (idx + 1) + "</div><h1>" + esc(meta.title) + "</h1><p>" + esc(meta.summary) + "</p></div>" +
        '<div class="card"><h2 style="margin-top:0">Materi ini untuk pemilik paket</h2><p>Semua materi TWK, TIU, dan TKP terbuka untuk pemilik <b>Semua Paket Soal</b>, <b>Paket Kelas</b>, atau minimal <b>10 paket satuan</b>.' + esc(PROG) + '</p>' +
        '<a class="btn btn-primary" href="paket.html">Lihat paket</a> ' +
        '<a class="btn btn-outline" href="materi.html">Lihat materi gratis</a></div></div>';
      return;
    }

    const { data: m, error: e2 } = await sb.from("materials").select("id, title, summary, body, minutes").eq("id", mid).maybeSingle();
    if (e2 || !m) { page.innerHTML = '<div class="alert alert-error">Materi gagal dimuat. ' + esc(e2 ? errMsg(e2) : "") + "</div>"; return; }

    page.innerHTML = '<i class="rd-bar" id="rdbar"></i>' +
      '<a class="crumb" href="materi.html">&larr; Semua materi</a>' +
      '<div class="rd sec-' + meta.section + '"><article class="rd-main">' +
        '<header class="rd-head"><div class="kick">' + meta.section + " · " + (ck ? esc(ck.name) : esc(sec[1])) + " · Materi " + (idx + 1) + " dari " + same.length + "</div>" +
          "<h1>" + esc(m.title) + "</h1><p>" + esc(m.summary) + '</p><div class="rd-meta"><span>' + ICON_CLOCK + " " + (m.minutes || 5) + " menit baca</span>" +
          '<span id="nsoal"></span></div></header>' +
        '<div class="doc" id="doc"></div>' +
        '<div class="rd-end"><div class="rd-done"><div><b id="done-t"></b><span id="done-s"></span></div><button type="button" class="btn" id="done-b"></button></div>' +
          '<div class="rd-nav">' +
            (prev ? '<a href="materi.html?id=' + prev.id + '"><small>&larr; Sebelumnya</small><b>' + esc(prev.title) + "</b></a>" : "") +
            (next ? '<a class="next" href="materi.html?id=' + next.id + '"><small>Berikutnya &rarr;</small><b>' + esc(next.title) + "</b></a>" : "") +
          "</div></div>" +
      '</article><aside class="rd-toc" id="toc" aria-label="Daftar isi"></aside></div>';

    const doc = $("#doc");
    doc.innerHTML = Rich.render(m.body, { doc: true });
    Rich.typeset(doc);
    highlightIn(doc, new URLSearchParams(location.search).get("q"));
    const nSoal = $$(".soal-card", doc).length;
    if (nSoal) $("#nsoal").textContent = nSoal + " contoh soal";

    // daftar isi dari judul bagian
    const hs = $$("h2[id]", doc);
    if (hs.length > 1) {
      $("#toc").innerHTML = '<div class="h">Isi materi</div>' + hs.map((h) => '<a href="#' + h.id + '">' + esc(h.textContent) + "</a>").join("");
      const links = $$("#toc a");
      const spy = new IntersectionObserver((ents) => {
        ents.forEach((en) => { if (en.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id)); });
      }, { rootMargin: "-20% 0px -70% 0px" });
      hs.forEach((h) => spy.observe(h));
    } else $("#toc").remove();

    // garis kemajuan membaca
    const bar = $("#rdbar");
    const onScroll = () => {
      const r = doc.getBoundingClientRect(), total = r.height - window.innerHeight * 0.6;
      bar.style.transform = "scaleX(" + Math.max(0, Math.min(1, -r.top / (total > 0 ? total : 1))) + ")";
    };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

    // contoh soal: pilih jawaban lalu pembahasan muncul
    doc.addEventListener("click", (e) => {
      const im = e.target.closest(".doc img.q-img");
      if (im) { zoomImg(im); return; }
      const k = e.target.closest(".kartu");
      if (k) { const on = k.classList.toggle("flip"); k.setAttribute("aria-pressed", String(on)); return; }
      const b = e.target.closest(".soal-opt"); if (!b) return;
      const card = b.closest(".soal-card"); if (card.classList.contains("answered")) return;
      const key = card.dataset.key, ok = b.dataset.l === key;
      card.classList.add("answered");
      b.classList.add(ok ? "right" : "wrong");
      if (!ok) { const r = card.querySelector('.soal-opt[data-l="' + key + '"]'); if (r) r.classList.add("right"); }
      const ex = card.querySelector(".soal-ex"), res = card.querySelector(".soal-res");
      res.className = "soal-res " + (ok ? "ok" : "no");
      res.textContent = ok ? "Tepat! Jawabannya " + key + "." : "Belum tepat. Jawaban yang benar " + key + ".";
      ex.hidden = false;
    });

    // tandai selesai
    const paint = () => {
      const d = done.has(mid);
      $("#done-t").textContent = d ? "Materi ini sudah selesai ✓" : "Sudah paham materi ini?";
      $("#done-s").textContent = d ? "Lanjutkan ke materi berikutnya atau coba latihan soal." : "Tandai selesai supaya kemajuanmu tercatat.";
      const b = $("#done-b");
      b.className = "btn " + (d ? "btn-outline" : "btn-primary");
      b.textContent = d ? "Batalkan tanda selesai" : "Tandai selesai";
    };
    paint();
    $("#done-b").addEventListener("click", () => {
      if (done.has(mid)) done.delete(mid); else { done.add(mid); App.toast("Mantap! Materi ditandai selesai."); }
      saveDone(); paint();
    });
    App.enter(page, ".rd-head, .doc", { duration: 420 });
  }
})();
