// Helper bersama Cloudflare Pages Functions — admin katalog Cetak Online PLG.
// Folder berawalan "_" tidak menjadi route publik di Pages Functions.
// TIDAK ada secret di file ini: email, password, dan kunci sesi dibaca dari
// environment variables Cloudflare (ADMIN_EMAIL, ADMIN_PASSWORD,
// SESSION_SECRET) yang diatur pemilik di dashboard Cloudflare.
import { FALLBACK_PRICE_CATALOG } from "./catalog-prices.js";
import { DEFAULT_HIDDEN_SLUGS } from "./visibility-defaults.js";

export const SESSION_COOKIE = "cop_admin_session";
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // 7 hari (detik)
export const CATALOG_KEY = "catalog";
export const VISIBILITY_KEY = "visibility";
export const MAX_CATALOG_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_IMAGES_PER_PRODUCT = 10; // galeri foto per produk

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

// ---------- perbandingan timing-safe ----------
// Kedua nilai di-hash dulu agar panjang asli tidak bocor lewat waktu proses.
async function sha256(text) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}
function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
export async function timingSafeEqualStr(a, b) {
  const [ha, hb] = await Promise.all([sha256(String(a)), sha256(String(b))]);
  return bytesEqual(ha, hb);
}

// ---------- token sesi bertanda tangan HMAC-SHA256 ----------
// Format: base64url(payloadJSON) + "." + base64url(HMAC(payload))
// Payload hanya berisi exp (waktu kedaluwarsa) — tanpa data sensitif.
function b64urlEncode(bytes) {
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
async function hmacKey(secret) {
  return crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"],
  );
}
export async function createSessionToken(secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  const payload = b64urlEncode(new TextEncoder().encode(
    JSON.stringify({ exp: nowSeconds + SESSION_MAX_AGE })));
  const key = await hmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
  return `${payload}.${b64urlEncode(sig)}`;
}
export async function verifySessionToken(token, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!token || !secret || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  try {
    const key = await hmacKey(secret);
    const expected = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
    if (!bytesEqual(expected, b64urlDecode(sig))) return false;
    const data = JSON.parse(new TextDecoder().decode(b64urlDecode(payload)));
    return Number.isFinite(data.exp) && data.exp > nowSeconds;
  } catch {
    return false;
  }
}

