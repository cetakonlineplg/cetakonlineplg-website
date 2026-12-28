// Nota / SPK cetak thermal — pesanan website + pelanggan datang langsung.
// Nomor nota satu urutan bersama (website & manual), persisten per
// pesanan website. Nota pesanan website diterbitkan otomatis server
// saat checkout berhasil (lihat ensureNotaForOrder, dipakai
// functions/api/orders.js); tombol cetak di admin adalah fallback +
// penyegar isi. Record nota di KV "nota:<nomor>", counter urutan di
// "nota-counter", pemetaan pesanan website di "nota-by-order:<nomor>".
// Semua endpoint nota hanya sesi admin (lihat functions/api/nota.js).
import { json, isAuthenticated, ORDER_NUMBER_RE, normalizePhone } from "./shared.js";
import { code39Svg, code39Bars } from "./komerce-delivery.js";

export const NOTA_COUNTER_KEY = "nota-counter";
export const NOTA_SETTINGS_KEY = "nota-settings";
// Tulisan bawah nota (di bawah barcode), bisa diubah admin di menu
// Nota / SPK dan tersimpan di KV "nota-settings". Default sesuai
// permintaan Erik; berlaku untuk nota website + manual, cetak HTML,
// PDF, dan PNG. Baris kosong di tengah dipertahankan.
export const DEFAULT_NOTA_FOOTER =
  "Pembayaran Hanya melalui Rekening BCA a/n Tri Kurniaty  8530201563\n" +
  "Terima Kasih atas kepercayaan anda, Mohon konfirmasi sebelum pengambilan barang,\n" +
  "On Maps Cetak Online Palembang Jl. Kencana IX Lebung Gajah Sematang Borang";
export const MAX_NOTA_FOOTER_CHARS = 1000;
export const MAX_NOTA_FOOTER_LINES = 12;
export function normalizeNotaFooter(v) {
  if (typeof v !== "string") return null;
  const text = v.replace(/\r\n?/g, "\n").split("\n")
    .map((line) => line.replace(/[ \t]+$/g, "")).join("\n").trim();
  if (text.length > MAX_NOTA_FOOTER_CHARS ||
      text.split("\n").length > MAX_NOTA_FOOTER_LINES) return null;
  return text;
}
export async function getNotaFooter(kv) {
  try {
    const saved = await kv.get(NOTA_SETTINGS_KEY, "json");
    const footer = normalizeNotaFooter(saved?.footerText);
    if (footer !== null) return footer;
  } catch { /* pakai default */ }
  return DEFAULT_NOTA_FOOTER;
}
const withNotaFooter = (nota, footerText) => ({ ...nota, footerText });
export const NOTA_LOCK_KEY = "nota-lock";
export const NOTA_NUMBER_RE = /^COP-MFO-\d{4}-\d{4,}$/;
export const NOTA_SOURCES = {
  website: "WEBSITE",
  langsung: "DATANG LANGSUNG",
  whatsapp: "WHATSAPP",
};
export const NOTA_PAY_STATUSES = ["belum", "dp", "lunas", "batal"];
export const NOTA_PAY_LABELS = {
  belum: "BELUM DIBAYAR", dp: "DP", lunas: "LUNAS", batal: "BATAL",
};
const MAX_NOTA_ITEMS = 50;
const MAX_MONEY = 1000000000;

const escHtml = (s) => String(s ?? "").replace(/[&<>\"]/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cleanStr = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const fmtRp = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const fmtNum = (n) => Math.round(Number(n) || 0).toLocaleString("id-ID");

export function notaNumberFor(seq, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta", month: "2-digit", year: "2-digit",
  }).formatToParts(now);
  const mm = parts.find((p) => p.type === "month").value;
  const yy = parts.find((p) => p.type === "year").value;
  return `COP-MFO-${mm}${yy}-${String(seq).padStart(4, "0")}`;
}

function moneyOrNull(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > MAX_MONEY) return undefined;
  return Math.round(n);
}

// Validasi isi nota manual dari admin. Mengembalikan record ternormalisasi
// (tanpa nomor/urutan/tanggal — diisi server saat disimpan).
export function validateNotaInput(input) {
  const fail = (error) => ({ ok: false, error });
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return fail("Data nota tidak valid.");
  }
  const customerName = cleanStr(input.customerName, 120);
  if (customerName.length < 2) return fail("Nama pelanggan wajib diisi.");
  const phoneRaw = cleanStr(input.phone, 30);
  const phone = phoneRaw ? (normalizePhone(phoneRaw) || phoneRaw.replace(/[^0-9+]/g, "")) : "";
  const source = NOTA_SOURCES[input.source] ? input.source : "langsung";
  const officer = cleanStr(input.officer, 60);
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > MAX_NOTA_ITEMS) {
    return fail(`Item nota wajib ada (maksimal ${MAX_NOTA_ITEMS} baris).`);
  }
  const items = [];
  let subtotal = 0;
  for (const it of input.items) {
    if (!it || typeof it !== "object" || Array.isArray(it)) return fail("Ada item nota yang tidak valid.");
    const name = cleanStr(it.name, 200);
    if (!name) return fail("Nama pekerjaan tiap item wajib diisi.");
    const qty = Number(it.qty);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 1000000) {
      return fail(`Jumlah item "${name}" tidak valid.`);
    }
    const unitPrice = moneyOrNull(it.unitPrice);
    if (unitPrice === undefined || unitPrice === null) {
      return fail(`Harga satuan item "${name}" tidak valid.`);
    }
    const lineTotal = Math.round(qty * unitPrice);
    subtotal += lineTotal;
    items.push({
      name,
      detail: cleanStr(it.detail, 300),
      qty: Math.round(qty * 1000) / 1000,
      unitPrice,
      lineTotal,
      askPrice: false,
    });
  }
  const discount = moneyOrNull(input.discount) ?? 0;
  if (discount === undefined) return fail("Diskon tidak valid.");
  const shippingCost = moneyOrNull(input.shippingCost) ?? 0;
  if (shippingCost === undefined) return fail("Ongkir tidak valid.");
  if (discount > subtotal + shippingCost) return fail("Diskon melebihi total nota.");
  const total = subtotal + shippingCost - discount;
  const payStatus = ["belum", "dp", "lunas"].includes(input.payStatus) ? input.payStatus : "belum";
  let dpAmount = 0;
  if (payStatus === "dp") {
    dpAmount = moneyOrNull(input.dpAmount);
    if (dpAmount === undefined || dpAmount === null || dpAmount <= 0) {
      return fail("Nominal DP wajib diisi dan harus lebih dari Rp0.");
    }
    if (dpAmount > total) return fail("Nominal DP tidak boleh melebihi total nota.");
    if (dpAmount === total) return fail("DP sama dengan total — tandai LUNAS saja.");
  }
  const payMethod = ["tunai", "dana", "transfer", ""].includes(input.payMethod)
    ? input.payMethod : "";
  const deadline = cleanStr(input.deadline, 40);
  if (deadline && !/^\d{4}-\d{2}-\d{2}/.test(deadline)) return fail("Tanggal ambil/deadline tidak valid.");
  return {
    ok: true,
    nota: {
      source, customerName, phone, officer, items,
      subtotal, discount, shippingCost, total, totalIsEstimate: false,
      hasAskPrice: false, askPriceExcluded: false, shippingKnown: true,
      payStatus, dpAmount, payMethod,
      note: cleanStr(input.note, 1000), deadline,
    },
  };
}

