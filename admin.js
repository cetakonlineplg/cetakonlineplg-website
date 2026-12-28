// Dashboard admin katalog Cetak Online PLG.
// Login email+password (sesi cookie HttpOnly dari /api/login).
// Draft di localStorage; "Simpan & terbitkan" = PUT /api/catalog ke KV.
"use strict";

const DRAFT_KEY = "cop-catalog-draft-v1";
const PALETTE_BG = ["#eaf4ff", "#fdeef6", "#fff6d6", "#e9eefb", "#e7f4ec"];
const ART_OPTIONS = ["card","invite","idcard","stickerRound","stickerRect","stickerCut","label","banner","xbanner","rollbanner","flag","billboard","backdrop","calendar","calendarDesk","book","menu","envelope","letterhead","nota","folder","brochure","flyer","poster","voucher","box","paperbag","hangtag","sleeve","mug","shirt","tote","tumbler","keychain","doc","spiral","photo","certificate","stamp","stampWood","polaroid","canvas","doorframe","desk","tentcard","wobbler","pin","fan","clock"];

// Baseline "terbit": awalnya data statis, lalu diganti data live dari
// /api/catalog setelah login (bila KV sudah berisi katalog).
let published = JSON.parse(JSON.stringify(window.CATALOG_DATA || { categories: [], products: [] }));
let data = loadDraft() || JSON.parse(JSON.stringify(published));
// Visibilitas publik: bawaan 80 produk lama tersembunyi; pilihan Erik
// disimpan server (/api/visibility) sebagai overrides slug->bool.
let visibilityOverrides = {};
const defaultHiddenSlugs = new Set(window.DEFAULT_HIDDEN_SLUGS || []);
const shopeeCatalog = window.SHOPEE_CATALOG || { categories: [], products: [] };
// Editan produk Shopee (override per produk di server,
// /api/shopee-overrides): menang di atas data Shopee asli, tersimpan
// terpisah dari blob katalog sehingga tidak mentok 4 MB dan tidak
// tertimpa saat katalog diterbitkan / data Shopee diperbarui.
let shopeeOverrides = {};
// Data sosial Shopee per produk (terjual/bintang/ulasan/komentar
// pilihan, /api/shopee-social): diisi manual dari data asli Shopee,
// tersimpan terpisah per produk; kosong = tidak tampil di website.
let shopeeSocial = {};
function socialSummaryText() {
  const filled = Object.keys(shopeeSocial).length;
  const el = document.getElementById("social-summary");
  if (el) el.textContent = filled
    ? `${filled} dari 183 produk Shopee sudah ada data terjual/ulasannya.`
    : "Belum ada produk yang diisi data terjual/ulasannya.";
}
async function loadShopeeSocial() {
  try {
    const { res, body } = await apiJson("/api/shopee-social");
    if (res.ok && body && body.social && typeof body.social === "object") {
      shopeeSocial = body.social;
    }
  } catch { /* kosong = tidak tampil */ }
  socialSummaryText();
}
function socialCommentHTML(c = {}) {
  return `<div class="social-comment">
    <div class="grid2">
      <label>Nama pembeli (seperti di Shopee)<input data-sc="name" maxlength="60" value="${esc(c.name || "")}" placeholder="Mis. b***a"></label>
      <label>Bintang (1–5)<input data-sc="stars" type="number" min="1" max="5" step="1" inputmode="numeric" value="${esc(c.stars ?? "")}"></label>
      <label>Varian yang dibeli (opsional)<input data-sc="variant" maxlength="120" value="${esc(c.variant || "")}"></label>
      <label>Tanggal komentar (opsional)<input data-sc="date" maxlength="40" value="${esc(c.date || "")}" placeholder="Mis. 12 Des 2026"></label>
    </div>
    <label>Isi komentar<textarea data-sc="text" rows="2" maxlength="600" placeholder="Salin komentar asli pembeli dari Shopee">${esc(c.text || "")}</textarea></label>
    <div class="gallery-tools"><button class="btn btn-danger-ghost" type="button" data-sc-del>Hapus komentar ini</button></div>
  </div>`;
}
function fillSocialForm(prefix, slug) {
  const s = shopeeSocial[slug] || {};
  $(`${prefix}-sold`).value = s.sold ?? "";
  $(`${prefix}-rating`).value = s.rating ?? "";
  $(`${prefix}-reviews`).value = s.reviewCount ?? "";
  $(`${prefix}-updated`).value = s.updatedAt || "";
  $(`${prefix}-comments`).innerHTML = (s.comments || []).map(socialCommentHTML).join("");
}
function readSocialForm(prefix) {
  const num = (id) => {
    const v = $(id).value.trim();
    return v === "" ? null : Number(v.replace(",", "."));
  };
  const comments = [...$(`${prefix}-comments`).querySelectorAll(".social-comment")]
    .map((box) => {
      const get = (f) => box.querySelector(`[data-sc="${f}"]`).value.trim();
      return {
        name: get("name"), text: get("text"), variant: get("variant"),
        date: get("date"), stars: get("stars") === "" ? null : Number(get("stars")),
      };
    })
    .filter((c) => c.name || c.text);
  return {
    sold: num(`${prefix}-sold`), rating: num(`${prefix}-rating`),
    reviewCount: num(`${prefix}-reviews`),
    updatedAt: $(`${prefix}-updated`).value || "",
    comments,
  };
}
function validateSocialClient(social) {
  const bad = (label, v, max) => v !== null &&
    (!Number.isFinite(v) || v < 0 || v > max || Math.round(v) !== v)
    ? `${label} harus bilangan bulat 0 atau lebih, atau kosongkan.` : "";
  let err = bad("Jumlah terjual", social.sold, 100000000) ||
    bad("Jumlah ulasan", social.reviewCount, 100000000);
  if (!err && social.rating !== null &&
      (!Number.isFinite(social.rating) || social.rating < 0 || social.rating > 5)) {
    err = "Rating bintang harus 0–5, atau kosongkan.";
  }
  if (!err && social.comments.length > 5) err = "Komentar pilihan maksimal 5.";
  if (!err) {
    for (const c of social.comments) {
      if (!c.name || !c.text) { err = "Komentar pilihan wajib berisi nama pembeli dan isi komentar."; break; }
      if (c.stars !== null && (!Number.isFinite(c.stars) || c.stars < 1 || c.stars > 5)) {
        err = `Bintang komentar "${c.name}" harus 1–5, atau kosongkan.`; break;
      }
    }
  }
  return err;
}
async function saveShopeeSocial(slug, social) {
  const { res, body } = await apiJson("/api/shopee-social", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ slug, social }),
  });
  if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
  if (body.social) shopeeSocial[slug] = body.social;
  else delete shopeeSocial[slug];
  socialSummaryText();
  return body.social;
}
// Ekspor/impor CSV data sosial: kolom id_shopee,slug,nama,terjual,
// rating,jumlah_ulasan,tanggal_data. Diisi Erik dari data asli Shopee
// di Excel; impor menampilkan pratinjau dulu sebelum diterapkan.
function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  // Excel Indonesia sering menyimpan CSV dengan pemisah titik koma.
  const firstLine = src.split(/\r?\n/, 1)[0] || "";
  const delim = (firstLine.match(/;/g) || []).length >
    (firstLine.match(/,/g) || []).length ? ";" : ",";
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}
function socialMsg(text, kind = "") {
  const m = $("social-msg");
  if (m) { m.textContent = text; m.className = "msg " + kind; }
}
document.addEventListener("click", (e) => {
  if (e.target.id !== "btn-social-export") return;
  const lines = ["id_shopee,slug,nama,terjual,rating,jumlah_ulasan,tanggal_data"];
  for (const p of shopeeCatalog.products || []) {
    const eff = effectiveShopeeProduct(p);
    const s = shopeeSocial[p.slug] || {};
    lines.push([p.shopeeId || "", p.slug, eff.name, s.sold ?? "",
      s.rating ?? "", s.reviewCount ?? "", s.updatedAt || ""]
      .map(csvCell).join(","));
  }
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")],
    { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "terjual-ulasan-shopee.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  socialMsg("CSV terunduh: 183 produk Shopee. Isi kolom terjual, rating, jumlah_ulasan dari data asli Shopee (jangan ubah slug), simpan sebagai CSV, lalu impor kembali di sini.", "ok");
});
document.addEventListener("change", async (e) => {
  if (e.target.id !== "social-import-file") return;
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const table = parseCSV(await file.text());
    if (table.length < 2) throw new Error("File CSV kosong atau hanya berisi judul kolom.");
    const head = table[0].map((h) => h.trim().toLowerCase());
    const col = (name) => head.indexOf(name);
    const iSlug = col("slug"), iSold = col("terjual"), iRating = col("rating"),
      iReviews = col("jumlah_ulasan"), iDate = col("tanggal_data");
    if (iSlug < 0 || iSold < 0 || iRating < 0 || iReviews < 0) {
      throw new Error("Kolom CSV harus: id_shopee,slug,nama,terjual,rating,jumlah_ulasan,tanggal_data (pakai file hasil Ekspor CSV).");
    }
    const numOrNull = (v) => {
      const t = String(v ?? "").trim().replace(/\./g, "").replace(",", ".");
      return t === "" ? null : Number(t);
    };
    const rows = table.slice(1).map((r) => ({
      slug: String(r[iSlug] || "").trim(),
      sold: numOrNull(r[iSold]),
      rating: (() => {
        const t = String(r[iRating] || "").trim().replace(",", ".");
        return t === "" ? null : Number(t);
      })(),
      reviewCount: numOrNull(r[iReviews]),
      updatedAt: iDate >= 0 ? String(r[iDate] || "").trim() : "",
    })).filter((r) => r.slug);
    if (!rows.length) throw new Error("Tidak ada baris produk di file CSV.");
    socialMsg("Memeriksa file CSV…");
    const preview = await apiJson("/api/shopee-social", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ rows, apply: false }),
    });
    if (!preview.res.ok) {
      throw new Error(preview.body?.error || `Server menjawab ${preview.res.status}.`);
    }
    const pv = preview.body;
    const rejectedText = pv.rejected.length
      ? `\nDitolak ${pv.rejected.length} baris: ` +
        pv.rejected.slice(0, 10).map((r) => `${r.slug || "(tanpa slug)"} — ${r.error}`).join("; ") +
        (pv.rejected.length > 10 ? "; …" : "")
      : "";
    if (!pv.changed) {
      socialMsg(`Tidak ada perubahan: ${pv.unchanged} baris sama dengan data sekarang.${rejectedText}`,
        pv.rejected.length ? "error" : "ok");
      return;
    }
    if (!confirm(`Impor data terjual/ulasan Shopee?\n\n${pv.changed} produk akan berubah, ${pv.unchanged} baris tidak berubah.${rejectedText}\n\nKomentar pilihan per produk tidak tertimpa. Lanjutkan?`)) {
      socialMsg("Impor dibatalkan, tidak ada data yang diubah.");
      return;
    }
    const applied = await apiJson("/api/shopee-social", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ rows, apply: true }),
    });
    if (!applied.res.ok) {
      throw new Error(applied.body?.error || `Server menjawab ${applied.res.status}.`);
    }
    await loadShopeeSocial();
    socialMsg(`Impor selesai: ${applied.body.changed} produk diperbarui dan langsung tampil di website.${rejectedText}`, "ok");
  } catch (err) {
    socialMsg(`Impor gagal: ${err.message}`, "error");
  }
});
for (const prefix of ["sf-social", "f-social"]) {
  document.addEventListener("click", (e) => {
    if (e.target.id === `${prefix}-add-comment`) {
      const box = $(`${prefix}-comments`);
      if (box.querySelectorAll(".social-comment").length >= 5) {
        alert("Komentar pilihan maksimal 5 per produk.");
        return;
      }
      box.insertAdjacentHTML("beforeend", socialCommentHTML());
      box.lastElementChild?.querySelector('[data-sc="name"]')?.focus();
    }
    const del = e.target.closest?.("[data-sc-del]");
    if (del && del.closest(`#${prefix}-comments`)) del.closest(".social-comment").remove();
  });
}
function effectiveShopeeProduct(p) {
  const o = shopeeOverrides[p.slug];
  if (!o || typeof o !== "object") return p;
  const variants = Array.isArray(o.variants) && o.variants.length ? o.variants : p.variants;
  const images = Array.isArray(o.images) && o.images.length ? o.images : p.images;
  return {
    ...p,
    name: o.name || p.name,
    cat: o.cat || p.cat,
    descFull: typeof o.descFull === "string" ? o.descFull : p.descFull,
    desc: typeof o.descFull === "string" && o.descFull
      ? o.descFull.replace(/\s+/g, " ").slice(0, 160) : p.desc,
    varGroup: o.varGroup || p.varGroup,
    images, image: images[0] || "",
    variants,
    price: variants?.length ? Math.min(...variants.map((v) => v.price)) : p.price,
    stockTotal: variants?.length
      ? variants.reduce((n, v) => n + (Number(v.stock) || 0), 0) : p.stockTotal,
    minOrder: variants?.length
      ? Math.min(...variants.map((v) => Math.max(1, Number(v.min) || 1))) : p.minOrder,
    weightGram: variants?.[0]?.weightGram ?? p.weightGram,
    edited: true,
  };
}
let adminShown = 80;
function isVisibleProduct(p) {
  if (Object.prototype.hasOwnProperty.call(visibilityOverrides, p.slug)) {
    return visibilityOverrides[p.slug] === true;
  }
  if (defaultHiddenSlugs.has(p.slug)) return false;
  return p.active !== false;
}
function allAdminProducts() {
  const old = data.products.map((p, i) => ({ p, i, source: "lama" }));
  const shopee = (shopeeCatalog.products || []).map((p) => ({ p: effectiveShopeeProduct(p), i: -1, source: "shopee" }));
  return [...old, ...shopee];
}
function adminCatName(id) {
  return (data.categories.find((c) => c.id === id) ||
    (shopeeCatalog.categories || []).find((c) => c.id === id) || {}).name || id;
}
let editingIndex = -1; // -1 = produk baru
let editingImages = []; // galeri foto produk yang sedang diedit (maks 10)
const MAX_IMAGES = 10;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slugify = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const rupiah = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const catName = (id) => (data.categories.find((c) => c.id === id) || {}).name || id;

function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    return validate(d) ? d : null;
  } catch { return null; }
}
// Galeri foto: `images` (array) adalah sumber utama; `image` lama tetap
// didukung dan selalu disinkronkan ke foto pertama (sampul).
function normalizeImages(p) {
  let imgs = Array.isArray(p?.images)
    ? p.images.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim())
    : [];
  if (!imgs.length && typeof p?.image === "string" && p.image.trim()) imgs = [p.image.trim()];
  return imgs.slice(0, MAX_IMAGES);
}
const coverOf = (p) => normalizeImages(p)[0] || "";
// Pembayaran: bisa diubah admin; data lama tanpa `payment` memakai default.
const PAYMENT_DEFAULTS = {
  qrImage: "images/qris-dana.png", qrLabel: "DANA", bankName: "BCA",
  accountNumber: "8530375120", accountHolder: "TRI KURNIATY",
  note: "Setelah pembayaran, kirim bukti transfer/scan ke WhatsApp kami agar pesanan segera diproses. Produksi dimulai setelah pembayaran terkonfirmasi.",
};
const IMG_SRC_OK = /^(https?:\/\/|data:image\/|images\/[A-Za-z0-9._/-]+$)/;
function normalizePayment(pay) {
  const p = (pay && typeof pay === "object" && !Array.isArray(pay)) ? pay : {};
  const str = (v, d) => (typeof v === "string" && v.trim() ? v.trim() : d);
  const qr = typeof p.qrImage === "string" ? p.qrImage.trim() : "";
  return {
    qrImage: IMG_SRC_OK.test(qr) && !qr.includes("..") ? qr : PAYMENT_DEFAULTS.qrImage,
    qrLabel: str(p.qrLabel, PAYMENT_DEFAULTS.qrLabel),
    bankName: str(p.bankName, PAYMENT_DEFAULTS.bankName),
    accountNumber: String(p.accountNumber || "").replace(/[^0-9]/g, "") || PAYMENT_DEFAULTS.accountNumber,
    accountHolder: str(p.accountHolder, PAYMENT_DEFAULTS.accountHolder),
    note: str(p.note, PAYMENT_DEFAULTS.note),
  };
}