// ---------- cookie ----------
export function sessionCookieHeader(token) {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_MAX_AGE}; HttpOnly; Secure; SameSite=Lax`;
}
export function clearCookieHeader() {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}
export function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return null;
}
export async function isAuthenticated(request, env) {
  if (!env || !env.SESSION_SECRET) return false;
  return verifySessionToken(readCookie(request, SESSION_COOKIE), env.SESSION_SECRET);
}

// ---------- validasi katalog ----------
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function isStr(v, max) { return typeof v === "string" && v.length <= max; }

// Mengembalikan { ok:true, catalog } ternormalisasi atau { ok:false, error }.
export function validateCatalog(input) {
  const fail = (error) => ({ ok: false, error });
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("Data katalog tidak valid.");
  const { categories, products } = input;
  if (!Array.isArray(categories) || categories.length < 1 || categories.length > 100) {
    return fail("Daftar kategori tidak valid (1–100 kategori).");
  }
  if (!Array.isArray(products) || products.length > 2000) {
    return fail("Daftar produk tidak valid (maksimal 2000 produk).");
  }
  const catIds = new Set();
  const cleanCats = [];
  for (const c of categories) {
    if (!c || typeof c !== "object") return fail("Ada kategori yang tidak valid.");
    if (!isStr(c.id, 80) || !SLUG_RE.test(c.id) || catIds.has(c.id)) return fail("Ada ID kategori yang tidak valid atau ganda.");
    if (!isStr(c.name, 120) || !c.name.trim()) return fail("Ada nama kategori yang kosong.");
    catIds.add(c.id);
    cleanCats.push({
      id: c.id,
      name: c.name.trim(),
      art: isStr(c.art, 40) && c.art ? c.art : "card",
      palette: Number.isInteger(c.palette) && c.palette >= 0 && c.palette <= 20 ? c.palette : 0,
    });
  }
  const slugs = new Set();
  const cleanProducts = [];
  for (const p of products) {
    if (!p || typeof p !== "object") return fail("Ada produk yang tidak valid.");
    if (!isStr(p.slug, 120) || !SLUG_RE.test(p.slug) || slugs.has(p.slug)) {
      return fail("Ada slug produk yang tidak valid atau ganda.");
    }
    if (!isStr(p.name, 200) || !p.name.trim()) return fail("Ada nama produk yang kosong.");
    if (!catIds.has(p.cat)) return fail(`Produk "${p.name}" memakai kategori yang tidak ada.`);
    let price = null;
    if (p.price !== null && p.price !== undefined && p.price !== "") {
      price = Number(p.price);
      if (!Number.isFinite(price) || price < 0 || price > 1e12) {
        return fail(`Harga produk "${p.name}" tidak valid.`);
      }
    }
    if (p.desc !== undefined && !isStr(p.desc, 2000)) return fail(`Deskripsi produk "${p.name}" terlalu panjang.`);
    if (p.label !== undefined && !isStr(p.label, 120)) return fail(`Label produk "${p.name}" terlalu panjang.`);
    // Galeri foto: `images` array maks 10; format lama `image` tunggal tetap
    // diterima. `image` hasil normalisasi selalu = foto pertama (sampul).
    let images = [];
    const IMG_OK = /^(https?:\/\/|data:image\/|images\/[A-Za-z0-9._/-]+$)/;
    if (p.images !== undefined) {
      if (!Array.isArray(p.images) || p.images.length > MAX_IMAGES_PER_PRODUCT) {
        return fail(`Galeri foto produk "${p.name}" maksimal ${MAX_IMAGES_PER_PRODUCT} foto.`);
      }
      for (const src of p.images) {
        if (!isStr(src, MAX_CATALOG_BYTES) || !IMG_OK.test(src) || src.includes("..")) {
          return fail(`Foto produk "${p.name}" harus berupa URL http(s), hasil upload, atau file images/.`);
        }
        images.push(src);
      }
    }
    if (!images.length && p.image) {
      if (!isStr(p.image, MAX_CATALOG_BYTES)) return fail(`Gambar produk "${p.name}" terlalu besar.`);
      if (!IMG_OK.test(p.image) || p.image.includes("..")) {
        return fail(`Gambar produk "${p.name}" harus berupa URL http(s), hasil upload, atau file images/.`);
      }
      images = [p.image];
    }
    let weightGram = null;
    if (p.weightGram !== undefined && p.weightGram !== null && p.weightGram !== "") {
      weightGram = Math.round(Number(p.weightGram));
      if (!Number.isFinite(weightGram) || weightGram < 1 || weightGram > 100000) {
        return fail(`Berat produk "${p.name}" harus 1–100000 gram.`);
      }
    }
    slugs.add(p.slug);
    cleanProducts.push({
      slug: p.slug,
      name: p.name.trim(),
      cat: p.cat,
      desc: p.desc || "",
      art: isStr(p.art, 40) && p.art ? p.art : "card",
      label: p.label || p.name.trim().toUpperCase(),
      palette: Number.isInteger(p.palette) && p.palette >= 0 && p.palette <= 20 ? p.palette : 0,
      price,
      weightGram,
      images,
      image: images[0] || "",
      active: p.active !== false,
    });
  }
  // Pembayaran (opsional; data lama tanpa payment memakai default website).
  let payment;
  if (input.payment !== undefined && input.payment !== null) {
    const pay = input.payment;
    if (!pay || typeof pay !== "object" || Array.isArray(pay)) return fail("Pengaturan pembayaran tidak valid.");
    const fields = [["qrLabel", 60], ["bankName", 60], ["accountNumber", 40], ["accountHolder", 120], ["note", 600]];
    payment = {};
    for (const [k, max] of fields) {
      if (pay[k] !== undefined && !isStr(pay[k], max)) return fail(`Pengaturan pembayaran "${k}" tidak valid/terlalu panjang.`);
      payment[k] = (pay[k] || "").trim();
    }
    payment.accountNumber = payment.accountNumber.replace(/[^0-9]/g, "");
    const qr = pay.qrImage === undefined ? "" : pay.qrImage;
    if (!isStr(qr, MAX_CATALOG_BYTES) ||
        (qr && !/^(https?:\/\/|data:image\/|images\/[A-Za-z0-9._/-]+$)/.test(qr)) || qr.includes("..")) {
      return fail("Gambar QR pembayaran harus berupa URL http(s), hasil upload, atau file images/.");
    }
    payment.qrImage = qr;
    // Urutan field konsisten dengan data statis.
    payment = { qrImage: payment.qrImage, qrLabel: payment.qrLabel, bankName: payment.bankName,
      accountNumber: payment.accountNumber, accountHolder: payment.accountHolder, note: payment.note };
  }
  // Pengiriman (opsional; data lama tanpa shipping memakai default website).
  let shipping;
  if (input.shipping !== undefined && input.shipping !== null) {
    const ship = input.shipping;
    if (!ship || typeof ship !== "object" || Array.isArray(ship)) return fail("Pengaturan pengiriman tidak valid.");
    for (const [k, max] of [["originCity", 80], ["originAddress", 300], ["openingHours", 120], ["note", 800]]) {
      if (ship[k] !== undefined && !isStr(ship[k], max)) return fail(`Pengaturan pengiriman "${k}" tidak valid/terlalu panjang.`);
    }
    if (ship.couriers !== undefined && (!Array.isArray(ship.couriers) || ship.couriers.length > 8)) {
      return fail("Daftar ekspedisi maksimal 8.");
    }
    const courierIds = new Set();
    const couriers = [];
    for (const c of ship.couriers || []) {
      if (!c || typeof c !== "object" || Array.isArray(c)) return fail("Ada ekspedisi yang tidak valid.");
      if (!isStr(c.id, 40) || !SLUG_RE.test(c.id) || courierIds.has(c.id)) return fail("Ada ID ekspedisi yang tidak valid atau ganda.");
      for (const [k, max] of [["name", 80], ["type", 40], ["desc", 300]]) {
        if (c[k] !== undefined && !isStr(c[k], max)) return fail(`Ekspedisi "${c.name || c.id}" field "${k}" tidak valid/terlalu panjang.`);
      }
      if (!String(c.name || "").trim()) return fail("Ada nama ekspedisi yang kosong.");
      for (const k of ["tariffUrl", "trackingUrl"]) {
        const url = c[k] === undefined ? "" : c[k];
        if (!isStr(url, 500) || (url && !/^https?:\/\//.test(url.trim()))) {
          return fail(`Link ${k === "tariffUrl" ? "cek tarif" : "lacak resi"} ekspedisi "${c.name}" harus diawali http:// atau https://.`);
        }
      }
      courierIds.add(c.id);
      couriers.push({
        id: c.id, name: c.name.trim(), type: (c.type || "").trim(), desc: (c.desc || "").trim(),
        active: c.active !== false,
        tariffUrl: (c.tariffUrl || "").trim(), trackingUrl: (c.trackingUrl || "").trim(),
      });
    }
    shipping = {
      originCity: (ship.originCity || "").trim(),
      originAddress: (ship.originAddress || "").trim(),
      openingHours: (ship.openingHours || "").trim(),
      note: (ship.note || "").trim(),
      couriers,
    };
  }
  const catalog = { categories: cleanCats, products: cleanProducts };
  if (payment) catalog.payment = payment;
  if (shipping) catalog.shipping = shipping;
  return { ok: true, catalog };
}

