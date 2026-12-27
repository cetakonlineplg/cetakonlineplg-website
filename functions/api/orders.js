// /api/orders — pesanan dari keranjang + checkout website.
// POST publik: buat pesanan (rate-limit per IP, honeypot anti-bot),
//   tersimpan di KV key "order:<nomor>" + indeks "orders:index".
// GET: daftar pesanan, hanya sesi admin.
// PATCH ?id=<nomor>: ubah status/resi/ongkir final/total final, hanya admin.
// DELETE ?id=<nomor>: hapus pesanan + file desainnya, hanya admin.
import {
  json, isAuthenticated, validateOrder, validateOrderUpdate,
  generateOrderNumber, ORDERS_INDEX_KEY, MAX_ORDERS_INDEX, MAX_ORDER_BYTES,
  ORDER_NUMBER_RE, CATALOG_KEY, VISIBILITY_KEY, readShopeeOverridesFor,
} from "../_lib/shared.js";

const MAX_ORDERS_PER_HOUR = 10;

async function readIndex(kv) {
  const idx = await kv.get(ORDERS_INDEX_KEY, "json");
  return Array.isArray(idx) ? idx.filter((x) => typeof x === "string") : [];
}
// Indeks hanya cadangan kompatibilitas; daftar admin membaca prefix
// "order:" langsung (otoritatif), jadi race indeks tidak menghilangkan
// pesanan dari admin. Tetap baca-ubah-tulis dengan retry + verifikasi.
async function addToIndex(kv, orderNumber) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const index = await readIndex(kv);
    if (index.includes(orderNumber)) return;
    const next = [orderNumber, ...index].slice(0, MAX_ORDERS_INDEX);
    await kv.put(ORDERS_INDEX_KEY, JSON.stringify(next));
    const verify = await readIndex(kv);
    if (verify.includes(orderNumber)) return;
    await new Promise((r) => setTimeout(r, 120 * (attempt + 1)));
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.CATALOG_KV) {
    return json({ error: "Penyimpanan pesanan belum diatur di server. Pesan lewat WhatsApp dulu ya." }, 500);
  }
  const kv = env.CATALOG_KV;
  const declared = Number(request.headers.get("Content-Length")) || 0;
  if (declared > MAX_ORDER_BYTES) return json({ error: "Data pesanan terlalu besar." }, 413);
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_ORDER_BYTES) {
    return json({ error: "Data pesanan terlalu besar." }, 413);
  }
  let input;
  try { input = JSON.parse(text); } catch { return json({ error: "Data pesanan bukan JSON yang valid." }, 400); }

  // Honeypot: field tersembunyi yang hanya diisi bot. Balas seolah berhasil
  // tanpa menyimpan apa pun.
  if (input && typeof input.website === "string" && input.website.trim()) {
    return json({ ok: true, orderNumber: generateOrderNumber() });
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const rateKey = `order-rate:${ip}`;
  const count = Number(await kv.get(rateKey)) || 0;
  if (count >= MAX_ORDERS_PER_HOUR) {
    return json({ error: "Terlalu banyak pesanan dari perangkat ini. Coba lagi ±1 jam lagi, atau pesan lewat WhatsApp." }, 429);
  }

  // Harga dihitung ulang dari katalog KV terbit admin; bila KV kosong
  // validateOrder memakai fallback hasil generate dari products-data.js.
  let catalog = null;
  let visibility = null;
  let shopeeOverrides = {};
  try {
    const slugs = Array.isArray(input.items)
      ? input.items.map((it) => it?.slug).filter((s) => typeof s === "string")
      : [];
    [catalog, visibility, shopeeOverrides] = await Promise.all([
      kv.get(CATALOG_KEY, "json"), kv.get(VISIBILITY_KEY, "json"),
      readShopeeOverridesFor(kv, slugs),
    ]);
  } catch { catalog = null; visibility = null; shopeeOverrides = {}; }
  const result = validateOrder(input, catalog, visibility, shopeeOverrides);
  if (!result.ok) return json({ error: result.error }, 400);

  // Nomor unik: coba beberapa kali bila bentrok.
  let orderNumber = "";
  for (let i = 0; i < 8; i++) {
    const candidate = generateOrderNumber();
    if (!(await kv.get(`order:${candidate}`))) { orderNumber = candidate; break; }
  }
  if (!orderNumber) return json({ error: "Server sibuk membuat nomor pesanan. Coba lagi sebentar." }, 503);

  const now = new Date().toISOString();
  const order = { orderNumber, createdAt: now, updatedAt: now, ...result.order,
    files: [], history: [{ status: "baru", at: now }] };
  await kv.put(`order:${orderNumber}`, JSON.stringify(order));

  try { await addToIndex(kv, orderNumber); }
  catch { /* pesanan tetap tersimpan; daftar admin membaca prefix order: */ }

  await kv.put(rateKey, String(count + 1), { expirationTtl: 3600 });
  // Kembalikan angka server agar halaman sukses + WhatsApp memakai harga
  // katalog yang benar, bukan angka kiriman browser.
  return json({ ok: true, orderNumber, subtotal: order.subtotal,
    hasAskPrice: order.hasAskPrice, totalEstimate: order.totalEstimate,
    priceCorrected: order.priceCorrected === true,
    items: order.items, shipping: order.shipping, courier: order.courier });
}