// Pengiriman: bisa diubah admin; data lama tanpa `shipping` memakai default.
const SHIPPING_DEFAULTS = {
  originCity: "Sematang Borang",
  originAddress: "Jl. Kencana IX No.22, Lebong Gajah, Kec. Sematang Borang, Kota Palembang, Sumatera Selatan 30961",
  openingHours: "Senin–Sabtu 09.00–17.00 · Minggu tutup",
  note: "Ongkir dihitung dari berat/volume paket setelah packing. Tarif yang dicek sendiri di situs ekspedisi hanya estimasi — ongkir final dikonfirmasi lewat WhatsApp sebelum pembayaran. Nomor resi dikirim lewat WhatsApp setelah paket diserahkan ke ekspedisi.",
  couriers: [
    { id: "jnt-reg", name: "J&T Express", type: "Reguler", desc: "Untuk paket kecil sampai sedang.", active: true, tariffUrl: "https://jet.co.id/rates", trackingUrl: "https://jet.co.id/track" },
    { id: "jnt-cargo", name: "J&T Cargo", type: "Cargo", desc: "Untuk paket besar/berat (minimum 10 kg), lebih hemat per kg.", active: true, tariffUrl: "https://www.jtcargo.id/", trackingUrl: "https://www.jtcargo.id/" },
    { id: "jne-reg", name: "JNE Reguler", type: "Reguler", desc: "Untuk paket kecil sampai sedang.", active: true, tariffUrl: "https://www.jne.co.id/id/tracking/tarif", trackingUrl: "https://www.jne.co.id/id/tracking/trace" },
    { id: "jne-jtr", name: "JNE Trucking (JTR)", type: "Cargo", desc: "Cargo untuk paket besar/berat, lebih hemat per kg.", active: true, tariffUrl: "https://www.jne.co.id/id/tracking/tarif", trackingUrl: "https://www.jne.co.id/id/tracking/trace" },
  ],
};
function normalizeShipping(ship) {
  const s = (ship && typeof ship === "object" && !Array.isArray(ship)) ? ship : {};
  const str = (v, d) => (typeof v === "string" && v.trim() ? v.trim() : d);
  const url = (v) => (typeof v === "string" && /^https?:\/\//.test(v.trim()) ? v.trim() : "");
  let couriers = Array.isArray(s.couriers) ? s.couriers.slice(0, 8)
    .filter((c) => c && typeof c === "object" && typeof c.name === "string" && c.name.trim())
    .map((c, i) => ({
      id: typeof c.id === "string" && /^[a-z0-9-]+$/.test(c.id) ? c.id : `ekspedisi-${i + 1}`,
      name: c.name.trim(),
      type: typeof c.type === "string" ? c.type.trim() : "",
      desc: typeof c.desc === "string" ? c.desc.trim() : "",
      active: c.active !== false,
      tariffUrl: url(c.tariffUrl),
      trackingUrl: url(c.trackingUrl),
    })) : [];
  if (!couriers.length) couriers = SHIPPING_DEFAULTS.couriers.map((c) => ({ ...c }));
  return {
    // Data lama "Palembang" = sebelum alamat toko diketahui; kecamatan asalnya Sematang Borang.
    originCity: str(s.originCity, SHIPPING_DEFAULTS.originCity) === "Palembang"
      ? SHIPPING_DEFAULTS.originCity : str(s.originCity, SHIPPING_DEFAULTS.originCity),
    originAddress: str(s.originAddress, SHIPPING_DEFAULTS.originAddress),
    openingHours: str(s.openingHours, SHIPPING_DEFAULTS.openingHours),
    note: str(s.note, SHIPPING_DEFAULTS.note),
    couriers,
  };
}
const CATEGORY_WEIGHT_GRAM = { "kartu-undangan": 200, "stiker-label": 100,
  "spanduk-bendera": 500, display: 1000, kalender: 300, buku: 300,
  stationery: 200, "materi-promosi": 200, packaging: 500, merchandise: 300,
  print: 200, sekolah: 300, hangtag: 100 };
function defaultWeightGram(p) {
  const w = Math.round(Number(p?.weightGram));
  return Number.isFinite(w) && w >= 1 && w <= 100000 ? w : (CATEGORY_WEIGHT_GRAM[p?.cat] || 500);
}
function validate(d) {
  if (!d || !Array.isArray(d.categories) || !Array.isArray(d.products)) return false;
  const catIds = new Set();
  for (const c of d.categories) {
    if (!c || !c.id || !c.name || catIds.has(c.id)) return false;
    catIds.add(c.id);
  }
  const slugs = new Set();
  for (const p of d.products) {
    if (!p || !p.name || !p.slug || slugs.has(p.slug) || !catIds.has(p.cat)) return false;
    if (p.price !== null && p.price !== undefined && !(Number.isFinite(Number(p.price)) && Number(p.price) >= 0)) return false;
    if (p.weightGram !== null && p.weightGram !== undefined && p.weightGram !== "" &&
        !(Number.isFinite(Number(p.weightGram)) && Number(p.weightGram) >= 1 && Number(p.weightGram) <= 100000)) return false;
    if (p.images !== undefined && (!Array.isArray(p.images) || p.images.length > MAX_IMAGES ||
        p.images.some((x) => typeof x !== "string" || (x && (!IMG_SRC_OK.test(x) || x.includes("..")))))) return false;
    if (p.image !== undefined && (typeof p.image !== "string" || (p.image && (!IMG_SRC_OK.test(p.image) || p.image.includes(".."))))) return false;
    slugs.add(p.slug);
  }
  if (d.payment !== undefined && d.payment !== null) {
    const pay = d.payment;
    if (!pay || typeof pay !== "object" || Array.isArray(pay)) return false;
    for (const [k, max] of [["qrLabel",60],["bankName",60],["accountNumber",40],["accountHolder",120],["note",600]]) {
      if (pay[k] !== undefined && (typeof pay[k] !== "string" || pay[k].length > max)) return false;
    }
    if (pay.qrImage !== undefined && (typeof pay.qrImage !== "string" ||
        (pay.qrImage && (!IMG_SRC_OK.test(pay.qrImage) || pay.qrImage.includes(".."))))) return false;
  }
  if (d.shipping !== undefined && d.shipping !== null) {
    const ship = d.shipping;
    if (!ship || typeof ship !== "object" || Array.isArray(ship)) return false;
    for (const [k, max] of [["originCity",80],["originAddress",300],["openingHours",120],["note",800]]) {
      if (ship[k] !== undefined && (typeof ship[k] !== "string" || ship[k].length > max)) return false;
    }
    if (ship.couriers !== undefined) {
      if (!Array.isArray(ship.couriers) || ship.couriers.length > 8) return false;
      const ids = new Set();
      for (const c of ship.couriers) {
        if (!c || typeof c !== "object" || Array.isArray(c)) return false;
        if (typeof c.id !== "string" || !/^[a-z0-9-]+$/.test(c.id) || ids.has(c.id)) return false;
        ids.add(c.id);
        for (const [k, max] of [["name",80],["type",40],["desc",300],["tariffUrl",500],["trackingUrl",500]]) {
          if (c[k] !== undefined && (typeof c[k] !== "string" || c[k].length > max)) return false;
        }
        if (!String(c.name || "").trim()) return false;
        for (const k of ["tariffUrl","trackingUrl"]) {
          if (c[k] && !/^https?:\/\//.test(c[k].trim())) return false;
        }
        if (c.active !== undefined && typeof c.active !== "boolean") return false;
      }
    }
  }
  return true;
}
function normalize(d) {
  return {
    payment: normalizePayment(d.payment),
    shipping: normalizeShipping(d.shipping),
    categories: d.categories.map((c) => ({ id: c.id, name: c.name, art: c.art || "card", palette: Number(c.palette) || 0 })),
    products: d.products.map((p) => {
      const images = normalizeImages(p);
      return {
        slug: p.slug, name: p.name, cat: p.cat, desc: p.desc || "", art: p.art || "card",
        label: p.label || p.name.toUpperCase(), palette: Number(p.palette) || 0,
        price: (p.price === null || p.price === undefined || p.price === "") ? null : Number(p.price),
        weightGram: defaultWeightGram(p),
        images, image: images[0] || "", active: p.active !== false,
      };
    }),
  };
}
function isDirty() { return JSON.stringify(normalize(data)) !== JSON.stringify(normalize(published)); }
function saveDraft() {
  data = normalize(data);
  localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
  renderStatus();
}
function renderStatus() {
  const mb = JSON.stringify(normalize(data)).length / 1024 / 1024;
  const sizeNote = mb > 3
    ? ` Peringatan: ukuran katalog ±${mb.toFixed(1)} MB, mendekati batas terbit 4 MB — kurangi foto upload.`
    : mb > 0.5 ? ` Ukuran katalog ±${mb.toFixed(1)} MB dari batas 4 MB.` : "";
  $("draft-status").textContent = (isDirty()
    ? "Ada perubahan draft yang belum terbit. Cek pratinjau, lalu Simpan & terbitkan."
    : "Draft sama dengan katalog yang terbit di website. Belum ada perubahan.") + sizeNote;
}
function setMsg(text, kind = "") { const m = $("msg"); m.textContent = text; m.className = "msg " + kind; }

// ---------- daftar produk ----------
function renderFilter() {
  const cur = $("filter-cat").value || "semua";
  const cats = [...data.categories, ...(shopeeCatalog.categories || [])];
  $("filter-cat").innerHTML = `<option value="semua">Semua kategori</option>` +
    cats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
  $("filter-cat").value = [...$("filter-cat").options].some((o) => o.value === cur) ? cur : "semua";
}
function renderVisibilitySummary() {
  const el = $("visibility-summary");
  if (!el) return;
  const all = allAdminProducts();
  const shown = all.filter(({ p }) => isVisibleProduct(p)).length;
  const oldShown = all.filter(({ p, source }) => source === "lama" && isVisibleProduct(p)).length;
  const shopeeShown = all.filter(({ p, source }) => source === "shopee" && isVisibleProduct(p)).length;
  el.textContent = `Sekarang tampil di website: ${shown} produk (${shopeeShown} Shopee, ${oldShown} lama). Sembunyi: ${all.length - shown}.`;
}
function renderList() {
  renderFilter();
  renderVisibilitySummary();
  const q = $("search").value.trim().toLowerCase();
  const cat = $("filter-cat").value;
  const src = $("filter-source")?.value || "semua";
  const rows = allAdminProducts().filter(({ p, source }) => {
    const visible = isVisibleProduct(p);
    if (cat !== "semua" && p.cat !== cat) return false;
    if (src === "lama" && source !== "lama") return false;
    if (src === "shopee" && source !== "shopee") return false;
    if (src === "tampil" && !visible) return false;
    if (src === "sembunyi" && visible) return false;
    return !q || `${p.name} ${adminCatName(p.cat)} ${p.desc || ""}`.toLowerCase().includes(q);
  });
  const all = allAdminProducts();
  $("count").textContent = `(${rows.length} dari ${all.length})`;
  $("empty").hidden = rows.length > 0;
  const page = rows.slice(0, adminShown);
  const more = $("btn-products-more");
  if (more) {
    more.hidden = rows.length <= adminShown;
    more.textContent = `Muat lagi (${page.length} dari ${rows.length} produk)`;
  }
  const head = rows.length ? `<li class="product-head" aria-hidden="true"><span></span><span>Produk</span><span class="ph-price">Harga mulai</span><span class="ph-status">Status</span><span class="ph-actions">Aksi</span></li>` : "";
  $("product-list").innerHTML = head + page.map(({ p, i, source }) => {
    const photos = normalizeImages(p).length;
    const visible = isVisibleProduct(p);
    const price = p.price === null || p.price === undefined ? null : Number(p.price);
    const thumb = coverOf(p);
    const thumbSrc = source === "shopee" && /^https:\/\/cf\.shopee\.co\.id\//.test(thumb) ? thumb + "_tn" : thumb;
    return `
    <li class="product-row ${visible ? "" : "inactive"}">
      <span class="thumb" style="background:${PALETTE_BG[(p.palette || 0) % 5]}">${thumb ? `<img src="${esc(thumbSrc)}" alt="" loading="lazy">` : esc(p.label || p.name)}</span>
      <span class="row-main"><strong title="${esc(p.name)}">${esc(p.name)}</strong>
        <small><span class="source-badge source-${source}">${source === "shopee" ? "Shopee" : "Lama"}</span>${p.edited ? '<span class="edited-badge">Sudah diedit</span>' : ""}<span class="row-cat">${esc(adminCatName(p.cat))}</span><span class="row-sep">·</span><span class="row-slug">/produk/${esc(p.slug)}</span>${photos ? `<span class="row-sep">·</span><span>${photos} foto</span>` : ""}${source === "shopee" && p.variants ? `<span class="row-sep">·</span><span>${p.variants.length} varian</span>` : ""}</small></span>
      <span class="row-price${price === null ? " is-ask" : ""}">${price === null ? "Tanya harga" : rupiah(price)}</span>
      <span class="row-status"><span class="status-pill ${visible ? "is-on" : "is-off"}">${visible ? "Tampil" : "Sembunyi"}</span></span>
      <span class="row-actions">
        <button class="btn ${visible ? "btn-hide" : "btn-show"}" data-visibility="${esc(p.slug)}" data-visible="${visible ? "0" : "1"}" aria-label="${visible ? "Jangan tampilkan" : "Tampilkan"} ${esc(p.name)} di website">${visible ? "Jangan tampilkan" : "Tampilkan"}</button>
        ${source === "lama" ? `
        <button class="btn icon-btn" data-move="-1" data-i="${i}" title="Geser naik" aria-label="Geser naik ${esc(p.name)}">↑</button>
        <button class="btn icon-btn" data-move="1" data-i="${i}" title="Geser turun" aria-label="Geser turun ${esc(p.name)}">↓</button>
        <button class="btn btn-edit" data-edit="${i}">Edit</button>
        <button class="btn btn-danger-ghost btn-del" data-del="${i}">Hapus</button>` : `
        <button class="btn btn-edit" data-edit-shopee="${esc(p.slug)}">Edit</button>`}
      </span>
    </li>`;
  }).join("");
}
async function saveVisibility(changes, successText) {
  const prev = { ...visibilityOverrides };
  visibilityOverrides = { ...visibilityOverrides, ...changes };
  renderList(); renderStats();
  const msg = $("visibility-msg");
  try {
    const { res, body } = await apiJson("/api/visibility", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ changes }),
    });
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}. Coba lagi sebentar.`);
    if (body && body.overrides) visibilityOverrides = body.overrides;
    renderList(); renderStats();
    if (msg) { msg.textContent = successText; msg.className = "msg ok"; }
  } catch (err) {
    visibilityOverrides = prev;
    renderList(); renderStats();
    if (msg) { msg.textContent = `Gagal menyimpan tampil/sembunyi: ${err.message}`; msg.className = "msg error"; }
  }
}
async function loadVisibilityFromApi() {
  try {
    const { res, body } = await apiJson("/api/visibility");
    if (res.ok && body && body.overrides && typeof body.overrides === "object") {
      visibilityOverrides = body.overrides;
      renderList(); renderStats(); renderNotaCatalogResults();
    }
  } catch { /* bawaan tetap berlaku */ }
}
function renderCats() {
  $("cat-list").innerHTML = data.categories.map((c, i) => {
    const n = data.products.filter((p) => p.cat === c.id).length;
    return `<li class="cat-row">
      <input value="${esc(c.name)}" data-cat-name="${i}" aria-label="Nama kategori ${esc(c.name)}">
      <small>${n} produk</small>
      <button class="btn icon-btn" data-cat-move="-1" data-i="${i}" aria-label="Geser kategori naik">↑</button>
      <button class="btn icon-btn" data-cat-move="1" data-i="${i}" aria-label="Geser kategori turun">↓</button>
      <button class="btn btn-danger-ghost" data-cat-del="${i}">Hapus</button>
    </li>`;
  }).join("");
}
function renderAll() { renderList(); renderCats(); renderStatus(); renderStats(); if (!paymentFormDirty) renderPaymentForm(); if (!shippingFormDirty) renderShippingForm(); }

// ---------- form produk ----------
function fillFormCats() {
  $("f-cat").innerHTML = data.categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
}
// ---------- galeri foto produk ----------
const estKB = (src) => src.startsWith("data:") ? Math.round(src.length * 0.75 / 1024) : 0;
function galleryInfoText() {
  if (!editingImages.length) return "Belum ada foto — produk memakai ilustrasi bawaan. Upload beberapa foto sekaligus atau tambahkan URL.";
  const kb = editingImages.reduce((n, src) => n + estKB(src), 0);
  let text = `${editingImages.length} dari maks ${MAX_IMAGES} foto. Foto pertama adalah sampul (tampil di katalog).`;
  if (kb) text += ` Perkiraan ukuran foto upload: ±${kb} KB.`;
  if (kb > 800) text += " Peringatan: total foto produk ini besar; seluruh katalog maksimal ±4 MB saat diterbitkan, jadi kurangi foto atau pakai foto yang lebih sederhana bila perlu.";
  return text;
}
function renderGallery() {
  $("img-gallery").innerHTML = editingImages.map((src, i) => `
    <figure class="gallery-item">
      <img src="${esc(src)}" alt="Foto produk ${i + 1}">
      ${i === 0 ? '<figcaption class="cover-badge">Sampul</figcaption>' : ""}
      <div class="gallery-actions">
        <button class="btn icon-btn" type="button" data-img-move="-1" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Geser foto ${i + 1} ke kiri">←</button>
        <button class="btn icon-btn" type="button" data-img-move="1" data-i="${i}" ${i === editingImages.length - 1 ? "disabled" : ""} aria-label="Geser foto ${i + 1} ke kanan">→</button>
        ${i > 0 ? `<button class="btn" type="button" data-img-cover="${i}">Jadikan sampul</button>` : ""}
        <button class="btn btn-danger-ghost" type="button" data-img-del="${i}">Hapus</button>
      </div>
    </figure>`).join("");
  $("img-info").textContent = galleryInfoText();
  $("btn-clear-image").hidden = !editingImages.length;
}
function addImages(list) {
  // Mengembalikan jumlah yang benar-benar ditambahkan.
  let added = 0;
  for (const src of list) {
    if (editingImages.length >= MAX_IMAGES) break;
    if (src && !editingImages.includes(src)) { editingImages.push(src); added++; }
  }
  renderGallery();
  return added;
}
function galleryFullMsg() {
  $("edit-msg").textContent = `Maksimal ${MAX_IMAGES} foto per produk. Hapus foto lama dulu bila ingin menambah lagi.`;
  $("edit-msg").className = "msg error";
}
function openEdit(index) {
  editingIndex = index;
  fillFormCats();
  const p = index >= 0 ? data.products[index] : null;
  $("edit-title").textContent = p ? "Edit produk" : "Tambah produk";
  $("f-name").value = p?.name || "";
  $("f-slug").value = p?.slug || "";
  $("f-slug").dataset.touched = p ? "1" : "";
  $("f-cat").value = p?.cat || data.categories[0]?.id || "";
  $("f-price").value = p && p.price !== null ? p.price : "";
  $("f-weight").value = p ? defaultWeightGram(p) : "";
  $("f-desc").value = p?.desc || "";
  $("f-label").value = p?.label || "";
  $("f-art").value = p?.art || "card";
  $("f-palette").value = String(p?.palette ?? 0);
  $("f-image-url").value = "";
  $("f-image-file").value = "";
  $("f-active").checked = p ? p.active : true;
  $("edit-msg").textContent = "";
  editingImages = p ? [...(p.images?.length ? p.images : (p.image ? [p.image] : []))] : [];
  fillSocialForm("f-social", p?.slug || "");
  renderGallery();
  $("edit-overlay").hidden = false;
  $("f-name").focus();
}
function closeEdit() { $("edit-overlay").hidden = true; }

$("f-art").innerHTML = ART_OPTIONS.map((a) => `<option value="${a}">${a}</option>`).join("");
$("f-name").addEventListener("input", () => {
  if (!$("f-slug").dataset.touched) $("f-slug").value = slugify($("f-name").value);
  if (!$("f-label").value) $("f-label").placeholder = $("f-name").value.toUpperCase();
});
$("f-slug").addEventListener("input", () => { $("f-slug").dataset.touched = "1"; });
function addImageUrl() {
  const url = $("f-image-url").value.trim();
  if (!url) return true;
  if (!/^https?:\/\//.test(url)) {
    $("edit-msg").textContent = "URL gambar harus diawali http:// atau https://.";
    $("edit-msg").className = "msg error";
    return false;
  }
  if (editingImages.length >= MAX_IMAGES) { galleryFullMsg(); return false; }
  addImages([url]);
  $("f-image-url").value = "";
  $("edit-msg").textContent = "Foto dari URL ditambahkan ke galeri.";
  $("edit-msg").className = "msg ok";
  return true;
}
$("btn-add-image-url").addEventListener("click", addImageUrl);
$("btn-clear-image").addEventListener("click", () => {
  if (!editingImages.length) return;
  if (!confirm(`Hapus semua ${editingImages.length} foto produk ini dari draft?`)) return;
  editingImages = []; $("f-image-url").value = ""; $("f-image-file").value = "";
  renderGallery();
});
$("img-gallery").addEventListener("click", (e) => {
  const del = e.target.closest("[data-img-del]");
  const move = e.target.closest("[data-img-move]");
  const cover = e.target.closest("[data-img-cover]");
  if (del) { editingImages.splice(Number(del.dataset.imgDel), 1); renderGallery(); }
  if (move) {
    const i = Number(move.dataset.i), j = i + Number(move.dataset.imgMove);
    if (j < 0 || j >= editingImages.length) return;
    [editingImages[i], editingImages[j]] = [editingImages[j], editingImages[i]];
    renderGallery();
  }
  if (cover) {
    const [img] = editingImages.splice(Number(cover.dataset.imgCover), 1);
    editingImages.unshift(img);
    renderGallery();
  }
});

// Perkecil + kompres satu file foto menjadi data URL (maks 900px, WebP/JPEG).
function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      let out = canvas.toDataURL("image/webp", 0.8);
      if (!out.startsWith("data:image/webp")) out = canvas.toDataURL("image/jpeg", 0.8);
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(file.name)); };
    img.src = url;
  });
}
$("f-image-file").addEventListener("change", async () => {
  const files = [...$("f-image-file").files];
  $("f-image-file").value = "";
  if (!files.length) return;
  const room = MAX_IMAGES - editingImages.length;
  if (room <= 0) { galleryFullMsg(); return; }
  const chosen = files.slice(0, room);
  $("edit-msg").textContent = `Memproses ${chosen.length} foto…`;
  $("edit-msg").className = "msg";
  let added = 0, failed = 0;
  for (const file of chosen) {
    try { added += addImages([await compressPhoto(file)]); }
    catch { failed++; }
  }
  const notes = [];
  if (added) notes.push(`${added} foto ditambahkan ke galeri (otomatis diperkecil agar website ringan).`);
  if (files.length > room) notes.push(`Hanya ${room} foto pertama yang diambil karena maksimal ${MAX_IMAGES} foto per produk.`);
  if (failed) notes.push(`${failed} file tidak bisa dibaca sebagai gambar.`);
  $("edit-msg").textContent = notes.join(" ");
  $("edit-msg").className = "msg " + (failed && !added ? "error" : "ok");
});

$("edit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const slug = slugify($("f-slug").value);
  const dup = data.products.some((p, i) => p.slug === slug && i !== editingIndex);
  if (!slug || dup) {
    $("edit-msg").textContent = dup ? `Slug "${slug}" sudah dipakai produk lain. Ganti sedikit.` : "Slug tidak boleh kosong.";
    $("edit-msg").className = "msg error";
    return;
  }
  if ($("f-image-url").value.trim() && !addImageUrl()) return; // URL belum ditambah ikut tersimpan
  const priceRaw = $("f-price").value.trim();
  const weightRaw = $("f-weight").value.trim();
  if (weightRaw && !(Number(weightRaw) >= 1 && Number(weightRaw) <= 100000)) {
    $("edit-msg").textContent = "Berat harus antara 1–100000 gram.";
    $("edit-msg").className = "msg error";
    return;
  }
  const product = {
    slug, name: $("f-name").value.trim(), cat: $("f-cat").value,
    desc: $("f-desc").value.trim(), art: $("f-art").value,
    label: $("f-label").value.trim() || $("f-name").value.trim().toUpperCase(),
    palette: Number($("f-palette").value),
    price: priceRaw === "" ? null : Number(priceRaw),
    weightGram: weightRaw === "" ? defaultWeightGram({ cat: $("f-cat").value }) : Math.round(Number(weightRaw)),
    images: [...editingImages], image: editingImages[0] || "", active: $("f-active").checked,
  };
  const social = readSocialForm("f-social");
  const socialErr = validateSocialClient(social);
  if (socialErr) {
    $("edit-msg").textContent = socialErr;
    $("edit-msg").className = "msg error";
    return;
  }
  const isNewProduct = editingIndex < 0;
  if (editingIndex >= 0) data.products[editingIndex] = product; else data.products.push(product);
  saveDraft(); renderAll();
  // Data sosial tersimpan langsung ke server (bukan draft katalog);
  // produk baru belum dikenal server, jadi diisi setelah terbit.
  if (!isNewProduct) {
    try {
      await saveShopeeSocial(product.slug, social);
    } catch (err) {
      $("edit-msg").textContent = `Draft tersimpan, tetapi data terjual/ulasan gagal disimpan: ${err.message}`;
      $("edit-msg").className = "msg error";
      return;
    }
  }
  closeEdit();
  setMsg(isNewProduct
    ? `Draft tersimpan: ${product.name}. Data terjual/ulasan bisa diisi setelah produk diterbitkan.`
    : `Draft tersimpan: ${product.name}. Data terjual/ulasan langsung berlaku di website.`, "ok");
});

// ---------- edit produk Shopee (override per produk) ----------
let shopeeEditingSlug = "";
let shopeeEditingImages = [];
async function loadShopeeOverrides() {
  try {
    const { res, body } = await apiJson("/api/shopee-overrides");
    if (res.ok && body && body.overrides && typeof body.overrides === "object") {
      shopeeOverrides = body.overrides;
      renderList(); renderNotaCatalogResults();
    }
  } catch { /* data asli tetap tampil */ }
}
function renderShopeeGallery() {
  $("sf-img-gallery").innerHTML = shopeeEditingImages.map((src, i) => `
    <figure class="gallery-item">
      <img src="${esc(/^https:\/\/cf\.shopee\.co\.id\//.test(src) ? src + "_tn" : src)}" alt="Foto produk ${i + 1}">
      ${i === 0 ? '<figcaption class="cover-badge">Sampul</figcaption>' : ""}
      <div class="gallery-actions">
        <button class="btn icon-btn" type="button" data-sf-img-move="-1" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Geser foto ${i + 1} ke kiri">←</button>
        <button class="btn icon-btn" type="button" data-sf-img-move="1" data-i="${i}" ${i === shopeeEditingImages.length - 1 ? "disabled" : ""} aria-label="Geser foto ${i + 1} ke kanan">→</button>
        ${i > 0 ? `<button class="btn" type="button" data-sf-img-cover="${i}">Jadikan sampul</button>` : ""}
        <button class="btn btn-danger-ghost" type="button" data-sf-img-del="${i}">Hapus</button>
      </div>
    </figure>`).join("");
  const kb = shopeeEditingImages.reduce((n, src) => n + estKB(src), 0);
  $("sf-img-info").textContent = shopeeEditingImages.length
    ? `${shopeeEditingImages.length} dari maks ${MAX_IMAGES} foto. Foto pertama adalah sampul.${kb ? ` Perkiraan ukuran foto upload: ±${kb} KB.` : ""}`
    : "Belum ada foto — produk Shopee wajib minimal 1 foto.";
}
function addShopeeImages(list) {
  let added = 0;
  for (const src of list) {
    if (shopeeEditingImages.length >= MAX_IMAGES) break;
    if (src && !shopeeEditingImages.includes(src)) { shopeeEditingImages.push(src); added++; }
  }
  renderShopeeGallery();
  return added;
}
function variantRowHTML(v) {
  return `<tr class="sf-variant-row">
    <td><input data-vf="name" value="${esc(v.name)}" maxlength="120" aria-label="Nama varian"></td>
    <td><input data-vf="price" type="number" min="1" step="1" inputmode="numeric" value="${esc(v.price)}" aria-label="Harga varian"></td>
    <td><input data-vf="stock" type="number" min="0" step="1" inputmode="numeric" value="${esc(v.stock)}" aria-label="Stok varian"></td>
    <td><input data-vf="min" type="number" min="1" step="1" inputmode="numeric" value="${esc(Math.max(1, Math.floor(Number(v.min) || 1)))}" aria-label="Minimal pembelian varian"></td>
    <td><input data-vf="weightGram" type="number" min="1" max="100000" step="1" inputmode="numeric" value="${esc(v.weightGram || 100)}" aria-label="Berat varian gram"></td>
    <td><button class="btn btn-danger-ghost icon-btn" type="button" data-sf-variant-del aria-label="Hapus varian ${esc(v.name)}">✕</button></td>
  </tr>`;
}
function updateVariantCount() {
  $("sf-variant-count").textContent = $("sf-variant-rows").querySelectorAll(".sf-variant-row").length;
}
function openShopeeEdit(slug) {
  const base = (shopeeCatalog.products || []).find((p) => p.slug === slug);
  if (!base) return;
  const p = effectiveShopeeProduct(base);
  shopeeEditingSlug = slug;
  $("shopee-edit-title").textContent = `Edit produk Shopee${p.edited ? " (sudah diedit)" : ""}`;
  $("sf-name").value = p.name || "";
  $("sf-cat").innerHTML = (shopeeCatalog.categories || [])
    .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
  $("sf-cat").value = p.cat;
  $("sf-desc").value = p.descFull || p.desc || "";
  $("sf-vargroup").value = p.varGroup || "Varian";
  $("sf-image-url").value = "";
  $("sf-image-file").value = "";
  $("sf-variant-search").value = "";
  $("sf-msg").textContent = "";
  shopeeEditingImages = [...normalizeImages(p)];
  renderShopeeGallery();
  fillSocialForm("sf-social", slug);
  $("sf-variant-rows").innerHTML = (p.variants || []).map(variantRowHTML).join("");
  updateVariantCount();
  $("sf-btn-reset").hidden = !p.edited;
  $("shopee-edit-overlay").hidden = false;
  $("sf-name").focus();
}
function closeShopeeEdit() { $("shopee-edit-overlay").hidden = true; }
function sfMsg(text, kind = "") {
  const m = $("sf-msg"); m.textContent = text; m.className = "msg " + kind;
}
document.querySelectorAll("[data-shopee-close]").forEach((el) =>
  el.addEventListener("click", closeShopeeEdit));
$("sf-variant-search").addEventListener("input", () => {
  const q = $("sf-variant-search").value.trim().toLowerCase();
  $("sf-variant-rows").querySelectorAll(".sf-variant-row").forEach((row) => {
    const name = row.querySelector('[data-vf="name"]').value.toLowerCase();
    row.hidden = Boolean(q) && !name.includes(q);
  });
});
$("sf-btn-add-variant").addEventListener("click", () => {
  const rows = $("sf-variant-rows");
  if (rows.querySelectorAll(".sf-variant-row").length >= 200) {
    sfMsg("Maksimal 200 varian per produk.", "error"); return;
  }
  rows.insertAdjacentHTML("beforeend",
    variantRowHTML({ name: "", price: "", stock: 0, min: 1, weightGram: 100 }));
  updateVariantCount();
  rows.lastElementChild?.querySelector('[data-vf="name"]')?.focus();
});
$("sf-variant-rows").addEventListener("click", (e) => {
  const del = e.target.closest("[data-sf-variant-del]");
  if (!del) return;
  if ($("sf-variant-rows").querySelectorAll(".sf-variant-row").length <= 1) {
    sfMsg("Produk wajib punya minimal 1 varian.", "error"); return;
  }
  del.closest(".sf-variant-row").remove();
  updateVariantCount();
});
$("sf-img-gallery").addEventListener("click", (e) => {
  const del = e.target.closest("[data-sf-img-del]");
  const move = e.target.closest("[data-sf-img-move]");
  const cover = e.target.closest("[data-sf-img-cover]");
  if (del) {
    if (shopeeEditingImages.length <= 1) {
      sfMsg("Foto produk minimal 1 foto. Tambah foto lain dulu sebelum menghapus.", "error");
      return;
    }
    shopeeEditingImages.splice(Number(del.dataset.sfImgDel), 1); renderShopeeGallery();
  }
  if (move) {
    const i = Number(move.dataset.i), j = i + Number(move.dataset.sfImgMove);
    if (j < 0 || j >= shopeeEditingImages.length) return;
    [shopeeEditingImages[i], shopeeEditingImages[j]] =
      [shopeeEditingImages[j], shopeeEditingImages[i]];
    renderShopeeGallery();
  }
  if (cover) {
    const [img] = shopeeEditingImages.splice(Number(cover.dataset.sfImgCover), 1);
    shopeeEditingImages.unshift(img);
    renderShopeeGallery();
  }
});
function addShopeeImageUrl() {
  const url = $("sf-image-url").value.trim();
  if (!url) return true;
  if (!/^https?:\/\//.test(url)) {
    sfMsg("URL gambar harus diawali http:// atau https://.", "error");
    return false;
  }
  if (shopeeEditingImages.length >= MAX_IMAGES) {
    sfMsg(`Maksimal ${MAX_IMAGES} foto per produk. Hapus foto lama dulu.`, "error");
    return false;
  }
  addShopeeImages([url]);
  $("sf-image-url").value = "";
  sfMsg("Foto dari URL ditambahkan ke galeri.", "ok");
  return true;
}
$("sf-btn-add-image-url").addEventListener("click", addShopeeImageUrl);
$("sf-image-file").addEventListener("change", async () => {
  const files = [...$("sf-image-file").files];
  $("sf-image-file").value = "";
  if (!files.length) return;
  const room = MAX_IMAGES - shopeeEditingImages.length;
  if (room <= 0) { sfMsg(`Maksimal ${MAX_IMAGES} foto per produk. Hapus foto lama dulu.`, "error"); return; }
  const chosen = files.slice(0, room);
  sfMsg(`Memproses ${chosen.length} foto…`);
  let added = 0, failed = 0;
  for (const file of chosen) {
    try { added += addShopeeImages([await compressPhoto(file)]); }
    catch { failed++; }
  }
  const notes = [];
  if (added) notes.push(`${added} foto ditambahkan (otomatis diperkecil agar website ringan).`);
  if (files.length > room) notes.push(`Hanya ${room} foto pertama yang diambil karena maksimal ${MAX_IMAGES} foto.`);
  if (failed) notes.push(`${failed} file tidak bisa dibaca sebagai gambar.`);
  sfMsg(notes.join(" "), failed && !added ? "error" : "ok");
});
$("shopee-edit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if ($("sf-image-url").value.trim() && !addShopeeImageUrl()) return;
  const variants = [];
  const seen = new Set();
  for (const row of $("sf-variant-rows").querySelectorAll(".sf-variant-row")) {
    const get = (f) => row.querySelector(`[data-vf="${f}"]`).value.trim();
    const v = {
      name: get("name"), price: Number(get("price")), stock: Number(get("stock")),
      min: Number(get("min")), weightGram: Number(get("weightGram")),
    };
    if (!v.name) { sfMsg("Ada nama varian yang kosong. Isi atau hapus variannya.", "error"); return; }
    if (seen.has(v.name.toLowerCase())) { sfMsg(`Nama varian "${v.name}" ganda.`, "error"); return; }
    seen.add(v.name.toLowerCase());
    if (!(v.price > 0)) { sfMsg(`Harga varian "${v.name}" harus lebih dari Rp0.`, "error"); return; }
    if (!(v.stock >= 0)) { sfMsg(`Stok varian "${v.name}" harus 0 atau lebih.`, "error"); return; }
    if (!(v.min >= 1)) { sfMsg(`Minimal pembelian varian "${v.name}" harus minimal 1.`, "error"); return; }
    if (!(v.weightGram >= 1 && v.weightGram <= 100000)) {
      sfMsg(`Berat varian "${v.name}" harus 1–100000 gram.`, "error"); return;
    }
    variants.push(v);
  }
  if (!variants.length) { sfMsg("Produk wajib punya minimal 1 varian.", "error"); return; }
  if (!shopeeEditingImages.length) { sfMsg("Foto produk minimal 1 foto.", "error"); return; }
  const override = {
    name: $("sf-name").value.trim(),
    cat: $("sf-cat").value,
    descFull: $("sf-desc").value.trim(),
    varGroup: $("sf-vargroup").value.trim() || "Varian",
    images: [...shopeeEditingImages],
    variants,
  };
  if (override.name.length < 3) { sfMsg("Nama produk minimal 3 karakter.", "error"); return; }
  const social = readSocialForm("sf-social");
  const socialErr = validateSocialClient(social);
  if (socialErr) { sfMsg(socialErr, "error"); return; }
  $("sf-btn-save").disabled = true;
  sfMsg("Menyimpan editan ke server…");
  try {
    const { res, body } = await apiJson("/api/shopee-overrides", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ slug: shopeeEditingSlug, override }),
    });
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}. Coba lagi sebentar.`);
    shopeeOverrides[shopeeEditingSlug] = body.override || override;
    await saveShopeeSocial(shopeeEditingSlug, social);
    renderList();
    closeShopeeEdit();
    setMsg(`Editan "${override.name}" tersimpan dan langsung berlaku di website.`, "ok");
  } catch (err) {
    sfMsg(`Gagal menyimpan editan: ${err.message}`, "error");
  } finally {
    $("sf-btn-save").disabled = false;
  }
});
$("sf-btn-reset").addEventListener("click", async () => {
  const base = (shopeeCatalog.products || []).find((p) => p.slug === shopeeEditingSlug);
  if (!confirm(`Kembalikan "${base?.name || shopeeEditingSlug}" ke data Shopee asli? Semua editan produk ini dihapus.`)) return;
  $("sf-btn-reset").disabled = true;
  try {
    const { res, body } = await apiJson(
      `/api/shopee-overrides?slug=${encodeURIComponent(shopeeEditingSlug)}`,
      { method: "DELETE" });
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}. Coba lagi sebentar.`);
    delete shopeeOverrides[shopeeEditingSlug];
    renderList();
    closeShopeeEdit();
    setMsg(`"${base?.name || shopeeEditingSlug}" kembali ke data Shopee asli.`, "ok");
  } catch (err) {
    sfMsg(`Gagal mengembalikan ke data asli: ${err.message}`, "error");
  } finally {
    $("sf-btn-reset").disabled = false;
  }
});

// ---------- aksi daftar & kategori ----------
$("product-list").addEventListener("click", (e) => {
  const vis = e.target.closest("[data-visibility]");
  if (vis) {
    const slug = vis.dataset.visibility;
    const visible = vis.dataset.visible === "1";
    const found = allAdminProducts().find(({ p }) => p.slug === slug);
    saveVisibility({ [slug]: visible },
      visible ? `"${found?.p.name || slug}" sekarang TAMPIL di website.`
              : `"${found?.p.name || slug}" sekarang TIDAK ditampilkan di website. Datanya tidak dihapus.`);
    return;
  }
  const editShopee = e.target.closest("[data-edit-shopee]");
  if (editShopee) { openShopeeEdit(editShopee.dataset.editShopee); return; }
  const edit = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]"), move = e.target.closest("[data-move]");
  if (edit) openEdit(Number(edit.dataset.edit));
  if (del) {
    const i = Number(del.dataset.del);
    if (confirm(`Hapus produk "${data.products[i].name}" dari draft?`)) {
      data.products.splice(i, 1); saveDraft(); renderAll(); setMsg("Produk dihapus dari draft.", "ok");
    }
  }
  if (move) {
    const i = Number(move.dataset.i), j = i + Number(move.dataset.move);
    if (j < 0 || j >= data.products.length) return;
    [data.products[i], data.products[j]] = [data.products[j], data.products[i]];
    saveDraft(); renderAll();
  }
});
$("cat-list").addEventListener("click", (e) => {
  const move = e.target.closest("[data-cat-move]"), del = e.target.closest("[data-cat-del]");
  if (move) {
    const i = Number(move.dataset.i), j = i + Number(move.dataset.catMove);
    if (j < 0 || j >= data.categories.length) return;
    [data.categories[i], data.categories[j]] = [data.categories[j], data.categories[i]];
    saveDraft(); renderAll();
  }
  if (del) {
    const i = Number(del.dataset.catDel), c = data.categories[i];
    const n = data.products.filter((p) => p.cat === c.id).length;
    if (n > 0) {
      const others = data.categories.filter((x) => x.id !== c.id);
      if (!others.length) { setMsg("Kategori terakhir tidak bisa dihapus.", "error"); return; }
      const target = prompt(`Kategori "${c.name}" berisi ${n} produk. Ketik nama kategori tujuan untuk memindahkan produknya:\n` +
        others.map((x) => `- ${x.name}`).join("\n"));
      const dest = others.find((x) => x.name.toLowerCase() === String(target || "").trim().toLowerCase());
      if (!dest) { setMsg("Penghapusan dibatalkan: kategori tujuan tidak ditemukan.", "error"); return; }
      data.products.forEach((p) => { if (p.cat === c.id) p.cat = dest.id; });
    } else if (!confirm(`Hapus kategori "${c.name}"?`)) return;
    data.categories.splice(i, 1); saveDraft(); renderAll(); setMsg("Kategori dihapus dari draft.", "ok");
  }
});
$("cat-list").addEventListener("change", (e) => {
  const input = e.target.closest("[data-cat-name]");
  if (!input) return;
  const name = input.value.trim();
  if (name) { data.categories[Number(input.dataset.catName)].name = name; saveDraft(); renderAll(); }
});
$("cat-add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("cat-new-name").value.trim();
  if (!name) return;
  let id = slugify(name) || "kategori";
  let base = id, k = 2;
  while (data.categories.some((c) => c.id === id)) id = `${base}-${k++}`;
  data.categories.push({ id, name, art: "card", palette: data.categories.length % 5 });
  $("cat-new-name").value = "";
  saveDraft(); renderAll(); setMsg(`Kategori "${name}" ditambahkan ke draft.`, "ok");
});

$("search").addEventListener("input", () => { adminShown = 80; renderList(); });
$("filter-cat").addEventListener("change", () => { adminShown = 80; renderList(); });
$("filter-source")?.addEventListener("change", () => { adminShown = 80; renderList(); });
$("btn-products-more")?.addEventListener("click", () => { adminShown += 80; renderList(); });
$("btn-hide-old")?.addEventListener("click", () => {
  if (!confirm("Jangan tampilkan semua 80 produk lama di website? Data produknya tidak dihapus dan bisa ditampilkan lagi kapan pun.")) return;
  const changes = {};
  for (const p of data.products) changes[p.slug] = false;
  saveVisibility(changes, "Semua 80 produk lama sekarang tidak ditampilkan di website.");
});
$("btn-show-shopee")?.addEventListener("click", () => {
  if (!confirm("Tampilkan semua 183 produk Shopee di website?")) return;
  const changes = {};
  for (const p of shopeeCatalog.products || []) changes[p.slug] = true;
  saveVisibility(changes, "Semua produk Shopee sekarang tampil di website.");
});
$("btn-add").addEventListener("click", () => openEdit(-1));
document.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", closeEdit));
$("btn-preview").addEventListener("click", () => { saveDraft(); window.open("index.html?preview=draft", "_blank"); });
$("btn-discard").addEventListener("click", () => {
  if (!confirm("Buang semua perubahan draft dan kembali ke data website yang terbit?")) return;
  localStorage.removeItem(DRAFT_KEY);
  data = JSON.parse(JSON.stringify(published));
  paymentFormDirty = false;
  shippingFormDirty = false;
  renderAll(); setMsg("Draft dibuang. Kembali ke data terbit.", "ok");
});

// ---------- pengaturan pembayaran ----------
let paymentFormDirty = false;
let editingQrImage = "";
function renderPaymentForm() {
  const pay = normalizePayment(data.payment);
  editingQrImage = pay.qrImage;
  $("pay-qr-preview").src = pay.qrImage;
  $("pay-qr-url").value = /^https?:\/\//.test(pay.qrImage) ? pay.qrImage : "";
  $("pay-qr-file").value = "";
  $("pay-qr-label").value = pay.qrLabel;
  $("pay-bank-name").value = pay.bankName;
  $("pay-account-number").value = pay.accountNumber;
  $("pay-account-holder").value = pay.accountHolder;
  $("pay-note").value = pay.note;
}
["pay-qr-label","pay-bank-name","pay-account-number","pay-account-holder","pay-note","pay-qr-url"]
  .forEach((id) => $(id).addEventListener("input", () => { paymentFormDirty = true; }));
// QR: perkecil maks 800px, PNG (lossless) agar tetap tajam & bisa di-scan.
function compressQr(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(file.name)); };
    img.src = url;
  });
}
$("pay-qr-file").addEventListener("change", async () => {
  const file = $("pay-qr-file").files[0];
  if (!file) return;
  try {
    editingQrImage = await compressQr(file);
    $("pay-qr-preview").src = editingQrImage;
    $("pay-qr-url").value = "";
    paymentFormDirty = true;
    $("pay-msg").textContent = "Barcode QR baru siap. Cek pratinjaunya, lalu simpan ke draft.";
    $("pay-msg").className = "msg ok";
  } catch {
    $("pay-msg").textContent = "File barcode tidak bisa dibaca sebagai gambar.";
    $("pay-msg").className = "msg error";
  }
});
$("payment-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const url = $("pay-qr-url").value.trim();
  if (url && !/^https?:\/\//.test(url)) {
    $("pay-msg").textContent = "URL gambar QR harus diawali http:// atau https://.";
    $("pay-msg").className = "msg error";
    return;
  }
  const accountNumber = $("pay-account-number").value.replace(/[^0-9]/g, "");
  if (!accountNumber) {
    $("pay-msg").textContent = "Nomor rekening tidak boleh kosong (hanya angka).";
    $("pay-msg").className = "msg error";
    return;
  }
  data.payment = normalizePayment({
    qrImage: url || editingQrImage,
    qrLabel: $("pay-qr-label").value,
    bankName: $("pay-bank-name").value,
    accountNumber,
    accountHolder: $("pay-account-holder").value,
    note: $("pay-note").value,
  });
  paymentFormDirty = false;
  saveDraft(); renderAll();
  $("pay-msg").textContent = "Pengaturan pembayaran tersimpan di draft. Klik Simpan & terbitkan agar tampil di website.";
  $("pay-msg").className = "msg ok";
  setMsg("Pengaturan pembayaran masuk draft.", "ok");
});


// ---------- pengaturan pengiriman ----------
let shippingFormDirty = false;
function renderShippingForm() {
  const ship = normalizeShipping(data.shipping);
  $("ship-origin").value = ship.originCity;
  $("ship-address").value = ship.originAddress;
  $("ship-hours").value = ship.openingHours;
  $("ship-note").value = ship.note;
  $("ship-couriers").innerHTML = ship.couriers.map((c, i) => `
    <fieldset class="ship-courier" data-courier="${esc(c.id)}">
      <legend>${esc(c.name)}</legend>
      <label class="check"><input type="checkbox" data-ship-active="${i}" ${c.active ? "checked" : ""}> Tampilkan ekspedisi ini di website</label>
      <div class="grid2">
        <label>Nama ekspedisi<input data-ship-name="${i}" maxlength="80" value="${esc(c.name)}"></label>
        <label>Jenis (mis. Reguler / Cargo)<input data-ship-type="${i}" maxlength="40" value="${esc(c.type)}"></label>
      </div>
      <label>Keterangan<input data-ship-desc="${i}" maxlength="300" value="${esc(c.desc)}"></label>
      <div class="grid2">
        <label>Link cek tarif<input data-ship-tariff="${i}" maxlength="500" placeholder="https://…" value="${esc(c.tariffUrl)}"></label>
        <label>Link lacak resi<input data-ship-tracking="${i}" maxlength="500" placeholder="https://…" value="${esc(c.trackingUrl)}"></label>
      </div>
    </fieldset>`).join("");
}
$("shipping-form").addEventListener("input", () => { shippingFormDirty = true; });
$("shipping-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const base = normalizeShipping(data.shipping);
  const couriers = base.couriers.map((c, i) => ({
    id: c.id,
    name: document.querySelector(`[data-ship-name="${i}"]`).value.trim(),
    type: document.querySelector(`[data-ship-type="${i}"]`).value.trim(),
    desc: document.querySelector(`[data-ship-desc="${i}"]`).value.trim(),
    active: document.querySelector(`[data-ship-active="${i}"]`).checked,
    tariffUrl: document.querySelector(`[data-ship-tariff="${i}"]`).value.trim(),
    trackingUrl: document.querySelector(`[data-ship-tracking="${i}"]`).value.trim(),
  }));
  const badName = couriers.find((c) => !c.name);
  if (badName) {
    $("ship-msg").textContent = "Nama ekspedisi tidak boleh kosong.";
    $("ship-msg").className = "msg error";
    return;
  }
  const badUrl = couriers.find((c) =>
    (c.tariffUrl && !/^https?:\/\//.test(c.tariffUrl)) ||
    (c.trackingUrl && !/^https?:\/\//.test(c.trackingUrl)));
  if (badUrl) {
    $("ship-msg").textContent = `Link cek tarif/lacak resi "${badUrl.name}" harus diawali http:// atau https://.`;
    $("ship-msg").className = "msg error";
    return;
  }
  data.shipping = normalizeShipping({
    originCity: $("ship-origin").value,
    originAddress: $("ship-address").value,
    openingHours: $("ship-hours").value,
    note: $("ship-note").value,
    couriers,
  });
  shippingFormDirty = false;
  saveDraft(); renderAll();
  $("ship-msg").textContent = "Pengaturan pengiriman tersimpan di draft. Klik Simpan & terbitkan agar tampil di website.";
  $("ship-msg").className = "msg ok";
  setMsg("Pengaturan pengiriman masuk draft.", "ok");
});

