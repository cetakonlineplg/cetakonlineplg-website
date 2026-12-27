// /api/shopee-overrides — editan produk Shopee oleh Erik di admin.
// GET publik: { overrides: { "<slug>": {…editan…} } } untuk digabung
//   website publik di atas data Shopee asli (shopee-data.js).
// PUT: hanya sesi admin; body { slug, override } disimpan per produk
//   di KV key "shopee-override:<slug>", terpisah dari blob katalog.
// DELETE ?slug=<slug>: hanya sesi admin; menghapus editan sehingga
//   produk kembali ke data Shopee asli.
import {
  json, isAuthenticated, SHOPEE_OVERRIDE_PREFIX, MAX_SHOPEE_OVERRIDE_BYTES,
  isShopeeSlug, validateShopeeOverride,
} from "../_lib/shared.js";

export async function onRequestGet({ env }) {
  if (!env.CATALOG_KV) return json({ overrides: {} });
  const overrides = {};
  try {
    let cursor;
    const keys = [];
    do {
      const page = await env.CATALOG_KV.list({
        prefix: SHOPEE_OVERRIDE_PREFIX, limit: 1000, cursor,
      });
      for (const k of page.keys || []) keys.push(String(k.name || ""));
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    await Promise.all(keys.map(async (key) => {
      const slug = key.slice(SHOPEE_OVERRIDE_PREFIX.length);
      if (!isShopeeSlug(slug)) return;
      try {
        const stored = await env.CATALOG_KV.get(key, "json");
        if (stored && stored.override) overrides[slug] = stored.override;
      } catch { /* lewati editan yang rusak */ }
    }));
  } catch { /* KV tidak terjangkau: data asli tetap tampil */ }
  return json({ overrides });
}

export async function onRequestPut({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) {
    return json({ error: "Penyimpanan editan produk (KV) belum diatur di server." }, 500);
  }
  const declared = Number(request.headers.get("Content-Length")) || 0;
  if (declared > MAX_SHOPEE_OVERRIDE_BYTES + 65536) {
    return json({ error: "Editan produk terlalu besar (maksimal 3 MB). Kurangi foto upload." }, 413);
  }
  let input;
  try { input = await request.json(); } catch {
    return json({ error: "Permintaan tidak valid." }, 400);
  }
  const slug = typeof input?.slug === "string" ? input.slug : "";
  const result = validateShopeeOverride(slug, input?.override);
  if (!result.ok) return json({ error: result.error }, 400);
  const updatedAt = new Date().toISOString();
  await env.CATALOG_KV.put(
    SHOPEE_OVERRIDE_PREFIX + slug,
    JSON.stringify({ slug, override: result.override, updatedAt }),
  );
  return json({ ok: true, slug, override: result.override, updatedAt });
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) {
    return json({ error: "Penyimpanan editan produk (KV) belum diatur di server." }, 500);
  }
  const slug = new URL(request.url).searchParams.get("slug") || "";
  if (!isShopeeSlug(slug)) return json({ error: "Produk Shopee tidak ditemukan." }, 400);
  await env.CATALOG_KV.delete(SHOPEE_OVERRIDE_PREFIX + slug);
  return json({ ok: true, slug });
}