// ---------- pesanan (keranjang + checkout) ----------
export const ORDERS_INDEX_KEY = "orders:index";
export const MAX_ORDERS_INDEX = 5000;
export const MAX_ORDER_BYTES = 64 * 1024;
export const ORDER_STATUSES = ["baru", "dikonfirmasi", "dibayar", "produksi", "dikirim", "selesai", "batal"];
export const ORDER_STATUS_LABELS = {
  baru: "Baru", dikonfirmasi: "Dikonfirmasi", dibayar: "Dibayar",
  produksi: "Produksi", dikirim: "Dikirim", selesai: "Selesai", batal: "Batal",
};

export function normalizePhone(raw) {
  let d = String(raw || "").replace(/[^0-9+]/g, "");
  if (d.startsWith("+62")) d = "0" + d.slice(3);
  else if (d.startsWith("62")) d = "0" + d.slice(2);
  return d;
}
export function isValidPhone(raw) {
  return /^08\d{7,12}$/.test(normalizePhone(raw));
}

// Nomor pesanan COP-YYYYMMDD-XXXX (acak alfanumerik, mudah disebut di WA).
export function generateOrderNumber(now = new Date(), rand = Math.random) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += chars[Math.floor(rand() * chars.length) % chars.length];
  return `COP-${y}${m}${d}-${suffix}`;
}

// Nomor resi INTERNAL toko (buatan sendiri, BUKAN resi resmi ekspedisi):
// COP + YYMMDD + 5 karakter acak + 1 digit cek, mis. COP261227K7P2Q4.
// Digit cek = jumlah kode karakter sebelumnya mod 10, untuk menangkap
// salah ketik saat pembeli melacak. Indeks KV "internal-resi:<nomor>"
// menunjuk ke nomor pesanan agar unik dan bisa dilacak.
export const INTERNAL_RESI_RE = /^COP\d{6}[A-Z0-9]{5}\d$/;
export function internalResiCheckDigit(base) {
  let sum = 0;
  for (const ch of String(base)) sum += ch.charCodeAt(0);
  return String(sum % 10);
}
export function generateInternalResi(now = new Date(), rand = Math.random) {
  const yy = String(now.getFullYear()).slice(2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 5; i++) suffix += chars[Math.floor(rand() * chars.length) % chars.length];
  const base = `COP${yy}${m}${d}${suffix}`;
  return base + internalResiCheckDigit(base);
}
export function isValidInternalResi(value) {
  const v = String(value || "").trim().toUpperCase();
  return INTERNAL_RESI_RE.test(v) &&
    internalResiCheckDigit(v.slice(0, -1)) === v.slice(-1);
}

function cleanStr(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function cleanMoney(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 1e12 ? Math.round(n) : undefined;
}


// ---------- visibilitas produk (tampil / jangan tampilkan) ----------
// Bawaan: 80 produk lama tersembunyi (DEFAULT_HIDDEN_SLUGS). Pilihan
// Erik di admin tersimpan di KV key "visibility" sebagai overrides
// { slug: true=tampilkan | false=jangan tampilkan } dan menimpa bawaan
// maupun status active katalog. Terpisah dari blob katalog, jadi
// menerbitkan katalog admin tidak menimpa visibilitas.
export function effectiveVisibility(stored) {
  const overrides = {};
  if (stored && typeof stored === "object" && stored.overrides &&
      typeof stored.overrides === "object" && !Array.isArray(stored.overrides)) {
    for (const [slug, visible] of Object.entries(stored.overrides)) {
      if (SLUG_RE.test(slug) && typeof visible === "boolean") overrides[slug] = visible;
    }
  }
  const hidden = new Set(DEFAULT_HIDDEN_SLUGS);
  for (const [slug, visible] of Object.entries(overrides)) {
    if (visible) hidden.delete(slug); else hidden.add(slug);
  }
  return { hidden: [...hidden], overrides };
}
// Apakah slug tersembunyi menurut bawaan + override? catalogActive
// (field active katalog) hanya berlaku bila tidak ada override dan
// slug bukan bawaan tersembunyi.
export function isSlugHidden(slug, stored, catalogActive = true) {
  const { hidden, overrides } = effectiveVisibility(stored);
  if (Object.prototype.hasOwnProperty.call(overrides, slug)) return !overrides[slug];
  if (hidden.includes(slug)) return true;
  return catalogActive === false;
}
export function validateVisibilityChanges(input) {
  const fail = (error) => ({ ok: false, error });
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return fail("Data visibilitas tidak valid.");
  }
  // Terima { changes:{slug:bool} } atau satu { slug, visible }.
  let raw = input.changes;
  if (!raw && typeof input.slug === "string") raw = { [input.slug]: input.visible };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return fail("Tidak ada perubahan visibilitas.");
  }
  const entries = Object.entries(raw);
  if (!entries.length || entries.length > 1000) {
    return fail("Perubahan visibilitas harus 1–1000 produk.");
  }
  const changes = {};
  for (const [slug, visible] of entries) {
    if (!SLUG_RE.test(slug) || slug.length > 160) return fail(`Slug produk tidak valid: ${slug}`);
    if (typeof visible !== "boolean") return fail(`Status tampil untuk "${slug}" harus true/false.`);
    changes[slug] = visible;
  }
  return { ok: true, changes };
}

