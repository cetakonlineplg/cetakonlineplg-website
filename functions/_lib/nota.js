// Nota / SPK cetak thermal — pesanan website + pelanggan datang langsung.
// Nomor nota satu urutan bersama (website & manual), persisten per
// pesanan website. Nota pesanan website diterbitkan otomatis server
// saat checkout berhasil (lihat ensureNotaForOrder, dipakai
// functions/api/orders.js); tombol cetak di admin adalah fallback +
// penyegar isi. Record nota di KV "nota:<nomor>", counter urutan di
// "nota-counter", pemetaan pesanan website di "nota-by-order:<nomor>".
// Semua endpoint nota hanya sesi admin (lihat functions/api/nota.js).
import { json, isAuthenticated, ORDER_NUMBER_RE, normalizePhone } from "./shared.js";
import { code39Svg } from "./komerce-delivery.js";

export const NOTA_COUNTER_KEY = "nota-counter";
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
  const ongkir = order.ongkirFinal ?? order.shipping?.ongkir ?? null;
  const shippingCost = ongkir === null ? 0 : Math.round(Number(ongkir) || 0);
  const hasFinal = order.totalFinal !== null && order.totalFinal !== undefined;
  const total = hasFinal ? Math.round(Number(order.totalFinal) || 0)
    : (order.totalEstimate !== null && order.totalEstimate !== undefined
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
    totalIsEstimate: Boolean(order.hasAskPrice) || !hasFinal,
    hasAskPrice: Boolean(order.hasAskPrice),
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
      lines: [`DP masuk: ${fmtRp(nota.dpAmount)}`, `Sisa bayar: ${fmtRp(sisa)}`,
        "Pembayaran sah jika ada KWITANSI"],
    };
  }
  return {
    big: "BELUM DIBAYAR",
    lines: ["Pembayaran sah jika ada KWITANSI", "Silakan lakukan pembayaran di kasir"],
  };
}
export function payMethodLabel(m) {
  return { tunai: "Tunai", dana: "DANA", transfer: "Transfer bank" }[m] || "";
}
export function sourceLabel(s) { return NOTA_SOURCES[s] || String(s || "").toUpperCase(); }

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
export function notaHtml(nota, widthMm = 80) {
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
.nota{width:${w}mm;background:#fff;padding:${narrow ? "3mm 3mm 4mm" : "4mm 4mm 5mm"}}
.head{display:flex;justify-content:space-between;align-items:center;gap:3mm}
.brand{font-weight:900;font-size:${narrow ? "11pt" : "13.5pt"};line-height:1.15}
.seq{background:#000;color:#fff;font-weight:900;font-size:${narrow ? "15pt" : "21pt"};line-height:1;padding:${narrow ? "2mm 3mm" : "2.5mm 4mm"};border-radius:2mm;letter-spacing:1px;white-space:nowrap}
.rule{border-top:${narrow ? "2px" : "3px"} solid #000;margin:${narrow ? "2.5mm" : "3mm"} 0}
.title{text-align:center;font-weight:900;font-size:${narrow ? "19pt" : "26pt"};letter-spacing:1px;line-height:1.1}
.subtitle{text-align:center;font-size:${narrow ? "8.5pt" : "10.5pt"};font-weight:700;margin-top:1mm;line-height:1.35;overflow-wrap:break-word}
.dashed{border-top:2px dashed #000;margin:${narrow ? "2.5mm" : "3mm"} 0}
.double{border-top:4px double #000;margin:${narrow ? "2.5mm" : "3mm"} 0}
.cust{display:grid;grid-template-columns:auto auto 1fr;column-gap:2mm;row-gap:1mm;font-size:${narrow ? "9.5pt" : "11.5pt"};line-height:1.35}
.cust .v{font-weight:800;overflow-wrap:break-word}
.item{display:flex;justify-content:space-between;gap:3mm;margin:${narrow ? "2mm" : "2.6mm"} 0}
.item-main{min-width:0}
.item-name{font-weight:900;font-size:${narrow ? "10.5pt" : "13pt"};line-height:1.25;overflow-wrap:break-word}
.item-detail{font-size:${narrow ? "9pt" : "11pt"};line-height:1.35;overflow-wrap:break-word}
.item-total{font-weight:800;font-size:${narrow ? "10pt" : "12.5pt"};white-space:nowrap;padding-top:.5mm}
.sumrow{display:flex;justify-content:space-between;gap:3mm;font-size:${narrow ? "9.5pt" : "11.5pt"};margin:1.4mm 0}
.total{display:flex;justify-content:space-between;align-items:baseline;gap:3mm;font-weight:900}
.total .tlabel{font-size:${narrow ? "13pt" : "16pt"}}
.total .tvalue{font-size:${narrow ? "15pt" : "19pt"};white-space:nowrap}
.estimate{text-align:right;font-size:${narrow ? "8pt" : "9.5pt"};font-weight:700}
.paybox{border:${narrow ? "2px" : "3px"} solid #000;text-align:center;font-weight:900;font-size:${narrow ? "12.5pt" : "17pt"};letter-spacing:1px;white-space:nowrap;padding:${narrow ? "2mm" : "2.6mm"} 2mm;margin:${narrow ? "3mm" : "4mm"} ${narrow ? "2mm" : "6mm"} 2mm;line-height:1.2}
.paylines{text-align:center;font-size:${narrow ? "9pt" : "11pt"};line-height:1.45}
.paylines .strong{font-weight:900}
.barcode{margin:${narrow ? "3mm" : "4mm"} 0 1mm}
.barcode svg{width:100%;height:${narrow ? "11mm" : "14mm"};display:block}
.barcode-no{text-align:center;font-size:${narrow ? "8.5pt" : "10pt"};font-weight:700;letter-spacing:.5px}
.keep{border:2px solid #000;border-radius:2.5mm;text-align:center;font-weight:800;font-size:${narrow ? "8.5pt" : "10.5pt"};padding:2mm;margin:${narrow ? "3mm" : "4mm"} 0 0;line-height:1.35}
.foot{text-align:center;font-size:${narrow ? "8.5pt" : "10pt"};line-height:1.45}
.foot .addr{margin-top:2mm;font-size:${narrow ? "7.5pt" : "8.5pt"}}
.printbar{max-width:${w}mm;text-align:center;font-size:13px;line-height:1.5}
.printbar button{font:inherit;font-weight:800;padding:10px 22px;border-radius:999px;cursor:pointer}
.printbar p{margin:8px 0 0;color:#444}
@media print{
  body{display:block;padding:0;background:#fff}
  .printbar{display:none!important}
  .nota{margin:0}
}
</style></head><body>
<div class="printbar"><button onclick="window.print()">🖨 Cetak nota ${w} mm</button>
<p>Setelan cetak: ukuran kertas <strong>${w} mm</strong> (thermal), skala <strong>100%</strong>, matikan <strong>Header dan footer</strong>.</p></div>
<div class="nota" id="nota">
  <div class="head"><div class="brand">Cetak Online<br>Palembang</div><div class="seq">${escHtml(seqBig)}</div></div>
  <div class="rule"></div>
  <div class="title">NOTA / SPK</div>
  <div class="subtitle">${escHtml(nota.notaNumber)} · ${escHtml(fmtDateTime(when))}${nota.officer ? ` · FO ${escHtml(nota.officer)}` : ""}${nota.orderNumber ? `<br>No. Pesanan: ${escHtml(nota.orderNumber)}` : ""}</div>
  <div class="dashed"></div>
  <div class="cust">
    <span>Nama pelanggan</span><span>:</span><span class="v">${escHtml(nota.customerName)}</span>
    <span>No WA</span><span>:</span><span class="v">${escHtml(nota.phone || "-")}</span>
    <span>Sumber</span><span>:</span><span class="v">${escHtml(sourceLabel(nota.source))}</span>
    ${nota.deadline ? `<span>Tanggal ambil</span><span>:</span><span class="v">${escHtml(fmtDateOnly(nota.deadline))}</span>` : ""}
  </div>
  <div class="double"></div>
  ${itemRows}
  ${extraRows ? `<div class="dashed"></div>${extraRows}` : ""}
  <div class="dashed"></div>
  <div class="total"><span class="tlabel">TOTAL</span><span class="tvalue">${fmtRp(nota.total)}</span></div>
  ${nota.totalIsEstimate ? `<div class="estimate">(total sementara${nota.hasAskPrice ? ", belum termasuk item tanya harga" : ""})</div>` : ""}
  <div class="paybox">${escHtml(pay.big)}</div>
  <div class="paylines">${pay.lines.map((l, i) => `<div class="${i === pay.lines.length - 1 && nota.payStatus !== "lunas" ? "" : "strong"}">${escHtml(l)}</div>`).join("")}</div>
  ${nota.note ? `<div class="dashed"></div><div class="foot"><strong>Catatan:</strong> ${escHtml(nota.note)}</div>` : ""}
  <div class="barcode">${code39Svg(nota.notaNumber)}</div>
  <div class="barcode-no">${escHtml(nota.notaNumber)}</div>
  <div class="keep">Simpan dan satukan struk ini jika diperlukan</div>
  <div class="dashed"></div>
  <div class="foot">Terima kasih. Barang yang tidak diambil lebih dari 30 hari di luar tanggung jawab kami.
  <div class="addr">Cetak Online Palembang · WA 085758300344<br>Jl. Kencana IX No.22, Lebong Gajah, Kec. Sematang Borang,<br>Kota Palembang, Sumatera Selatan 30961<br>Senin–Sabtu 09.00–17.00 · Minggu tutup · cetakonlineplg.my.id</div></div>
</div>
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
      if (fields.payStatus !== existing.payStatus) {
        history.push({ payStatus: fields.payStatus, dpAmount: 0, at: now });
      }
      const updated = {
        ...existing, ...fields,
        notaNumber: existing.notaNumber, seq: existing.seq,
        createdAt: existing.createdAt, updatedAt: now, history,
        officer: fields.officer || existing.officer || "",
        autoIssued: existing.autoIssued === true,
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

export async function handleNota({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) return json({ error: "Penyimpanan nota (KV) belum diatur di server." }, 500);
  const kv = env.CATALOG_KV;
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "";
  const id = url.searchParams.get("id") || "";

  // Daftar nota (manual + website) untuk panel Nota admin.
  if (request.method === "GET" && !action) {
    const notas = await listNotas(kv);
    return json({ notas, total: notas.length });
  }

  // Cetak nota (HTML thermal).
  if (request.method === "GET" && action === "print") {
    if (!NOTA_NUMBER_RE.test(id)) return json({ error: "Nomor nota tidak valid." }, 400);
    const nota = await kv.get(`nota:${id}`, "json");
    if (!nota) return json({ error: "Nota tidak ditemukan." }, 404);
    const width = url.searchParams.get("width") === "58" ? 58 : 80;
    return new Response(notaHtml(nota, width), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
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
    return json({ ok: true, nota, order: savedOrder, existing });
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
    return json({ ok: true, nota });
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
    return json({ ok: true, nota: updated });
  }

  // Batalkan nota (record tetap ada untuk riwayat, nomor tidak dipakai ulang).
  if (request.method === "DELETE") {
    if (!NOTA_NUMBER_RE.test(id)) return json({ error: "Nomor nota tidak valid." }, 400);
    const nota = await kv.get(`nota:${id}`, "json");
    if (!nota) return json({ error: "Nota tidak ditemukan." }, 404);
    if (nota.payStatus === "batal") return json({ ok: true, nota });
    const now = new Date().toISOString();
    const history = Array.isArray(nota.history) ? [...nota.history] : [];
    history.push({ payStatus: "batal", dpAmount: nota.dpAmount || 0, at: now });
    const updated = { ...nota, payStatus: "batal", history, updatedAt: now };
    await kv.put(`nota:${id}`, JSON.stringify(updated));
    return json({ ok: true, nota: updated });
  }

  return json({ error: "Aksi nota tidak dikenal." }, 400);
}
