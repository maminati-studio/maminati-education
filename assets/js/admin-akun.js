// Panel Admin: Daftar Akun. Semua akun yang terdaftar, langsung terlihat
// sudah membeli berapa paket, paket apa saja, dan sampai kapan aktifnya.
(async function () {
  const { sb, $, $$, esc, errMsg, fmtDate, rupiah } = App;
  App.renderTopbar("app");
  if (App.notConfiguredBanner()) return;
  await App.requireAuth();
  const me = await App.getProfile(true);
  const page = $("#page");
  if (!me.isAdmin) {
    page.innerHTML = '<div class="card"><h2>Khusus admin</h2><p>Halaman ini hanya bisa dibuka oleh akun admin.</p><a class="btn btn-navy" href="dashboard.html">Kembali</a></div>';
    return;
  }

  const SRC = { wa: "WhatsApp", whatsapp: "WhatsApp", ig: "Instagram", instagram: "Instagram", tiktok: "TikTok", fb: "Facebook", facebook: "Facebook",
    x: "X (Twitter)", yt: "YouTube", youtube: "YouTube", telegram: "Telegram", threads: "Threads", google: "Google", langsung: "Langsung" };
  const KIND = { beli: "Beli", bonus: "Hadiah", admin: "Internal" };
  const FILTERS = [
    { k: "semua", t: "Semua akun" },
    { k: "beli", t: "Sudah membeli" },
    { k: "hadiah", t: "Dapat hadiah" },
    { k: "aktif", t: "Paket masih aktif" },
    { k: "habis", t: "Paket sudah habis" },
    { k: "none", t: "Belum punya paket" },
  ];
  const PAGE = 50;
  const S = { f: new URLSearchParams(location.search).get("filter") || "semua", q: "", sort: "baru", admin: false, shown: PAGE };
  let ALL = [];

  const dOnly = (d) => fmtDate(d, false);
  const dShort = (d) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  function ago(d) {
    if (!d) return "belum pernah";
    const a = new Date(d), n = new Date();
    const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
    if (days <= 0) return "hari ini";
    if (days === 1) return "kemarin";
    if (days < 31) return days + " hari lalu";
    return dShort(d);
  }
  const waNum = (p) => { const d = String(p || "").replace(/\D/g, ""); return d.length < 8 ? "" : d.startsWith("0") ? "62" + d.slice(1) : d.startsWith("8") ? "62" + d : d; };

  // Hitung ringkasan tiap akun sekali saja
  function prep(u) {
    const pk = u.paket || [];
    const beli = pk.filter((p) => p.source === "beli");
    const hadiah = pk.filter((p) => p.source === "bonus");
    const aktif = pk.filter((p) => p.active);
    const status = aktif.length || u.legacy ? "aktif" : pk.length ? "habis" : "none";
    const last = [u.last_active, u.last_sign_in_at].filter(Boolean).sort().pop() || null;
    return Object.assign(u, {
      nBeli: beli.length, nHadiah: hadiah.length, nAktif: aktif.length,
      bayar: beli.reduce((s, p) => s + (Number(p.amount) || 0), 0),
      status, last, isAdmin: u.role === "admin",
      hay: [u.full_name, u.email, u.phone].join(" ").toLowerCase(),
    });
  }
  const match = (u, f) => f === "semua" || (f === "beli" && u.nBeli > 0) || (f === "hadiah" && u.nHadiah > 0) || u.status === f;

  page.innerHTML = '<a class="crumb" href="dashboard.html">&larr; Kembali ke beranda</a>' +
    '<div class="page-head"><div><h1>Daftar Akun</h1><p>Semua akun yang sudah daftar, lengkap dengan paket yang dibeli atau diberikan.</p></div></div>' +
    '<div class="ak-sum" id="sum"></div>' +
    '<div class="ak-bar">' +
      '<input class="ak-q" id="q" type="search" placeholder="Cari nama, email, atau nomor HP" autocomplete="off" aria-label="Cari akun">' +
      '<select class="ak-sort" id="sort" aria-label="Urutkan">' +
        '<option value="baru">Terbaru daftar</option><option value="aktif">Terakhir aktif</option>' +
        '<option value="beli">Paling banyak membeli</option><option value="nama">Nama A&ndash;Z</option></select>' +
      '<label class="ak-adm"><input type="checkbox" id="adm"> Tampilkan akun admin</label>' +
      '<button class="btn btn-sm btn-navy" id="csv" type="button">Unduh CSV</button>' +
    "</div>" +
    '<p class="ak-count" id="count"></p><div class="ak-list" id="list"><div class="loading"><span class="spinner"></span> Memuat akun...</div></div><div class="ak-more" id="more"></div>';

  const { data, error } = await sb.rpc("admin_list_accounts");
  if (error) {
    const missing = /admin_list_accounts|function|schema cache/i.test(error.message || "");
    $("#list").innerHTML = '<div class="alert alert-error">' + (missing
      ? "Fitur ini butuh pembaruan database. Jalankan file <b>supabase/10_daftar_akun.sql</b> di Supabase SQL Editor, lalu muat ulang halaman."
      : esc(errMsg(error))) + "</div>";
    return;
  }
  ALL = (data || []).map(prep);
  if (!FILTERS.some((f) => f.k === S.f)) S.f = "semua";

  function base() { return ALL.filter((u) => S.admin || !u.isAdmin); }

  function renderSum() {
    const b = base();
    const totalRp = b.reduce((s, u) => s + u.bayar, 0);
    $("#sum").innerHTML = FILTERS.map((f) => {
      const n = b.filter((u) => match(u, f.k)).length;
      return '<button type="button" data-f="' + f.k + '" aria-pressed="' + (S.f === f.k) + '"><b>' + n.toLocaleString("id-ID") + "</b><span>" + f.t + "</span>" +
        (f.k === "beli" && totalRp ? "<small>Total " + rupiah(totalRp) + "</small>" : "") + "</button>";
    }).join("");
  }

  function chip(p) {
    const until = p.active ? (p.ends_at ? "s.d. " + dShort(p.ends_at) : "selamanya") : "habis " + dShort(p.ends_at);
    return '<span class="pkc ' + esc(p.source) + (p.active ? "" : " off") + '" title="' + esc((KIND[p.source] || p.source) + " pada " + dOnly(p.created_at) +
      (p.source === "beli" && p.amount ? ", " + rupiah(p.amount) : "")) + '"><i>' + (KIND[p.source] || esc(p.source)) + "</i>" + esc(p.name) +
      ' <span class="until">' + until + "</span></span>";
  }

  function pkSummary(u) {
    const parts = [];
    if (u.nBeli) parts.push("Membeli " + u.nBeli + " paket" + (u.bayar ? ' &middot; <span class="rp">' + rupiah(u.bayar) + "</span>" : ""));
    if (u.nHadiah) parts.push("Hadiah " + u.nHadiah);
    const other = (u.paket || []).length - u.nBeli - u.nHadiah;
    if (other > 0) parts.push("Internal " + other);
    if (u.legacy) parts.push("Langganan premium lama aktif");
    if (!parts.length) return '<div class="ak-pk-head none">Belum punya paket</div>';
    return '<div class="ak-pk-head">' + parts.join(" &middot; ") + "</div>";
  }

  function row(u) {
    const init = (u.full_name || u.email || "?").trim().charAt(0).toUpperCase();
    const wa = waNum(u.phone);
    const src = SRC[u.source] || u.source || "Langsung";
    const act = [];
    if (u.n_tryout) act.push(u.n_tryout + " tryout selesai");
    if (u.n_latihan) act.push(Number(u.n_latihan).toLocaleString("id-ID") + " soal latihan");
    return '<article class="ak-row">' +
      '<div class="ak-who"><span class="ak-av' + (u.nBeli ? " buyer" : "") + '" aria-hidden="true">' + esc(init) + "</span>" +
        '<span class="ak-name">' + esc(u.full_name || "(tanpa nama)") + (u.isAdmin ? '<span class="tag-admin">Admin</span>' : "") + "</span>" +
        '<span class="ak-line">' + esc(u.email) + (u.confirmed ? "" : ' <span class="warn">(email belum dikonfirmasi)</span>') + "</span>" +
        '<span class="ak-line">' + (u.phone ? (wa ? '<a class="wa" href="https://wa.me/' + wa + '" target="_blank" rel="noopener">' + esc(u.phone) + "</a>" : esc(u.phone)) + " &middot; " : "") +
          "Daftar " + dShort(u.created_at) + " dari " + esc(src) + "</span>" +
        '<span class="ak-line">Aktif terakhir: ' + ago(u.last) + (act.length ? " &middot; " + act.join(", ") : "") + "</span>" +
      "</div>" +
      '<div class="ak-pk">' + pkSummary(u) + ((u.paket || []).length ? '<div class="ak-chips">' + u.paket.map(chip).join("") + "</div>" : "") + "</div>" +
      '<div class="ak-act"><a class="btn btn-sm btn-ghost" href="admin-hadiah.html?email=' + encodeURIComponent(u.email) + '">Beri paket</a></div>' +
      "</article>";
  }

  function current() {
    const q = S.q.trim().toLowerCase();
    const list = base().filter((u) => match(u, S.f) && (!q || u.hay.includes(q)));
    const by = {
      baru: (a, b) => String(b.created_at).localeCompare(String(a.created_at)),
      aktif: (a, b) => String(b.last || "").localeCompare(String(a.last || "")),
      beli: (a, b) => b.nBeli - a.nBeli || b.bayar - a.bayar || String(b.created_at).localeCompare(String(a.created_at)),
      nama: (a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email, "id"),
    }[S.sort];
    return list.sort(by);
  }

  function render() {
    renderSum();
    const list = current();
    const f = FILTERS.find((x) => x.k === S.f);
    $("#count").textContent = list.length
      ? "Menampilkan " + Math.min(S.shown, list.length).toLocaleString("id-ID") + " dari " + list.length.toLocaleString("id-ID") + " akun" + (S.f !== "semua" ? " (" + f.t.toLowerCase() + ")" : "") + (S.q ? ' yang cocok dengan "' + S.q.trim() + '"' : "") + "."
      : "";
    $("#list").innerHTML = list.length ? list.slice(0, S.shown).map(row).join("")
      : '<div class="card ak-empty">' + (S.q ? "Tidak ada akun yang cocok dengan pencarian ini." : "Belum ada akun di kelompok ini.") + "</div>";
    $("#more").innerHTML = list.length > S.shown ? '<button class="btn btn-ghost" id="more-btn" type="button">Tampilkan ' + Math.min(PAGE, list.length - S.shown) + " akun lagi</button>" : "";
  }

  $("#sum").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-f]"); if (!b) return;
    S.f = b.dataset.f; S.shown = PAGE; render();
    const u = new URL(location.href); if (S.f === "semua") u.searchParams.delete("filter"); else u.searchParams.set("filter", S.f); history.replaceState(null, "", u);
  });
  let qt;
  $("#q").addEventListener("input", (e) => { clearTimeout(qt); qt = setTimeout(() => { S.q = e.target.value; S.shown = PAGE; render(); }, 150); });
  $("#sort").addEventListener("change", (e) => { S.sort = e.target.value; render(); });
  $("#adm").addEventListener("change", (e) => { S.admin = e.target.checked; S.shown = PAGE; render(); });
  $("#more").addEventListener("click", (e) => { if (e.target.id === "more-btn") { S.shown += PAGE; render(); } });

  $("#csv").addEventListener("click", () => {
    const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const pkTxt = (p) => (KIND[p.source] || p.source) + ": " + p.name + (p.active ? (p.ends_at ? " (aktif s.d. " + dOnly(p.ends_at) + ")" : " (selamanya)") : " (habis " + dOnly(p.ends_at) + ")");
    const rows = [["Nama", "Email", "Nomor HP", "Peran", "Tanggal daftar", "Asal", "Aktif terakhir", "Jumlah beli", "Total bayar (Rp)", "Jumlah hadiah", "Status paket", "Rincian paket", "Tryout selesai", "Soal latihan"]].concat(
      current().map((u) => [u.full_name, u.email, u.phone, u.isAdmin ? "Admin" : "Siswa", dOnly(u.created_at), SRC[u.source] || u.source || "Langsung",
        u.last ? dOnly(u.last) : "", u.nBeli, u.bayar, u.nHadiah,
        { aktif: "Aktif", habis: "Habis", none: "Belum punya" }[u.status], (u.paket || []).map(pkTxt).join(" | "), u.n_tryout, u.n_latihan]));
    const blob = new Blob(["﻿" + rows.map((r) => r.map(q).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "akun-bimbel-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  render();
})();
