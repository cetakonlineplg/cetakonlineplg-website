// Helper bersama Cloudflare Pages Functions — admin katalog Cetak Online PLG.
// Folder berawalan "_" tidak menjadi route publik di Pages Functions.
// TIDAK ada secret di file ini: email, password, dan kunci sesi dibaca dari
// environment variables Cloudflare (ADMIN_EMAIL, ADMIN_PASSWORD,
// SESSION_SECRET) yang diatur pemilik di dashboard Cloudflare.

export const SESSION_COOKIE = "cop_admin_session";
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // 7 hari (detik)
export const CATALOG_KEY = "catalog";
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
    for (const [k, max] of [["originCity", 80], ["note", 800]]) {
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
      note: (ship.note || "").trim(),
      couriers,
    };
  }
  const catalog = { categories: cleanCats, products: cleanProducts };
  if (payment) catalog.payment = payment;
  if (shipping) catalog.shipping = shipping;
  return { ok: true, catalog };
}