export async function onRequestGet({ env, request }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) return json({ error: "Penyimpanan pesanan (KV) belum diatur di server." }, 500);
  const kv = env.CATALOG_KV;
  const url = new URL(request.url);
  const limit = Math.max(1, Math.min(5000, Math.floor(Number(url.searchParams.get("limit"))) || 1000));
  // Otoritatif: daftar semua key "order:" (bukan indeks), agar pesanan
  // tidak hilang karena batas/race indeks. KV list terpaginasi cursor.
  const ids = [];
  let cursor;
  do {
    const page = await kv.list({ prefix: "order:", limit: 1000, cursor });
    for (const k of page.keys || []) {
      const id = String(k.name || "").slice("order:".length);
      if (ORDER_NUMBER_RE.test(id)) ids.push(id);
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  // Muat paralel per batch agar ratusan pesanan tidak timeout berurutan.
  const orders = [];
  for (let i = 0; i < ids.length; i += 50) {
    const batch = await Promise.all(ids.slice(i, i + 50).map((id) =>
      kv.get(`order:${id}`, "json").catch(() => null)));
    for (const order of batch) {
      if (order && order.orderNumber) orders.push(order);
    }
  }
  orders.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  return json({ orders: orders.slice(0, limit), total: orders.length,
    truncated: orders.length > limit });
}

function orderIdFromUrl(request) {
  const id = new URL(request.url).searchParams.get("id") || "";
  return ORDER_NUMBER_RE.test(id) ? id : "";
}

export async function onRequestPatch({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) return json({ error: "Penyimpanan pesanan (KV) belum diatur di server." }, 500);
  const id = orderIdFromUrl(request);
  if (!id) return json({ error: "Nomor pesanan tidak valid." }, 400);
  let input;
  try { input = await request.json(); } catch { return json({ error: "Permintaan tidak valid." }, 400); }
  const result = validateOrderUpdate(input);
  if (!result.ok) return json({ error: result.error }, 400);
  const kv = env.CATALOG_KV;
  const order = await kv.get(`order:${id}`, "json");
  if (!order) return json({ error: "Pesanan tidak ditemukan." }, 404);
  const now = new Date().toISOString();
  const history = Array.isArray(order.history) ? [...order.history] : [];
  if (result.patch.status && result.patch.status !== order.status) {
    history.push({ status: result.patch.status, at: now });
  }
  const updated = { ...order, ...result.patch, history, updatedAt: now };
  await kv.put(`order:${id}`, JSON.stringify(updated));
  return json({ ok: true, order: updated });
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) return json({ error: "Penyimpanan pesanan (KV) belum diatur di server." }, 500);
  const id = orderIdFromUrl(request);
  if (!id) return json({ error: "Nomor pesanan tidak valid." }, 400);
  const kv = env.CATALOG_KV;
  // Hapus juga file desain pesanan ini (key KV terpisah), best-effort.
  try {
    const order = await kv.get(`order:${id}`, "json");
    if (order?.internalResi) {
      await kv.delete(`internal-resi:${String(order.internalResi).toUpperCase()}`);
    }
    for (const f of order?.files || []) {
      if (f && typeof f.id === "string" && /^[a-z0-9-]+$/.test(f.id)) {
        await kv.delete(`file:${id}:${f.id}`);
      }
    }
  } catch { /* abaikan: pesanan tetap dihapus */ }
  await kv.delete(`order:${id}`);
  try {
    const index = await readIndex(kv);
    await kv.put(ORDERS_INDEX_KEY, JSON.stringify(index.filter((x) => x !== id)));
  } catch { /* abaikan */ }
  return json({ ok: true });
}