// ---------- edit produk Shopee (override per produk) ----------
// Editan Erik di admin disimpan PER PRODUK di KV key
// "shopee-override:<slug>", terpisah dari blob katalog admin, jadi
// tidak mentok batas 4 MB dan menerbitkan katalog / ekspor Shopee
// baru tidak menimpa editan. Override berisi salinan utuh field yang
// bisa diedit (nama, kategori, deskripsi, foto, varian) dan menang
// di atas data Shopee asli; menghapus override = kembali ke asli.
export const SHOPEE_OVERRIDE_PREFIX = "shopee-override:";
export const MAX_SHOPEE_OVERRIDE_BYTES = 3 * 1024 * 1024; // 3 MB per produk
export const SHOPEE_CATEGORY_IDS = [
  "shopee-stiker-label", "shopee-yasin", "shopee-tas-souvenir",
  "shopee-undangan", "shopee-kartu-ucapan", "shopee-hangtag",
  "shopee-stationery", "shopee-banner-dekorasi", "shopee-jasa-lainnya",
];
export function isShopeeSlug(slug) {
  return typeof slug === "string" &&
    FALLBACK_PRICE_CATALOG[slug]?.source === "shopee";
}
const OVERRIDE_IMG_OK = /^(https?:\/\/|data:image\/)/;
function overrideInt(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : NaN;
}
// Validasi + normalisasi override dari admin. Mengembalikan
// { ok:true, override } atau { ok:false, error }.
export function validateShopeeOverride(slug, input) {
  const fail = (error) => ({ ok: false, error });
  if (!isShopeeSlug(slug)) return fail("Produk Shopee tidak ditemukan.");
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return fail("Data editan produk tidak valid.");
  }
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 3 || name.length > 300) return fail("Nama produk harus 3–300 karakter.");
  if (!SHOPEE_CATEGORY_IDS.includes(input.cat)) return fail("Kategori produk Shopee tidak valid.");
  const descFull = typeof input.descFull === "string" ? input.descFull.trim() : "";
  if (descFull.length > 8000) return fail("Deskripsi maksimal 8000 karakter.");
  const varGroup = typeof input.varGroup === "string" && input.varGroup.trim()
    ? input.varGroup.trim().slice(0, 60) : "Varian";
  if (!Array.isArray(input.images) || input.images.length < 1 ||
      input.images.length > MAX_IMAGES_PER_PRODUCT) {
    return fail(`Foto produk harus 1–${MAX_IMAGES_PER_PRODUCT} foto.`);
  }
  const images = [];
  for (const src of input.images) {
    if (typeof src !== "string" || src.length > 900000 ||
        !OVERRIDE_IMG_OK.test(src) || src.includes("..")) {
      return fail("Foto harus berupa URL http(s) atau hasil upload gambar yang tidak terlalu besar.");
    }
    if (!images.includes(src)) images.push(src);
  }
  if (!images.length) return fail("Foto produk minimal 1 foto.");
  if (!Array.isArray(input.variants) || input.variants.length < 1 ||
      input.variants.length > 200) {
    return fail("Varian produk harus 1–200 varian.");
  }
  const variants = [];
  const seenNames = new Set();
  for (const v of input.variants) {
    if (!v || typeof v !== "object" || Array.isArray(v)) return fail("Ada varian yang tidak valid.");
    const vName = typeof v.name === "string" ? v.name.trim() : "";
    if (!vName || vName.length > 120) return fail("Nama varian harus 1–120 karakter.");
    const key = vName.toLowerCase();
    if (seenNames.has(key)) return fail(`Nama varian "${vName}" ganda.`);
    seenNames.add(key);
    const price = overrideInt(v.price);
    if (!Number.isFinite(price) || price <= 0 || price > 1e12) {
      return fail(`Harga varian "${vName}" harus lebih dari Rp0.`);
    }
    const stock = overrideInt(v.stock);
    if (!Number.isFinite(stock) || stock < 0 || stock > 10000000) {
      return fail(`Stok varian "${vName}" harus 0 atau lebih.`);
    }
    const min = overrideInt(v.min);
    if (!Number.isFinite(min) || min < 1 || min > 100000) {
      return fail(`Minimal pembelian varian "${vName}" harus minimal 1.`);
    }
    const weightGram = overrideInt(v.weightGram);
    if (!Number.isFinite(weightGram) || weightGram < 1 || weightGram > 100000) {
      return fail(`Berat varian "${vName}" harus 1–100000 gram.`);
    }
    variants.push({ name: vName, price, stock, min, weightGram });
  }
  const override = {
    name, cat: input.cat, descFull, varGroup, images, variants,
    price: Math.min(...variants.map((v) => v.price)),
    stockTotal: variants.reduce((n, v) => n + v.stock, 0),
    minOrder: Math.min(...variants.map((v) => v.min)),
    weightGram: variants[0].weightGram,
  };
  if (new TextEncoder().encode(JSON.stringify(override)).length > MAX_SHOPEE_OVERRIDE_BYTES) {
    return fail("Editan produk terlalu besar (maksimal 3 MB). Kurangi foto upload.");
  }
  return { ok: true, override };
}
// Gabungkan override di atas produk Shopee asli (bentuk katalog harga
// server maupun bentuk katalog publik sama-sama memakai field ini).
export function applyShopeeOverride(base, override) {
  if (!base || !override || typeof override !== "object") return base;
  const variants = Array.isArray(override.variants) && override.variants.length
    ? override.variants : base.variants;
  const images = Array.isArray(override.images) && override.images.length
    ? override.images : (base.images || (base.image ? [base.image] : []));
  return {
    ...base,
    name: override.name || base.name,
    cat: override.cat || base.cat,
    descFull: typeof override.descFull === "string" ? override.descFull : base.descFull,
    desc: typeof override.descFull === "string" && override.descFull
      ? override.descFull.replace(/\s+/g, " ").slice(0, 160) : base.desc,
    varGroup: override.varGroup || base.varGroup,
    images, image: images[0] || "",
    variants,
    price: variants?.length ? Math.min(...variants.map((v) => v.price)) : base.price,
    stockTotal: variants?.length
      ? variants.reduce((n, v) => n + (Number(v.stock) || 0), 0) : base.stockTotal,
    minOrder: variants?.length
      ? Math.min(...variants.map((v) => Math.max(1, Number(v.min) || 1))) : base.minOrder,
    weightGram: variants?.[0]?.weightGram ?? base.weightGram,
    edited: true,
  };
}
// Baca override untuk slug tertentu saja (checkout: hanya item keranjang).
export async function readShopeeOverridesFor(kv, slugs) {
  const out = {};
  if (!kv || !Array.isArray(slugs)) return out;
  const wanted = [...new Set(slugs.filter((s) => isShopeeSlug(s)))];
  await Promise.all(wanted.map(async (slug) => {
    try {
      const stored = await kv.get(SHOPEE_OVERRIDE_PREFIX + slug, "json");
      if (stored && stored.override) out[slug] = stored.override;
    } catch { /* tanpa override: data asli berlaku */ }
  }));
  return out;
}