// Bangun isi nota dari pesanan website (snapshot saat dicetak; nomor nota
// tetap sama, isi mengikuti keadaan pesanan terakhir).
export function notaFromOrder(order, officer = "") {
  const items = (order.items || []).map((it) => {
    const specs = (it.specs || []).map((sp) => `${sp.label}: ${sp.value}`).join(" · ");
    const detail = [it.variantName && !(it.specs || []).length ? it.variantName : "",
      specs, it.sizeText ? `Ukuran ${it.sizeText}` : "",
      it.design ? `Desain: ${it.design}` : "", it.note || ""]
      .filter(Boolean).join(" · ");
    const askPrice = it.unitPrice === null || it.unitPrice === undefined;
    return {
      name: it.name || "Item",
      detail,
      qty: Number(it.qty) || 1,
      unit: it.unit || "",
      unitPrice: askPrice ? null : Math.round(Number(it.unitPrice) || 0),
      lineTotal: askPrice ? null : Math.round(Number(it.lineTotal ?? it.unitPrice * it.qty) || 0),
      askPrice,
    };
  });
  const subtotal = Math.round(Number(order.subtotal) || 0);
  const ongkirRaw = order.ongkirFinal ?? order.shipping?.ongkir ?? null;
  const ongkirNumber = ongkirRaw === null || ongkirRaw === ""
    ? null : Number(ongkirRaw);
  const hasOngkir = Number.isFinite(ongkirNumber) && ongkirNumber >= 0;
  const hasTotalEstimate = order.totalEstimate !== null &&
    order.totalEstimate !== undefined && Number.isFinite(Number(order.totalEstimate));
  // Ongkir pesanan lama kadang hanya tersirat dari totalEstimate
  // (server hanya mengisinya bila ongkir otomatis diketahui).
  const shippingCost = hasOngkir ? Math.round(ongkirNumber)
    : (hasTotalEstimate ? Math.max(0, Math.round(Number(order.totalEstimate)) - subtotal) : 0);
  const selfPickup = /ambil sendiri/i.test(order.courier || "");
  // Tanpa ekspedisi berarti tidak ada ongkir yang menunggu diketahui;
  // ambil sendiri juga pasti. Ekspedisi dengan ongkir kosong/manual
  // baru membuat total belum pasti.
  const shippingKnown = selfPickup || hasOngkir || hasTotalEstimate || !order.courier;
  const hasAskPrice = Boolean(order.hasAskPrice) || items.some((it) => it.askPrice);
  const hasFinal = order.totalFinal !== null && order.totalFinal !== undefined;
  const total = hasFinal ? Math.round(Number(order.totalFinal) || 0)
    : (hasTotalEstimate
      ? Math.round(Number(order.totalEstimate) || 0) : subtotal + shippingCost);
  const adjustment = total - (subtotal + shippingCost);
  const paid = ["dibayar", "produksi", "dikirim", "selesai"].includes(order.status);
  return {
    source: "website",
    orderNumber: order.orderNumber,
    customerName: order.customer?.name || "",
    phone: order.customer?.phone || "",
    officer: cleanStr(officer, 60),
    items, subtotal, discount: 0, shippingCost,
    adjustment: adjustment !== 0 ? adjustment : 0,
    total,
    // "(total sementara)" hanya bila total memang belum pasti. Total
    // final admin membuatnya pasti; tanpa total final pun total tetap
    // pasti bila semua item berharga dan ongkir sudah diketahui (atau
    // ambil sendiri). Item tanya harga yang belum masuk total final
    // tetap diberi keterangan terpisah, bukan "sementara".
    totalIsEstimate: !hasFinal && (hasAskPrice || !shippingKnown),
    hasAskPrice,
    askPriceExcluded: hasAskPrice && hasFinal,
    shippingKnown,
    payStatus: order.status === "batal" ? "batal" : (paid ? "lunas" : "belum"),
    dpAmount: 0,
    payMethod: order.paymentMethod === "bank" ? "transfer" : order.paymentMethod === "qr" ? "dana" : "",
    paymentLabel: order.paymentLabel || "",
    courier: order.courier || "",
    note: order.note || "",
    deadline: "",
    orderCreatedAt: order.createdAt || "",
  };
}

// Ambil nomor urut berikutnya dengan kunci sederhana + verifikasi, agar
// dua nota bersamaan tidak memakai nomor yang sama. KV eventually
// consistent, jadi ini best-effort yang kuat: kunci token, counter
// baca-ubah-tulis terverifikasi, dan record nota dicek belum ada.
async function acquireLock(kv) {
  const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
  for (let attempt = 0; attempt < 12; attempt++) {
    const current = await kv.get(NOTA_LOCK_KEY, "json").catch(() => null);
    const stale = !current || (Date.now() - Number(current.at || 0) > 15000);
    if (stale) {
      await kv.put(NOTA_LOCK_KEY, JSON.stringify({ token, at: Date.now() }),
        { expirationTtl: 60 });
      const verify = await kv.get(NOTA_LOCK_KEY, "json").catch(() => null);
      if (verify?.token === token) return token;
    }
    await new Promise((r) => setTimeout(r, 150 + attempt * 80));
  }
  return null;
}

export async function createNota(kv, fields, now = new Date()) {
  const token = await acquireLock(kv);
  try {
    for (let attempt = 0; attempt < 8; attempt++) {
      const counter = Math.max(0, Math.floor(Number(await kv.get(NOTA_COUNTER_KEY)) || 0));
      const seq = counter + 1;
      const notaNumber = notaNumberFor(seq, now);
      if (await kv.get(`nota:${notaNumber}`)) {
        await kv.put(NOTA_COUNTER_KEY, String(seq));
        continue;
      }
      const ts = now.toISOString();
      const nota = {
        ...fields, notaNumber, seq,
        createdAt: ts, updatedAt: ts,
        history: [{ payStatus: fields.payStatus, dpAmount: fields.dpAmount || 0, at: ts }],
      };
      await kv.put(`nota:${notaNumber}`, JSON.stringify(nota));
      await kv.put(NOTA_COUNTER_KEY, String(seq));
      const verify = await kv.get(`nota:${notaNumber}`, "json").catch(() => null);
      if (verify?.notaNumber === notaNumber && verify.createdAt === ts) return nota;
      // Bentrok langka: record tertimpa nota lain — coba nomor berikutnya.
    }
    throw new Error("Server sibuk membuat nomor nota. Coba lagi sebentar.");
  } finally {
    if (token) {
      const current = await kv.get(NOTA_LOCK_KEY, "json").catch(() => null);
      if (current?.token === token) await kv.delete(NOTA_LOCK_KEY).catch(() => {});
    }
  }
}