// ---------- ekspor / impor ----------
$("btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(normalize(data), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "katalog-cetak-online-plg.json";
  a.click();
  URL.revokeObjectURL(a.href);
});
$("import-file").addEventListener("change", async () => {
  const file = $("import-file").files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!validate(parsed)) throw new Error("struktur tidak valid");
    data = normalize(parsed);
    paymentFormDirty = false;
    shippingFormDirty = false;
    saveDraft(); renderAll();
    setMsg(`Impor berhasil: ${data.products.length} produk, ${data.categories.length} kategori masuk draft. Cek pratinjau sebelum terbit.`, "ok");
  } catch {
    setMsg("Impor gagal: file JSON tidak valid untuk katalog ini.", "error");
  }
  $("import-file").value = "";
});

// ---------- login, sesi, terbitkan ke API ----------
function showLogin(message = "") {
  $("editor").hidden = true;
  $("btn-logout").hidden = true;
  $("login-panel").hidden = false;
  $("auth-status").textContent = "";
  if (message) { $("login-msg").textContent = message; $("login-msg").className = "msg error"; }
  $("login-email").focus();
}
function showEditor() {
  $("login-panel").hidden = true;
  $("auth-status").textContent = "";
  $("editor").hidden = false;
  $("btn-logout").hidden = false;
  renderAll();
  loadVisibilityFromApi();
  loadShopeeOverrides();
  loadShopeeSocial();
  loadDeliveryStatus();
  loadPromoSettings();
  loadOrders();
  loadNotas();
  startOrdersAutoRefresh();
}
async function apiJson(path, options = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  let res;
  try {
    res = await fetch(path, { headers: { Accept: "application/json" }, ...options, signal: ctrl.signal });
  } finally { clearTimeout(timer); }
  let body = null;
  try { body = await res.json(); } catch { /* bukan JSON */ }
  return { res, body };
}
// Data awal editor: katalog live dari API bila ada; draft lokal tetap menang
// sebagai bahan edit (tidak hilang saat login ulang).
async function loadPublishedFromApi() {
  try {
    const { res, body } = await apiJson("/api/catalog");
    if (res.ok && body && !body.empty && validate(body)) {
      published = normalize(body);
      if (!loadDraft()) data = JSON.parse(JSON.stringify(published));
    }
  } catch { /* API belum aktif: pakai data statis */ }
}
async function checkSession() {
  try {
    const { res, body } = await apiJson("/api/session");
    if (res.ok && body && body.authenticated) {
      await loadPublishedFromApi();
      showEditor();
      return;
    }
    showLogin();
  } catch {
    showLogin("Server login belum bisa dihubungi. Buka dashboard dari cetakonlineplg.my.id, atau coba lagi sebentar.");
  }
}
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("login-msg");
  $("btn-login").disabled = true;
  msg.textContent = "Memeriksa…"; msg.className = "msg";
  try {
    const { res, body } = await apiJson("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email: $("login-email").value.trim(), password: $("login-password").value }),
    });
    if (!res.ok) throw new Error(body?.error || "Login gagal. Periksa email dan password.");
    $("login-password").value = "";
    msg.textContent = "";
    await loadPublishedFromApi();
    showEditor();
    setMsg("Login berhasil. Selamat mengatur katalog.", "ok");
  } catch (err) {
    msg.textContent = err.message || "Login gagal. Coba lagi.";
    msg.className = "msg error";
  } finally {
    $("btn-login").disabled = false;
  }
});
$("btn-logout").addEventListener("click", async () => {
  try { await apiJson("/api/logout", { method: "POST" }); } catch { /* tetap keluar lokal */ }
  document.title = ADMIN_TITLE;
  showLogin();
  $("login-msg").textContent = "Kamu sudah keluar. Draft di perangkat ini tetap tersimpan.";
  $("login-msg").className = "msg ok";
});

