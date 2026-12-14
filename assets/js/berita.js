// =====================================================================
//  Berita dari database (tabel news). berita.html?s=<slug> = satu berita;
//  berita.html tanpa ?s = daftar semua berita (database + artikel lama).
// =====================================================================
(async function () {
  const { $, esc, sb, renderTopbar, renderWaButton } = App;
  renderTopbar("public");
  renderWaButton();
  const page = $("#berita-page");

  // Artikel lama yang berupa halaman sendiri (bukan dari database)
  const STATIC = [
    // Contoh: {\"href\": \"berita-contoh.html\", \"tag\": \"Info\", \"date\": \"2027-01-01\", \"title\": \"Judul\", \"summary\": \"Ringkasan\"},
  ];

  const tgl = (d) => new Date(d + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  const slug = new URLSearchParams(location.search).get("s");
  const setMeta = (title, desc) => {
    document.title = title;
    const m = document.querySelector('meta[name="description"]'); if (m && desc) m.setAttribute("content", desc);
  };

  // Penyaring HTML: hanya tag & atribut aman yang dipertahankan
  const OK = /^(P|H2|H3|UL|OL|LI|B|STRONG|I|EM|A|BR|TABLE|THEAD|TBODY|TR|TH|TD|DIV|SPAN|BLOCKQUOTE|SMALL)$/;
  const DROP = /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|FORM|INPUT|BUTTON|TEXTAREA|SELECT|SVG|MATH|TEMPLATE|LINK|META|IMG|VIDEO|AUDIO)$/;
  const CLS = /^(a-note|a-stats|a-wrap|a-table|hl)$/;
  function clean(html) {
    const root = new DOMParser().parseFromString("<div>" + String(html || "") + "</div>", "text/html").body.firstElementChild;
    (function walk(el) {
      for (const c of [...el.children]) walk(c);
      if (el === root) return;
      const t = el.tagName.toUpperCase();
      if (!OK.test(t)) { if (DROP.test(t)) el.remove(); else el.replaceWith(...el.childNodes); return; }
      for (const a of [...el.attributes]) {
        const n = a.name.toLowerCase(), v = a.value.trim();
        if (t === "A" && n === "href" && /^(https?:\/\/|[a-z0-9-]+\.html(#[\w-]*)?$|#[\w-]*$)/i.test(v)) continue;
        if (n === "class") { const k = v.split(/\s+/).filter((x) => CLS.test(x)).join(" "); if (k) { el.setAttribute("class", k); continue; } }
        el.removeAttribute(a.name);
      }
      if (t === "A" && /^https?:/i.test(el.getAttribute("href") || "")) { el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener"); }
    })(root);
    root.querySelectorAll("table").forEach((tb) => {
      tb.classList.add("a-table");
      if (!tb.parentElement.classList.contains("a-wrap")) { const w = document.createElement("div"); w.className = "a-wrap"; tb.replaceWith(w); w.appendChild(tb); }
    });
    return root.innerHTML;
  }

  if (slug) return one(slug);
  return list();

  async function one(s) {
    const { data: n, error } = await sb.from("news").select("slug, tag, title, summary, body, sources, published_on").eq("slug", s).eq("is_published", true).maybeSingle();
    if (error || !n) {
      page.innerHTML = '<article class="card article"><h1>Berita tidak ditemukan</h1><p>Berita ini mungkin sudah dipindahkan. Lihat daftar berita terbaru di bawah.</p>' +
        '<div class="a-cta"><a class="btn btn-primary" href="berita.html">Semua berita</a><a class="btn btn-navy" href="index.html#berita">Kembali ke beranda</a></div></article>';
      return;
    }
    setMeta(n.title + " - Berita Bimbel Contoh", n.summary);
    page.innerHTML = '<article class="card article">' +
      '<div class="a-meta"><span class="a-tag">' + esc(n.tag) + '</span><time datetime="' + esc(n.published_on) + '">' + tgl(n.published_on) + "</time><span>Tim Bimbel Contoh</span></div>" +
      "<h1>" + esc(n.title) + "</h1>" + clean(n.body) +
      (n.sources ? '<div class="a-src"><span class="a-src-k">Sumber</span><span class="a-src-n">' + esc(n.sources) + "</span></div>" : "") +
      '<div class="a-cta"><a class="btn btn-primary" href="tryout.html">Coba tryout SKD</a><a class="btn btn-navy" href="berita.html">Berita lainnya</a></div></article>';
  }

  async function list() {
    setMeta("Berita Seleksi ASN - Bimbel Contoh");
    const { data } = await sb.from("news").select("slug, tag, title, summary, published_on").eq("is_published", true)
      .order("published_on", { ascending: false }).order("created_at", { ascending: false }).limit(200);
    const items = (data || []).map((n) => ({ href: "berita.html?s=" + encodeURIComponent(n.slug), tag: n.tag, date: n.published_on, title: n.title, summary: n.summary }))
      .concat(STATIC).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    page.innerHTML = '<div class="list-head"><h1>Berita seleksi ASN</h1><p>Kabar terbaru seputar seleksi CPNS, sekolah kedinasan, dan TNI/Polri, ditulis ulang agar mudah dipahami.</p></div>' +
      '<div class="news">' + items.map((n) => '<a class="news-item" href="' + esc(n.href) + '">' +
        '<span class="news-meta"><span class="news-tag">' + esc(n.tag) + '</span><time datetime="' + esc(n.date) + '">' + tgl(n.date) + "</time></span>" +
        '<span class="news-title">' + esc(n.title) + '</span><span class="news-sum">' + esc(n.summary) + "</span></a>").join("") + "</div>";
  }
})();