export function notaPayBox(nota) {
  if (nota.payStatus === "batal") return { big: "BATAL", lines: ["Nota ini dibatalkan."] };
  if (nota.payStatus === "lunas") {
    return { big: "LUNAS", lines: nota.payMethod ? [`Dibayar via ${payMethodLabel(nota.payMethod)}`] : [] };
  }
  if (nota.payStatus === "dp") {
    const sisa = Math.max(0, (nota.total || 0) - (nota.dpAmount || 0));
    return {
      big: "DP",
      lines: [`DP masuk: ${fmtRp(nota.dpAmount)}`, `Sisa bayar: ${fmtRp(sisa)}`],
    };
  }
  return { big: "BELUM DIBAYAR", lines: [] };
}
export function payMethodLabel(m) {
  return { tunai: "Tunai", dana: "DANA", transfer: "Transfer bank" }[m] || "";
}
export function sourceLabel(s) { return NOTA_SOURCES[s] || String(s || "").toUpperCase(); }

// Keterangan di bawah TOTAL, sama untuk cetak HTML dan unduhan PDF
// (nota-png.js meniru logika ini dari flag yang sama).
export function notaEstimateNote(nota) {
  if (nota.totalIsEstimate) {
    return `(total sementara${nota.hasAskPrice ? ", belum termasuk item tanya harga" : ""})`;
  }
  if (nota.askPriceExcluded) return "(belum termasuk item tanya harga)";
  return "";
}

function fmtDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric",
  }).format(d);
  const time = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(d).replace(":", ".");
  return `${date}, ${time}`;
}
function fmtDateOnly(iso) {
  const d = new Date(String(iso).length <= 10 ? `${iso}T00:00:00+07:00` : iso);
  if (Number.isNaN(d.getTime())) return String(iso || "");
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric",
  }).format(d);
}