// ---------- data sosial Shopee per produk (isi manual admin) ----------
// Terjual/bintang/ulasan/komentar pilihan dari Shopee, diisi manual
// Erik di admin dari data asli. Disimpan TERPISAH per produk di KV
// key "shopee-social:<slug>": tidak tertimpa publish katalog maupun
// ekspor Shopee baru, dan TIDAK ikut terhapus saat editan produk
// dikembalikan ke data Shopee asli (override). Kosong = tidak tampil.
export const SHOPEE_SOCIAL_PREFIX = "shopee-social:";
export function isKnownProductSlug(slug) {
  return typeof slug === "string" && Boolean(FALLBACK_PRICE_CATALOG[slug]);
}
function socialCount(v, label, max) {
  if (v === null || v === undefined || v === "") return { value: null };
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max || Math.round(n) !== n) {
    return { error: `${label} harus bilangan bulat 0–${max.toLocaleString("id-ID")}, atau kosongkan.` };
  }
  return { value: n };
}
// Validasi + normalisasi data sosial. Semua kosong -> { ok, social:null }
// (artinya hapus/tidak tampil). updatedAt: tanggal YYYY-MM-DD dari
// admin, atau hari ini (WIB) bila kosong tapi ada data.
export function validateShopeeSocial(slug, input) {
  const fail = (error) => ({ ok: false, error });
  if (!isKnownProductSlug(slug)) return fail("Produk tidak ditemukan.");
  if (input === null || input === undefined) return { ok: true, social: null };
  if (typeof input !== "object" || Array.isArray(input)) {
    return fail("Data terjual & ulasan tidak valid.");
  }
  const sold = socialCount(input.sold, "Jumlah terjual", 100000000);
  if (sold.error) return fail(sold.error);
  const reviewCount = socialCount(input.reviewCount, "Jumlah ulasan", 100000000);
  if (reviewCount.error) return fail(reviewCount.error);
  let rating = null;
  if (input.rating !== null && input.rating !== undefined && input.rating !== "") {
    const r = Number(String(input.rating).replace(",", "."));
    if (!Number.isFinite(r) || r < 0 || r > 5) {
      return fail("Rating bintang harus 0–5 (satu angka desimal), atau kosongkan.");
    }
    rating = Math.round(r * 10) / 10;
  }
  const rawComments = Array.isArray(input.comments) ? input.comments : [];
  if (rawComments.length > 5) return fail("Komentar pilihan maksimal 5.");
  const comments = [];
  for (const c of rawComments) {
    if (!c || typeof c !== "object" || Array.isArray(c)) {
      return fail("Ada komentar pilihan yang tidak valid.");
    }
    const name = typeof c.name === "string" ? c.name.trim().slice(0, 60) : "";
    const text = typeof c.text === "string" ? c.text.trim().slice(0, 600) : "";
    if (!name && !text) continue; // baris kosong dilewati
    if (!name || !text) return fail("Komentar pilihan wajib berisi nama pembeli dan isi komentar.");
    let stars = null;
    if (c.stars !== null && c.stars !== undefined && c.stars !== "") {
      const s = Number(c.stars);
      if (!Number.isFinite(s) || s < 1 || s > 5 || Math.round(s) !== s) {
        return fail(`Bintang komentar "${name}" harus 1–5, atau kosongkan.`);
      }
      stars = s;
    }
    const variant = typeof c.variant === "string" ? c.variant.trim().slice(0, 120) : "";
    const date = typeof c.date === "string" ? c.date.trim().slice(0, 40) : "";
    comments.push({ name, stars, text, variant, date });
  }
  const hasData = sold.value !== null || rating !== null ||
    reviewCount.value !== null || comments.length > 0;
  if (!hasData) return { ok: true, social: null };
  let updatedAt = typeof input.updatedAt === "string" ? input.updatedAt.trim() : "";
  if (updatedAt && !/^\d{4}-\d{2}-\d{2}$/.test(updatedAt)) {
    return fail("Tanggal data diperbarui harus format YYYY-MM-DD.");
  }
  if (!updatedAt) {
    updatedAt = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  }
  return {
    ok: true,
    social: {
      sold: sold.value, rating, reviewCount: reviewCount.value,
      comments, updatedAt,
    },
  };
}