async function publishToApi() {
  const { res, body } = await apiJson("/api/catalog", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(normalize(data)),
  });
  if (res.status === 401) {
    const err = new Error(body?.error || "Sesi login habis. Silakan login lagi — draftmu tidak hilang.");
    err.code = 401;
    throw err;
  }
  if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status} saat menerbitkan. Coba lagi sebentar.`);
  return body;
}
$("btn-publish").addEventListener("click", async () => {
  $("btn-publish").disabled = true;
  setMsg("Menyimpan & menerbitkan…");
  try {
    const result = await publishToApi();
    published = normalize(data);
    renderStatus();
    setMsg(`Berhasil terbit${result?.updatedAt ? ` (${new Date(result.updatedAt).toLocaleString("id-ID")})` : ""}. Katalog live di website sudah memakai data ini.`, "ok");
  } catch (err) {
    if (err.code === 401) {
      saveDraft(); // draft lokal aman sebelum kembali ke login
      showLogin(err.message);
    } else {
      setMsg(err.message || "Gagal menerbitkan. Periksa koneksi, lalu coba lagi.", "error");
    }
  } finally {
    $("btn-publish").disabled = false;
  }
});

// Jangan pernah tertahan di "Memeriksa sesi login…": bila pemeriksaan
// belum selesai dalam 6 detik, tampilkan form login saja.
setTimeout(() => {
  if ($("login-panel").hidden && $("editor").hidden) showLogin();
}, 6000);
checkSession();


// ---------- pesanan masuk (checkout website) ----------
const ORDER_STATUSES = ["baru", "dikonfirmasi", "dibayar", "produksi", "dikirim", "selesai", "batal"];
const ORDER_STATUS_LABELS = { baru: "Baru", dikonfirmasi: "Dikonfirmasi", dibayar: "Dibayar", produksi: "Produksi", dikirim: "Dikirim", selesai: "Selesai", batal: "Batal" };
let orders = [];
let openOrderId = null;
let orderSearchQuery = "";
let orderStatusFilter = "";

function orderWaText(o, overrides = {}) {
  const status = overrides.status || o.status;
  const resi = overrides.resi !== undefined ? overrides.resi : (o.resi || "");
  const total = overrides.totalFinal !== undefined && overrides.totalFinal !== null
    ? overrides.totalFinal
    : (o.totalFinal ?? o.totalEstimate ?? null);
  const name = o.customer?.name || "";
  const no = o.orderNumber;
  const totalText = total !== null && total !== undefined
    ? ` Total${o.hasAskPrice ? " sementara (belum termasuk item tanya harga)" : ""}: ${rupiah(total)}.` : "";
  switch (status) {
    case "dikonfirmasi":
      return `Halo ${name}, pesanan ${no} di Cetak Online PLG sudah kami konfirmasi.${totalText} Silakan lakukan pembayaran (${o.paymentLabel || "sesuai instruksi checkout"}), lalu kirim bukti bayarnya di chat ini ya. Terima kasih.`;
    case "dibayar":
      return `Halo ${name}, pembayaran pesanan ${no} sudah kami terima. Pesananmu segera kami produksi. Terima kasih sudah pesan di Cetak Online PLG.`;
    case "produksi":
      return `Halo ${name}, pesanan ${no} sedang kami produksi. Kami kabari lagi begitu selesai dan siap dikirim. Terima kasih.`;
    case "dikirim": {
      const internal = o.internalResi || "";
      const resiText = [
        internal ? `nomor resi ${internal} (lacak di menu Lacak Pesanan website kami)` : "",
        resi ? `resi ekspedisi ${resi}` : "",
      ].filter(Boolean).join(" dan ");
      return `Halo ${name}, pesanan ${no} sudah dikirim via ${o.courier || "ekspedisi"}${resiText ? ` dengan ${resiText}` : ""}. Kabari kami bila sudah diterima ya. Terima kasih.`;
    }
    case "selesai":
      return `Halo ${name}, pesanan ${no} sudah selesai. Terima kasih sudah pesan di Cetak Online PLG — ditunggu pesanan berikutnya!`;
    case "batal":
      return `Halo ${name}, mohon maaf pesanan ${no} kami batalkan. Silakan balas chat ini bila ada yang perlu dibicarakan. Terima kasih.`;
    default:
      return `Halo ${name}, terima kasih sudah pesan di Cetak Online PLG. Nomor pesanan: ${no}.${totalText} Kami konfirmasi harga final + ongkirnya sebentar lagi ya.`;
  }
}
function orderWaLink(o, overrides) {
  const phone = String(o.customer?.phone || "").replace(/^0/, "62");
  return `https://wa.me/${phone}?text=${encodeURIComponent(orderWaText(o, overrides))}`;
}
function filteredOrders() {
  const q = orderSearchQuery.trim().toLowerCase();
  const qDigits = q.replace(/[^0-9]/g, "");
  return orders.filter((o) => {
    if (orderStatusFilter && o.status !== orderStatusFilter) return false;
    if (!q) return true;
    const hay = `${o.orderNumber} ${o.customer?.name || ""} ${o.internalResi || ""} ${o.resi || ""}`.toLowerCase();
    const phone = String(o.customer?.phone || "").replace(/[^0-9]/g, "");
    return hay.includes(q) || (qDigits && phone.includes(qDigits));
  });
}
function renderOrders() {
  renderStats();
  const list = $("order-list");
  const shown = filteredOrders();
  $("orders-count").textContent = orders.length
    ? (shown.length === orders.length ? `(${orders.length})` : `(${shown.length} dari ${orders.length})`) : "";
  $("orders-empty").hidden = shown.length > 0;
  $("orders-empty").textContent = orders.length
    ? "Tidak ada pesanan yang cocok dengan pencarian/saringan ini."
    : "Belum ada pesanan masuk dari website.";
  list.innerHTML = shown.map((o) => {
    const itemsSummary = (o.items || []).map((it) => `${it.name} ×${it.qty}`).join(", ");
    const open = openOrderId === o.orderNumber;
    return `<li class="order-row">
      <button type="button" class="order-head" data-order-toggle="${esc(o.orderNumber)}" aria-expanded="${open}">
        <span class="order-main"><strong>${esc(o.orderNumber)}</strong>
          <small>${new Date(o.createdAt).toLocaleString("id-ID")} · ${esc(o.customer?.name || "")} · ${esc(o.customer?.phone || "")}</small>
          <small>${esc(itemsSummary)}</small></span>
        <span class="order-side"><strong>${rupiah(o.subtotal || 0)}${o.hasAskPrice ? " +" : ""}</strong>
          <span class="status-badge status-${esc(o.status)}">${esc(ORDER_STATUS_LABELS[o.status] || o.status)}</span></span>
      </button>
      ${open ? `<div class="order-detail">
        <p><strong>Pemesan:</strong> ${esc(o.customer?.name || "")}<br>
        <strong>Alamat:</strong> ${esc(o.customer?.address || "")}, ${esc(o.customer?.city || "")}${o.customer?.postalCode ? `<br><strong>Kode pos:</strong> ${esc(o.customer.postalCode)}` : ""}<br>
        <strong>Pengiriman:</strong> ${esc(o.courier || "")} · <strong>Pembayaran:</strong> ${esc(o.paymentLabel || "")}
        ${o.note ? `<br><strong>Catatan:</strong> ${esc(o.note)}` : ""}</p>
        <ul class="order-items">
          ${(o.items || []).map((it) => `<li><strong>${esc(it.name)}</strong> × ${it.qty}${it.unit ? " " + esc(it.unit) : ""}
            — ${it.unitPrice === null || it.unitPrice === undefined ? "Tanya harga" : rupiah(it.unitPrice * it.qty)}
            <small>${(it.specs || []).map((sp) => `${esc(sp.label)}: ${esc(sp.value)}`).join(" · ")}${it.sizeText ? ` · Ukuran: ${esc(it.sizeText)}` : ""}</small>
            <small>Desain: ${esc(it.design || "")}${it.designLink ? ` — <a href="${esc(it.designLink)}" target="_blank" rel="noopener">${esc(it.designLink)}</a>` : ""}${it.note ? ` · Catatan: ${esc(it.note)}` : ""}</small></li>`).join("")}
        </ul>
        ${(o.files || []).length ? `<div class="order-files"><h4>📎 File desain terupload (${o.files.length})</h4>
          <ul>${o.files.map((f) => `<li><a href="/api/order-files?order=${encodeURIComponent(o.orderNumber)}&id=${encodeURIComponent(f.id)}" download>${esc(f.name)}</a>
            <small>${f.size >= 1048576 ? (f.size / 1048576).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " MB" : Math.max(1, Math.round(f.size / 1024)) + " KB"} · klik untuk unduh</small></li>`).join("")}</ul></div>` : ""}
        <p>Subtotal estimasi: <strong>${rupiah(o.subtotal || 0)}</strong>${o.hasAskPrice ? " (belum termasuk item tanya harga)" : ""}
        ${o.shipping ? `<br><strong>Tujuan:</strong> ${esc(o.shipping.destinationLabel || o.customer?.city || "")}
        · <strong>Berat perkiraan:</strong> ${o.shipping.weightGram ? (o.shipping.weightGram >= 1000 ? (o.shipping.weightGram / 1000).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " kg" : o.shipping.weightGram + " gram") : "-"}
        ${o.shipping.automatic ? `<br><strong>Ongkir otomatis:</strong> ${rupiah(o.shipping.ongkir || 0)} (${esc(o.courier || "")}${o.shipping.etd ? `, estimasi ${esc(o.shipping.etd)} hari` : ""})
        · <strong>Total sementara:</strong> ${rupiah(o.totalEstimate ?? ((o.subtotal || 0) + (o.shipping.ongkir || 0)))}` : `<br>Ongkir: dikonfirmasi manual via WhatsApp.`}` : ""}</p>
        <div class="order-edit-grid">
          <label>Status<select id="ord-status-${esc(o.orderNumber)}">
            ${ORDER_STATUSES.map((st) => `<option value="${st}" ${o.status === st ? "selected" : ""}>${ORDER_STATUS_LABELS[st]}</option>`).join("")}
          </select></label>
          <label>Ongkir final (Rp)<input type="number" min="0" id="ord-ongkir-${esc(o.orderNumber)}" value="${o.ongkirFinal ?? o.shipping?.ongkir ?? ""}" placeholder="Kosong = belum"></label>
          <label>Total final (Rp)<input type="number" min="0" id="ord-total-${esc(o.orderNumber)}" value="${o.totalFinal ?? ""}" placeholder="Kosong = belum"></label>
          <label>Resi ekspedisi (resmi)<input id="ord-resi-${esc(o.orderNumber)}" value="${esc(o.resi || "")}" placeholder="Dari agen/Komerce, setelah dikirim"></label>
          <p class="order-total-hint" id="ord-total-hint-${esc(o.orderNumber)}"></p>
        </div>
        <div class="nota-box">
          <h4>🧾 Nota / SPK</h4>
          ${o.notaNumber ? `<p>Nomor nota pesanan ini: <strong>${esc(o.notaNumber)}</strong> <small>(terbit otomatis saat pesanan masuk; tetap sama saat dicetak ulang, isi mengikuti pesanan terakhir)</small></p>` : `<p><small>${o.notaError ? "Nota otomatis belum terbit untuk pesanan ini — klik Cetak Nota / SPK untuk menerbitkannya sekarang." : "Pesanan lama: nomor nota dibuat sekali saat pertama dicetak, lalu tetap sama untuk pesanan ini."}</small></p>`}
          <div class="form-actions delivery-actions">
            <button class="btn btn-navy" type="button" data-nota-print="${esc(o.orderNumber)}">Cetak Nota / SPK</button>
            <button class="btn" type="button" data-nota-download-order="${esc(o.orderNumber)}">⬇ Download Nota (PDF)</button>
            <button class="btn" type="button" data-nota-png-order="${esc(o.orderNumber)}">⬇ Gambar (PNG)</button>
            <label class="delivery-size">Lebar nota<select id="ord-nota-width-${esc(o.orderNumber)}">
              <option value="80" ${notaWidth() === "80" ? "selected" : ""}>Thermal 80 mm</option>
              <option value="58" ${notaWidth() === "58" ? "selected" : ""}>Thermal 58 mm</option>
            </select></label>
          </div>
          <small>Isi nota otomatis dari pesanan: item, ongkir, total final (bila sudah diisi), dan status LUNAS/BELUM DIBAYAR mengikuti status pesanan.</small>
        </div>
        <div class="delivery-box">
          <h4>🚚 Resi &amp; label</h4>
          ${o.delivery?.orderNo && o.delivery.status !== "cancelled" ? `<p>Booking Komerce <strong>${esc(o.delivery.orderNo)}</strong>
            · ${esc(o.delivery.courier || "")} ${esc(o.delivery.service || "")}
            ${o.delivery.awb ? `· Resi <strong>${esc(o.delivery.awb)}</strong>` : "· resi belum keluar"}
            <br>Pickup: ${esc(o.delivery.pickupDate || "-")} ${esc(o.delivery.pickupTime || "")} (${esc(o.delivery.pickupVehicle || "")})
            · Status: ${esc(o.delivery.status || "")}${o.delivery.env === "sandbox" ? " · SANDBOX (bukan resi sungguhan)" : ""}</p>` : ""}
          ${o.internalResi ? `<p>No. Resi internal toko: <strong>${esc(o.internalResi)}</strong> <small>(nomor buatan toko untuk label + lacak di website, bukan resi resmi ekspedisi)</small></p>` : ""}
          <div class="form-actions delivery-actions">
            ${o.internalResi ? `
              <button class="btn btn-navy" type="button" data-internal-label="${esc(o.orderNumber)}">Cetak Label Resi Internal</button>
              <button class="btn btn-danger-ghost" type="button" data-internal-delete="${esc(o.orderNumber)}">Hapus Nomor Resi</button>`
            : `<button class="btn btn-navy" type="button" data-internal-create="${esc(o.orderNumber)}">Buat Nomor Resi</button>`}
            ${o.delivery?.orderNo && o.delivery.status !== "cancelled" ? `
              <button class="btn btn-navy" type="button" data-delivery-label="${esc(o.orderNumber)}">Cetak Label Komerce</button>
              <button class="btn btn-danger-ghost" type="button" data-delivery-cancel="${esc(o.orderNumber)}">Batalkan Pengiriman</button>`
            : `<button class="btn btn-navy" type="button" data-delivery-book="${esc(o.orderNumber)}">Buat Pengiriman (resi otomatis)</button>`}
            <label class="delivery-size">Ukuran label<select id="ord-label-size-${esc(o.orderNumber)}">
              ${["10x10", "10x15", "a6", "a4"].map((s) => `<option value="${s}" ${deliverySettings.labelSize === s ? "selected" : ""}>${{ "10x10": "Thermal 10×10", "10x15": "Thermal 10×15", a6: "A6", a4: "A4" }[s]}</option>`).join("")}
            </select></label>
            <button class="btn" type="button" data-delivery-manual="${esc(o.orderNumber)}">Cetak Label Manual</button>
          </div>
          <small><strong>Buat Nomor Resi</strong> membuat nomor resi internal toko (format COP + tanggal + acak) untuk label dan lacak di website — bukan resi resmi J&amp;T/JNE/SPX; agen ekspedisi tetap menerbitkan resi resmi mereka, isi di kolom Resi ekspedisi. Label manual memakai nomor di kolom Resi ekspedisi. Resi otomatis Komerce butuh koneksi Shipping Delivery aktif — lihat panel Pengiriman.</small>
        </div>
        <p class="msg" id="ord-msg-${esc(o.orderNumber)}" role="status"></p>
        <div class="form-actions" style="justify-content:flex-start">
          <button class="btn btn-navy" type="button" data-order-save="${esc(o.orderNumber)}">Simpan pesanan</button>
          <a class="btn btn-wa" data-order-wa="${esc(o.orderNumber)}" href="${orderWaLink(o)}" target="_blank" rel="noopener">Chat WA pelanggan</a>
          <button class="btn btn-danger-ghost" type="button" data-order-delete="${esc(o.orderNumber)}">Hapus pesanan</button>
        </div>
      </div>` : ""}
    </li>`;
  }).join("");
}
// ---------- notifikasi pesanan baru ----------
// Auto-refresh tiap 30 detik selama tab terlihat & sudah login. Pesanan
// yang belum pernah dilihat (localStorage) memicu toast + bunyi +
// notifikasi browser (bila diizinkan). Muatan pertama tidak berbunyi.
const SEEN_ORDERS_KEY = "cop-admin-seen-orders-v1";
const NOTIF_SOUND_KEY = "cop-admin-notif-sound-v1";
const NOTA_AUTOPRINT_KEY = "cop-admin-nota-autoprint-v1";
const ADMIN_TITLE = document.title;
let ordersLoadedOnce = false;
let ordersTimer = null;
let audioCtx = null;
function seenOrderIds() {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_ORDERS_KEY) || "[]")); }
  catch { return new Set(); }
}
function saveSeenOrderIds(ids) {
  try { localStorage.setItem(SEEN_ORDERS_KEY, JSON.stringify([...ids].slice(-600))); } catch { /* abaikan */ }
}
function beep() {
  if (!$("notif-sound")?.checked) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    [880, 1174].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.value = freq; osc.type = "sine";
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + i * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + i * 0.18 + 0.32);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + i * 0.18);
      osc.stop(audioCtx.currentTime + i * 0.18 + 0.36);
    });
  } catch { /* bunyi opsional */ }
}
let toastTimer = null;
function showOrderToast(text, orderForNota = null) {
  const toast = $("admin-toast");
  if (!toast) return;
  $("admin-toast-text").textContent = text;
  const notaBtn = $("admin-toast-nota");
  if (notaBtn) {
    notaBtn.hidden = !orderForNota;
    if (orderForNota) notaBtn.dataset.orderNumber = orderForNota.orderNumber;
    else delete notaBtn.dataset.orderNumber;
  }
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 20000);
}
// Cetak nota otomatis (sakelar di menu Pesanan Masuk, tersimpan di
// perangkat, awalnya mati): pesanan baru yang terdeteksi saat tab admin
// terbuka membuka dialog cetak nota lewat iframe tersembunyi di tab
// yang sama — bukan jendela popup, jadi tidak kena popup blocker.
// Dialog cetak Chrome tetap harus dikonfirmasi Erik (Enter); browser
// tidak boleh mencetak diam-diam. Antrean menunggu dialog selesai
// (pesan afterprint dari halaman nota) agar tidak bertumpuk.
const notaAutoPrintQueue = [];
let notaAutoPrintBusy = false;
function notaAutoPrintEnabled() {
  return localStorage.getItem(NOTA_AUTOPRINT_KEY) === "on";
}
function queueNotaAutoPrint(order) {
  if (!order?.notaNumber) return;
  if (notaAutoPrintQueue.some((o) => o.orderNumber === order.orderNumber)) return;
  notaAutoPrintQueue.push(order);
  runNotaAutoPrintQueue();
}
async function runNotaAutoPrintQueue() {
  if (notaAutoPrintBusy) return;
  const order = notaAutoPrintQueue.shift();
  if (!order) return;
  notaAutoPrintBusy = true;
  try {
    // Segarkan isi nota dari pesanan terakhir + nama petugas sebelum cetak.
    const { res, body } = await apiJson(
      `/api/nota?action=from-order&id=${encodeURIComponent(order.orderNumber)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ officer: notaOfficer() }),
      });
    const notaNumber = res.ok && body?.nota?.notaNumber
      ? body.nota.notaNumber : order.notaNumber;
    if (res.ok && body?.nota) {
      notas = [body.nota, ...notas.filter((n) => n.notaNumber !== notaNumber)]
        .sort((a, b) => (b.seq || 0) - (a.seq || 0));
      renderNotas();
    }
    await printNotaInHiddenFrame(notaNumber);
  } catch { /* toast + tombol Cetak Nota tetap tersedia */ }
  notaAutoPrintBusy = false;
  runNotaAutoPrintQueue();
}
function printNotaInHiddenFrame(notaNumber) {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
    frame.title = `Cetak nota ${notaNumber}`;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMessage);
      setTimeout(() => frame.remove(), 500);
      resolve();
    };
    const onMessage = (e) => {
      if (e.origin === location.origin &&
          e.data?.type === "cop-nota-printed" &&
          e.data.notaNumber === notaNumber) finish();
    };
    window.addEventListener("message", onMessage);
    // Batas aman: bila dialog dibiarkan terbuka sangat lama, antrean
    // berikutnya tetap jalan; dialog yang terbuka tidak ditutup paksa.
    setTimeout(finish, 120000);
    frame.src = `${notaPrintUrl(notaNumber)}&print=1`;
    document.body.appendChild(frame);
  });
}
function notifyNewOrders(newOrders) {
  if (!newOrders.length) return;
  const first = newOrders[0];
  const notaText = first.notaNumber ? ` · Nota ${first.notaNumber}` : "";
  const text = newOrders.length === 1
    ? `🧾 Pesanan baru ${first.orderNumber} dari ${first.customer?.name || "pelanggan"}${notaText}`
    : `🧾 ${newOrders.length} pesanan baru masuk${notaText ? ` (terbaru${notaText})` : ""}`;
  showOrderToast(text, first);
  loadNotas();
  if (notaAutoPrintEnabled()) newOrders.forEach(queueNotaAutoPrint);
  beep();
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      const n = new Notification("Pesanan baru — Cetak Online PLG", {
        body: text.replace(/^🧾 /, ""), tag: "cop-order-" + first.orderNumber,
      });
      n.onclick = () => { window.focus(); showPanel("pesanan"); n.close(); };
    } catch { /* toast tetap tampil */ }
  }
}
function updateNotifButton() {
  const btn = $("btn-notif");
  if (!btn) return;
  if (!("Notification" in window)) {
    btn.textContent = "🔔 Notifikasi browser tidak didukung";
    btn.disabled = true;
  } else if (Notification.permission === "granted") {
    btn.textContent = "🔔 Notifikasi aktif";
  } else if (Notification.permission === "denied") {
    btn.textContent = "🔔 Notifikasi diblokir browser";
  } else {
    btn.textContent = "🔔 Aktifkan notifikasi";
  }
}
$("btn-notif")?.addEventListener("click", async () => {
  beep(); // sekaligus membuka izin audio dari klik Erik
  if ("Notification" in window && Notification.permission === "default") {
    try { await Notification.requestPermission(); } catch { /* abaikan */ }
  }
  updateNotifButton();
  if ("Notification" in window && Notification.permission === "granted") {
    showOrderToast("🔔 Notifikasi aktif. Pesanan baru akan berbunyi selama tab admin terbuka.");
  } else if ("Notification" in window && Notification.permission === "denied") {
    showOrderToast("Notifikasi diblokir browser. Toast + bunyi di halaman ini tetap bekerja; izin bisa diubah di pengaturan situs browser.");
  }
});
$("admin-toast-close")?.addEventListener("click", () => { $("admin-toast").hidden = true; });
$("admin-toast-open")?.addEventListener("click", () => {
  $("admin-toast").hidden = true;
  showPanel("pesanan");
});
$("admin-toast-nota")?.addEventListener("click", async (e) => {
  const id = e.currentTarget.dataset.orderNumber;
  if (!id) return;
  $("admin-toast").hidden = true;
  const win = window.open("", "_blank");
  try {
    const { res, body } = await apiJson(
      `/api/nota?action=from-order&id=${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ officer: notaOfficer() }),
      });
    if (res.status === 401) { win?.close(); showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    notas = [body.nota, ...notas.filter((n) => n.notaNumber !== body.nota.notaNumber)]
      .sort((a, b) => (b.seq || 0) - (a.seq || 0));
    renderNotas();
    if (win) win.location.href = notaPrintUrl(body.nota.notaNumber);
  } catch (err) {
    win?.close();
    showOrderToast(`Nota gagal dibuka: ${err.message || "coba lagi sebentar"}`);
  }
});
(() => {
  const autoPrint = $("nota-autoprint");
  if (autoPrint) {
    autoPrint.checked = notaAutoPrintEnabled();
    autoPrint.addEventListener("change", () => {
      try {
        localStorage.setItem(NOTA_AUTOPRINT_KEY, autoPrint.checked ? "on" : "off");
      } catch { /* abaikan */ }
      showOrderToast(autoPrint.checked
        ? "🖨 Cetak nota otomatis aktif. Pesanan baru akan membuka dialog cetak nota selama tab admin ini terbuka — tinggal tekan Enter."
        : "Cetak nota otomatis mati. Nota pesanan website tetap terbit otomatis dan bisa dicetak dari daftar nota.");
    });
  }
  const toggle = $("notif-sound");
  if (!toggle) return;
  toggle.checked = localStorage.getItem(NOTIF_SOUND_KEY) !== "off";
  toggle.addEventListener("change", () => {
    try { localStorage.setItem(NOTIF_SOUND_KEY, toggle.checked ? "on" : "off"); } catch { /* abaikan */ }
    if (toggle.checked) beep();
  });
  updateNotifButton();
})();