// HTML nota thermal 80mm / 58mm, hitam-putih seperti contoh Fortuner.
// Tinggi halaman mengikuti isi (diatur JS sebelum cetak) agar satu nota
// mengalir utuh di kertas thermal tanpa terpotong.
export function notaHtml(nota, widthMm = 80, footerText = nota.footerText ?? DEFAULT_NOTA_FOOTER) {
  const w = widthMm === 58 ? 58 : 80;
  const narrow = w === 58;
  const seqBig = String(nota.seq || "").padStart(6, "0");
  const pay = notaPayBox(nota);
  const when = nota.orderCreatedAt || nota.createdAt;
  const itemRows = (nota.items || []).map((it) => {
    const qtyText = Number.isInteger(it.qty) ? String(it.qty)
      : String(it.qty).replace(".", ",");
    const priceLine = it.askPrice
      ? `${qtyText}${it.unit ? " " + escHtml(it.unit) : ""} · tanya harga`
      : `${qtyText}${it.unit ? " " + escHtml(it.unit) : ""} × ${fmtNum(it.unitPrice)}`;
    return `<div class="item">
      <div class="item-main"><div class="item-name">${escHtml(it.name)}</div>
      <div class="item-detail">${priceLine}${it.detail ? ` · ${escHtml(it.detail)}` : ""}</div></div>
      <div class="item-total">${it.askPrice ? "—" : fmtNum(it.lineTotal)}</div>
    </div>`;
  }).join("");
  const footerLines = String(footerText ?? "").split("\n");
  const footerHtml = footerLines.some((l) => l.trim())
    ? `<div class="foot nota-footer">${footerLines.map((l) =>
        `<div>${l.trim() ? escHtml(l) : "&nbsp;"}</div>`).join("")}</div>` : "";
  const extraRows = [
    nota.discount ? `<div class="sumrow"><span>Diskon</span><strong>-${fmtNum(nota.discount)}</strong></div>` : "",
    nota.shippingCost ? `<div class="sumrow"><span>Ongkir${nota.courier ? ` (${escHtml(nota.courier)})` : ""}</span><strong>${fmtNum(nota.shippingCost)}</strong></div>` : "",
    nota.adjustment ? `<div class="sumrow"><span>Penyesuaian total final</span><strong>${nota.adjustment < 0 ? "-" : ""}${fmtNum(Math.abs(nota.adjustment))}</strong></div>` : "",
  ].join("");
  return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Nota ${escHtml(nota.notaNumber)} — Cetak Online Palembang</title>
<style>
@page{size:${w}mm 297mm;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:Arial,Helvetica,sans-serif;color:#000;background:#eee;display:flex;flex-direction:column;align-items:center;gap:10px;padding:12px}
.nota{width:${w}mm;background:#fff;padding:${narrow ? "2mm 2.5mm 2.5mm" : "2.5mm 3mm 3mm"}}
.head{display:flex;justify-content:space-between;align-items:center;gap:2mm}
.brand{font-weight:900;font-size:${narrow ? "9.5pt" : "11.5pt"};line-height:1.1}
.seq{background:#000;color:#fff;font-weight:900;font-size:${narrow ? "13pt" : "16pt"};line-height:1;padding:${narrow ? "1.2mm 2mm" : "1.4mm 2.6mm"};border-radius:1.6mm;letter-spacing:1px;white-space:nowrap}
.rule{border-top:${narrow ? "2px" : "2.5px"} solid #000;margin:${narrow ? "1.4mm" : "1.6mm"} 0 1mm}
.title{text-align:center;font-weight:900;font-size:${narrow ? "16pt" : "20pt"};letter-spacing:1px;line-height:1.05}
.subtitle{text-align:center;font-size:${narrow ? "7.5pt" : "9pt"};font-weight:700;line-height:1.25;overflow-wrap:break-word}
.dashed{border-top:1.5px dashed #000;margin:${narrow ? "1.4mm" : "1.6mm"} 0}
.double{border-top:3px double #000;margin:${narrow ? "1.4mm" : "1.6mm"} 0}
.cust{font-size:${narrow ? "8.5pt" : "10pt"};line-height:1.3}
.cust .v{font-weight:800;overflow-wrap:break-word}
.item{display:flex;justify-content:space-between;gap:2.5mm;margin:${narrow ? "1mm" : "1.2mm"} 0}
.item-main{min-width:0}
.item-name{font-weight:900;font-size:${narrow ? "9.5pt" : "11.5pt"};line-height:1.15;overflow-wrap:break-word}
.item-detail{font-size:${narrow ? "8pt" : "9.5pt"};line-height:1.2;overflow-wrap:break-word}
.item-total{font-weight:800;font-size:${narrow ? "9pt" : "11pt"};white-space:nowrap}
.sumrow{display:flex;justify-content:space-between;gap:2.5mm;font-size:${narrow ? "8.5pt" : "10pt"};line-height:1.3}
.total{display:flex;justify-content:space-between;align-items:baseline;gap:2.5mm;font-weight:900;line-height:1.1}
.total .tlabel{font-size:${narrow ? "11pt" : "13pt"}}
.total .tvalue{font-size:${narrow ? "13pt" : "15.5pt"};white-space:nowrap}
.estimate{text-align:right;font-size:${narrow ? "7.5pt" : "8.5pt"};font-weight:700;line-height:1.2}
.paybox{border:${narrow ? "2px" : "2.5px"} solid #000;text-align:center;font-weight:900;font-size:${narrow ? "11pt" : "14pt"};letter-spacing:1px;white-space:nowrap;padding:${narrow ? "1.2mm" : "1.4mm"} 2mm;margin:${narrow ? "1.8mm" : "2mm"} ${narrow ? "1mm" : "8mm"} 1mm;line-height:1.1}
.paylines{text-align:center;font-size:${narrow ? "8pt" : "9.5pt"};line-height:1.3}
.paylines .strong{font-weight:900}
.barcode{margin:${narrow ? "1.8mm" : "2mm"} 0 .4mm}
.barcode svg{width:100%;height:${narrow ? "8mm" : "9mm"};display:block}
.barcode-no{text-align:center;font-size:${narrow ? "7.5pt" : "8.5pt"};font-weight:700;letter-spacing:.5px;line-height:1.2}
.keep{border:1.5px solid #000;border-radius:2mm;text-align:center;font-weight:800;font-size:${narrow ? "7.5pt" : "9pt"};padding:1.1mm;margin:${narrow ? "1.8mm" : "2mm"} 0 0;line-height:1.2}
.foot{text-align:center;font-size:${narrow ? "7.5pt" : "8.5pt"};line-height:1.3;margin-top:1.4mm}
.nota-footer{white-space:pre-wrap;overflow-wrap:break-word;margin-top:1.8mm}
.printbar{max-width:${w}mm;text-align:center;font-size:13px;line-height:1.5}
.printbar button,.printbar a.dl{display:inline-block;font:inherit;font-weight:800;padding:10px 18px;border-radius:999px;cursor:pointer;border:2px solid #000;background:#fff;color:#000;text-decoration:none;margin:2px}
.printbar button{background:#000;color:#fff}
.printbar p{margin:8px 0 0;color:#444}
@media print{
  body{display:block;padding:0;background:#fff}
  .printbar{display:none!important}
  .nota{margin:0}
}
</style></head><body>
<div class="printbar"><button onclick="window.print()">🖨 Cetak nota ${w} mm</button>
<a class="dl" href="/api/nota?action=download&amp;id=${encodeURIComponent(nota.notaNumber)}&amp;width=${w}" download="nota-${escHtml(nota.notaNumber)}.pdf">⬇ Download Nota (PDF)</a>
<button type="button" id="dl-png" style="background:#fff;color:#000">⬇ Gambar (PNG)</button>
<p>Setelan cetak: ukuran kertas <strong>${w} mm</strong> (thermal), skala <strong>100%</strong>, matikan <strong>Header dan footer</strong>. PDF untuk disimpan/dicetak ulang, PNG untuk dikirim ke pelanggan via WhatsApp.</p></div>
<div class="nota" id="nota">
  <div class="head"><div class="brand">Cetak Online Palembang</div><div class="seq">${escHtml(seqBig)}</div></div>
  <div class="rule"></div>
  <div class="title">NOTA / SPK</div>
  <div class="subtitle">${escHtml(nota.notaNumber)} · ${escHtml(fmtDateTime(when))}${nota.officer ? ` · FO ${escHtml(nota.officer)}` : ""}${nota.orderNumber ? ` · ${escHtml(nota.orderNumber)}` : ""}</div>
  <div class="dashed"></div>
  <div class="cust">
    <div>Pelanggan: <span class="v">${escHtml(nota.customerName)}</span></div>
    <div>No WA: <span class="v">${escHtml(nota.phone || "-")}</span> · Sumber: <span class="v">${escHtml(sourceLabel(nota.source))}</span>${nota.deadline ? ` · Ambil: <span class="v">${escHtml(fmtDateOnly(nota.deadline))}</span>` : ""}</div>
  </div>
  <div class="double"></div>
  ${itemRows}
  ${extraRows ? `<div class="dashed"></div>${extraRows}` : ""}
  <div class="dashed"></div>
  <div class="total"><span class="tlabel">TOTAL</span><span class="tvalue">${fmtRp(nota.total)}</span></div>
  ${notaEstimateNote(nota) ? `<div class="estimate">${escHtml(notaEstimateNote(nota))}</div>` : ""}
  <div class="paybox">${escHtml(pay.big)}</div>
  ${pay.lines.length ? `<div class="paylines">${pay.lines.map((l) =>
    `<div class="strong">${escHtml(l)}</div>`).join("")}</div>` : ""}
  ${nota.note ? `<div class="dashed"></div><div class="foot"><strong>Catatan:</strong> ${escHtml(nota.note)}</div>` : ""}
  <div class="barcode">${code39Svg(nota.notaNumber)}</div>
  <div class="barcode-no">${escHtml(nota.notaNumber)}</div>
  ${footerHtml}
</div>
<script src="/nota-png.js?v=3"></script>
<script>window.__notaData=${JSON.stringify(withNotaFooter(nota, footerText)).replace(/</g, "\\u003c")};</script>
<script>
// Tinggi halaman thermal mengikuti isi nota agar tercetak utuh satu
// lembar mengalir, tidak terpotong di tengah.
function fitPage(){
  var nota=document.getElementById("nota");
  if(!nota)return;
  var hMm=Math.ceil(nota.scrollHeight*25.4/96)+2;
  var st=document.getElementById("page-size");
  if(!st){st=document.createElement("style");st.id="page-size";document.head.appendChild(st);}
  st.textContent="@page{size:${w}mm "+hMm+"mm;margin:0}";
}
window.addEventListener("load",fitPage);
window.addEventListener("beforeprint",fitPage);
window.addEventListener("afterprint",function(){
  // Beri tahu tab admin (cetak otomatis berantre) dialog sudah selesai.
  try{if(window.parent&&window.parent!==window)window.parent.postMessage({type:"cop-nota-printed",notaNumber:${JSON.stringify(nota.notaNumber)}},location.origin);}catch(e){}
});
fitPage();
if(new URLSearchParams(location.search).get("print")==="1")window.print();
// Unduh gambar PNG nota (untuk dikirim ke pelanggan via WhatsApp):
// digambar di canvas oleh /nota-png.js, tanpa pustaka/CDN luar.
document.getElementById("dl-png").addEventListener("click",async function(){
  var btn=this;btn.disabled=true;var old=btn.textContent;btn.textContent="Membuat gambar…";
  try{
    var blob=await window.copNotaPngBlob(window.__notaData,${w});
    var a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download="nota-${escHtml(nota.notaNumber)}.png";
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
  }catch(e){alert("Gambar nota gagal dibuat di browser ini. Pakai Download Nota (PDF) saja.");}
  btn.disabled=false;btn.textContent=old;
});
</script>
</body></html>`;
}

async function listNotas(kv, limit = 1000) {
  const ids = [];
  let cursor;
  do {
    const page = await kv.list({ prefix: "nota:", limit: 1000, cursor });
    for (const k of page.keys || []) {
      const id = String(k.name || "").slice("nota:".length);
      if (NOTA_NUMBER_RE.test(id)) ids.push(id);
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  const notas = [];
  for (let i = 0; i < ids.length; i += 50) {
    const batch = await Promise.all(ids.slice(i, i + 50).map((id) =>
      kv.get(`nota:${id}`, "json").catch(() => null)));
    for (const n of batch) if (n?.notaNumber) notas.push(n);
  }
  notas.sort((a, b) => (b.seq || 0) - (a.seq || 0));
  return notas.slice(0, limit);
}

// Terbitkan (atau ambil + segarkan) nota untuk satu pesanan website.
// Idempoten: pesanan yang sudah punya nota tidak dibuatkan lagi, nomor
// tetap sama, isi disegarkan dari keadaan pesanan terakhir (status
// LUNAS/BELUM DIBAYAR, ongkir/total final). Dipakai checkout otomatis,
// tombol Cetak Nota admin, dan sinkronisasi saat pesanan diubah admin
// (createIfMissing=false agar pesanan lama tidak diterbitkan massal).
export async function ensureNotaForOrder(kv, order, officer = "",
  { createIfMissing = true } = {}) {
  const id = order?.orderNumber || "";
  if (!ORDER_NUMBER_RE.test(id)) throw new Error("Nomor pesanan tidak valid.");
  const fields = notaFromOrder(order, officer);
  const existingNo = order.notaNumber || await kv.get(`nota-by-order:${id}`);
  if (existingNo && NOTA_NUMBER_RE.test(existingNo)) {
    const existing = await kv.get(`nota:${existingNo}`, "json");
    if (existing) {
      const now = new Date().toISOString();
      const history = Array.isArray(existing.history) ? [...existing.history] : [];
      const canceled = existing.payStatus === "batal";
      if (!canceled && fields.payStatus !== existing.payStatus) {
        history.push({ payStatus: fields.payStatus, dpAmount: 0, at: now });
      }
      const updated = {
        ...existing, ...fields,
        notaNumber: existing.notaNumber, seq: existing.seq,
        createdAt: existing.createdAt, updatedAt: now, history,
        officer: fields.officer || existing.officer || "",
        autoIssued: existing.autoIssued === true,
        // Nota yang sudah dibatalkan tidak hidup lagi karena sinkronisasi
        // pesanan; isinya tetap disegarkan (termasuk flag total).
        ...(canceled ? { payStatus: "batal", dpAmount: existing.dpAmount || 0 } : {}),
      };
      await kv.put(`nota:${existingNo}`, JSON.stringify(updated));
      const savedOrder = { ...order, notaNumber: existingNo };
      delete savedOrder.notaError;
      delete savedOrder.notaAutoFailedAt;
      if (order.notaNumber !== existingNo || order.notaError) {
        await kv.put(`order:${id}`, JSON.stringify(savedOrder));
      }
      return { nota: updated, order: savedOrder, existing: true };
    }
  }
  if (!createIfMissing) return { nota: null, order, existing: false };
  const nota = await createNota(kv, { ...fields, autoIssued: true });
  await kv.put(`nota-by-order:${id}`, nota.notaNumber);
  const savedOrder = { ...order, notaNumber: nota.notaNumber };
  delete savedOrder.notaError;
  delete savedOrder.notaAutoFailedAt;
  await kv.put(`order:${id}`, JSON.stringify(savedOrder));
  return { nota, order: savedOrder, existing: false };
}

// Nota website lama bisa menyimpan flag totalIsEstimate dari logika
// lama (selalu sementara sebelum total final diisi). Saat daftar/
// cetak/unduh dibuka, nota seperti itu disinkronkan ulang dari
// pesanannya agar flag tersimpan dan terkirim ke admin/PNG benar.
async function refreshWebsiteNotaEstimate(kv, nota) {
  if (!nota || nota.source !== "website" || nota.totalIsEstimate !== true ||
      !ORDER_NUMBER_RE.test(nota.orderNumber || "")) return nota;
  const order = await kv.get(`order:${nota.orderNumber}`, "json").catch(() => null);
  if (order) {
    const fields = notaFromOrder(order, nota.officer || "");
    if (fields.totalIsEstimate === nota.totalIsEstimate &&
        fields.hasAskPrice === nota.hasAskPrice &&
        fields.askPriceExcluded === nota.askPriceExcluded &&
        fields.shippingKnown === nota.shippingKnown) return nota;
    try {
      const { nota: synced } = await ensureNotaForOrder(kv, order,
        nota.officer || "", { createIfMissing: false });
      if (synced?.notaNumber === nota.notaNumber) return synced;
    } catch { /* tampilkan nota tersimpan apa adanya */ }
    return nota;
  }
  // Pesanan sudah terhapus: flag lama tetap bisa dikoreksi bila isi
  // nota sendiri membuktikan totalnya pasti (semua item berharga dan
  // ongkir ada / ambil sendiri).
  const priced = !(nota.hasAskPrice ||
    (nota.items || []).some((it) => it.askPrice));
  const shippingKnown = /ambil sendiri/i.test(nota.courier || "") ||
    Number(nota.shippingCost) > 0;
  if (priced && shippingKnown) {
    const updated = {
      ...nota, totalIsEstimate: false, hasAskPrice: false,
      askPriceExcluded: false, shippingKnown: true,
      updatedAt: new Date().toISOString(),
    };
    await kv.put(`nota:${nota.notaNumber}`, JSON.stringify(updated)).catch(() => {});
    return updated;
  }
  return nota;
}

// ---------- unduhan PDF nota (vektor, tanpa pustaka luar) ----------
// Tata letak mengikuti notaHtml ringkas di atas: lebar thermal 80/58mm,
// tinggi mengikuti isi, satu halaman. Font Helvetica bawaan PDF.
const HELV_WIDTHS = [278,278,278,556,556,889,667,191,333,333,389,584,278,333,278,278,
  556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,
  722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,
  667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,
  222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const WINANSI_MAP = { "·": [0xb7, 278], "×": [0xd7, 556], "–": [0x96, 556],
  "—": [0x97, 556], "‘": [0x91, 222], "’": [0x92, 222], "“": [0x93, 333],
  "”": [0x94, 333], "•": [0x95, 350], "…": [0x85, 1000] };
function pdfTextWidthMm(str, sizePt, bold) {
  let units = 0;
  for (const ch of String(str)) {
    const code = ch.codePointAt(0);
    if (code >= 32 && code <= 126) units += HELV_WIDTHS[code - 32];
    else if (WINANSI_MAP[ch]) units += WINANSI_MAP[ch][1];
    else units += 556;
  }
  return (units / 1000) * sizePt * (bold ? 1.03 : 1) * 25.4 / 72;
}
function pdfEncode(str) {
  let out = "";
  for (const ch of String(str)) {
    const code = ch.codePointAt(0);
    if (ch === "\\" || ch === "(" || ch === ")") out += "\\" + ch;
    else if (code >= 32 && code <= 126) out += ch;
    else if (WINANSI_MAP[ch]) out += String.fromCharCode(WINANSI_MAP[ch][0]);
    else if (code >= 160 && code <= 255) out += ch;
    else out += "?";
  }
  return out;
}
// Pecah teks jadi baris yang muat maxWmm; kata kepanjangan dipotong per huruf.
function wrapPdfText(str, sizePt, bold, maxWmm) {
  const words = String(str ?? "").split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines = [];
  let line = "";
  const pushWord = (word) => {
    let rest = word;
    while (pdfTextWidthMm(rest, sizePt, bold) > maxWmm && rest.length > 1) {
      let cut = rest.length - 1;
      while (cut > 1 && pdfTextWidthMm(rest.slice(0, cut), sizePt, bold) > maxWmm) cut--;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    return rest;
  };
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (pdfTextWidthMm(candidate, sizePt, bold) <= maxWmm) { line = candidate; continue; }
    if (line) lines.push(line);
    line = pushWord(word);
  }
  if (line) lines.push(line);
  return lines;
}
// Baris campuran tebal/biasa (mis. label + nilai pelanggan).
function wrapPdfRuns(runs, sizePt, maxWmm) {
  const tokens = [];
  for (const run of runs) {
    for (const word of String(run.text ?? "").split(/\s+/).filter(Boolean)) {
      tokens.push({ text: word, bold: Boolean(run.bold) });
    }
  }
  if (!tokens.length) return [[]];
  const spaceW = pdfTextWidthMm(" ", sizePt, false);
  const lines = [];
  let line = [], lineW = 0;
  for (const tok of tokens) {
    let text = tok.text;
    while (pdfTextWidthMm(text, sizePt, tok.bold) > maxWmm && text.length > 1) {
      let cut = text.length - 1;
      while (cut > 1 && pdfTextWidthMm(text.slice(0, cut), sizePt, tok.bold) > maxWmm) cut--;
      if (line.length) { lines.push(line); line = []; lineW = 0; }
      lines.push([{ text: text.slice(0, cut), bold: tok.bold, x: 0 }]);
      text = text.slice(cut);
    }
    const w = pdfTextWidthMm(text, sizePt, tok.bold);
    const add = line.length ? spaceW + w : w;
    if (line.length && lineW + add > maxWmm) { lines.push(line); line = []; lineW = 0; }
    line.push({ text, bold: tok.bold, x: line.length ? lineW + spaceW : 0, w });
    lineW += line.length > 1 ? spaceW + w : w;
  }
  if (line.length) lines.push(line);
  for (const l of lines) l.width = l.length ? l[l.length - 1].x + (l[l.length - 1].w || 0) : 0;
  return lines;
}

export function notaPdf(nota, widthMm = 80, footerText = nota.footerText ?? DEFAULT_NOTA_FOOTER) {
  const w = widthMm === 58 ? 58 : 80;
  const narrow = w === 58;
  const padX = narrow ? 2.5 : 3;
  const padTop = narrow ? 2 : 2.5;
  const padBottom = narrow ? 2.5 : 3;
  const contentW = w - padX * 2;
  const S = narrow
    ? { brand: 9.5, seq: 13, title: 16, subtitle: 7.5, cust: 8.5, itemName: 9.5,
        itemDetail: 8, itemTotal: 9, sum: 8.5, totalLabel: 11, totalValue: 13,
        estimate: 7.5, paybox: 11, paylines: 8, barcodeH: 8, barcodeNo: 7.5,
        keep: 7.5, foot: 7.5, addr: 7 }
    : { brand: 11.5, seq: 16, title: 20, subtitle: 9, cust: 10, itemName: 11.5,
        itemDetail: 9.5, itemTotal: 11, sum: 10, totalLabel: 13, totalValue: 15.5,
        estimate: 8.5, paybox: 14, paylines: 9.5, barcodeH: 9, barcodeNo: 8.5,
        keep: 9, foot: 8.5, addr: 7.5 };
  const mm = (pt) => pt * 25.4 / 72;
  const lineH = (pt, factor = 1.22) => mm(pt) * factor;
  const ops = [];
  let y = padTop;
  const drawText = (str, x, yTop, size, bold = false, white = false) => {
    ops.push({ t: "text", str: String(str), x, y: yTop + mm(size) * 0.92, size, bold, white });
  };
  const para = (str, { size, bold = false, align = "left", factor = 1.22,
    x = padX, maxW = contentW } = {}) => {
    for (const line of wrapPdfText(str, size, bold, maxW)) {
      const lw = pdfTextWidthMm(line, size, bold);
      const lx = align === "center" ? x + (maxW - lw) / 2
        : align === "right" ? x + maxW - lw : x;
      drawText(line, lx, y, size, bold);
      y += lineH(size, factor);
    }
  };
  const paraRuns = (runs, { size, align = "left", factor = 1.3 } = {}) => {
    for (const line of wrapPdfRuns(runs, size, contentW)) {
      const startX = align === "center" ? padX + (contentW - line.width) / 2 : padX;
      for (const tok of line) drawText(tok.text, startX + tok.x, y, size, tok.bold);
      y += lineH(size, factor);
    }
  };
  const rule = (kind, gapBefore, gapAfter) => {
    y += gapBefore;
    if (kind === "double") {
      ops.push({ t: "line", x1: padX, x2: w - padX, y, widthMm: 0.22 });
      ops.push({ t: "line", x1: padX, x2: w - padX, y: y + 0.55, widthMm: 0.22 });
      y += 0.55;
    } else {
      ops.push({ t: "line", x1: padX, x2: w - padX, y,
        widthMm: kind === "thick" ? 0.6 : 0.35, dash: kind === "dashed" });
    }
    y += gapAfter;
  };
  const rowLR = (left, right, { size, bold = false, rightBold = true, factor = 1.3 } = {}) => {
    const rightW = pdfTextWidthMm(right, size, rightBold);
    const lines = wrapPdfText(left, size, bold, contentW - rightW - 2.5);
    lines.forEach((line, i) => {
      drawText(line, padX, y, size, bold);
      if (i === 0) drawText(right, w - padX - rightW, y, size, rightBold);
      y += lineH(size, factor);
    });
  };

  // Kepala: nama toko + nomor urut besar kotak hitam.
  const seqBig = String(nota.seq || "").padStart(6, "0");
  const seqTextW = pdfTextWidthMm(seqBig, S.seq, true) + mm(S.seq) * 0.35;
  const seqBoxW = seqTextW + (narrow ? 4 : 5.2);
  const seqBoxH = lineH(S.seq, 1) + (narrow ? 2.4 : 2.8);
  const brandLines = wrapPdfText("Cetak Online Palembang", S.brand, true,
    contentW - seqBoxW - 2);
  const headH = Math.max(seqBoxH, brandLines.length * lineH(S.brand, 1.1));
  brandLines.forEach((line, i) => {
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
  const when = nota.orderCreatedAt || nota.createdAt;
  para(`${nota.notaNumber} · ${fmtDateTime(when)}` +
    `${nota.officer ? ` · FO ${nota.officer}` : ""}` +
    `${nota.orderNumber ? ` · ${nota.orderNumber}` : ""}`,
    { size: S.subtitle, bold: true, align: "center", factor: 1.25 });
  rule("dashed", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
  paraRuns([{ text: "Pelanggan:" }, { text: nota.customerName || "-", bold: true }],
    { size: S.cust });
  paraRuns([{ text: "No WA:" }, { text: nota.phone || "-", bold: true },
    { text: "· Sumber:" }, { text: sourceLabel(nota.source), bold: true },
    ...(nota.deadline ? [{ text: "· Ambil:" },
      { text: fmtDateOnly(nota.deadline), bold: true }] : [])], { size: S.cust });
  rule("double", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
  for (const it of nota.items || []) {
    y += narrow ? 1 : 1.2;
    const totalText = it.askPrice ? "—" : fmtNum(it.lineTotal);
    const totalW = pdfTextWidthMm(totalText, S.itemTotal, true);
    const nameLines = wrapPdfText(it.name, S.itemName, true, contentW - totalW - 2.5);
    nameLines.forEach((line, i) => {
      drawText(line, padX, y, S.itemName, true);
      if (i === 0) drawText(totalText, w - padX - totalW, y, S.itemTotal, true);
      y += lineH(S.itemName, 1.15);
    });
    const qtyText = Number.isInteger(it.qty) ? String(it.qty)
      : String(it.qty).replace(".", ",");
    const detail = (it.askPrice
      ? `${qtyText}${it.unit ? " " + it.unit : ""} · tanya harga`
      : `${qtyText}${it.unit ? " " + it.unit : ""} × ${fmtNum(it.unitPrice)}`) +
      (it.detail ? ` · ${it.detail}` : "");
    para(detail, { size: S.itemDetail, factor: 1.2, maxW: contentW - totalW - 2.5 });
  }
  const extra = [
    nota.discount ? ["Diskon", `-${fmtNum(nota.discount)}`] : null,
    nota.shippingCost ? [`Ongkir${nota.courier ? ` (${nota.courier})` : ""}`,
      fmtNum(nota.shippingCost)] : null,
    nota.adjustment ? ["Penyesuaian total final",
      `${nota.adjustment < 0 ? "-" : ""}${fmtNum(Math.abs(nota.adjustment))}`] : null,
  ].filter(Boolean);
  if (extra.length) {
    rule("dashed", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
    for (const [l, r] of extra) rowLR(l, r, { size: S.sum });
  }
  rule("dashed", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
  const totalValue = fmtRp(nota.total);
  const totalValueW = pdfTextWidthMm(totalValue, S.totalValue, true);
  drawText("TOTAL", padX, y, S.totalLabel, true);
  drawText(totalValue, w - padX - totalValueW, y, S.totalValue, true);
  y += lineH(S.totalValue, 1.1);
  if (notaEstimateNote(nota)) {
    para(notaEstimateNote(nota),
      { size: S.estimate, bold: true, align: "right", factor: 1.2 });
  }
  const pay = notaPayBox(nota);
  y += narrow ? 1.8 : 2;
  const payInset = narrow ? 1 : 8;
  const payBoxH = lineH(S.paybox, 1.1) + (narrow ? 2.4 : 2.8);
  ops.push({ t: "rect", x: padX + payInset, y, w: contentW - payInset * 2,
    h: payBoxH, stroke: true, widthMm: narrow ? 0.5 : 0.65 });
  const payTextW = pdfTextWidthMm(pay.big, S.paybox, true) + mm(S.paybox) * 0.3;
  drawText(pay.big, padX + (contentW - payTextW) / 2,
    y + (payBoxH - lineH(S.paybox, 1.1)) / 2, S.paybox, true);
  y += payBoxH + 1;
  for (const l of pay.lines) {
    para(l, { size: S.paylines, bold: true, align: "center" });
  }
  if (nota.note) {
    rule("dashed", narrow ? 1.4 : 1.6, narrow ? 1.4 : 1.6);
    paraRuns([{ text: "Catatan:", bold: true }, { text: nota.note }],
      { size: S.foot, align: "center" });
  }
  y += narrow ? 1.8 : 2;
  const { bars, totalWidth } = code39Bars(nota.notaNumber);
  const scale = contentW / totalWidth;
  for (const b of bars) {
    ops.push({ t: "rect", x: padX + b.x * scale, y, w: b.w * scale,
      h: S.barcodeH, fill: true });
  }
  y += S.barcodeH + 0.4;
  para(nota.notaNumber, { size: S.barcodeNo, bold: true, align: "center", factor: 1.2 });
  const footerLines = String(footerText ?? "").split("\n");
  if (footerLines.some((l) => l.trim())) {
    y += narrow ? 1.8 : 2;
    for (const line of footerLines) {
      if (!line.trim()) { y += lineH(S.foot, 1.3); continue; }
      para(line, { size: S.foot, align: "center", factor: 1.3 });
    }
  }
  const pageH = Math.ceil(y + padBottom);

  // Render ops (mm dari atas) ke content stream PDF (pt dari bawah).
  const pt = (v) => (v * 72 / 25.4).toFixed(2);
  const parts = ["1 1 1 rg", `0 0 ${pt(w)} ${pt(pageH)} re f`, "0 0 0 rg", "0 0 0 RG"];
  for (const op of ops) {
    if (op.t === "text") {
      parts.push(op.white ? "1 1 1 rg" : "0 0 0 rg",
        `BT /${op.bold ? "F2" : "F1"} ${op.size} Tf ` +
        `${pt(op.x)} ${pt(pageH - op.y)} Td (${pdfEncode(op.str)}) Tj ET`);
    } else if (op.t === "line") {
      parts.push(`${pt(op.widthMm)} w`,
        op.dash ? `[${pt(1.6)} ${pt(1.1)}] 0 d` : "[] 0 d",
        `${pt(op.x1)} ${pt(pageH - op.y)} m ${pt(op.x2)} ${pt(pageH - op.y)} l S`);
    } else if (op.t === "rect") {
      const x = op.x, yb = pageH - op.y - op.h, r = Math.min(op.radius || 0, op.h / 2);
      if (op.stroke) parts.push(`${pt(op.widthMm || 0.4)} w`, "[] 0 d");
      if (r > 0) {
        const k = r * 0.5523;
        parts.push(
          `${pt(x + r)} ${pt(yb)} m ${pt(x + op.w - r)} ${pt(yb)} l ` +
          `${pt(x + op.w - r + k)} ${pt(yb)} ${pt(x + op.w)} ${pt(yb + r - k)} ${pt(x + op.w)} ${pt(yb + r)} c ` +
          `${pt(x + op.w)} ${pt(yb + op.h - r)} l ` +
          `${pt(x + op.w)} ${pt(yb + op.h - r + k)} ${pt(x + op.w - r + k)} ${pt(yb + op.h)} ${pt(x + op.w - r)} ${pt(yb + op.h)} c ` +
          `${pt(x + r)} ${pt(yb + op.h)} l ` +
          `${pt(x + r - k)} ${pt(yb + op.h)} ${pt(x)} ${pt(yb + op.h - r + k)} ${pt(x)} ${pt(yb + op.h - r)} c ` +
          `${pt(x)} ${pt(yb + r)} l ` +
          `${pt(x)} ${pt(yb + r - k)} ${pt(x + r - k)} ${pt(yb)} ${pt(x + r)} ${pt(yb)} c h ` +
          (op.fill ? "f" : "S"));
      } else {
        parts.push(`${pt(x)} ${pt(yb)} ${pt(op.w)} ${pt(op.h)} re ${op.fill ? "f" : "S"}`);
      }
    }
  }
  const stream = parts.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(w)} ${pt(pageH)}] ` +
      `/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefAt = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}

export async function handleNota({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) return json({ error: "Penyimpanan nota (KV) belum diatur di server." }, 500);
  const kv = env.CATALOG_KV;
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "";
  const id = url.searchParams.get("id") || "";

  // Tulisan bawah nota (footer): dibaca/diubah admin, tersimpan KV,
  // langsung berlaku untuk cetak/PDF/PNG nota website + manual.
  if (request.method === "GET" && action === "settings") {
    return json({ ok: true, footerText: await getNotaFooter(kv),
      defaultFooterText: DEFAULT_NOTA_FOOTER });
  }
  if ((request.method === "PUT" || request.method === "POST") && action === "settings") {
    let input;
    try { input = await request.json(); } catch {
      return json({ error: "Permintaan tidak valid." }, 400);
    }
    const footerText = normalizeNotaFooter(input?.footerText);
    if (footerText === null) {
      return json({ error: `Tulisan bawah nota maksimal ${MAX_NOTA_FOOTER_LINES} baris / ${MAX_NOTA_FOOTER_CHARS} karakter.` }, 400);
    }
    await kv.put(NOTA_SETTINGS_KEY,
      JSON.stringify({ footerText, updatedAt: new Date().toISOString() }));
    return json({ ok: true, footerText });
  }

  // Daftar nota (manual + website) untuk panel Nota admin.
  if (request.method === "GET" && !action) {
    const footerText = await getNotaFooter(kv);
    const notas = await Promise.all((await listNotas(kv))
      .map(async (n) => withNotaFooter(await refreshWebsiteNotaEstimate(kv, n), footerText)));
    return json({ notas, total: notas.length, footerText });
  }

  // Cetak nota (HTML thermal).
  if (request.method === "GET" && action === "print") {
    if (!NOTA_NUMBER_RE.test(id)) return json({ error: "Nomor nota tidak valid." }, 400);
    const stored = await kv.get(`nota:${id}`, "json");
    if (!stored) return json({ error: "Nota tidak ditemukan." }, 404);
    const nota = await refreshWebsiteNotaEstimate(kv, stored);
    const width = url.searchParams.get("width") === "58" ? 58 : 80;
    return new Response(notaHtml(nota, width, await getNotaFooter(kv)), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  // Unduh nota sebagai PDF thermal (file sungguhan, bukan dialog cetak).
  // Tetap wajib login admin seperti semua aksi nota — tidak ada tautan
  // publik berisi data pelanggan.
  if (request.method === "GET" && action === "download") {
    if (!NOTA_NUMBER_RE.test(id)) return json({ error: "Nomor nota tidak valid." }, 400);
    const stored = await kv.get(`nota:${id}`, "json");
    if (!stored) return json({ error: "Nota tidak ditemukan." }, 404);
    const nota = await refreshWebsiteNotaEstimate(kv, stored);
    const width = url.searchParams.get("width") === "58" ? 58 : 80;
    return new Response(notaPdf(nota, width, await getNotaFooter(kv)), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="nota-${id}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Buat/ambil nota untuk pesanan website (nomor persisten per pesanan;
  // isi disegarkan dari keadaan pesanan terakhir tiap dicetak). Nota
  // pesanan baru sudah terbit otomatis saat checkout; jalur ini adalah
  // fallback pesanan lama/gagal otomatis + penyegar isi sebelum cetak.
  if (request.method === "POST" && action === "from-order") {
    if (!ORDER_NUMBER_RE.test(id)) return json({ error: "Nomor pesanan tidak valid." }, 400);
    let input = {};
    try { input = await request.json(); } catch { input = {}; }
    const order = await kv.get(`order:${id}`, "json");
    if (!order) return json({ error: "Pesanan tidak ditemukan." }, 404);
    const { nota, order: savedOrder, existing } =
      await ensureNotaForOrder(kv, order, input?.officer || "");
    return json({ ok: true, nota: withNotaFooter(nota, await getNotaFooter(kv)),
      order: savedOrder, existing });
  }

  // Buat nota manual (pelanggan datang langsung / WhatsApp).
  if (request.method === "POST" && !action) {
    let input;
    try { input = await request.json(); } catch {
      return json({ error: "Permintaan tidak valid." }, 400);
    }
    const result = validateNotaInput(input);
    if (!result.ok) return json({ error: result.error }, 400);
    const nota = await createNota(kv, result.nota);
    return json({ ok: true, nota: withNotaFooter(nota, await getNotaFooter(kv)) });
  }

  // Ubah status bayar / DP / metode / catatan / deadline nota manual.
  if (request.method === "PATCH") {
    if (!NOTA_NUMBER_RE.test(id)) return json({ error: "Nomor nota tidak valid." }, 400);
    let input;
    try { input = await request.json(); } catch {
      return json({ error: "Permintaan tidak valid." }, 400);
    }
    const nota = await kv.get(`nota:${id}`, "json");
    if (!nota) return json({ error: "Nota tidak ditemukan." }, 404);
    if (nota.payStatus === "batal") return json({ error: "Nota sudah dibatalkan." }, 400);
    const patch = {};
    if (input.payStatus !== undefined) {
      if (!["belum", "dp", "lunas"].includes(input.payStatus)) {
        return json({ error: "Status bayar tidak dikenal." }, 400);
      }
      patch.payStatus = input.payStatus;
      if (input.payStatus === "dp") {
        const dp = moneyOrNull(input.dpAmount);
        if (dp === undefined || dp === null || dp <= 0) {
          return json({ error: "Nominal DP wajib diisi dan harus lebih dari Rp0." }, 400);
        }
        if (dp > nota.total) return json({ error: "Nominal DP tidak boleh melebihi total nota." }, 400);
        if (dp === nota.total) return json({ error: "DP sama dengan total — tandai LUNAS saja." }, 400);
        patch.dpAmount = dp;
      } else {
        patch.dpAmount = input.payStatus === "lunas" ? nota.total : 0;
      }
    }
    if (input.payMethod !== undefined) {
      if (!["tunai", "dana", "transfer", ""].includes(input.payMethod)) {
        return json({ error: "Metode bayar tidak dikenal." }, 400);
      }
      patch.payMethod = input.payMethod;
    }
    if (input.note !== undefined) patch.note = cleanStr(input.note, 1000);
    if (input.deadline !== undefined) {
      const d = cleanStr(input.deadline, 40);
      if (d && !/^\d{4}-\d{2}-\d{2}/.test(d)) return json({ error: "Tanggal ambil tidak valid." }, 400);
      patch.deadline = d;
    }
    if (!Object.keys(patch).length) return json({ error: "Tidak ada perubahan yang dikirim." }, 400);
    const now = new Date().toISOString();
    const history = Array.isArray(nota.history) ? [...nota.history] : [];
    if (patch.payStatus && (patch.payStatus !== nota.payStatus ||
        patch.dpAmount !== nota.dpAmount)) {
      history.push({ payStatus: patch.payStatus, dpAmount: patch.dpAmount || 0, at: now });
    }
    const updated = { ...nota, ...patch, history, updatedAt: now };
    await kv.put(`nota:${id}`, JSON.stringify(updated));
    return json({ ok: true, nota: withNotaFooter(updated, await getNotaFooter(kv)) });
  }

  // Batalkan nota (record tetap ada untuk riwayat, nomor tidak dipakai ulang).
  if (request.method === "DELETE") {
    if (!NOTA_NUMBER_RE.test(id)) return json({ error: "Nomor nota tidak valid." }, 400);
    const nota = await kv.get(`nota:${id}`, "json");
    if (!nota) return json({ error: "Nota tidak ditemukan." }, 404);
    if (nota.payStatus === "batal") {
      return json({ ok: true, nota: withNotaFooter(nota, await getNotaFooter(kv)) });
    }
    const now = new Date().toISOString();
    const history = Array.isArray(nota.history) ? [...nota.history] : [];
    history.push({ payStatus: "batal", dpAmount: nota.dpAmount || 0, at: now });
    const updated = { ...nota, payStatus: "batal", history, updatedAt: now };
    await kv.put(`nota:${id}`, JSON.stringify(updated));
    return json({ ok: true, nota: withNotaFooter(updated, await getNotaFooter(kv)) });
  }

  return json({ error: "Aksi nota tidak dikenal." }, 400);
}
