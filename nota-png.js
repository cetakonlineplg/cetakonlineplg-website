// Gambar PNG nota/SPK untuk dikirim ke pelanggan via WhatsApp.
// Digambar langsung di canvas (tata letak sama dengan nota cetak/PDF
// ringkas) — tanpa pustaka/CDN luar. Dipakai admin + halaman cetak nota.
// window.copNotaPngBlob(nota, widthMm) -> Promise<Blob PNG>
(function () {
  "use strict";
  var CODE39 = {
    "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
    "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
    "8": "wnnwnnwnn", "9": "nnwwnnwnn", A: "wnnnnwnnw", B: "nnwnnwnnw",
    C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn",
    G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
    K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww",
    O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn",
    S: "nnwnnnwwn", T: "nnnnwnwwn", U: "wwnnnnnnw", V: "nwwnnnnnw",
    W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn",
    "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "*": "nwnnwnwnn",
    $: "nwnwnwnnn", "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn"
  };
  var SOURCES = { website: "WEBSITE", langsung: "DATANG LANGSUNG", whatsapp: "WHATSAPP" };
  function fmtRp(n) { return "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID"); }
  function fmtNum(n) { return Math.round(Number(n) || 0).toLocaleString("id-ID"); }
  function fmtDateTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var date = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta",
      day: "numeric", month: "short", year: "numeric" }).format(d);
    var time = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta",
      hour: "2-digit", minute: "2-digit", hour12: false }).format(d).replace(":", ".");
    return date + ", " + time;
  }
  function fmtDateOnly(iso) {
    var d = new Date(String(iso).length <= 10 ? iso + "T00:00:00+07:00" : iso);
    if (isNaN(d.getTime())) return String(iso || "");
    return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta",
      day: "numeric", month: "long", year: "numeric" }).format(d);
  }
  function payBox(nota) {
    if (nota.payStatus === "batal") return { big: "BATAL", lines: ["Nota ini dibatalkan."] };
    if (nota.payStatus === "lunas") {
      var m = { tunai: "Tunai", dana: "DANA", transfer: "Transfer bank" }[nota.payMethod];
      return { big: "LUNAS", lines: m ? ["Dibayar via " + m] : [] };
    }
    if (nota.payStatus === "dp") {
      return { big: "DP", lines: ["DP masuk: " + fmtRp(nota.dpAmount),
        "Sisa bayar: " + fmtRp(Math.max(0, (nota.total || 0) - (nota.dpAmount || 0))),
        "Pembayaran sah jika ada KWITANSI"] };
    }
    return { big: "BELUM DIBAYAR", lines: [] };
  }

  window.copNotaPngBlob = function (nota, widthMm) {
    var w = widthMm === 58 || widthMm === "58" ? 58 : 80;
    var narrow = w === 58;
    var K = 12; // piksel per mm (~300 dpi)
    var padX = narrow ? 2.5 : 3, padTop = narrow ? 2 : 2.5, padBottom = narrow ? 2.5 : 3;
    var contentW = w - padX * 2;
    var S = narrow
      ? { brand: 9.5, seq: 13, title: 16, subtitle: 7.5, cust: 8.5, itemName: 9.5,
          itemDetail: 8, itemTotal: 9, sum: 8.5, totalLabel: 11, totalValue: 13,
          estimate: 7.5, paybox: 11, paylines: 8, barcodeH: 8, barcodeNo: 7.5,
          keep: 7.5, foot: 7.5, addr: 7 }
      : { brand: 11.5, seq: 16, title: 20, subtitle: 9, cust: 10, itemName: 11.5,
          itemDetail: 9.5, itemTotal: 11, sum: 10, totalLabel: 13, totalValue: 15.5,
          estimate: 8.5, paybox: 14, paylines: 9.5, barcodeH: 9, barcodeNo: 8.5,
          keep: 9, foot: 8.5, addr: 7.5 };
    var measure = document.createElement("canvas").getContext("2d");
    function font(size, bold) {
      return (bold ? "800 " : "400 ") + (size * 25.4 / 72 * K) + "px Arial, Helvetica, sans-serif";
    }
    function textW(str, size, bold) {
      measure.font = font(size, bold);
      return measure.measureText(String(str)).width / K;
    }
    function wrap(str, size, bold, maxW) {
      var words = String(str == null ? "" : str).split(/\s+/).filter(Boolean);
      if (!words.length) return [""];
      var lines = [], line = "";
      words.forEach(function (word) {
        var rest = word;
        while (textW(rest, size, bold) > maxW && rest.length > 1) {
          var cut = rest.length - 1;
          while (cut > 1 && textW(rest.slice(0, cut), size, bold) > maxW) cut--;
          if (line) { lines.push(line); line = ""; }
          lines.push(rest.slice(0, cut));
          rest = rest.slice(cut);
        }
        var cand = line ? line + " " + rest : rest;
        if (textW(cand, size, bold) <= maxW) line = cand;
        else { if (line) lines.push(line); line = rest; }
      });
      if (line) lines.push(line);
      return lines;
    }
    function wrapRuns(runs, size, maxW) {
      var tokens = [];
      runs.forEach(function (run) {
        String(run.text == null ? "" : run.text).split(/\s+/).filter(Boolean)
          .forEach(function (word) { tokens.push({ text: word, bold: !!run.bold }); });
      });
      if (!tokens.length) return [[]];
      var spaceW = textW(" ", size, false), lines = [], line = [], lineW = 0;
      tokens.forEach(function (tok) {
        var tw = textW(tok.text, size, tok.bold);
        var add = line.length ? spaceW + tw : tw;
        if (line.length && lineW + add > maxW) { lines.push(line); line = []; lineW = 0; add = tw; }
        line.push({ text: tok.text, bold: tok.bold, x: line.length ? lineW + spaceW : 0, w: tw });
        lineW += add;
      });
      if (line.length) lines.push(line);
      lines.forEach(function (l) {
        l.width = l.length ? l[l.length - 1].x + l[l.length - 1].w : 0;
      });
      return lines;
    }

    // Susun operasi gambar (mm dari atas), tinggi mengikuti isi.
    var ops = [], y = padTop;
    function mm(pt) { return pt * 25.4 / 72; }
    function lineH(pt, f) { return mm(pt) * (f || 1.22); }
    function drawText(str, x, yTop, size, bold, white) {
      ops.push({ t: "text", str: String(str), x: x, y: yTop, size: size, bold: !!bold, white: !!white });
    }
    function para(str, o) {
      wrap(str, o.size, o.bold, o.maxW || contentW).forEach(function (line) {
        var lw = textW(line, o.size, o.bold);
        var x = o.align === "center" ? padX + ((o.maxW || contentW) - lw) / 2
          : o.align === "right" ? padX + (o.maxW || contentW) - lw : padX;
        drawText(line, x, y, o.size, o.bold);
        y += lineH(o.size, o.factor);
      });
    }
    function paraRuns(runs, o) {
      wrapRuns(runs, o.size, contentW).forEach(function (line) {
        var startX = o.align === "center" ? padX + (contentW - line.width) / 2 : padX;
        line.forEach(function (tok) { drawText(tok.text, startX + tok.x, y, o.size, tok.bold); });
        y += lineH(o.size, o.factor || 1.3);
      });
    }
    function rule(kind, before, after) {
      y += before;
      if (kind === "double") {
        ops.push({ t: "line", y: y, widthMm: 0.22 });
        ops.push({ t: "line", y: y + 0.55, widthMm: 0.22 });
        y += 0.55;
      } else {
        ops.push({ t: "line", y: y, widthMm: kind === "thick" ? 0.6 : 0.35, dash: kind === "dashed" });
      }
      y += after;
    }
    function rowLR(left, right, size) {
      var rightW = textW(right, size, true);
      wrap(left, size, false, contentW - rightW - 2.5).forEach(function (line, i) {
        drawText(line, padX, y, size, false);
        if (i === 0) drawText(right, w - padX - rightW, y, size, true);
        y += lineH(size, 1.3);
      });
    }

    var seqBig = String(nota.seq || "").padStart(6, "0");
    var seqTextW = textW(seqBig, S.seq, true);
    var seqBoxW = seqTextW + (narrow ? 4 : 5.2);
    var seqBoxH = lineH(S.seq, 1) + (narrow ? 2.4 : 2.8);
    var brandLines = wrap("Cetak Online Palembang", S.brand, true, contentW - seqBoxW - 2);
    var headH = Math.max(seqBoxH, brandLines.length * lineH(S.brand, 1.1));
    brandLines.forEach(function (line, i) {
      drawText(line, padX, y + (headH - brandLines.length * lineH(S.brand, 1.1)) / 2 +
        i * lineH(S.brand, 1.1), S.brand, true);
    });
    ops.push({ t: "rect", x: w - padX - seqBoxW, y: y + (headH - seqBoxH) / 2,
      w: seqBoxW, h: seqBoxH, fill: true, radius: 1.6 });
    drawText(seqBig, w - padX - seqBoxW + (seqBoxW - seqTextW) / 2,
      y + (headH - lineH(S.seq, 1)) / 2, S.seq, true, true);
    y += headH;
    rule("thick", narrow ? 1.4 : 1.6, 1);
    para("NOTA / SPK", { size: S.title, bold: true, align: "center", factor: 1.05 });
    para(nota.notaNumber + " · " + fmtDateTime(nota.orderCreatedAt || nota.createdAt) +
      (nota.officer ? " · FO " + nota.officer : "") +
      (nota.orderNumber ? " · " + nota.orderNumber : ""),
      { size: S.subtitle, bold: true, align: "center", factor: 1.25 });
    rule("dashed", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
    paraRuns([{ text: "Pelanggan:" }, { text: nota.customerName || "-", bold: true }],
      { size: S.cust });
    var custRuns = [{ text: "No WA:" }, { text: nota.phone || "-", bold: true },
      { text: "· Sumber:" },
      { text: SOURCES[nota.source] || String(nota.source || "").toUpperCase(), bold: true }];
    if (nota.deadline) {
      custRuns.push({ text: "· Ambil:" }, { text: fmtDateOnly(nota.deadline), bold: true });
    }
    paraRuns(custRuns, { size: S.cust });
    rule("double", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
    (nota.items || []).forEach(function (it) {
      y += narrow ? 1 : 1.2;
      var totalText = it.askPrice ? "—" : fmtNum(it.lineTotal);
      var totalW = textW(totalText, S.itemTotal, true);
      wrap(it.name, S.itemName, true, contentW - totalW - 2.5).forEach(function (line, i) {
        drawText(line, padX, y, S.itemName, true);
        if (i === 0) drawText(totalText, w - padX - totalW, y, S.itemTotal, true);
        y += lineH(S.itemName, 1.15);
      });
      var qtyText = Number.isInteger(it.qty) ? String(it.qty) : String(it.qty).replace(".", ",");
      var detail = (it.askPrice
        ? qtyText + (it.unit ? " " + it.unit : "") + " · tanya harga"
        : qtyText + (it.unit ? " " + it.unit : "") + " × " + fmtNum(it.unitPrice)) +
        (it.detail ? " · " + it.detail : "");
      para(detail, { size: S.itemDetail, factor: 1.2, maxW: contentW - totalW - 2.5 });
    });
    var extra = [];
    if (nota.discount) extra.push(["Diskon", "-" + fmtNum(nota.discount)]);
    if (nota.shippingCost) {
      extra.push(["Ongkir" + (nota.courier ? " (" + nota.courier + ")" : ""),
        fmtNum(nota.shippingCost)]);
    }
    if (nota.adjustment) {
      extra.push(["Penyesuaian total final",
        (nota.adjustment < 0 ? "-" : "") + fmtNum(Math.abs(nota.adjustment))]);
    }
    if (extra.length) {
      rule("dashed", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
      extra.forEach(function (r) { rowLR(r[0], r[1], S.sum); });
    }
    rule("dashed", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
    var totalValue = fmtRp(nota.total);
    drawText("TOTAL", padX, y, S.totalLabel, true);
    drawText(totalValue, w - padX - textW(totalValue, S.totalValue, true), y, S.totalValue, true);
    y += lineH(S.totalValue, 1.1);
    var estimateNote = nota.totalIsEstimate
      ? "(total sementara" + (nota.hasAskPrice ? ", belum termasuk item tanya harga" : "") + ")"
      : (nota.askPriceExcluded ? "(belum termasuk item tanya harga)" : "");
    if (estimateNote) {
      para(estimateNote, { size: S.estimate, bold: true, align: "right", factor: 1.2 });
    }
    var pay = payBox(nota);
    y += narrow ? 1.8 : 2;
    var payInset = narrow ? 1 : 8;
    var payBoxH = lineH(S.paybox, 1.1) + (narrow ? 2.4 : 2.8);
    ops.push({ t: "rect", x: padX + payInset, y: y, w: contentW - payInset * 2,
      h: payBoxH, stroke: true, widthMm: narrow ? 0.5 : 0.65 });
    drawText(pay.big, padX + (contentW - textW(pay.big, S.paybox, true)) / 2,
      y + (payBoxH - lineH(S.paybox, 1.1)) / 2, S.paybox, true);
    y += payBoxH + 1;
    if (nota.payStatus === "belum") {
      paraRuns([{ text: "Pembayaran sah jika ada KWITANSI", bold: true },
        { text: "· silakan bayar di kasir" }], { size: S.paylines, align: "center" });
    } else {
      pay.lines.forEach(function (l) {
        para(l, { size: S.paylines, bold: true, align: "center" });
      });
    }
    if (nota.note) {
      rule("dashed", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
      paraRuns([{ text: "Catatan:", bold: true }, { text: nota.note }],
        { size: S.foot, align: "center" });
    }
    y += narrow ? 1.8 : 2;
    var clean = String(nota.notaNumber || "").toUpperCase().split("")
      .filter(function (ch) { return CODE39[ch]; }).join("") || "COP";
    var bars = [], bx = 0;
    ("*" + clean + "*").split("").forEach(function (ch) {
      var pattern = CODE39[ch];
      for (var i = 0; i < pattern.length; i++) {
        var bw = pattern[i] === "w" ? 5 : 2;
        if (i % 2 === 0) bars.push({ x: bx, w: bw });
        bx += bw;
      }
      bx += 2;
    });
    var scale = contentW / bx;
    bars.forEach(function (b) {
      ops.push({ t: "rect", x: padX + b.x * scale, y: y, w: b.w * scale,
        h: S.barcodeH, fill: true });
    });
    y += S.barcodeH + 0.4;
    para(nota.notaNumber, { size: S.barcodeNo, bold: true, align: "center", factor: 1.2 });
    y += narrow ? 1.8 : 2;
    var keepLines = wrap("Simpan dan satukan struk ini jika diperlukan",
      S.keep, true, contentW - 4);
    var keepH = keepLines.length * lineH(S.keep, 1.2) + 2.2;
    ops.push({ t: "rect", x: padX, y: y, w: contentW, h: keepH, stroke: true,
      widthMm: 0.4, radius: 2 });
    keepLines.forEach(function (line, i) {
      drawText(line, padX + (contentW - textW(line, S.keep, true)) / 2,
        y + 1.1 + i * lineH(S.keep, 1.2), S.keep, true);
    });
    y += keepH + 1.4;
    para("Terima kasih. Barang tidak diambil >30 hari di luar tanggung jawab kami.",
      { size: S.foot, align: "center" });
    y += 0.6;
    para("Jl. Kencana IX No.22, Lebong Gajah, Sematang Borang, Palembang 30961",
      { size: S.addr, align: "center" });
    para("WA 085758300344 · Senin–Sabtu 09.00–17.00 · cetakonlineplg.my.id",
      { size: S.addr, align: "center" });
    var pageH = Math.ceil(y + padBottom);

    var canvas = document.createElement("canvas");
    canvas.width = Math.round(w * K);
    canvas.height = Math.round(pageH * K);
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    ctx.strokeStyle = "#000";
    ctx.textBaseline = "top";
    ops.forEach(function (op) {
      if (op.t === "text") {
        ctx.font = font(op.size, op.bold);
        ctx.fillStyle = op.white ? "#fff" : "#000";
        ctx.fillText(op.str, op.x * K, op.y * K);
        ctx.fillStyle = "#000";
      } else if (op.t === "line") {
        ctx.lineWidth = op.widthMm * K;
        ctx.setLineDash(op.dash ? [1.6 * K, 1.1 * K] : []);
        ctx.beginPath();
        ctx.moveTo(padX * K, op.y * K);
        ctx.lineTo((w - padX) * K, op.y * K);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (op.t === "rect") {
        if (op.stroke) ctx.lineWidth = (op.widthMm || 0.4) * K;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(op.x * K, op.y * K, op.w * K, op.h * K, (op.radius || 0) * K);
        else ctx.rect(op.x * K, op.y * K, op.w * K, op.h * K);
        if (op.fill) ctx.fill(); else ctx.stroke();
      }
    });
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error("browser tidak bisa membuat PNG"));
      }, "image/png");
    });
  };
})();