async function loadOrders(opts = {}) {
  const msg = $("orders-msg");
  if (!opts.silent) { msg.textContent = "Memuat pesanan…"; msg.className = "msg"; }
  try {
    const { res, body } = await apiJson("/api/orders");
    if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    const fetched = Array.isArray(body.orders) ? body.orders : [];
    const seen = seenOrderIds();
    const fresh = ordersLoadedOnce ? fetched.filter((o) => !seen.has(o.orderNumber)) : [];
    fetched.forEach((o) => seen.add(o.orderNumber));
    saveSeenOrderIds(seen);
    ordersLoadedOnce = true;
    orders = fetched;
    // Jangan ganggu form pesanan yang sedang diedit: tunda render daftar,
    // badge/judul tab/toast tetap diperbarui.
    const editing = document.activeElement?.closest?.(".order-detail");
    if (editing && opts.silent) renderStats(); else renderOrders();
    if (fresh.length) notifyNewOrders(fresh);
    if (!opts.silent) {
      const baru = orders.filter((o) => o.status === "baru").length;
      msg.textContent = orders.length
        ? `${orders.length} pesanan${baru ? `, ${baru} berstatus Baru` : ""}.`
        : "";
      msg.className = "msg ok";
    }
  } catch (err) {
    if (!opts.silent) {
      msg.textContent = err.message || "Pesanan gagal dimuat. Coba muat ulang.";
      msg.className = "msg error";
    }
  }
}
$("btn-orders-refresh").addEventListener("click", () => loadOrders());
function startOrdersAutoRefresh() {
  if (ordersTimer) return;
  ordersTimer = setInterval(() => {
    if (document.visibilityState === "visible" && !$("editor").hidden) {
      loadOrders({ silent: true });
    }
  }, 30000);
}

// Pencarian + saring status daftar pesanan.
$("order-search")?.addEventListener("input", (e) => {
  orderSearchQuery = e.target.value;
  renderOrders();
});
$("order-status-filter")?.addEventListener("change", (e) => {
  orderStatusFilter = e.target.value;
  renderOrders();
});

// Total final otomatis = subtotal + ongkir final. Bila Erik mengubah
// total manual, override dipertahankan dan selisihnya ditampilkan.
function syncOrderTotal(id, { fromOngkir = false } = {}) {
  const o = orders.find((x) => x.orderNumber === id);
  const ongkirEl = $(`ord-ongkir-${id}`), totalEl = $(`ord-total-${id}`),
    hint = $(`ord-total-hint-${id}`);
  if (!o || !ongkirEl || !totalEl) return;
  const ongkir = ongkirEl.value === "" ? null : Number(ongkirEl.value);
  const auto = ongkir === null || !Number.isFinite(ongkir) ? null : (o.subtotal || 0) + ongkir;
  if (fromOngkir && totalEl.dataset.manual !== "1" && auto !== null) {
    totalEl.value = auto;
  }
  if (!hint) return;
  const total = totalEl.value === "" ? null : Number(totalEl.value);
  if (auto === null) {
    hint.textContent = "Isi ongkir final — total final terhitung otomatis (subtotal + ongkir final), tetap bisa diubah manual.";
  } else if (total !== null && total !== auto) {
    hint.textContent = `Total manual ${rupiah(total)} berbeda ${rupiah(Math.abs(total - auto))} dari hitungan otomatis ${rupiah(auto)} (subtotal ${rupiah(o.subtotal || 0)} + ongkir final ${rupiah(ongkir)})${o.hasAskPrice ? " — belum termasuk item tanya harga" : ""}.`;
  } else {
    hint.textContent = `Total otomatis: subtotal ${rupiah(o.subtotal || 0)} + ongkir final ${rupiah(ongkir)} = ${rupiah(auto)}${o.hasAskPrice ? " (belum termasuk item tanya harga)" : ""}. Ubah total manual bila perlu.`;
  }
}
$("order-list").addEventListener("input", (e) => {
  const ongkirEl = e.target.closest('[id^="ord-ongkir-"]');
  if (ongkirEl) { syncOrderTotal(ongkirEl.id.slice("ord-ongkir-".length), { fromOngkir: true }); return; }
  const totalEl = e.target.closest('[id^="ord-total-"]');
  if (totalEl && !totalEl.id.startsWith("ord-total-hint-")) {
    totalEl.dataset.manual = "1";
    syncOrderTotal(totalEl.id.slice("ord-total-".length));
  }
});
$("order-list").addEventListener("click", async (e) => {
  const toggle = e.target.closest("[data-order-toggle]");
  if (toggle) {
    openOrderId = openOrderId === toggle.dataset.orderToggle ? null : toggle.dataset.orderToggle;
    renderOrders();
    if (openOrderId) {
      const o = orders.find((x) => x.orderNumber === openOrderId);
      const totalEl = $(`ord-total-${openOrderId}`);
      const ongkirEl = $(`ord-ongkir-${openOrderId}`);
      // Total tersimpan yang beda dari hitungan = override manual lama.
      if (o && totalEl && ongkirEl && totalEl.value !== "" && ongkirEl.value !== "" &&
          Number(totalEl.value) !== (o.subtotal || 0) + Number(ongkirEl.value)) {
        totalEl.dataset.manual = "1";
      }
      syncOrderTotal(openOrderId);
    }
    return;
  }
  const wa = e.target.closest("[data-order-wa]");
  if (wa) {
    const id = wa.dataset.orderWa;
    const o = orders.find((x) => x.orderNumber === id);
    if (o) {
      const totalRaw = $(`ord-total-${id}`)?.value;
      wa.href = orderWaLink(o, {
        status: $(`ord-status-${id}`)?.value || o.status,
        resi: $(`ord-resi-${id}`)?.value.trim() ?? o.resi,
        totalFinal: totalRaw === "" || totalRaw === undefined ? null : Number(totalRaw),
      });
    }
    return;
  }
  const save = e.target.closest("[data-order-save]");
  if (save) {
    const id = save.dataset.orderSave;
    const m = $(`ord-msg-${id}`);
    const numOrNull = (v) => (v === "" ? null : Number(v));
    syncOrderTotal(id, { fromOngkir: true });
    save.disabled = true;
    try {
      const { res, body } = await apiJson(`/api/orders?id=${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          status: $(`ord-status-${id}`).value,
          ongkirFinal: numOrNull($(`ord-ongkir-${id}`).value),
          totalFinal: numOrNull($(`ord-total-${id}`).value),
          resi: $(`ord-resi-${id}`).value.trim(),
        }),
      });
      if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
      if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
      orders = orders.map((o) => (o.orderNumber === id ? body.order : o));
      renderOrders();
      const m2 = $(`ord-msg-${id}`);
      if (m2) { m2.textContent = "Pesanan tersimpan."; m2.className = "msg ok"; }
    } catch (err) {
      if (m) { m.textContent = err.message || "Gagal menyimpan pesanan."; m.className = "msg error"; }
      save.disabled = false;
    }
    return;
  }
  const del = e.target.closest("[data-order-delete]");
  if (del) {
    const id = del.dataset.orderDelete;
    const target = orders.find((x) => x.orderNumber === id);
    const fileCount = target?.files?.length || 0;
    if (!confirm(`Hapus pesanan ${id}? Tindakan ini tidak bisa dibatalkan.${fileCount ? ` ${fileCount} file desain terupload ikut terhapus permanen.` : ""}`)) return;
    try {
      const { res, body } = await apiJson(`/api/orders?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
      if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
      orders = orders.filter((o) => o.orderNumber !== id);
      if (openOrderId === id) openOrderId = null;
      renderOrders();
      $("orders-msg").textContent = `Pesanan ${id} dihapus.`;
      $("orders-msg").className = "msg ok";
    } catch (err) {
      $("orders-msg").textContent = err.message || "Gagal menghapus pesanan.";
      $("orders-msg").className = "msg error";
    }
  }
});


// ---------- resi + label otomatis (Komerce Shipping Delivery) ----------
let deliverySettings = { shipperName: "Cetak Online Palembang",
  pickupAddress: "Jl. Kencana IX No.22, Lebong Gajah, Kec. Sematang Borang, Kota Palembang, Sumatera Selatan 30961",
  pickupPhone: "085758300344", pickupVehicle: "Motor", labelSize: "10x10", originDestinationId: "" };
let deliveryStatus = { configured: false, env: "production", couriers: [], activationSteps: [] };
let deliveryBookOrderId = null;

async function loadDeliveryStatus() {
  try {
    const { res, body } = await apiJson("/api/delivery?action=status");
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    deliveryStatus = body;
    if (body.settings) deliverySettings = body.settings;
  } catch (err) {
    deliveryStatus = { configured: false, env: "production", couriers: [], activationSteps: [], error: err.message };
  }
  renderDeliverySettings();
  renderOrders();
}
function renderDeliverySettings() {
  const statusEl = $("delivery-status");
  if (!statusEl) return;
  statusEl.innerHTML = deliveryStatus.configured
    ? `✅ <strong>Terhubung</strong> ke Komerce Shipping Delivery (<strong>${esc(deliveryStatus.env)}</strong>${deliveryStatus.env === "sandbox" ? " — resi sandbox bukan resi sungguhan" : ""}). Booking di detail pesanan akan memotong saldo Komerce.`
    : `⚠️ <strong>Belum terhubung</strong> — API key Shipping Delivery belum diatur di server, jadi resi otomatis belum bisa booking. Label manual tetap bisa dicetak.`;
  const act = $("delivery-activation");
  if (act) {
    act.hidden = deliveryStatus.configured;
    const steps = deliveryStatus.activationSteps || [];
    $("delivery-activation-steps").innerHTML = steps.map((s) => `<li>${esc(s)}</li>`).join("");
  }
  $("del-shipper").value = deliverySettings.shipperName || "";
  $("del-address").value = deliverySettings.pickupAddress || "";
  $("del-phone").value = deliverySettings.pickupPhone || "";
  $("del-vehicle").value = deliverySettings.pickupVehicle || "Motor";
  $("del-label-size").value = deliverySettings.labelSize || "10x10";
  $("del-origin-id").value = deliverySettings.originDestinationId || "";
}
$("delivery-settings-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("del-msg");
  try {
    const { res, body } = await apiJson("/api/delivery?action=settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        shipperName: $("del-shipper").value, pickupAddress: $("del-address").value,
        pickupPhone: $("del-phone").value, pickupVehicle: $("del-vehicle").value,
        labelSize: $("del-label-size").value, originDestinationId: $("del-origin-id").value,
      }),
    });
    if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    deliverySettings = body.settings;
    msg.textContent = "Pengaturan resi otomatis tersimpan.";
    msg.className = "msg ok";
    renderOrders();
  } catch (err) {
    msg.textContent = err.message || "Gagal menyimpan pengaturan resi otomatis.";
    msg.className = "msg error";
  }
});

