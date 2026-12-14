// Panel Admin: kelola harga paket, beri/cabut paket ke siswa, dan riwayat transaksi
(async function () {
  const { sb, $, $$, esc, errMsg, fmtDate, toast } = App;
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
    '<div class="page-head"><div><h1>Kelola Paket</h1><p>Atur harga dan isi paket, aktifkan paket untuk siswa yang sudah membayar, dan lihat riwayat transaksi.</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-primary btn-sm" href="admin-hadiah.html">Beri Paket</a><a class="btn btn-outline btn-sm" href="paket.html" target="_blank" rel="noopener">Lihat halaman paket</a></div></div>' +
    '<div class="ap-grid">' +
      '<section><h2 class="sec-label" style="margin-top:0">Daftar paket</h2><div id="pkgs"><div class="loading"><span class="spinner"></span></div></div>' +
        '<details class="card" style="margin-top:16px"><summary style="cursor:pointer;font-weight:700">Buat paket bundel baru</summary>' +
          '<form id="newb" style="margin-top:12px;display:grid;gap:10px">' +
            '<div class="field"><label for="nb-name">Nama paket</label><input id="nb-name" required maxlength="80" placeholder="Contoh: Paket Hemat 1–3"></div>' +
            '<div class="field"><label for="nb-price">Harga (Rp)</label><input id="nb-price" type="number" min="0" step="1000" required></div>' +
            '<div class="field"><label>Isi bundel</label><div class="ap-checks" id="nb-children"></div></div>' +
            '<button class="btn btn-navy btn-sm" type="submit">Buat bundel</button></form></details>' +
      "</section>" +
      '<aside><div class="card"><h2 style="margin:0 0 4px;font-size:1.15rem">Aktifkan paket untuk siswa</h2>' +
        '<p class="small muted" style="margin:0 0 12px">Pakai setelah pembayaran siswa dikonfirmasi. Akun harus sudah terdaftar.</p>' +
        '<form id="grant" style="display:grid;gap:10px">' +
          '<div class="field"><label for="g-email">Email akun siswa</label><input id="g-email" type="email" required autocomplete="off"></div>' +
          '<div class="field"><label for="g-pkg">Paket</label><select id="g-pkg" required></select></div>' +
          '<div class="field"><label for="g-src">Jenis</label><select id="g-src"><option value="beli">Pembelian (dihitung pendapatan)</option><option value="bonus">Bonus / promo (gratis)</option><option value="admin">Akses internal (gratis)</option></select></div>' +
          '<div class="field"><label for="g-amt">Nominal dibayar (Rp)</label><input id="g-amt" type="number" min="0" step="500"></div>' +
          '<div class="field"><label for="g-days">Masa aktif (hari)</label><input id="g-days" type="number" min="0" value="180" placeholder="Kosongkan = selamanya"></div>' +
          '<div class="field"><label for="g-note">Catatan</label><input id="g-note" maxlength="120" placeholder="Contoh: transfer BCA 26/11"></div>' +
          '<div id="g-alert" class="hidden"></div>' +
          '<button class="btn btn-primary" id="g-btn" type="submit">Aktifkan paket</button></form></div></aside>' +
    "</div>" +
    '<h2 class="sec-label" style="margin-top:30px">Riwayat pemberian paket</h2><div class="card ap-wrap" id="grants"><div class="loading"><span class="spinner"></span></div></div>';

  let PK = [];
  async function loadPackages() {
    const { data, error } = await sb.rpc("list_packages");
    if (error) { $("#pkgs").innerHTML = '<div class="alert alert-error">' + esc(errMsg(error)) + "</div>"; return; }
    const { data: raw } = await sb.from("packages").select("id, sort_order, price_strike, description").order("sort_order");
    const extra = Object.fromEntries((raw || []).map((r) => [r.id, r]));
    PK = (data || []).map((p) => Object.assign({}, p, { sort_order: extra[p.id]?.sort_order ?? 0 }));
    const prevPick = $("#g-pkg").value;
    $("#g-pkg").innerHTML = PK.map((p) => '<option value="' + p.id + '" data-price="' + (p.price || 0) + '">' + esc(p.name) + " · " + App.rupiah(p.price) + (p.is_active ? "" : " (disembunyikan)") + "</option>").join("");
    if (prevPick) $("#g-pkg").value = prevPick;
    syncAmount();
    $("#nb-children").innerHTML = PK.filter((p) => p.kind === "satuan").map((p) => '<label><input type="checkbox" value="' + p.id + '"> ' + esc(p.name) + "</label>").join("") || '<p class="small muted">Belum ada paket satuan.</p>';
    $("#pkgs").innerHTML = PK.length ? PK.map((p) => {
      const isi = p.kind === "bundel" ? "Isi: " + (p.children.join(", ") || "kosong")
        : "Isi: " + [p.tryouts.length ? p.tryouts.length + " tryout" : "", p.topics.length ? p.topics.length + " topik latihan" : ""].filter(Boolean).join(" + ");
      return '<form class="ap-pk' + (p.is_active ? "" : " off") + '" data-id="' + p.id + '">' +
        '<div class="ap-row">' +
          '<div class="field"><label>Nama</label><input name="name" required maxlength="80" value="' + esc(p.name) + '"></div>' +
          '<div class="field"><label>Harga (Rp)</label><input name="price" type="number" min="0" step="1000" value="' + (p.price || 0) + '"></div>' +
          '<div class="field"><label>Harga coret</label><input name="price_strike" type="number" min="0" step="1000" value="' + (p.price_strike ?? "") + '" placeholder="opsional"></div>' +
        "</div>" +
        '<div class="field"><label>Deskripsi singkat</label><input name="description" maxlength="200" value="' + esc(p.description || "") + '"></div>' +
        '<div class="sub"><span class="chip">' + (p.kind === "bundel" ? "Bundel" : p.kind === "kelas" ? "Kelas" : "Satuan") + "</span> " + esc(isi) + (p.question_count ? " · " + p.question_count + " soal" : "") + "</div>" +
        '<div class="acts"><label class="ap-switch"><input type="checkbox" name="is_active"' + (p.is_active ? " checked" : "") + "> Tampil &amp; bisa dibeli</label>" +
          '<label class="ap-switch">Urutan <input name="sort_order" type="number" style="width:84px" value="' + p.sort_order + '"></label>' +
          '<button class="btn btn-navy btn-sm" type="submit">Simpan</button></div></form>';
    }).join("") : '<div class="card">Belum ada paket. Jalankan file SQL 06 di Supabase terlebih dahulu.</div>';
  }

  function syncAmount() {
    const o = $("#g-pkg").selectedOptions[0];
    const src = $("#g-src").value;
    $("#g-amt").value = src === "beli" && o ? o.dataset.price : 0;
    $("#g-amt").disabled = src !== "beli";
  }
  $("#g-pkg").addEventListener("change", syncAmount);
  $("#g-src").addEventListener("change", syncAmount);

  $("#pkgs").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, btn = $("button[type=submit]", f);
    const v = (n) => f.elements[n].value.trim();
    const row = {
      name: v("name"), description: v("description"),
      price: Math.max(0, parseInt(v("price") || "0", 10)),
      price_strike: v("price_strike") === "" ? null : Math.max(0, parseInt(v("price_strike"), 10)),
      is_active: f.elements.is_active.checked,
      sort_order: parseInt(v("sort_order") || "0", 10),
    };
    if (!row.name) return toast("Nama paket wajib diisi.");
    App.setLoading(btn, true, "Menyimpan...");
    const { error } = await sb.from("packages").update(row).eq("id", f.dataset.id);
    App.setLoading(btn, false);
    if (error) return toast("Gagal menyimpan: " + errMsg(error));
    toast("Paket " + row.name + " tersimpan.");
    loadPackages();
  });

  $("#newb").addEventListener("submit", async (e) => {
    e.preventDefault();
    const kids = $$("#nb-children input:checked").map((i) => i.value);
    if (kids.length < 2) return toast("Pilih minimal 2 paket untuk bundel.");
    const btn = $("button[type=submit]", e.target);
    App.setLoading(btn, true, "Membuat...");
    const { data: p, error } = await sb.from("packages").insert({
      name: $("#nb-name").value.trim(), kind: "bundel", price: Math.max(0, parseInt($("#nb-price").value || "0", 10)),
      description: "Gabungan " + kids.length + " paket soal dengan harga lebih hemat.", sort_order: 900,
    }).select("id").single();
    if (!error) {
      const { error: e2 } = await sb.from("package_items").insert(kids.map((k) => ({ package_id: p.id, child_id: k })));
      if (e2) toast("Bundel dibuat, tetapi isinya gagal disimpan: " + errMsg(e2));
      else toast("Bundel dibuat.");
      e.target.reset();
      loadPackages();
    } else toast("Gagal membuat bundel: " + errMsg(error));
    App.setLoading(btn, false);
  });

  $("#grant").addEventListener("submit", async (e) => {
    e.preventDefault();
    const al = $("#g-alert"); App.hideAlert(al);
    const btn = $("#g-btn");
    const pkgName = $("#g-pkg").selectedOptions[0]?.textContent || "";
    App.setLoading(btn, true, "Mengaktifkan...");
    const { error } = await sb.rpc("admin_grant_package", {
      p_email: $("#g-email").value.trim(), p_package: $("#g-pkg").value,
      p_amount: parseInt($("#g-amt").value || "0", 10), p_source: $("#g-src").value,
      p_note: $("#g-note").value.trim(), p_days: $("#g-days").value ? parseInt($("#g-days").value, 10) : null,
    });
    App.setLoading(btn, false);
    if (error) return App.showAlert(al, errMsg(error));
    App.showAlert(al, "Paket aktif: " + pkgName.split(" · ")[0] + " untuk " + $("#g-email").value.trim() + ".", "ok");
    $("#g-email").value = ""; $("#g-note").value = ""; $("#g-days").value = "180";
    loadGrants();
  });

  async function loadGrants() {
    const { data, error } = await sb.rpc("admin_list_grants", { p_limit: 200 });
    if (error) { $("#grants").innerHTML = '<div class="alert alert-error">' + esc(errMsg(error)) + "</div>"; return; }
    const SRC = { beli: "Pembelian", bonus: "Bonus", admin: "Internal" };
    $("#grants").innerHTML = (data || []).length
      ? '<table class="ap-tbl"><thead><tr><th>Waktu</th><th>Siswa</th><th>Paket</th><th>Jenis</th><th class="n">Nominal</th><th>Status</th><th></th></tr></thead><tbody>' +
        data.map((g) => "<tr><td>" + fmtDate(g.created_at) + "</td><td><b>" + esc(g.full_name || "-") + "</b><br><span class=\"small muted\">" + esc(g.email) + "</span></td>" +
          "<td>" + esc(g.package_name) + (g.note ? '<br><span class="small muted">' + esc(g.note) + "</span>" : "") + "</td>" +
          "<td>" + (SRC[g.source] || g.source) + '</td><td class="n">' + App.rupiah(g.amount) + "</td>" +
          "<td>" + (g.active ? '<span class="chip ok">Aktif</span>' + (g.ends_at ? '<br><span class="small muted">s.d. ' + fmtDate(g.ends_at, false) + "</span>" : "") : '<span class="chip">Berakhir</span>') + "</td>" +
          '<td><button class="btn btn-outline btn-sm" data-revoke="' + g.id + '" data-label="' + esc(g.package_name + " milik " + g.email) + '">Cabut</button></td></tr>').join("") +
        "</tbody></table>"
      : '<p class="empty" style="margin:0">Belum ada paket yang diaktifkan.</p>';
  }

  // Cabut butuh dua klik (tanpa dialog browser)
  $("#grants").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-revoke]"); if (!b) return;
    if (b.dataset.confirm !== "1") {
      b.dataset.confirm = "1"; b.textContent = "Yakin cabut?"; b.classList.add("btn-danger");
      setTimeout(() => { if (b.isConnected) { b.dataset.confirm = ""; b.textContent = "Cabut"; b.classList.remove("btn-danger"); } }, 4000);
      return;
    }
    App.setLoading(b, true, "...");
    const { error } = await sb.from("user_packages").delete().eq("id", b.dataset.revoke);
    if (error) { App.setLoading(b, false); return toast("Gagal mencabut: " + errMsg(error)); }
    toast("Paket " + b.dataset.label + " dicabut.");
    loadGrants();
  });

  await Promise.all([loadPackages(), loadGrants()]);
})();
