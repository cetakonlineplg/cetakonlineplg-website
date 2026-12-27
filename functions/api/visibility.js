// /api/visibility — tampil/sembunyi produk di website publik.
// GET publik: { hidden:[slug…], overrides:{slug:bool}, updatedAt }.
//   Bawaan: 80 produk lama tersembunyi; override admin menimpanya.
// PUT: hanya sesi admin; body { changes:{ "<slug>": true|false } }
//   (true = tampilkan, false = jangan tampilkan). Tersimpan persisten
//   di KV key "visibility", terpisah dari katalog, jadi menerbitkan
//   katalog admin tidak menimpa visibilitas.
import {
  json, isAuthenticated, VISIBILITY_KEY, effectiveVisibility,
  validateVisibilityChanges,
} from "../_lib/shared.js";

async function readStored(env) {
  if (!env.CATALOG_KV) return null;
  try { return await env.CATALOG_KV.get(VISIBILITY_KEY, "json"); }
  catch { return null; }
}

export async function onRequestGet({ env }) {
  const stored = await readStored(env);
  const { hidden, overrides } = effectiveVisibility(stored);
  return json({ hidden, overrides, updatedAt: stored?.updatedAt || null });
}

export async function onRequestPut({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) {
    return json({ error: "Penyimpanan visibilitas (KV) belum diatur di server." }, 500);
  }
  let input;
  try { input = await request.json(); } catch {
    return json({ error: "Permintaan tidak valid." }, 400);
  }
  const result = validateVisibilityChanges(input);
  if (!result.ok) return json({ error: result.error }, 400);
  const stored = await readStored(env);
  const overrides = { ...(stored?.overrides || {}), ...result.changes };
  const updatedAt = new Date().toISOString();
  await env.CATALOG_KV.put(VISIBILITY_KEY, JSON.stringify({ overrides, updatedAt }));
  const eff = effectiveVisibility({ overrides });
  return json({ ok: true, hidden: eff.hidden, overrides, updatedAt });
}