function closeDeliveryOverlay() { $("delivery-overlay").hidden = true; deliveryBookOrderId = null; }
document.querySelectorAll("[data-delivery-close]").forEach((el) =>
  el.addEventListener("click", closeDeliveryOverlay));

async function openDeliveryBook(id) {
  const o = orders.find((x) => x.orderNumber === id);
  if (!o) return;
  deliveryBookOrderId = id;
  $("delivery-overlay").hidden = false;
  $("delivery-order-summary").textContent = `Memuat data pesanan ${id}…`;
  $("del-book-msg").textContent = "";
  try {
    const { res, body } = await apiJson(`/api/delivery?action=preview&id=${encodeURIComponent(id)}`);
    if (res.status === 401) { closeDeliveryOverlay(); showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    const p = body.preview;
    deliveryStatus = { ...deliveryStatus, configured: p.configured, env: p.env,
      couriers: p.couriers, activationSteps: p.activationSteps };
    if (p.settings) deliverySettings = p.settings;
    $("delivery-order-summary").innerHTML =
      `Pesanan <strong>${esc(o.orderNumber)}</strong> · ${esc(o.customer?.name || "")} · tujuan ${esc(p.destinationLabel || o.customer?.city || "")}` +
      `<br>Ekspedisi pilihan pembeli: <strong>${esc(p.courierText || "-")}</strong>` +
      (p.shippingCostEstimate ? ` · ongkir estimasi ${rupiah(p.shippingCostEstimate)}` : " · ongkir belum ada");
    const actBox = $("delivery-activation-box");
    if (!p.configured) {
      actBox.hidden = false;
      actBox.innerHTML = `<strong>Resi otomatis belum aktif.</strong> API key Shipping Delivery Komerce belum diatur di server (berbeda dari API key cek ongkir).` +
        `<ol>${(p.activationSteps || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` +
        `Sementara itu tutup jendela ini dan pakai <strong>Cetak Label Manual</strong> di detail pesanan.`;
    } else actBox.hidden = true;
    const probBox = $("delivery-problems");
    const problems = [...(p.problems || [])];
    if (p.alreadyBooked) problems.push("Pesanan ini sudah dibooking di Komerce. Batalkan dulu bila mau booking ulang.");
    probBox.hidden = !problems.length;
    probBox.innerHTML = problems.map((s) => `• ${esc(s)}`).join("<br>");
    const courierSel = $("del-book-courier");
    courierSel.innerHTML = (p.couriers || []).map((c) =>
      `<option value="${esc(c.code)}">${esc(c.label)}</option>`).join("");
    if (p.mapped?.courier) courierSel.value = p.mapped.courier;
    $("del-book-service").value = p.mapped?.service || "";
    $("del-book-mapped").textContent = p.mapped?.supported
      ? `Terpetakan dari pilihan pembeli: ${p.mapped.courier} ${p.mapped.service}. Kode layanan bisa diubah bila Komerce menolaknya.`
      : (p.mapped?.reason || "");
    $("del-book-weight").value = p.weightGram || "";
    $("del-book-cost").value = p.shippingCostEstimate ?? "";
    const when = new Date(Date.now() + 2 * 3600 * 1000);
    $("del-book-date").value = when.toISOString().slice(0, 10);
    $("del-book-time").value = `${String(when.getHours()).padStart(2, "0")}:${String(when.getMinutes()).padStart(2, "0")}`;
    $("del-book-vehicle").value = deliverySettings.pickupVehicle || "Motor";
    $("del-book-submit").disabled = !p.configured || !p.eligible || p.alreadyBooked;
  } catch (err) {
    $("delivery-order-summary").textContent = err.message || "Data pesanan gagal dimuat.";
    $("del-book-submit").disabled = true;
  }
}
$("delivery-book-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = deliveryBookOrderId;
  if (!id) return;
  const btn = $("del-book-submit");
  const msg = $("del-book-msg");
  if (!confirm(`Booking pengiriman pesanan ${id} sekarang? Saldo Komerce akan terpotong ${rupiah(Number($("del-book-cost").value) || 0)} dan kurir diminta pickup ${$("del-book-date").value} ${$("del-book-time").value}.`)) return;
  btn.disabled = true;
  msg.textContent = "Booking ke Komerce + meminta pickup…";
  msg.className = "msg";
  try {
    const { res, body } = await apiJson(`/api/delivery?action=book&id=${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        courier: $("del-book-courier").value, service: $("del-book-service").value.trim(),
        weightGram: Number($("del-book-weight").value), shippingCost: Number($("del-book-cost").value),
        pickupDate: $("del-book-date").value, pickupTime: $("del-book-time").value,
        pickupVehicle: $("del-book-vehicle").value,
      }),
    });
    if (res.status === 401) { closeDeliveryOverlay(); showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    orders = orders.map((o) => (o.orderNumber === id ? body.order : o));
    closeDeliveryOverlay();
    renderOrders();
    const m = $(`ord-msg-${id}`);
    if (m) {
      m.textContent = body.pickupError ||
        `Resi terbit: ${body.order.resi}. Klik Cetak Label Komerce, tempel di paket, kurir pickup sesuai jadwal.`;
      m.className = body.pickupError ? "msg error" : "msg ok";
    }
    showOrderToast(body.pickupError ? `⚠️ Booking ${id} tersimpan, pickup belum berhasil` : `🚚 Resi ${body.order.resi} terbit untuk ${id}`);
  } catch (err) {
    msg.textContent = err.message || "Booking gagal.";
    msg.className = "msg error";
    btn.disabled = false;
  }
});

// Tombol resi/label di detail pesanan (delegasi klik daftar pesanan).
$("order-list").addEventListener("click", async (e) => {
  const internalCreate = e.target.closest("[data-internal-create]");
  if (internalCreate) {
    const id = internalCreate.dataset.internalCreate;
    if (!confirm(`Buat nomor resi internal untuk pesanan ${id}? Status pesanan menjadi Dikirim dan labelnya siap cetak. Nomor ini nomor toko, bukan resi resmi ekspedisi.`)) return;
    internalCreate.disabled = true;
    try {
      const { res, body } = await apiJson(`/api/delivery?action=internal-resi&id=${encodeURIComponent(id)}`, { method: "POST" });
      if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
      if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
      orders = orders.map((o) => (o.orderNumber === id ? body.order : o));
      renderOrders();
      const m = $(`ord-msg-${id}`);
      if (m) { m.textContent = `No. Resi internal terbit: ${body.order.internalResi}. Klik Cetak Label Resi Internal, tempel di paket.`; m.className = "msg ok"; }
      showOrderToast(`🧾 No. Resi ${body.order.internalResi} terbit untuk ${id}`);
    } catch (err) {
      const m = $(`ord-msg-${id}`);
      if (m) { m.textContent = err.message || "Gagal membuat nomor resi."; m.className = "msg error"; }
      internalCreate.disabled = false;
    }
    return;
  }
  const internalLabel = e.target.closest("[data-internal-label]");
  if (internalLabel) {
    const id = internalLabel.dataset.internalLabel;
    const o = orders.find((x) => x.orderNumber === id);
    const size = $(`ord-label-size-${id}`)?.value || deliverySettings.labelSize || "10x10";
    window.open(`/api/delivery?action=manual-label&kind=internal&id=${encodeURIComponent(id)}&size=${encodeURIComponent(size)}&resi=${encodeURIComponent(o?.internalResi || "")}`, "_blank", "noopener");
    return;
  }
  const internalDelete = e.target.closest("[data-internal-delete]");
  if (internalDelete) {
    const id = internalDelete.dataset.internalDelete;
    const o = orders.find((x) => x.orderNumber === id);
    if (!confirm(`Hapus nomor resi internal ${o?.internalResi || ""} dari pesanan ${id}? Pembeli tidak bisa lagi melacak memakai nomor itu.`)) return;
    internalDelete.disabled = true;
    try {
      const { res, body } = await apiJson(`/api/delivery?action=internal-resi-delete&id=${encodeURIComponent(id)}`, { method: "POST" });
      if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
      if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
      orders = orders.map((x) => (x.orderNumber === id ? body.order : x));
      renderOrders();
      const m = $(`ord-msg-${id}`);
      if (m) { m.textContent = "Nomor resi internal dihapus."; m.className = "msg ok"; }
    } catch (err) {
      const m = $(`ord-msg-${id}`);
      if (m) { m.textContent = err.message || "Gagal menghapus nomor resi."; m.className = "msg error"; }
      internalDelete.disabled = false;
    }
    return;
  }
  const book = e.target.closest("[data-delivery-book]");
  if (book) { openDeliveryBook(book.dataset.deliveryBook); return; }
  const manual = e.target.closest("[data-delivery-manual]");
  if (manual) {
    const id = manual.dataset.deliveryManual;
    const size = $(`ord-label-size-${id}`)?.value || deliverySettings.labelSize || "10x10";
    const resi = $(`ord-resi-${id}`)?.value.trim() || "";
    window.open(`/api/delivery?action=manual-label&id=${encodeURIComponent(id)}&size=${encodeURIComponent(size)}&resi=${encodeURIComponent(resi)}`, "_blank", "noopener");
    return;
  }
  const label = e.target.closest("[data-delivery-label]");
  if (label) {
    const id = label.dataset.deliveryLabel;
    const size = $(`ord-label-size-${id}`)?.value || deliverySettings.labelSize || "10x10";
    window.open(`/api/delivery?action=label&id=${encodeURIComponent(id)}&size=${encodeURIComponent(size)}`, "_blank", "noopener");
    return;
  }
  const cancel = e.target.closest("[data-delivery-cancel]");
  if (cancel) {
    const id = cancel.dataset.deliveryCancel;
    if (!confirm(`Batalkan booking pengiriman Komerce untuk pesanan ${id}? Hanya bisa bila paket belum dijemput kurir.`)) return;
    cancel.disabled = true;
    try {
      const { res, body } = await apiJson(`/api/delivery?action=cancel&id=${encodeURIComponent(id)}`, { method: "POST" });
      if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
      if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
      orders = orders.map((o) => (o.orderNumber === id ? body.order : o));
      renderOrders();
      const m = $(`ord-msg-${id}`);
      if (m) { m.textContent = "Booking pengiriman dibatalkan. Pesanan kembali ke status Produksi."; m.className = "msg ok"; }
    } catch (err) {
      const m = $(`ord-msg-${id}`);
      if (m) { m.textContent = err.message || "Pembatalan gagal."; m.className = "msg error"; }
      cancel.disabled = false;
    }
  }
});


// ---------- nota / SPK (website + datang langsung) ----------
const NOTA_OFFICER_KEY = "cop-admin-nota-officer-v1";
const NOTA_WIDTH_KEY = "cop-admin-nota-width-v1";
const NOTA_PAY_LABELS = { belum: "BELUM DIBAYAR", dp: "DP", lunas: "LUNAS", batal: "BATAL" };
const NOTA_SOURCE_LABELS = { website: "WEBSITE", langsung: "DATANG LANGSUNG", whatsapp: "WHATSAPP" };
let notas = [];
let notaSearchQuery = "";
let notaFooterText = null;
let notaFooterDefault = "";
let notaFooterDirty = false;
function notaWidth() {
  return localStorage.getItem(NOTA_WIDTH_KEY) === "58" ? "58" : "80";
}
function notaOfficer() {
  return localStorage.getItem(NOTA_OFFICER_KEY) || "";
}
function notaPrintUrl(notaNumber, width) {
  return `/api/nota?action=print&id=${encodeURIComponent(notaNumber)}&width=${encodeURIComponent(width || notaWidth())}`;
}
function notaDownloadUrl(notaNumber, width) {
  return `/api/nota?action=download&id=${encodeURIComponent(notaNumber)}&width=${encodeURIComponent(width || notaWidth())}`;
}
function saveDownloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
// Download Nota (PDF thermal dari server; wajib login admin).
async function downloadNotaPdf(notaNumber, width, btn) {
  const old = btn?.textContent;
  if (btn) { btn.disabled = true; btn.textContent = "Mengunduh…"; }
  try {
    const res = await fetch(notaDownloadUrl(notaNumber, width), {
      headers: { Accept: "application/pdf" },
    });
    if (res.status === 401) { showLogin("Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(`Server menjawab ${res.status}.`);
    saveDownloadBlob(await res.blob(), `nota-${notaNumber}.pdf`);
    showOrderToast(`⬇ Nota ${notaNumber} terunduh (PDF)`);
  } catch (err) {
    showOrderToast(`Download nota gagal: ${err.message || "coba lagi sebentar"}`);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = old; }
  }
}
// Download gambar PNG nota (untuk dikirim ke pelanggan via WhatsApp):
// digambar di canvas oleh nota-png.js, tanpa pustaka/CDN luar.
async function downloadNotaPng(nota, width, btn) {
  const old = btn?.textContent;
  if (btn) { btn.disabled = true; btn.textContent = "Membuat gambar…"; }
  try {
    if (!nota?.notaNumber) throw new Error("data nota tidak ditemukan");
    if (typeof window.copNotaPngBlob !== "function") {
      throw new Error("pembuat gambar belum termuat, muat ulang halaman admin");
    }
    const blob = await window.copNotaPngBlob(
      { ...nota, footerText: nota.footerText ?? notaFooterText ?? undefined }, width);
    saveDownloadBlob(blob, `nota-${nota.notaNumber}.png`);
    showOrderToast(`⬇ Gambar nota ${nota.notaNumber} terunduh (PNG)`);
  } catch (err) {
    showOrderToast(`Gambar nota gagal dibuat: ${err.message || "pakai Download PDF saja"}`);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = old; }
  }
}
function notaItemRowHtml(it = {}) {
  return `<div class="nota-item-row">
    <label>Nama pekerjaan<input class="nota-it-name" maxlength="200" placeholder="Mis. Print k260" value="${esc(it.name || "")}"></label>
    <label>Keterangan / spek<input class="nota-it-detail" maxlength="300" placeholder="Mis. 1 sisi · alesa" value="${esc(it.detail || "")}"></label>
    <label>Qty<input class="nota-it-qty" type="number" min="0" step="any" value="${it.qty ?? 1}"></label>
    <label>Harga satuan (Rp)<input class="nota-it-price" type="number" min="0" step="1" value="${it.unitPrice ?? ""}" placeholder="2300"></label>
    <span class="nota-item-subtotal"></span>
    <button class="btn btn-danger-ghost" type="button" data-nota-item-remove>Hapus</button>
  </div>`;
}
function readNotaFormItems() {
  return [...document.querySelectorAll(".nota-item-row")].map((row) => ({
    name: row.querySelector(".nota-it-name").value.trim(),
    detail: row.querySelector(".nota-it-detail").value.trim(),
    qty: Number(row.querySelector(".nota-it-qty").value),
    unitPrice: row.querySelector(".nota-it-price").value === ""
      ? null : Number(row.querySelector(".nota-it-price").value),
  })).filter((it) => it.name || it.detail || it.unitPrice);
}
function notaFormTotals() {
  const items = readNotaFormItems();
  const subtotal = items.reduce((sum, it) =>
    sum + (Number.isFinite(it.qty) && Number.isFinite(it.unitPrice)
      ? Math.round(it.qty * it.unitPrice) : 0), 0);
  const discount = Number($("nota-discount")?.value) || 0;
  const shipping = Number($("nota-shipping")?.value) || 0;
  return { items, subtotal, discount, shipping, total: subtotal + shipping - discount };
}
function renderNotaFormPreview() {
  document.querySelectorAll(".nota-item-row").forEach((row) => {
    const qty = Number(row.querySelector(".nota-it-qty").value);
    const price = Number(row.querySelector(".nota-it-price").value);
    row.querySelector(".nota-item-subtotal").textContent =
      Number.isFinite(qty) && Number.isFinite(price) && price > 0
        ? rupiah(Math.round(qty * price)) : "";
  });
  const t = notaFormTotals();
  const payStatus = $("nota-paystatus")?.value || "belum";
  const dp = Number($("nota-dp")?.value) || 0;
  $("nota-dp-wrap").hidden = payStatus !== "dp";
  $("nota-total-preview").textContent =
    `Subtotal ${rupiah(t.subtotal)}` +
    (t.shipping ? ` + ongkir ${rupiah(t.shipping)}` : "") +
    (t.discount ? ` − diskon ${rupiah(t.discount)}` : "") +
    ` = TOTAL ${rupiah(t.total)}` +
    (payStatus === "dp" ? ` · DP ${rupiah(dp)} · sisa ${rupiah(Math.max(0, t.total - dp))}` : "") +
    ` · ${NOTA_PAY_LABELS[payStatus]}`;
}
function resetNotaForm() {
  $("nota-name").value = "";
  $("nota-phone").value = "";
  $("nota-source").value = "langsung";
  $("nota-officer").value = notaOfficer();
  $("nota-deadline").value = "";
  $("nota-width").value = notaWidth();
  $("nota-item-rows").innerHTML = notaItemRowHtml();
  $("nota-discount").value = 0;
  $("nota-shipping").value = 0;
  $("nota-paystatus").value = "belum";
  $("nota-dp").value = "";
  $("nota-paymethod").value = "";
  $("nota-note").value = "";
  $("nota-msg").textContent = "";
  if ($("nota-catalog-search")) $("nota-catalog-search").value = "";
  if ($("nota-catalog-results")) $("nota-catalog-results").hidden = true;
  closeNotaVariantPicker();
  renderNotaFormPreview();
}
async function submitNota(printAfter) {
  const msg = $("nota-msg");
  const officer = $("nota-officer").value.trim();
  const width = $("nota-width").value;
  try { localStorage.setItem(NOTA_OFFICER_KEY, officer); } catch { /* abaikan */ }
  try { localStorage.setItem(NOTA_WIDTH_KEY, width); } catch { /* abaikan */ }
  const win = printAfter ? window.open("", "_blank") : null;
  const payload = {
    customerName: $("nota-name").value.trim(),
    phone: $("nota-phone").value.trim(),
    source: $("nota-source").value,
    officer,
    deadline: $("nota-deadline").value,
    items: readNotaFormItems(),
    discount: Number($("nota-discount").value) || 0,
    shippingCost: Number($("nota-shipping").value) || 0,
    payStatus: $("nota-paystatus").value,
    dpAmount: Number($("nota-dp").value) || 0,
    payMethod: $("nota-paymethod").value,
    note: $("nota-note").value.trim(),
  };
  $("nota-save-print").disabled = true;
  $("nota-save").disabled = true;
  msg.textContent = "Menyimpan nota…"; msg.className = "msg";
  try {
    const { res, body } = await apiJson("/api/nota", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.status === 401) { win?.close(); showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    notas = [body.nota, ...notas.filter((n) => n.notaNumber !== body.nota.notaNumber)];
    renderNotas();
    msg.textContent = `Nota ${body.nota.notaNumber} tersimpan (${NOTA_PAY_LABELS[body.nota.payStatus]}).`;
    msg.className = "msg ok";
    showOrderToast(`🧾 Nota ${body.nota.notaNumber} dibuat`);
    if (printAfter && win) win.location.href = notaPrintUrl(body.nota.notaNumber, width);
    
resetNotaForm();
    $("nota-name").focus();
  } catch (err) {
    win?.close();
    msg.textContent = err.message || "Nota gagal disimpan.";
    msg.className = "msg error";
  } finally {
    $("nota-save-print").disabled = false;
    $("nota-save").disabled = false;
  }
}
// ---------- promo musiman countdown (menu Promo) ----------
// Tersimpan server (KV) lewat /api/promo dan langsung berlaku;
// tidak ikut draft/Simpan & terbitkan katalog.
function promoLocalInputValue(iso) {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "";
  const d = new Date(t);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function promoFromForm() {
  const toIso = (v) => (v ? new Date(v).toISOString() : "");
  return {
    enabled: $("promo-enabled").checked,
    title: $("promo-title-input").value.trim(),
    text: $("promo-text").value.trim(),
    linkLabel: $("promo-link-label").value.trim() || "Lihat katalog",
    linkUrl: $("promo-link-url").value.trim() || "#katalog",
    startsAt: toIso($("promo-starts").value),
    endsAt: toIso($("promo-ends").value),
  };
}
function renderPromoPreview() {
  const box = $("promo-preview");
  if (!box) return;
  const promo = promoFromForm();
  const now = Date.now();
  const starts = Date.parse(promo.startsAt || "");
  const ends = Date.parse(promo.endsAt || "");
  const status = !promo.enabled ? "Banner sedang disembunyikan."
    : !promo.title ? "Isi judul promo dulu."
    : !Number.isFinite(ends) ? "Isi tanggal berakhir dulu."
    : ends <= now ? "Waktu promo sudah berakhir — banner tidak tampil."
    : Number.isFinite(starts) && starts > now ? "Promo belum mulai — banner tampil saat waktu mulai tiba."
    : "Promo sedang tampil di beranda.";
  $("promo-status").textContent = status;
  if (!promo.title) { box.innerHTML = ""; return; }
  const diff = Math.max(0, (Number.isFinite(ends) ? ends : now) - now);
  const d = Math.floor(diff / 86400000);
  const h = Math.floor(diff % 86400000 / 3600000);
  const m = Math.floor(diff % 3600000 / 60000);
  box.innerHTML = `<div class="promo-preview-inner">
    <div><p class="promo-preview-kicker">Promo toko</p><strong>${esc(promo.title)}</strong>
    ${promo.text ? `<p>${esc(promo.text)}</p>` : ""}</div>
    <div class="promo-preview-side"><span>${d} hari ${h} jam ${m} menit lagi</span>
    <span class="promo-preview-btn">${esc(promo.linkLabel)}</span></div></div>`;
}
async function loadPromoSettings() {
  if (!$("promo-form")) return;
  try {
    const { res, body } = await apiJson("/api/promo");
    if (!res.ok) return;
    const promo = body?.promo || {};
    $("promo-enabled").checked = promo.enabled === true;
    $("promo-title-input").value = promo.title || "";
    $("promo-text").value = promo.text || "";
    $("promo-link-label").value = promo.linkLabel || "";
    $("promo-link-url").value = promo.linkUrl || "";
    $("promo-starts").value = promoLocalInputValue(promo.startsAt);
    $("promo-ends").value = promoLocalInputValue(promo.endsAt);
    renderPromoPreview();
  } catch { /* form tetap kosong; promo publik tidak berubah */ }
}
$("promo-form")?.addEventListener("input", renderPromoPreview);
$("promo-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("promo-msg");
  msg.textContent = "Menyimpan promo…";
  try {
    const { res, body } = await apiJson("/api/promo", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ promo: promoFromForm() }),
    });
    if (!res.ok) { msg.textContent = body?.error || "Promo gagal disimpan."; return; }
    msg.textContent = body.active
      ? "Promo tersimpan dan sekarang tampil di beranda."
      : "Promo tersimpan. Banner tampil sesuai jadwal tampil/sembunyi di atas.";
    renderPromoPreview();
  } catch {
    msg.textContent = "Promo gagal disimpan — periksa koneksi lalu coba lagi.";
  }
});

function renderNotas() {
  const list = $("nota-list");
  if (!list) return;
  const q = notaSearchQuery.trim().toLowerCase();
  const qDigits = q.replace(/[^0-9]/g, "");
  const shown = notas.filter((n) => {
    if (!q) return true;
    const hay = `${n.notaNumber} ${n.customerName || ""} ${n.orderNumber || ""}`.toLowerCase();
    const phone = String(n.phone || "").replace(/[^0-9]/g, "");
    return hay.includes(q) || (qDigits && phone.includes(qDigits));
  });
  $("nota-count").textContent = notas.length
    ? (shown.length === notas.length ? `(${notas.length})` : `(${shown.length} dari ${notas.length})`) : "";
  $("nota-empty").hidden = shown.length > 0;
  $("nota-empty").textContent = notas.length
    ? "Tidak ada nota yang cocok dengan pencarian ini."
    : "Belum ada nota. Buat nota pertama dari form di atas, atau cetak nota dari detail pesanan website.";
  list.innerHTML = shown.map((n) => {
    const itemsSummary = (n.items || []).map((it) => `${it.name} ×${it.qty}`).join(", ");
    const sisa = n.payStatus === "dp" ? Math.max(0, (n.total || 0) - (n.dpAmount || 0)) : 0;
    return `<li class="order-row">
      <div class="order-head" style="cursor:default">
        <span class="order-main"><strong>${esc(n.notaNumber)}</strong>
          <small>${new Date(n.createdAt).toLocaleString("id-ID")} · ${esc(n.customerName || "")}${n.phone ? ` · ${esc(n.phone)}` : ""} · ${esc(NOTA_SOURCE_LABELS[n.source] || n.source || "")}${n.orderNumber ? ` · ${esc(n.orderNumber)}` : ""}${n.officer ? ` · FO ${esc(n.officer)}` : ""}</small>
          <small>${esc(itemsSummary)}${n.deadline ? ` · ambil ${esc(n.deadline)}` : ""}</small></span>
        <span class="order-side"><strong>${rupiah(n.total || 0)}${n.totalIsEstimate ? " (sementara)" : (n.askPriceExcluded ? " (belum termasuk tanya harga)" : "")}</strong>
          <span class="status-badge status-${esc(n.payStatus)}">${esc(NOTA_PAY_LABELS[n.payStatus] || n.payStatus)}${n.payStatus === "dp" ? ` · sisa ${rupiah(sisa)}` : ""}</span></span>
      </div>
      <div class="order-detail">
        <div class="form-actions nota-row-actions" style="justify-content:flex-start">
          <button class="btn btn-navy" type="button" data-nota-reprint="${esc(n.notaNumber)}">Cetak ulang</button>
          <button class="btn" type="button" data-nota-download="${esc(n.notaNumber)}">⬇ Download Nota (PDF)</button>
          <button class="btn" type="button" data-nota-png="${esc(n.notaNumber)}">⬇ Gambar (PNG)</button>
          ${n.payStatus !== "lunas" && n.payStatus !== "batal" ? `<button class="btn" type="button" data-nota-lunas="${esc(n.notaNumber)}">Tandai LUNAS</button>` : ""}
          ${n.payStatus === "belum" ? `<button class="btn" type="button" data-nota-dp="${esc(n.notaNumber)}">Catat DP</button>` : ""}
          ${n.payStatus !== "batal" ? `<button class="btn btn-danger-ghost" type="button" data-nota-cancel="${esc(n.notaNumber)}">Batalkan nota</button>` : ""}
        </div>
      </div>
    </li>`;
  }).join("");
}
// Tulisan bawah nota: pengaturan server (KV), berlaku nota website +
// manual pada cetak/PDF/PNG. Textarea tidak ditimpa saat sedang diedit.
function applyNotaFooter(footerText, defaultFooterText) {
  if (typeof footerText === "string") {
    notaFooterText = footerText;
    notas = notas.map((n) => ({ ...n, footerText }));
    const box = $("nota-footer-text");
    if (box && !notaFooterDirty) box.value = footerText;
  }
  if (typeof defaultFooterText === "string" && defaultFooterText) {
    notaFooterDefault = defaultFooterText;
  }
}
async function loadNotaFooter() {
  try {
    const { res, body } = await apiJson("/api/nota?action=settings");
    if (res.status === 401) return;
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    applyNotaFooter(body.footerText, body.defaultFooterText);
  } catch (err) {
    const msg = $("nota-footer-msg");
    if (msg && !notaFooterDirty) {
      msg.textContent = `Tulisan bawah nota gagal dimuat: ${err.message || "coba muat ulang"}`;
      msg.className = "msg error";
    }
  }
}
async function saveNotaFooter() {
  const box = $("nota-footer-text"), msg = $("nota-footer-msg"),
    btn = $("nota-footer-save");
  if (!box || !msg) return;
  if (btn) btn.disabled = true;
  msg.textContent = "Menyimpan tulisan bawah nota…"; msg.className = "msg";
  try {
    const { res, body } = await apiJson("/api/nota?action=settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ footerText: box.value }),
    });
    if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    notaFooterDirty = false;
    applyNotaFooter(body.footerText, body.defaultFooterText);
    msg.textContent = "✅ Tulisan bawah nota tersimpan — langsung berlaku untuk cetak, PDF, dan PNG nota berikutnya.";
    msg.className = "msg ok";
  } catch (err) {
    msg.textContent = err.message || "Tulisan bawah nota gagal disimpan.";
    msg.className = "msg error";
  } finally {
    if (btn) btn.disabled = false;
  }
}
async function loadNotas() {
  const msg = $("nota-list-msg");
  if (!msg) return;
  try {
    const { res, body } = await apiJson("/api/nota");
    if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    notas = Array.isArray(body.notas) ? body.notas : [];
    applyNotaFooter(body.footerText, body.defaultFooterText);
    renderNotas();
    loadNotaFooter();
    msg.textContent = notas.length ? `${notas.length} nota tersimpan.` : "";
    msg.className = "msg ok";
  } catch (err) {
    msg.textContent = err.message || "Daftar nota gagal dimuat.";
    msg.className = "msg error";
  }
}
async function patchNota(id, payload, okText) {
  const msg = $("nota-list-msg");
  try {
    const { res, body } = await apiJson(`/api/nota?id=${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return null; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    notas = notas.map((n) => (n.notaNumber === id ? body.nota : n));
    renderNotas();
    msg.textContent = okText; msg.className = "msg ok";
    return body.nota;
  } catch (err) {
    msg.textContent = err.message || "Nota gagal diubah.";
    msg.className = "msg error";
    return null;
  }
}
$("nota-form")?.addEventListener("submit", (e) => { e.preventDefault(); submitNota(true); });
$("nota-save")?.addEventListener("click", () => submitNota(false));
$("nota-reset")?.addEventListener("click", resetNotaForm);
$("nota-add-item")?.addEventListener("click", () => {
  $("nota-item-rows").insertAdjacentHTML("beforeend", notaItemRowHtml());
  renderNotaFormPreview();
});
$("nota-form")?.addEventListener("input", renderNotaFormPreview);
$("nota-form")?.addEventListener("change", renderNotaFormPreview);
$("nota-item-rows")?.addEventListener("click", (e) => {
  const remove = e.target.closest("[data-nota-item-remove]");
  if (!remove) return;
  const rows = document.querySelectorAll(".nota-item-row");
  if (rows.length <= 1) {
    remove.closest(".nota-item-row").querySelectorAll("input").forEach((i) => { i.value = i.classList.contains("nota-it-qty") ? 1 : ""; });
  } else {
    remove.closest(".nota-item-row").remove();
  }
  renderNotaFormPreview();
});
$("nota-search")?.addEventListener("input", (e) => {
  notaSearchQuery = e.target.value;
  renderNotas();
});
$("nota-refresh")?.addEventListener("click", loadNotas);
$("nota-footer-text")?.addEventListener("input", () => { notaFooterDirty = true; });
$("nota-footer-save")?.addEventListener("click", saveNotaFooter);
$("nota-footer-default")?.addEventListener("click", () => {
  const box = $("nota-footer-text"), msg = $("nota-footer-msg");
  if (!box) return;
  if (!notaFooterDefault) { loadNotaFooter(); return; }
  box.value = notaFooterDefault;
  notaFooterDirty = true;
  if (msg) {
    msg.textContent = "Teks awal dimuat — klik Simpan tulisan bawah nota untuk memakainya.";
    msg.className = "msg";
  }
  box.focus();
});
$("nota-list")?.addEventListener("click", async (e) => {
  const reprint = e.target.closest("[data-nota-reprint]");
  if (reprint) {
    window.open(notaPrintUrl(reprint.dataset.notaReprint, $("nota-width")?.value), "_blank", "noopener");
    return;
  }
  const download = e.target.closest("[data-nota-download]");
  if (download) {
    await downloadNotaPdf(download.dataset.notaDownload, $("nota-width")?.value, download);
    return;
  }
  const png = e.target.closest("[data-nota-png]");
  if (png) {
    await downloadNotaPng(notas.find((n) => n.notaNumber === png.dataset.notaPng), $("nota-width")?.value, png);
    return;
  }
  const lunas = e.target.closest("[data-nota-lunas]");
  if (lunas) {
    const id = lunas.dataset.notaLunas;
    if (!confirm(`Tandai nota ${id} LUNAS?`)) return;
    await patchNota(id, { payStatus: "lunas" }, `Nota ${id} ditandai LUNAS.`);
    return;
  }
  const dp = e.target.closest("[data-nota-dp]");
  if (dp) {
    const id = dp.dataset.notaDp;
    const n = notas.find((x) => x.notaNumber === id);
    const raw = prompt(`Nominal DP untuk nota ${id} (total ${rupiah(n?.total || 0)}):`);
    if (raw === null) return;
    const amount = Number(String(raw).replace(/[^0-9]/g, ""));
    if (!amount) { $("nota-list-msg").textContent = "Nominal DP tidak valid."; $("nota-list-msg").className = "msg error"; return; }
    await patchNota(id, { payStatus: "dp", dpAmount: amount }, `DP nota ${id} tercatat ${rupiah(amount)}.`);
    return;
  }
  const cancel = e.target.closest("[data-nota-cancel]");
  if (cancel) {
    const id = cancel.dataset.notaCancel;
    if (!confirm(`Batalkan nota ${id}? Nota tetap tersimpan sebagai riwayat BATAL dan nomornya tidak dipakai ulang.`)) return;
    try {
      const { res, body } = await apiJson(`/api/nota?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.status === 401) { showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
      if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
      notas = notas.map((n) => (n.notaNumber === id ? body.nota : n));
      renderNotas();
      $("nota-list-msg").textContent = `Nota ${id} dibatalkan.`;
      $("nota-list-msg").className = "msg ok";
    } catch (err) {
      $("nota-list-msg").textContent = err.message || "Nota gagal dibatalkan.";
      $("nota-list-msg").className = "msg error";
    }
  }
});
// Tombol Cetak / Download Nota / SPK di detail pesanan website.
$("order-list").addEventListener("click", async (e) => {
  const btn = e.target.closest(
    "[data-nota-print],[data-nota-download-order],[data-nota-png-order]");
  if (!btn) return;
  const mode = btn.hasAttribute("data-nota-download-order") ? "download"
    : btn.hasAttribute("data-nota-png-order") ? "png" : "print";
  const id = btn.dataset.notaPrint || btn.dataset.notaDownloadOrder ||
    btn.dataset.notaPngOrder;
  const width = $(`ord-nota-width-${id}`)?.value || notaWidth();
  try { localStorage.setItem(NOTA_WIDTH_KEY, width); } catch { /* abaikan */ }
  const win = mode === "print" ? window.open("", "_blank") : null;
  btn.disabled = true;
  try {
    const { res, body } = await apiJson(`/api/nota?action=from-order&id=${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ officer: notaOfficer() }),
    });
    if (res.status === 401) { win?.close(); showLogin(body?.error || "Sesi login habis. Silakan login lagi."); return; }
    if (!res.ok) throw new Error(body?.error || `Server menjawab ${res.status}.`);
    if (body.order) orders = orders.map((o) => (o.orderNumber === id ? body.order : o));
    else orders = orders.map((o) => (o.orderNumber === id ? { ...o, notaNumber: body.nota.notaNumber } : o));
    notas = [body.nota, ...notas.filter((n) => n.notaNumber !== body.nota.notaNumber)]
      .sort((a, b) => (b.seq || 0) - (a.seq || 0));
    renderOrders();
    renderNotas();
    if (mode === "print" && win) win.location.href = notaPrintUrl(body.nota.notaNumber, width);
    if (mode === "download") await downloadNotaPdf(body.nota.notaNumber, width, null);
    if (mode === "png") await downloadNotaPng(body.nota, width, null);
    const m = $(`ord-msg-${id}`);
    if (m) {
      m.textContent = mode === "print" ? `Nota ${body.nota.notaNumber} siap cetak.`
        : `Nota ${body.nota.notaNumber} diunduh.`;
      m.className = "msg ok";
    }
  } catch (err) {
    win?.close();
    const m = $(`ord-msg-${id}`);
    if (m) { m.textContent = err.message || "Nota gagal dibuat."; m.className = "msg error"; }
    btn.disabled = false;
  }
});
// ---------- nota manual: pilih produk katalog website ----------
// Sumber sama dengan website: produk lama terbit (published) + produk
// Shopee dengan override editan Erik, disaring visibilitas publik —
// produk tersembunyi tidak muncul. Harga/qty yang terisi adalah harga
// katalog saat dipilih; nota tersimpan memakai angka di form (kasir
// boleh mengubahnya, mis. harga khusus).
let notaPickEntry = null; // { p, source } produk yang variannya dipilih
function notaCatalogProducts() {
  const old = (published.products || []).map((p) => ({ p, source: "lama" }));
  const shopee = (shopeeCatalog.products || [])
    .map((p) => ({ p: effectiveShopeeProduct(p), source: "shopee" }));
  return [...shopee, ...old].filter(({ p }) => isVisibleProduct(p));
}
function notaCatalogSearch(query) {
  const tokens = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return notaCatalogProducts().filter(({ p }) => {
    const hay = (`${p.name} ${adminCatName(p.cat)} ${p.desc || ""} ` +
      `${(p.variants || []).map((v) => v.name).join(" ")}`).toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
}
function notaPickPriceText(p) {
  if (p.variants?.length) {
    const min = Math.min(...p.variants.map((v) => Number(v.price) || 0));
    return p.variants.length > 1 ? `mulai ${rupiah(min)}` : rupiah(min);
  }
  return p.price === null || p.price === undefined ? "Tanya harga" : rupiah(p.price);
}
function renderNotaCatalogResults() {
  const box = $("nota-catalog-results");
  const input = $("nota-catalog-search");
  if (!box || !input) return;
  const q = input.value.trim();
  if (!q) { box.hidden = true; box.innerHTML = ""; return; }
  const found = notaCatalogSearch(q);
  const shown = found.slice(0, 30);
  box.hidden = false;
  box.innerHTML = shown.length ? shown.map(({ p, source }) => `
    <button class="nota-pick-btn" type="button" data-nota-pick="${esc(p.slug)}" data-nota-pick-source="${source}">
      <span class="nota-pick-main"><strong>${esc(p.name)}</strong>
      <small>${esc(adminCatName(p.cat))}${p.variants?.length > 1 ? ` · ${p.variants.length} varian` : ""}${p.edited ? " · sudah diedit" : ""}${source === "shopee" && p.stockTotal === 0 ? " · stok habis di Shopee" : ""}</small></span>
      <span class="nota-pick-price">${esc(notaPickPriceText(p))}</span>
    </button>`).join("") +
    (found.length > shown.length
      ? `<div class="nota-pick-empty">Menampilkan ${shown.length} dari ${found.length} produk — persempit kata pencarian.</div>` : "")
    : `<div class="nota-pick-empty">Tidak ada produk tampil di website yang cocok dengan “${esc(q)}”.</div>`;
}
function closeNotaVariantPicker() {
  notaPickEntry = null;
  const box = $("nota-variant-picker");
  if (box) { box.hidden = true; box.innerHTML = ""; }
}
function renderNotaVariantList(query = "") {
  const list = $("nota-variant-list");
  if (!list || !notaPickEntry) return;
  const variants = notaPickEntry.p.variants || [];
  const tokens = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = variants.map((v, i) => ({ v, i })).filter(({ v }) =>
    tokens.every((t) => String(v.name).toLowerCase().includes(t)));
  list.innerHTML = shown.length ? shown.map(({ v, i }) => `
    <button class="nota-pick-btn" type="button" data-nota-variant="${i}">
      <span class="nota-pick-main"><strong>${esc(v.name)}</strong>
      <small>minimal beli ${Math.max(1, Math.floor(Number(v.min) || 1))}${Number(v.stock) > 0 ? "" : " · stok habis"}</small></span>
      <span class="nota-pick-price">${rupiah(v.price)}</span>
    </button>`).join("")
    : `<div class="nota-pick-empty">Tidak ada varian yang cocok.</div>`;
}
function openNotaVariantPicker(entry) {
  notaPickEntry = entry;
  const box = $("nota-variant-picker");
  if (!box) return;
  const variants = entry.p.variants || [];
  box.hidden = false;
  box.innerHTML = `
    <div class="nota-variant-head">
      <strong>Pilih varian: ${esc(entry.p.name)}</strong>
      <button class="btn" type="button" id="nota-variant-close">Batal</button>
    </div>
    ${variants.length > 12 ? `<input id="nota-variant-search" type="search" autocomplete="off" placeholder="Cari varian dari ${variants.length} varian…">` : ""}
    <div id="nota-variant-list" class="nota-variant-list"></div>`;
  renderNotaVariantList();
  $("nota-variant-close")?.addEventListener("click", closeNotaVariantPicker);
  $("nota-variant-search")?.addEventListener("input", (e) =>
    renderNotaVariantList(e.target.value));
  box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  $("nota-variant-search")?.focus();
}
function addNotaCatalogItem({ name, detail, qty, unitPrice }) {
  const rows = [...document.querySelectorAll(".nota-item-row")];
  const blank = rows.find((row) =>
    !row.querySelector(".nota-it-name").value.trim() &&
    !row.querySelector(".nota-it-detail").value.trim() &&
    !row.querySelector(".nota-it-price").value);
  let row = blank;
  if (!row) {
    $("nota-item-rows").insertAdjacentHTML("beforeend", notaItemRowHtml());
    row = document.querySelector(".nota-item-row:last-child");
  }
  row.querySelector(".nota-it-name").value = name;
  row.querySelector(".nota-it-detail").value = detail || "";
  row.querySelector(".nota-it-qty").value = qty;
  row.querySelector(".nota-it-price").value =
    unitPrice === null || unitPrice === undefined ? "" : unitPrice;
  renderNotaFormPreview();
  const msg = $("nota-msg");
  msg.textContent = `Item katalog masuk: ${name}${detail ? ` (${detail})` : ""} × ${qty}` +
    `${unitPrice === null || unitPrice === undefined ? " — harga tanya harga, isi harga satuannya" : ` @ ${rupiah(unitPrice)}`}. Jumlah/harga masih bisa diubah.`;
  msg.className = "msg ok";
  row.scrollIntoView({ block: "nearest", behavior: "smooth" });
  row.querySelector(".nota-it-qty").focus();
  row.querySelector(".nota-it-qty").select();
}
function pickNotaCatalogProduct(slug, source) {
  const entry = notaCatalogProducts()
    .find((e) => e.p.slug === slug && e.source === source);
  if (!entry) return;
  const { p } = entry;
  const variants = Array.isArray(p.variants) ? p.variants : [];
  if (variants.length > 1) { openNotaVariantPicker(entry); return; }
  closeNotaVariantPicker();
  if (variants.length === 1) {
    const v = variants[0];
    addNotaCatalogItem({
      name: p.name,
      detail: v.name && v.name !== p.name ? v.name : "",
      qty: Math.max(1, Math.floor(Number(v.min) || Number(p.minOrder) || 1)),
      unitPrice: Math.round(Number(v.price) || 0),
    });
  } else {
    addNotaCatalogItem({
      name: p.name, detail: "", qty: 1,
      unitPrice: p.price === null || p.price === undefined
        ? null : Math.round(Number(p.price) || 0),
    });
  }
}
let notaCatalogSearchTimer = null;
$("nota-catalog-search")?.addEventListener("input", () => {
  clearTimeout(notaCatalogSearchTimer);
  notaCatalogSearchTimer = setTimeout(renderNotaCatalogResults, 80);
});
$("nota-catalog-results")?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-nota-pick]");
  if (btn) pickNotaCatalogProduct(btn.dataset.notaPick, btn.dataset.notaPickSource);
});
$("nota-variant-picker")?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-nota-variant]");
  if (!btn || !notaPickEntry) return;
  const { p } = notaPickEntry;
  const v = (p.variants || [])[Number(btn.dataset.notaVariant)];
  if (!v) return;
  closeNotaVariantPicker();
  addNotaCatalogItem({
    name: p.name,
    detail: v.name || "",
    qty: Math.max(1, Math.floor(Number(v.min) || Number(p.minOrder) || 1)),
    unitPrice: Math.round(Number(v.price) || 0),
  });
});

