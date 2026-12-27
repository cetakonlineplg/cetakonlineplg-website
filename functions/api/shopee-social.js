// /api/shopee-social — data sosial Shopee per produk (terjual,
// bintang, jumlah ulasan, komentar pilihan) yang diisi MANUAL admin
// dari data asli Shopee. Kosong = tidak tampil di website; tidak ada
// angka contoh/karangan dari server.
// GET publik: { social: { "<slug>": {sold,rating,reviewCount,
//   comments,updatedAt} } } hanya produk yang datanya sudah diisi.
// PUT: hanya sesi admin; body { slug, social } — social null/kosong
//   menghapus data produk itu. Tersimpan di KV "shopee-social:<slug>",
//   terpisah dari override edit produk: publish katalog, ekspor
//   Shopee baru, dan "Kembalikan ke data Shopee asli" tidak menghapusnya.
// POST: hanya sesi admin; impor massal CSV yang sudah diparse admin.
//   Body { rows: [{slug, sold, rating, reviewCount, updatedAt?}],
//          apply: boolean }
//   apply=false -> pratinjau: { changed, unchanged, rejected:[{slug,error}] }
//   apply=true  -> simpan baris sah yang berubah (komentar pilihan
//   per produk dipertahankan), baris tidak dikenal ditolak & dilaporkan.
import {
  json, isAuthenticated, SHOPEE_SOCIAL_PREFIX,
  isKnownProductSlug, validateShopeeSocial,
} from "../_lib/shared.js";

async function readAllSocial(kv) {
  const social = {};
  let cursor;
  const keys = [];
  do {
    const page = await kv.list({
      prefix: SHOPEE_SOCIAL_PREFIX, limit: 1000, cursor,
    });
    for (const k of page.keys || []) keys.push(String(k.name || ""));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  await Promise.all(keys.map(async (key) => {
    const slug = key.slice(SHOPEE_SOCIAL_PREFIX.length);
    if (!isKnownProductSlug(slug)) return;
    try {
      const stored = await kv.get(key, "json");
      if (stored && stored.social) social[slug] = stored.social;
    } catch { /* lewati data rusak */ }
  }));
  return social;
}

export async function onRequestGet({ env }) {
  if (!env.CATALOG_KV) return json({ social: {} });
  try {
    return json({ social: await readAllSocial(env.CATALOG_KV) });
  } catch {
    return json({ social: {} });
  }
}

export async function onRequestPut({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) {
    return json({ error: "Penyimpanan data produk (KV) belum diatur di server." }, 500);
  }
  let input;
  try { input = await request.json(); } catch {
    return json({ error: "Permintaan tidak valid." }, 400);
  }
  const slug = typeof input?.slug === "string" ? input.slug : "";
  const result = validateShopeeSocial(slug, input?.social ?? null);
  if (!result.ok) return json({ error: result.error }, 400);
  if (!result.social) {
    await env.CATALOG_KV.delete(SHOPEE_SOCIAL_PREFIX + slug);
    return json({ ok: true, slug, social: null });
  }
  await env.CATALOG_KV.put(
    SHOPEE_SOCIAL_PREFIX + slug,
    JSON.stringify({ slug, social: result.social, savedAt: new Date().toISOString() }),
  );
  return json({ ok: true, slug, social: result.social });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) {
    return json({ error: "Penyimpanan data produk (KV) belum diatur di server." }, 500);
  }
  let input;
  try { input = await request.json(); } catch {
    return json({ error: "Permintaan tidak valid." }, 400);
  }
  const rows = Array.isArray(input?.rows) ? input.rows : null;
  if (!rows || rows.length > 1000) {
    return json({ error: "Baris impor harus 1–1000 baris." }, 400);
  }
  const apply = input?.apply === true;
  const current = await readAllSocial(env.CATALOG_KV);
  const rejected = [];
  const changes = [];
  let unchanged = 0;
  const seen = new Set();
  for (const row of rows) {
    const slug = typeof row?.slug === "string" ? row.slug.trim() : "";
    if (!slug) { rejected.push({ slug: "", error: "Slug kosong." }); continue; }
    if (seen.has(slug)) {
      rejected.push({ slug, error: "Slug ganda di file impor." });
      continue;
    }
    seen.add(slug);
    if (!isKnownProductSlug(slug)) {
      rejected.push({ slug, error: "Produk tidak dikenal." });
      continue;
    }
    const existing = current[slug] || null;
    // Komentar pilihan tidak ikut CSV: pertahankan yang sudah ada.
    const result = validateShopeeSocial(slug, {
      sold: row.sold, rating: row.rating, reviewCount: row.reviewCount,
      updatedAt: row.updatedAt || existing?.updatedAt || "",
      comments: existing?.comments || [],
    });
    if (!result.ok) { rejected.push({ slug, error: result.error }); continue; }
    const next = result.social;
    const same = JSON.stringify(existing) === JSON.stringify(next) ||
      (existing && next &&
        existing.sold === next.sold && existing.rating === next.rating &&
        existing.reviewCount === next.reviewCount);
    if (same || (!existing && !next)) { unchanged++; continue; }
    changes.push({ slug, social: next });
  }
  if (apply) {
    for (const { slug, social } of changes) {
      if (!social) await env.CATALOG_KV.delete(SHOPEE_SOCIAL_PREFIX + slug);
      else {
        await env.CATALOG_KV.put(
          SHOPEE_SOCIAL_PREFIX + slug,
          JSON.stringify({ slug, social, savedAt: new Date().toISOString() }),
        );
      }
    }
  }
  return json({
    ok: true, applied: apply,
    changed: changes.length, unchanged,
    changedSlugs: changes.map((c) => c.slug),
    rejected,
  });
}