// ---------- harga server (anti-manipulasi browser) ----------
// Katalog harga untuk validasi pesanan: katalog KV terbit admin menang;
// bila KV kosong dipakai FALLBACK_PRICE_CATALOG hasil generate dari
// products-data.js (scripts/sync-server-prices.mjs).
const CATEGORY_WEIGHT_GRAM = { "kartu-undangan": 200, "stiker-label": 100,
  "spanduk-bendera": 500, display: 1000, kalender: 300, buku: 300,
  stationery: 200, "materi-promosi": 200, packaging: 500, merchandise: 300,
  print: 200, sekolah: 300, hangtag: 100 };
export function needsAreaProduct(prod) {
  return prod.cat === "spanduk-bendera" ||
    (prod.cat === "print" && /ecosolvent|sublim/i.test(prod.name || ""));
}
function unitLabelFor(prod) {
  if (needsAreaProduct(prod)) return "lembar";
  if (["merchandise", "display", "packaging", "kalender"].includes(prod.cat) ||
      /stempel/i.test(prod.name || "")) return "pcs";
  if (prod.cat === "buku" || /buku tulis/i.test(prod.name || "")) return "eksemplar";
  if (["stiker-label", "print"].includes(prod.cat) || /poster|brosur/i.test(prod.name || "")) return "lembar";
  return "";
}
// Peta slug -> {name,cat,price,weightGram,active,image} dari katalog KV
// ({products:[...]}) atau null untuk fallback bawaan.
export function priceCatalogMap(catalog, shopeeOverrides = null) {
  const withOverrides = (map) => {
    // Editan Erik (override per produk) menang atas data Shopee asli.
    if (shopeeOverrides && typeof shopeeOverrides === "object") {
      for (const [slug, override] of Object.entries(shopeeOverrides)) {
        if (map[slug]?.source === "shopee" && override) {
          map[slug] = applyShopeeOverride(map[slug], override);
        }
      }
    }
    return map;
  };
  if (catalog && Array.isArray(catalog.products) && catalog.products.length) {
    // Produk Shopee sumbernya terpisah dari katalog admin: selalu ikut,
    // menerbitkan katalog admin tidak menghapus/menimpa harga Shopee.
    const map = {};
    for (const [slug, prod] of Object.entries(FALLBACK_PRICE_CATALOG)) {
      if (prod.source === "shopee") map[slug] = prod;
    }
    for (const prod of catalog.products) {
      if (!prod || typeof prod.slug !== "string") continue;
      if (map[prod.slug]?.source === "shopee") continue;
      map[prod.slug] = {
        name: prod.name, cat: prod.cat,
        price: prod.price === undefined ? null : prod.price,
        weightGram: prod.weightGram === undefined ? null : prod.weightGram,
        active: prod.active !== false,
        image: (Array.isArray(prod.images) && prod.images[0]) || prod.image || "",
      };
    }
    if (Object.keys(map).length) return withOverrides(map);
  }
  // Salinan dangkal agar override tidak mengubah katalog bawaan.
  return withOverrides({ ...FALLBACK_PRICE_CATALOG });
}
// Luas dari field terstruktur length/width, atau parse sizeText lama
// ("3 × 1 m (3 m²)"). Mengembalikan {length,width,area} atau null.
function parseArea(it) {
  let length = Number(it.length), width = Number(it.width);
  if (!(length > 0 && width > 0)) {
    const m = String(it.sizeText || "").replace(",", ".")
      .match(/(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)/i);
    if (m) { length = Number(m[1]); width = Number(m[2]); }
  }
  if (!(length > 0 && width > 0) || length > 100 || width > 100) return null;
  const area = length * width;
  if (!(area > 0) || area > 10000) return null;
  return { length, width, area };
}
function fmtDim(x) {
  return Number(x).toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

// Validasi pesanan dari checkout publik. Harga TIDAK dipercaya dari
// browser: unitPrice/subtotal/total dihitung ulang server dari katalog
// (KV terbit admin, atau fallback products-data.js). Item per m²:
// harga mulai × maks(luas,1) × qty. Item "tanya harga" tidak masuk
// subtotal numerik. Slug tidak dikenal / produk disembunyikan ditolak.
export function validateOrder(input, catalog = null, visibility = null, shopeeOverrides = null) {
  const fail = (error) => ({ ok: false, error });
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("Data pesanan tidak valid.");
  const c = input.customer;
  if (!c || typeof c !== "object" || Array.isArray(c)) return fail("Data pemesan tidak valid.");
  const name = cleanStr(c.name, 120);
  if (name.length < 3) return fail("Nama lengkap wajib diisi.");
  const address = cleanStr(c.address, 500);
  if (address.length < 10) return fail("Alamat lengkap wajib diisi (jalan, RT/RW, kelurahan).");
  const city = cleanStr(c.city, 160);
  if (city.length < 3) return fail("Kota/kecamatan wajib diisi.");
  const postalCode = cleanStr(c.postalCode, 10).replace(/[^0-9]/g, "");
  // Opsional di server (kompatibel pesanan lama); checkout mewajibkan 5 digit.
  if (postalCode && !/^\d{5}$/.test(postalCode)) return fail("Kode pos harus 5 digit angka.");
  if (!isValidPhone(c.phone)) return fail("Nomor HP/WhatsApp tidak valid. Contoh: 0812xxxxxxx.");
  const phone = normalizePhone(c.phone);

  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 50) {
    return fail("Keranjang kosong atau terlalu banyak item (maksimal 50).");
  }
  const priceMap = priceCatalogMap(catalog, shopeeOverrides);
  const items = [];
  let subtotal = 0;
  let hasAskPrice = false;
  let priceCorrected = false;
  let totalWeightGram = 0;
  for (const it of input.items) {
    if (!it || typeof it !== "object" || Array.isArray(it)) return fail("Ada item pesanan yang tidak valid.");
    const slug = cleanStr(it.slug, 120);
    const prod = slug ? priceMap[slug] : null;
    if (!prod) {
      return fail(`Produk "${cleanStr(it.name, 200) || slug || "?"}" tidak ditemukan di katalog. Muat ulang halaman lalu coba lagi, atau pesan lewat WhatsApp.`);
    }
    if (isSlugHidden(slug, visibility, prod.active !== false)) {
      return fail(`Produk "${prod.name}" sedang tidak ditampilkan di website. Hapus dari keranjang atau tanyakan lewat WhatsApp.`);
    }
    const qty = Math.floor(Number(it.qty));
    if (!Number.isFinite(qty) || qty < 1 || qty > 100000) return fail(`Jumlah item "${prod.name}" tidak valid.`);
    // Produk Shopee: varian wajib cocok dengan data server; harga, stok,
    // minimal pembelian, dan berat diambil dari varian itu.
    let variant = null;
    if (prod.source === "shopee" && Array.isArray(prod.variants)) {
      const wanted = cleanStr(it.variantName, 200) ||
        cleanStr((Array.isArray(it.specs) ? it.specs.find((sp) => sp?.label === prod.varGroup)?.value : ""), 200);
      variant = prod.variants.find((v) => v.name === wanted) ||
        (prod.variants.length === 1 ? prod.variants[0] : null);
      if (!variant) return fail(`Pilih varian untuk "${prod.name}" dulu, lalu coba lagi.`);
      if (!(variant.stock > 0)) return fail(`Varian "${variant.name}" untuk "${prod.name}" stoknya habis.`);
      const minQty = Math.max(1, Math.floor(Number(variant.min || prod.minOrder || 1)));
      if (qty < minQty) return fail(`Minimal pembelian "${prod.name}" (${variant.name}) adalah ${minQty}.`);
    }
    const specs = [];
    if (it.specs !== undefined) {
      if (!Array.isArray(it.specs) || it.specs.length > 12) return fail(`Spesifikasi item "${prod.name}" tidak valid.`);
      for (const sp of it.specs) {
        const label = cleanStr(sp?.label, 80);
        const value = cleanStr(sp?.value, 200);
        if (label && value) specs.push({ label, value });
      }
    }
    const finalSpecs = variant
      ? [{ label: prod.varGroup || "Varian", value: variant.name }]
      : specs;
    // Harga server: katalog adalah satu-satunya sumber kebenaran.
    const areaInfo = needsAreaProduct(prod) ? parseArea(it) : null;
    if (needsAreaProduct(prod) && !areaInfo) {
      return fail(`Ukuran (panjang × lebar meter) untuk "${prod.name}" wajib diisi dengan benar.`);
    }
    const mult = areaInfo ? Math.max(areaInfo.area, 1) : 1;
    const rawPrice = variant ? variant.price : prod.price;
    const catalogPrice = (rawPrice === null || rawPrice === undefined || rawPrice === "")
      ? null : Number(rawPrice);
    if (catalogPrice !== null && (!Number.isFinite(catalogPrice) || catalogPrice < 0)) {
      return fail(`Harga produk "${prod.name}" di katalog tidak valid. Pesan lewat WhatsApp dulu ya.`);
    }
    const unitPrice = catalogPrice === null ? null : Math.round(catalogPrice * mult);
    const clientUnitPrice = cleanMoney(it.unitPrice);
    if (clientUnitPrice !== unitPrice) priceCorrected = true;
    const lineTotal = unitPrice === null ? null : unitPrice * qty;
    if (lineTotal === null) hasAskPrice = true; else subtotal += lineTotal;
    const baseWeight = (() => { const w = Math.round(Number(variant ? variant.weightGram : prod.weightGram));
      return Number.isFinite(w) && w >= 1 && w <= 100000 ? w : (CATEGORY_WEIGHT_GRAM[prod.cat] || 500); })();
    const weightGram = Math.round(baseWeight * mult);
    totalWeightGram += weightGram * qty;
    const image = typeof prod.image === "string" && !prod.image.includes("..") &&
      (/^(https?:\/\/|images\/[A-Za-z0-9._/-]+$)/.test(prod.image) ||
       (prod.image.startsWith("data:image/") && prod.image.length <= 900000))
      ? prod.image : "";
    items.push({
      slug,
      name: prod.name,
      image,
      specs: finalSpecs,
      ...(variant ? { source: "shopee", variantName: variant.name,
        minOrder: Math.max(1, Math.floor(Number(variant.min || prod.minOrder || 1))) } : {}),
      sizeText: areaInfo
        ? `${fmtDim(areaInfo.length)} × ${fmtDim(areaInfo.width)} m (${fmtDim(Math.max(areaInfo.area, 1))} m²)`
        : cleanStr(it.sizeText, 200),
      ...(areaInfo ? { length: areaInfo.length, width: areaInfo.width, area: areaInfo.area } : {}),
      qty,
      unit: unitLabelFor(prod),
      unitPrice,
      weightGram,
      lineTotal,
      design: cleanStr(it.design, 200),
      designLink: /^https?:\/\//.test(cleanStr(it.designLink, 500)) ? cleanStr(it.designLink, 500) : "",
      note: cleanStr(it.note, 1000),
    });
  }

  const courier = cleanStr(input.courier, 120);
  if (!courier) return fail("Pilih ekspedisi pengiriman dulu.");
  const payMethod = input.paymentMethod === "bank" ? "bank" : input.paymentMethod === "qr" ? "qr" : "";
  if (!payMethod) return fail("Pilih metode pembayaran dulu.");
  const paymentLabel = cleanStr(input.paymentLabel, 120) ||
    (payMethod === "qr" ? "Scan QR" : "Transfer bank");

  // Ongkir: berat dihitung server dari katalog. Ongkir otomatis hanya
  // diterima bila wajar (Rp1.000–Rp20.000.000) dan lengkap; selain itu
  // diperlakukan manual (ongkir dikonfirmasi WhatsApp), bukan dipercaya.
  // Ambil sendiri selalu ongkir null.
  let shipping = null;
  if (input.shipping !== undefined && input.shipping !== null) {
    const sh = input.shipping;
    if (!sh || typeof sh !== "object" || Array.isArray(sh)) return fail("Data pengiriman tidak valid.");
    const rawOngkir = cleanMoney(sh.ongkir);
    if (rawOngkir === undefined) return fail("Ongkir tidak valid.");
    const selfPickup = /ambil sendiri/i.test(courier);
    const automatic = sh.automatic === true && !selfPickup &&
      rawOngkir !== null && rawOngkir >= 1000 && rawOngkir <= 20000000 &&
      Boolean(cleanStr(String(sh.destinationId ?? ""), 40)) &&
      Boolean(cleanStr(sh.courierCode, 30)) && Boolean(cleanStr(sh.service, 60));
    if (sh.automatic === true && !selfPickup && !automatic) priceCorrected = true;
    shipping = {
      automatic,
      destinationId: cleanStr(String(sh.destinationId ?? ""), 40),
      destinationLabel: cleanStr(sh.destinationLabel, 200),
      weightGram: Math.max(1, Math.min(500000, totalWeightGram)),
      courierCode: automatic ? cleanStr(sh.courierCode, 30).toLowerCase() : "",
      service: automatic ? cleanStr(sh.service, 60) : "",
      etd: automatic ? cleanStr(sh.etd, 40) : "",
      ongkir: automatic ? rawOngkir : null,
    };
  }
  const totalEstimate = shipping && shipping.ongkir !== null ? subtotal + shipping.ongkir : null;

  return {
    ok: true,
    order: {
      customer: { name, address, city, postalCode, phone },
      items,
      subtotal,
      hasAskPrice,
      courier,
      shipping,
      totalEstimate,
      paymentMethod: payMethod,
      paymentLabel,
      note: cleanStr(input.note, 1000),
      status: "baru",
      ongkirFinal: null,
      totalFinal: null,
      resi: "",
      internalResi: "",
      priceCorrected,
    },
  };
}