resetNotaForm();

// ---------- dashboard: navigasi panel + ringkasan ----------
const DASH_PANELS = ["ringkasan", "pesanan", "nota", "produk", "kategori", "pembayaran", "promo", "pengiriman", "cara-pakai"];
function showPanel(name, pushHash = true) {
  if (!DASH_PANELS.includes(name)) name = "ringkasan";
  document.querySelectorAll("[data-panel]").forEach((el) =>
    el.classList.toggle("active", el.dataset.panel === name));
  document.querySelectorAll("[data-nav]").forEach((el) => {
    const on = el.dataset.nav === name;
    el.classList.toggle("active", on);
    if (on) el.setAttribute("aria-current", "page"); else el.removeAttribute("aria-current");
  });
  if (pushHash && location.hash !== `#admin/${name}`) history.replaceState(null, "", `#admin/${name}`);
  const main = document.querySelector(".dash-main");
  if (main) main.scrollIntoView({ block: "start", behavior: "smooth" });
}
function panelFromHash() {
  const h = location.hash.replace(/^#/, "");
  if (h === "cara-pakai") return "cara-pakai";
  const m = h.match(/^admin\/([a-z-]+)$/);
  return m && DASH_PANELS.includes(m[1]) ? m[1] : "ringkasan";
}
document.querySelectorAll("[data-nav]").forEach((el) =>
  el.addEventListener("click", () => showPanel(el.dataset.nav)));
document.querySelectorAll("[data-goto]").forEach((el) =>
  el.addEventListener("click", () => showPanel(el.dataset.goto)));
window.addEventListener("hashchange", () => showPanel(panelFromHash(), false));
showPanel(panelFromHash(), false);


// ---------- V15: count-up angka ringkasan + sidebar expand ----------
function countUp(el, target) {
  if (!el) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || el.dataset.counted === String(target)) { el.textContent = target; el.dataset.counted = String(target); return; }
  el.dataset.counted = String(target);
  const start = performance.now(), dur = 800;
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
(function sidebarToggle() {
  const dash = document.querySelector(".dash");
  const btn = document.getElementById("sidebar-toggle");
  if (!dash || !btn) return;
  try { if (localStorage.getItem("admin-sidebar-expanded") === "1") dash.classList.add("sidebar-expanded"); } catch {}
  btn.addEventListener("click", () => {
    const on = dash.classList.toggle("sidebar-expanded");
    btn.title = on ? "Ciutkan menu" : "Lebarkan menu";
    try { localStorage.setItem("admin-sidebar-expanded", on ? "1" : "0"); } catch {}
  });
})();

function renderStats() {
  if (!$("stat-products")) return;
  const all = allAdminProducts();
  const shownCount = all.filter(({ p }) => isVisibleProduct(p)).length;
  const ask = data.products.filter((p) => p.price === null || p.price === undefined).length;
  countUp($("stat-products"), all.length);
  $("stat-products-sub").textContent = `${shownCount} tampil di website · ${all.length - shownCount} sembunyi · ${ask} tanya harga (lama)`;
  countUp($("stat-categories"), data.categories.length + (shopeeCatalog.categories || []).length);
  let ords = [];
  try { ords = Array.isArray(orders) ? orders : []; } catch { ords = []; }
  const baru = ords.filter((o) => o.status === "baru").length;
  countUp($("stat-orders-new"), baru);
  countUp($("stat-orders-total"), ords.length);
  const badge = $("nav-orders-badge");
  badge.hidden = baru === 0;
  badge.textContent = baru;
  document.title = baru > 0 ? `(${baru} baru) ${ADMIN_TITLE}` : ADMIN_TITLE;
  const pay = normalizePayment(data.payment);
  $("stat-payment").textContent = `QR ${pay.qrLabel} · Transfer ${pay.bankName} a.n. ${pay.accountHolder}.`;
  const ship = normalizeShipping(data.shipping);
  const couriers = ship.couriers.filter((c) => c.active).map((c) => c.name);
  $("stat-shipping").textContent = `Dari ${ship.originCity}. Aktif: ${couriers.join(", ") || "tidak ada ekspedisi aktif"}.`;
  const byStatus = {};
  for (const o of ords) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  $("stat-order-status").textContent = ords.length
    ? Object.entries(byStatus).map(([st, n]) => `${ORDER_STATUS_LABELS[st] || st}: ${n}`).join(" · ")
    : "Belum ada pesanan masuk dari website.";
}

/* ===== V15 rework: bento overview, tema gelap, kategori sidebar ===== */
let activityTab = "semua";
const CAT_DOT_COLORS = ["#d7fa5a", "#5b3df0", "#d94f7a", "#7fb069", "#f2b544", "#4cc3ff", "#ff8a5c", "#b7a8ee", "#5ce1c8"];
function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
let calOffset = 0;
function renderCalendar() {
  const el = $("calendar"); if (!el) return;
  const now = new Date();
  const view = new Date(now.getFullYear(), now.getMonth() + calOffset, 1);
  const y = view.getFullYear(), m = view.getMonth();
  $("cal-title").textContent = view.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  $("hero-date").textContent = now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const first = new Date(y, m, 1), startDow = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  let html = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => `<span class="dow">${d}</span>`).join("");
  for (let i = 0; i < startDow; i++) html += `<span class="dim"></span>`;
  for (let d = 1; d <= days; d++) html += `<span class="${calOffset === 0 && d === now.getDate() ? "today" : ""}">${d}</span>`;
  el.innerHTML = html;
}
document.addEventListener("click", (e) => {
  if (e.target.id === "cal-prev") { calOffset--; renderCalendar(); }
  if (e.target.id === "cal-next") { calOffset++; renderCalendar(); }
});
function renderOverview() {
  if (!$("rev-today")) return;
  renderCalendar();
  const ords = Array.isArray(orders) ? orders : [];
  const nts = (Array.isArray(notas) ? notas : []).filter((n) => n.payStatus !== "batal");
  const ship = normalizeShipping(data.shipping);
  if (ship.openingHours) { $("info-hours").textContent = ship.openingHours; const chip = $("cal-chip"); if (chip) chip.textContent = "🕘 " + ship.openingHours; }
  const baru = ords.filter((o) => o.status === "baru").length;
  $("needs-text").textContent = baru
    ? `${baru} pesanan baru dari website menunggu konfirmasi harga & ongkir.`
    : "Tidak ada pesanan baru yang menunggu. Semua pesanan sudah ditindaklanjuti.";
  $("hero-mini").textContent = `${allAdminProducts().filter(({ p }) => isVisibleProduct(p)).length} produk tampil · ${baru} pesanan baru`;
  // Pendapatan hari ini dari nota (hindari hitung ganda nota website)
  const today = new Date();
  const todayNotas = nts.filter((n) => n.createdAt && sameDay(new Date(n.createdAt), today));
  const rev = todayNotas.reduce((s, n) => s + (Number(n.total) || 0), 0);
  $("rev-today").textContent = rupiah(rev);
  $("rev-sub").textContent = todayNotas.length ? `dari ${todayNotas.length} nota hari ini` : "belum ada nota hari ini";
  const yday = new Date(today); yday.setDate(today.getDate() - 1);
  const revY = nts.filter((n) => n.createdAt && sameDay(new Date(n.createdAt), yday)).reduce((s2, n) => s2 + (Number(n.total) || 0), 0);
  const delta = $("rev-delta");
  if (delta) {
    if (revY > 0) { const pct = Math.round(((rev - revY) / revY) * 100); delta.hidden = false; delta.textContent = `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct)}%`; delta.classList.toggle("down", pct < 0); }
    else delta.hidden = true;
  }
  const heroSub = $("hero-sub");
  if (heroSub) heroSub.textContent = `Pendapatan hari ini ${rupiah(rev)} dari ${todayNotas.length} nota, ${baru} pesanan baru menunggu konfirmasi. Terus jaga momentumnya.`;
  const groups = [["Lunas", "lunas", "#5b3df0"], ["DP", "dp", "#7fb069"], ["Belum bayar", "belum", "#d94f7a"]];
  const sums = groups.map(([, st]) => todayNotas.filter((n) => n.payStatus === st).reduce((s, n) => s + (Number(n.total) || 0), 0));
  const seg = $("rev-seg");
  [...seg.children].forEach((bar, i) => { bar.style.width = rev ? `${(sums[i] / rev) * 100}%` : "0%"; });
  $("rev-legend").innerHTML = groups.map(([label, , color], i) =>
    `<span><i style="background:${color}"></i>${label}<b>${rev ? Math.round((sums[i] / rev) * 100) : 0}%</b></span>`).join("");
  // Pertumbuhan: minggu ini (Sen-Min) vs minggu lalu, dari total nota
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const weekDays = [...Array(7)].map((_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
  const dayTotals = weekDays.map((d) => nts.filter((n) => n.createdAt && sameDay(new Date(n.createdAt), d)).reduce((s2, n) => s2 + (Number(n.total) || 0), 0));
  const thisWeek = dayTotals.reduce((a, b) => a + b, 0);
  const lastWeek = nts.filter((n) => { if (!n.createdAt) return false; const t = new Date(n.createdAt); const a = new Date(monday); a.setDate(monday.getDate() - 7); return t >= a && t < monday; }).reduce((s2, n) => s2 + (Number(n.total) || 0), 0);
  const gp = $("growth-pct");
  if (gp) gp.textContent = lastWeek > 0 ? `${thisWeek >= lastWeek ? "+" : ""}${Math.round(((thisWeek - lastWeek) / lastWeek) * 100)}%` : rupiah(thisWeek);
  const max = Math.max(1, ...dayTotals);
  const dow = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  $("growth-chart").innerHTML = weekDays.map((d, i) =>
    `<div class="growth-col ${sameDay(d, today) ? "today" : ""} ${i >= 4 ? "late" : ""}"><i style="height:${Math.max(6, (dayTotals[i] / max) * 92)}%" title="${rupiah(dayTotals[i])}"></i><small>${dow[i]}</small></div>`).join("");
  $("growth-sub").textContent = lastWeek > 0 ? `pendapatan nota vs minggu lalu (${rupiah(lastWeek)})` : "pendapatan nota minggu ini";
  // Fulfilment
  const fulfil = [["baru", "Baru"], ["produksi", "Produksi"], ["dikirim", "Dikirim"], ["selesai", "Selesai"]];
  $("fulfil-grid").innerHTML = fulfil.map(([st, label]) =>
    `<span><strong>${ords.filter((o) => o.status === st).length}</strong><small>${label}</small></span>`).join("");
  // Produk tampil teratas (katalog asli)
  const top = allAdminProducts().filter(({ p }) => isVisibleProduct(p)).slice(0, 5);
  $("top-products").innerHTML = top.length ? top.map(({ p }) => {
    const img = coverOf(p);
    const price = p.price === null || p.price === undefined ? "Tanya harga" : rupiah(p.price);
    return `<li>${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<img alt="">`}<span><strong>${esc(p.name)}</strong><small>${esc(adminCatName(p.cat))}</small></span><b>${price}</b></li>`;
  }).join("") : `<li class="empty-note">Belum ada produk tampil.</li>`;
  renderActivity();
  renderSidebarCats();
}
function renderActivity() {
  const el = $("activity-list"); if (!el) return;
  const ords = (Array.isArray(orders) ? orders : []).map((o) => ({
    kind: "pesanan", icon: "🧾", when: o.createdAt,
    title: `Pesanan ${o.orderNumber}`, sub: `${o.customer?.name || ""} · ${ORDER_STATUS_LABELS[o.status] || o.status}`,
  }));
  const nts = (Array.isArray(notas) ? notas : []).map((n) => ({
    kind: "nota", icon: "🖨", when: n.createdAt,
    title: `Nota ${n.notaNumber}`, sub: `${n.customerName || ""} · ${rupiah(n.total || 0)} · ${NOTA_PAY_LABELS[n.payStatus] || ""}`,
  }));
  const items = [...ords, ...nts]
    .filter((x) => activityTab === "semua" || x.kind === activityTab)
    .sort((a, b) => new Date(b.when || 0) - new Date(a.when || 0)).slice(0, 6);
  el.innerHTML = items.length ? items.map((x) =>
    `<li><i>${x.icon}</i><span><strong>${esc(x.title)}</strong><small>${esc(x.sub)}${x.when ? " · " + new Date(x.when).toLocaleDateString("id-ID", { day: "numeric", month: "short" }) : ""}</small></span></li>`).join("")
    : `<li class="empty-note">Belum ada aktivitas tercatat.</li>`;
}
document.querySelectorAll(".act-tab").forEach((btn) => btn.addEventListener("click", () => {
  activityTab = btn.dataset.act;
  document.querySelectorAll(".act-tab").forEach((b) => b.classList.toggle("active", b === btn));
  renderActivity();
}));
function renderSidebarCats() {
  const el = $("sidebar-cats"); if (!el) return;
  const cats = [...data.categories, ...(shopeeCatalog.categories || [])];
  const all = allAdminProducts();
  el.innerHTML = cats.slice(0, 9).map((c, i) =>
    `<button type="button" class="sidebar-cat" data-cat="${esc(c.id)}"><i style="background:${CAT_DOT_COLORS[i % CAT_DOT_COLORS.length]}"></i>${esc(c.name)}<b>${all.filter(({ p }) => p.cat === c.id).length}</b></button>`).join("");
  el.querySelectorAll("[data-cat]").forEach((btn) => btn.addEventListener("click", () => {
    showPanel("produk");
    const sel = $("filter-cat"); if (sel) { sel.value = btn.dataset.cat; sel.dispatchEvent(new Event("change")); }
  }));
}
/* tema gelap */
(function themeToggle() {
  const btn = $("theme-toggle");
  const apply = (dark) => { document.body.classList.toggle("dark", dark); if (btn) btn.title = dark ? "Mode terang" : "Mode gelap"; };
  try { apply(localStorage.getItem("admin-theme") === "dark"); } catch {}
  btn?.addEventListener("click", () => {
    const dark = !document.body.classList.contains("dark");
    apply(dark);
    try { localStorage.setItem("admin-theme", dark ? "dark" : "light"); } catch {}
    showOrderToast(dark ? "🌙 Mode gelap aktif" : "☀️ Mode terang aktif");
  });
})();
/* label vertikal rail mengikuti panel + overview ikut segar */
const PANEL_LABELS = { ringkasan: "Ringkasan", pesanan: "Pesanan", nota: "Nota / SPK", produk: "Produk", kategori: "Kategori", pembayaran: "Pembayaran", promo: "Promo", pengiriman: "Pengiriman", "cara-pakai": "Cara Pakai" };
const _showPanel = showPanel;
showPanel = function (name, push = true) {
  _showPanel(name, push);
  const rail = $("rail-label"); if (rail) rail.textContent = PANEL_LABELS[name] || name;
  const pub = document.querySelector(".publish-card");
  if (pub) pub.hidden = !["produk", "kategori", "pembayaran", "pengiriman", "promo"].includes(name);
};
showPanel(panelFromHash(), false);
const _renderStats = renderStats;
renderStats = function () { _renderStats(); renderOverview(); };
if (typeof renderNotas === "function") {
  const _renderNotas = renderNotas;
  renderNotas = function () { _renderNotas(); renderOverview(); };
}
renderOverview();

/* ===== Sidebar referensi: search ⌘K, logo/chevron, rel utilitas ===== */
(function sidebarExtras() {
  const dash = document.querySelector(".dash");
  if (!dash) return;
  const setExpanded = (on) => {
    dash.classList.toggle("sidebar-expanded", on);
    try { localStorage.setItem("admin-sidebar-expanded", on ? "1" : "0"); } catch {}
  };
  $("sidebar-logo-btn")?.addEventListener("click", () => { if (!dash.classList.contains("sidebar-expanded")) setExpanded(true); });
  $("sidebar-collapse")?.addEventListener("click", () => setExpanded(false));
  $("sidebar-dots")?.addEventListener("click", () => setExpanded(true));
  $("sidebar-cats-plus")?.addEventListener("click", () => showPanel("kategori"));
  $("rail-folder")?.addEventListener("click", () => showPanel("produk"));
  $("rail-plus")?.addEventListener("click", () => { showPanel("produk"); $("btn-add")?.click(); });
  const goSearch = (q) => {
    showPanel("produk");
    const input = $("search");
    if (input) { input.value = q; input.dispatchEvent(new Event("input", { bubbles: true })); }
  };
  $("sidebar-search-icon")?.addEventListener("click", () => { setExpanded(true); setTimeout(() => $("sidebar-search")?.focus(), 60); });
  let searchTimer;
  $("sidebar-search")?.addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    const q = e.target.value;
    searchTimer = setTimeout(() => goSearch(q), 350);
  });
  $("sidebar-search")?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); goSearch(e.target.value); $("search")?.focus(); } });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (window.innerWidth > 900) { setExpanded(true); setTimeout(() => $("sidebar-search")?.focus(), 60); }
      else { showPanel("produk"); setTimeout(() => $("search")?.focus(), 60); }
    }
  });
})();
