// /api/catalog — data katalog live di KV (binding CATALOG_KV, key "catalog").
// GET publik: katalog tersimpan, atau { empty:true } bila KV masih kosong
// (klien lalu memakai data statis products-data.js sebagai awal/cadangan).
// PUT: hanya sesi admin valid; memvalidasi lalu menyimpan katalog baru.
import {
  json, isAuthenticated, validateCatalog, CATALOG_KEY, MAX_CATALOG_BYTES,
} from "../_lib/shared.js";

export async function onRequestGet({ env }) {
  if (!env.CATALOG_KV) return json({ empty: true });
  const stored = await env.CATALOG_KV.get(CATALOG_KEY, "json");
  if (!stored || !Array.isArray(stored.categories) || !Array.isArray(stored.products)) {
    return json({ empty: true });
  }
  return json({
    categories: stored.categories,
    products: stored.products,
    payment: stored.payment || null,
    shipping: stored.shipping || null,
    updatedAt: stored.updatedAt || null,
  });
}

export async function onRequestPut({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) {
    return json({ error: "Penyimpanan katalog (KV) belum diatur di server." }, 500);
  }
  const declared = Number(request.headers.get("Content-Length")) || 0;
  if (declared > MAX_CATALOG_BYTES) {
    return json({ error: "Data katalog terlalu besar (maksimal 4 MB). Perkecil gambar produk." }, 413);
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_CATALOG_BYTES) {
    return json({ error: "Data katalog terlalu besar (maksimal 4 MB). Perkecil gambar produk." }, 413);
  }
  let input;
  try {
    input = JSON.parse(text);
  } catch {
    return json({ error: "Data katalog bukan JSON yang valid." }, 400);
  }
  const result = validateCatalog(input);
  if (!result.ok) return json({ error: result.error }, 400);

  const updatedAt = new Date().toISOString();
  await env.CATALOG_KV.put(CATALOG_KEY, JSON.stringify({ ...result.catalog, updatedAt }));
  return json({ ok: true, updatedAt });
}