// ---------- file desain pesanan ----------
// File disimpan sebagai key KV terpisah "file:<nomor>:<id>" (nilai biner +
// metadata nama/tipe/ukuran); record pesanan hanya menyimpan daftar meta.
export const ORDER_NUMBER_RE = /^COP-\d{8}-[A-Z0-9]{4}$/;
export const MAX_DESIGN_FILES = 3;
export const MAX_DESIGN_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file
export const DESIGN_FILE_EXTS = ["pdf", "jpg", "jpeg", "png", "webp", "svg",
  "tif", "tiff", "eps", "ai", "psd", "cdr", "zip", "rar"];
const DESIGN_CONTENT_TYPES = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg",
  png: "image/png", webp: "image/webp", svg: "image/svg+xml",
  tif: "image/tiff", tiff: "image/tiff", eps: "application/postscript",
  ai: "application/pdf", psd: "image/vnd.adobe.photoshop",
  cdr: "application/vnd.corel-draw", zip: "application/zip",
  rar: "application/vnd.rar",
};
export function designFileExt(name) {
  const m = String(name || "").toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : "";
}
export function designContentType(name) {
  return DESIGN_CONTENT_TYPES[designFileExt(name)] || "application/octet-stream";
}
// Nama file aman untuk disimpan/ditampilkan: buang path & karakter kontrol.
export function sanitizeFileName(name) {
  const base = String(name || "").split(/[\\/]/).pop()
    .replace(/[\u0000-\u001f\u007f"]/g, "").trim().slice(0, 180);
  return base || "file-desain";
}
export function validateDesignFile(name, size) {
  const ext = designFileExt(name);
  if (!DESIGN_FILE_EXTS.includes(ext)) {
    return { ok: false, error: `Format file "${sanitizeFileName(name)}" tidak diterima. Format yang boleh: ${DESIGN_FILE_EXTS.join(", ").toUpperCase()}.` };
  }
  if (!Number.isFinite(size) || size < 1) {
    return { ok: false, error: `File "${sanitizeFileName(name)}" kosong.` };
  }
  if (size > MAX_DESIGN_FILE_BYTES) {
    return { ok: false, error: `File "${sanitizeFileName(name)}" melebihi batas 10 MB. Kecilkan atau kirim lewat WhatsApp/link Drive.` };
  }
  return { ok: true, ext };
}

// Validasi pembaruan status oleh admin.
export function validateOrderUpdate(input) {
  const fail = (error) => ({ ok: false, error });
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("Data pembaruan tidak valid.");
  const patch = {};
  if (input.status !== undefined) {
    if (!ORDER_STATUSES.includes(input.status)) return fail("Status pesanan tidak dikenal.");
    patch.status = input.status;
  }
  if (input.resi !== undefined) {
    if (!isStr(input.resi, 80)) return fail("Nomor resi terlalu panjang.");
    patch.resi = input.resi.trim();
  }
  for (const k of ["ongkirFinal", "totalFinal"]) {
    if (input[k] !== undefined) {
      const v = cleanMoney(input[k]);
      if (v === undefined) return fail(k === "ongkirFinal" ? "Ongkir final tidak valid." : "Total final tidak valid.");
      patch[k] = v;
    }
  }
  if (!Object.keys(patch).length) return fail("Tidak ada perubahan yang dikirim.");
  return { ok: true, patch };
}
