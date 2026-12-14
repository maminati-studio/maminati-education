// =====================================================================
//  Bimbel Contoh - menampilkan isi soal: paragraf, **tebal**, *miring*,
//  tabel (| a | b |), gambar soal (/soal/...), dan rumus ($...$ / $$...$$)
// =====================================================================
(function () {
  const KATEX = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/";
  let katexReady = null;

  function loadKatex() {
    if (window.katex) return Promise.resolve();
    if (katexReady) return katexReady;
    katexReady = new Promise((resolve) => {
      const css = document.createElement("link");
      css.rel = "stylesheet"; css.href = KATEX + "katex.min.css";
      document.head.appendChild(css);
      const s = document.createElement("script");
      s.src = KATEX + "katex.min.js"; s.onload = resolve; s.onerror = resolve;
      document.head.appendChild(s);
    });
    return katexReady;
  }

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function inline(t) {
    return t
      // video animasi papan tulis (MP4): dari folder /materi atau proyek video *.pages.dev (3 Des 2026)
      .replace(/!\[([^\]]*)\]\(((?:https:\/\/[a-z0-9-]+\.pages\.dev)?\/[a-z0-9_\/-]+\.mp4)\)/gi,
        (_, alt, src) => '<span class="q-vid-wrap"><video class="q-vid" src="' + src + '" muted loop playsinline controls preload="none" poster="/materi/animasi-poster.svg" aria-label="' + (alt || "Animasi") + '"></video></span>')
      .replace(/!\[([^\]]*)\]\((\/(?:soal|materi)\/[a-z0-9_\/-]+\.(?:png|jpe?g|webp|svg|gif))\)/gi,
        (_, alt, src) => '<img class="q-img" src="' + src + '" alt="' + (alt || "Gambar soal") + '" loading="lazy">')
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, "$1<i>$2</i>");
  }

  // ---------- format dokumen (materi): judul, daftar, kotak penting, contoh soal ----------
  const slug = (t) => t.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  const CALLOUT = { penting: "Poin penting", tips: "Tips cepat", ingat: "Ingat", contoh: "Contoh", rumus: "Rumus", jebakan: "Awas jebakan" };

  function listHTML(lines) {
    // daftar bertingkat: indentasi 2 spasi = satu tingkat
    let html = "", stack = [];
    lines.forEach((l) => {
      const m = l.match(/^(\s*)([-*]|\d+[.)])\s+(.*)$/);
      const depth = Math.floor(m[1].length / 2), tag = /\d/.test(m[2]) ? "ol" : "ul";
      while (stack.length > depth + 1) html += "</li></" + stack.pop() + ">";
      if (stack.length === depth + 1) {
        if (stack[depth] !== tag) { html += "</li></" + stack.pop() + "><" + tag + "><li>"; stack.push(tag); }
        else html += "</li><li>";
      } else { while (stack.length < depth + 1) { html += "<" + tag + "><li>"; stack.push(tag); } }
      html += inline(m[3]);
    });
    while (stack.length) html += "</li></" + stack.pop() + ">";
    return html;
  }

  function docBlock(block) {
    const lines = block.split("\n");
    const h = lines[0].match(/^(#{2,3}) (.+)$/);
    if (h) {
      const lv = h[1].length, txt = inline(h[2]);
      return "<h" + lv + (lv === 2 ? ' id="' + slug(h[2]) + '"' : "") + ">" + txt + "</h" + lv + ">" + (lines.length > 1 ? docBlock(lines.slice(1).join("\n")) : "");
    }
    if (lines.every((l) => /^&gt;/.test(l))) {
      const inner = lines.map((l) => l.replace(/^&gt; ?/, "")).join("\n");
      const c = inner.match(/^\[!(\w+)\](?: (.*))?\n?([\s\S]*)$/);
      if (c && CALLOUT[c[1]]) {
        return '<div class="callout co-' + c[1] + '"><div class="co-t">' + (c[2] ? inline(c[2]) : CALLOUT[c[1]]) + "</div>" +
          docBody(c[3]) + "</div>";
      }
      return "<blockquote>" + docBody(inner) + "</blockquote>";
    }
    // campuran paragraf dan daftar dalam satu blok
    let out = "", buf = [], kind = null;
    const flush = () => {
      if (!buf.length) return;
      out += kind === "li" ? listHTML(buf) : "<p>" + buf.map(inline).join("<br>") + "</p>";
      buf = [];
    };
    lines.forEach((l) => {
      const k = /^\s*([-*]|\d+[.)])\s+/.test(l) ? "li" : "p";
      if (k !== kind) { flush(); kind = k; }
      buf.push(l);
    });
    flush();
    return out;
  }

  function soalBlock(raw) {
    const lines = raw.trim().split("\n");
    const opts = [], body = [], rest = [];
    let key = "", ex = "", mode = "body";
    lines.forEach((l) => {
      const o = l.match(/^([A-E])\.\s+(.*)$/), k = l.match(/^Jawaban:\s*([A-E])\s*$/i), e = l.match(/^Pembahasan:\s*(.*)$/i);
      if (k) { key = k[1].toUpperCase(); mode = "after"; }
      else if (e) { ex = e[1]; mode = "ex"; }
      else if (mode === "ex") ex += "\n" + l;
      else if (o && mode !== "ex") { opts.push([o[1], o[2]]); mode = "opts"; }
      else if (mode === "body") body.push(l);
      else rest.push(l);
    });
    return '<div class="soal-card" data-key="' + key + '"><div class="soal-t">Coba jawab</div>' +
      '<div class="soal-q">' + docBody(body.join("\n").trim()) + "</div>" +
      '<div class="soal-opts">' + opts.map(([L, t]) => '<button type="button" class="soal-opt" data-l="' + L + '"><b>' + L + "</b><span>" + inline(t) + "</span></button>").join("") + "</div>" +
      '<div class="soal-ex" hidden><div class="soal-res"></div>' + docBody(ex.trim()) + "</div></div>";
  }

  // ---------- instrumen belajar: kartu hafalan, garis waktu, langkah, cek pemahaman ----------
  const pairs = (raw) => raw.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf("::"); return i < 0 ? [l, ""] : [l.slice(0, i).trim(), l.slice(i + 2).trim()];
  });
  function extraBlock(kind, title, raw) {
    if (kind === "kartu") {
      const items = pairs(raw);
      return '<div class="kartu-set"><div class="ks-h"><b>' + (title ? inline(title) : "Kartu hafalan") + "</b><span>Ketuk kartu untuk membalik</span></div>" +
        '<div class="ks-grid">' + items.map(([f, b]) => '<button type="button" class="kartu" aria-pressed="false"><span class="k-f">' + inline(f) +
          '</span><span class="k-b">' + inline(b) + "</span></button>").join("") + "</div></div>";
    }
    if (kind === "urutan") {
      return '<div class="tl"><div class="tl-h">' + (title ? inline(title) : "Garis waktu") + '</div><ol class="tl-list">' +
        pairs(raw).map(([w, e]) => '<li><span class="tl-w">' + inline(w) + '</span><span class="tl-e">' + inline(e) + "</span></li>").join("") + "</ol></div>";
    }
    if (kind === "langkah") {
      return '<div class="lk"><div class="lk-h">' + (title ? inline(title) : "Langkah demi langkah") + '</div><ol class="lk-list">' +
        pairs(raw).map(([a, b]) => "<li><b>" + inline(a) + "</b>" + (b ? "<span>" + inline(b) + "</span>" : "") + "</li>").join("") + "</ol></div>";
    }
    if (kind === "cek") {
      return '<div class="cek"><div class="cek-h">' + (title ? inline(title) : "Cek pemahamanmu") + '</div><ul class="cek-list">' +
        raw.split("\n").map((l) => l.replace(/^\s*[-*]\s*/, "").trim()).filter(Boolean)
          .map((l) => '<li><label><input type="checkbox"><span>' + inline(l) + "</span></label></li>").join("") + "</ul></div>";
    }
    return "";
  }

  function docBody(t) {
    return t.split(/\n{2,}/).filter((b) => b.trim()).map((b) => {
      if (/^[\u0001\u0002]\d+[\u0001\u0002]$/.test(b.trim())) return b.trim();
      const lines = b.split("\n");
      if (lines.length >= 2 && lines.every((l) => /^\s*\|.*\|\s*$/.test(l))) return tableHTML(lines);
      return docBlock(b);
    }).join("");
  }

  function tableHTML(lines) {
    const rows = lines.filter((l) => !/^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(l))
      .map((l) => l.trim().slice(1, -1).split("|").map((c) => inline(c.trim())));
    const [head, ...body] = rows;
    const noHead = head.every((c) => c === "");
    const tr = (r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>";
    return '<div class="q-table' + (noHead ? " grid" : "") + '"><table>' +
      (noHead ? "" : "<thead><tr>" + head.map((c) => "<th>" + c + "</th>").join("") + "</tr></thead>") +
      "<tbody>" + body.map(tr).join("") + "</tbody></table></div>";
  }

  function render(src, opt) {
    const doc = opt && opt.doc;
    const math = [];
    // 1) amankan rumus dulu agar tidak tersentuh format lain
    let t = String(src ?? "").replace(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g, (_, d, i) => {
      math.push({ tex: d ?? i, display: d != null });
      return "\u0000" + (math.length - 1) + "\u0000";
    });
    t = esc(t);
    let html;
    if (doc) {
      // kotak contoh soal (:::soal ... :::) diproses lebih dulu agar baris kosong di dalamnya tidak memecah blok
      const soal = [];
      t = t.replace(/(^|\n):::soal\n([\s\S]*?)\n:::(?=\n|$)/g, (_, pre, inner) => { soal.push(inner); return pre + "\n\u0001" + (soal.length - 1) + "\u0001\n"; });
      const extra = [];
      t = t.replace(/(^|\n):::(kartu|urutan|langkah|cek)(?: ([^\n]*))?\n([\s\S]*?)\n:::(?=\n|$)/g, (_, pre, kind, title, inner) => {
        extra.push(extraBlock(kind, title || "", inner)); return pre + "\n\u0002" + (extra.length - 1) + "\u0002\n";
      });
      html = docBody(t).replace(/\u0001(\d+)\u0001/g, (_, n) => soalBlock(soal[+n])).replace(/\u0002(\d+)\u0002/g, (_, n) => extra[+n]);
    } else html = t.split(/\n{2,}/).map((block) => {
      const lines = block.split("\n");
      if (lines.length >= 2 && lines.every((l) => /^\s*\|.*\|\s*$/.test(l))) {
        const rows = lines.filter((l) => !/^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(l))
          .map((l) => l.trim().slice(1, -1).split("|").map((c) => inline(c.trim())));
        const [head, ...body] = rows;
        const noHead = head.every((c) => c === "");   // tabel angka tanpa judul kolom
        const tr = (r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>";
        return '<div class="q-table' + (noHead ? " grid" : "") + '"><table>' +
          (noHead ? "" : "<thead><tr>" + head.map((c) => "<th>" + c + "</th>").join("") + "</tr></thead>") +
          "<tbody>" + body.map(tr).join("") + "</tbody></table></div>";
      }
      return "<p>" + lines.map(inline).join("<br>") + "</p>";
    }).join("");
    // 3) kembalikan rumus sebagai elemen yang nanti digambar KaTeX
    return html.replace(/\u0000(\d+)\u0000/g, (_, n) => {
      const m = math[+n];
      return m.display
        ? '<span class="math math-d" data-tex="' + esc(m.tex) + '">' + esc(m.tex) + "</span>"
        : '<span class="math" data-tex="' + esc(m.tex) + '">' + esc(m.tex) + "</span>";
    });
  }

  // Video animasi: putar otomatis (tanpa suara) saat terlihat, berhenti saat digulir lewat.
  // Siswa tetap bisa menjeda, mengulang, atau menggeser lewat tombol kontrol video.
  let vidIO = null;
  function videos(root) {
    const vs = (root || document).querySelectorAll("video.q-vid:not(.ready)");
    if (!vs.length) return;
    const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!vidIO && "IntersectionObserver" in window) {
      vidIO = new IntersectionObserver((es) => es.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting && e.intersectionRatio >= 0.6) {
          if (!v.dataset.user) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
        } else if (!v.paused) { v.dataset.auto = "1"; v.pause(); }
      }), { threshold: [0, 0.6] });
    }
    vs.forEach((v) => {
      v.classList.add("ready");
      v.muted = true;
      // jika siswa menjeda sendiri, jangan diputar otomatis lagi
      v.addEventListener("pause", () => {
        if (v.dataset.auto === "1") { delete v.dataset.auto; return; }
        v.dataset.user = "1";
      });
      v.addEventListener("play", () => { delete v.dataset.user; });
      if (vidIO && !still) vidIO.observe(v);
      else v.preload = "metadata";
    });
  }

  async function typeset(root) {
    videos(root);
    const els = (root || document).querySelectorAll(".math:not(.done)");
    if (!els.length) return;
    await loadKatex();
    els.forEach((el) => {
      if (!window.katex) return;
      try {
        katex.render(el.dataset.tex, el, { displayMode: el.classList.contains("math-d"), throwOnError: false });
        el.classList.add("done");
      } catch (e) { /* biarkan teks aslinya */ }
    });
  }

  // Masukkan html ke elemen lalu gambar rumusnya
  function put(el, src) { el.innerHTML = render(src); typeset(el); }

  window.Rich = { render, typeset, put, loadKatex };
})();
