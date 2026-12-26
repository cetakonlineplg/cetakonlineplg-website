// Integrasi RajaOngkir Shipping Cost API (Komerce) — HANYA di server.
// API key dibaca dari env RAJAONGKIR_API_KEY (secret Cloudflare), tidak
// pernah dikirim ke browser. Tanpa key, endpoint membalas 501 dan checkout
// memakai alur manual (ongkir dikonfirmasi lewat WhatsApp).
// Docs: https://rajaongkir.com/docs/shipping-cost/
// Base: https://rajaongkir.komerce.id/api/v1/
//   GET  destination/domestic-destination?search=&limit=&offset=
//   POST calculate/domestic-cost (form: origin,destination,weight,courier,price)
// Auth: header `key: <API_KEY>`.
import { json, CATALOG_KEY } from "./shared.js";

export const RAJAONGKIR_BASE = "https://rajaongkir.komerce.id/api/v1";
export const ONGKIR_COURIERS = "jne:jnt:sentral";
export const MAX_WEIGHT_GRAM = 500000; // 500 kg
const DEST_CACHE_TTL = 7 * 24 * 3600;
const COST_CACHE_TTL = 3600;
const RATE_LIMIT_PER_HOUR = 120;

export function ongkirNotConfigured() {
  return json({
    error: "Ongkir otomatis belum aktif (API key RajaOngkir belum diatur di server). Ongkir dikonfirmasi lewat WhatsApp.",
    code: "ongkir_not_configured",
  }, 501);
}

async function rateLimited(env, request, bucket) {
  const kv = env.CATALOG_KV;
  if (!kv) return false;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = `ongkir-rate:${bucket}:${ip}`;
  const count = Number(await kv.get(key)) || 0;
  if (count >= RATE_LIMIT_PER_HOUR) return true;
  await kv.put(key, String(count + 1), { expirationTtl: 3600 });
  return false;
}

export function normalizeDestination(d) {
  if (!d || typeof d !== "object") return null;
  const id = d.id ?? d.destination_id ?? d.subdistrict_id;
  if (id === undefined || id === null || String(id).trim() === "") return null;
  let label = typeof d.label === "string" ? d.label.trim()
    : typeof d.text === "string" ? d.text.trim() : "";
  if (!label) {
    const parts = [d.subdistrict_name, d.district_name, d.city_name, d.province_name]
      .filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim());
    label = [...new Set(parts)].join(", ");
    if (d.zip_code) label += (label ? " " : "") + String(d.zip_code).trim();
  }
  if (!label) return null;
  return { id: String(id), label };
}

const CARGO_RE = /jtr|trucking|cargo|kargo|sentral/i;
export function isCargoService(s) {
  return CARGO_RE.test(`${s?.code || ""} ${s?.service || ""} ${s?.description || ""} ${s?.name || ""}`);
}

const COURIER_LABELS = { jne: "JNE", jnt: "J&T", sentral: "Sentral Cargo" };
export function normalizeCostServices(data) {
  const rows = Array.isArray(data) ? data : [];
  const out = [];
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const code = String(r.code || r.courier || "").trim().toLowerCase();
    const cost = Math.round(Number(r.cost));
    if (!code || !Number.isFinite(cost) || cost < 0) continue;
    const service = String(r.service || "").trim();
    const desc = String(r.description || r.desc || "").trim();
    const name = String(r.name || COURIER_LABELS[code] || code.toUpperCase()).trim();
    const cargo = isCargoService({ code, service, description: desc, name });
    out.push({
      courier: code,
      courierName: name,
      service,
      desc,
      cost,
      etd: String(r.etd || "").trim(),
      cargo,
      label: `${name}${service ? " " + service : ""}${cargo && !/cargo|kargo|trucking|jtr/i.test(service) ? " (Cargo)" : ""}`,
    });
  }
  // Reguler dulu (termurah di atas), cargo setelahnya — pelanggan mudah banding.
  return out.sort((a, b) => (a.cargo - b.cargo) || (a.cost - b.cost));
}

async function rajaFetch(env, path, init = {}, fetchFn = fetch) {
  const res = await fetchFn(`${RAJAONGKIR_BASE}${path}`, {
    ...init,
    headers: { key: env.RAJAONGKIR_API_KEY, Accept: "application/json", ...(init.headers || {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || !Array.isArray(body.data)) {
    const msg = body?.meta?.message || body?.message || `RajaOngkir menjawab ${res.status}.`;
    throw new Error(msg);
  }
  return body.data;
}

export async function searchDestinations(env, search, fetchFn = fetch) {
  const q = String(search || "").trim().toLowerCase().slice(0, 80);
  if (q.length < 3) return [];
  const kv = env.CATALOG_KV;
  const cacheKey = `ongkir-dest:${q}`;
  if (kv) {
    const cached = await kv.get(cacheKey, "json").catch(() => null);
    if (Array.isArray(cached)) return cached;
  }
  const data = await rajaFetch(env,
    `/destination/domestic-destination?search=${encodeURIComponent(q)}&limit=10&offset=0`, {}, fetchFn);
  const results = data.map(normalizeDestination).filter(Boolean).slice(0, 10);
  if (kv) await kv.put(cacheKey, JSON.stringify(results), { expirationTtl: DEST_CACHE_TTL }).catch(() => {});
  return results;
}

export async function resolveOriginId(env, fetchFn = fetch) {
  if (env.RAJAONGKIR_ORIGIN_ID) return String(env.RAJAONGKIR_ORIGIN_ID).trim();
  const kv = env.CATALOG_KV;
  if (kv) {
    const cached = await kv.get("ongkir-origin-id-v2").catch(() => null);
    if (cached) return cached;
  }
  let originCity = "Sematang Borang";
  if (kv) {
    const catalog = await kv.get(CATALOG_KEY, "json").catch(() => null);
    const city = catalog?.shipping?.originCity;
    // Data lama "Palembang" sebelum alamat diketahui
    if (typeof city === "string" && city.trim() && city.trim() !== "Palembang") originCity = city.trim();
  }
  const results = await searchDestinations(env, originCity, fetchFn);
  const pick = results.find((r) => r.label.toLowerCase().includes(originCity.toLowerCase())) || results[0];
  if (!pick) throw new Error(`Kota asal "${originCity}" tidak ditemukan di RajaOngkir. Atur RAJAONGKIR_ORIGIN_ID di server.`);
  if (kv) await kv.put("ongkir-origin-id-v2", pick.id, { expirationTtl: DEST_CACHE_TTL }).catch(() => {});
  return pick.id;
}

export async function calculateCost(env, destinationId, weightGram, fetchFn = fetch) {
  const origin = await resolveOriginId(env, fetchFn);
  const kv = env.CATALOG_KV;
  const cacheKey = `ongkir-cost:${origin}:${destinationId}:${weightGram}`;
  if (kv) {
    const cached = await kv.get(cacheKey, "json").catch(() => null);
    if (Array.isArray(cached)) return cached;
  }
  const form = new URLSearchParams({
    origin, destination: String(destinationId),
    weight: String(weightGram), courier: ONGKIR_COURIERS, price: "lowest",
  });
  const data = await rajaFetch(env, "/calculate/domestic-cost", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  }, fetchFn);
  const services = normalizeCostServices(data);
  if (kv && services.length) {
    await kv.put(cacheKey, JSON.stringify(services), { expirationTtl: COST_CACHE_TTL }).catch(() => {});
  }
  return services;
}

export async function handleDestination({ request, env }, fetchFn = fetch) {
  if (!env.RAJAONGKIR_API_KEY) return ongkirNotConfigured();
  const search = new URL(request.url).searchParams.get("search") || "";
  if (search.trim().length < 3) return json({ destinations: [] });
  if (await rateLimited(env, request, "dest")) {
    return json({ error: "Terlalu banyak pencarian ongkir. Coba lagi nanti, atau tanya lewat WhatsApp." }, 429);
  }
  try {
    return json({ destinations: await searchDestinations(env, search, fetchFn) });
  } catch (err) {
    return json({ error: `Pencarian kecamatan gagal: ${err.message}` }, 502);
  }
}

export async function handleCost({ request, env }, fetchFn = fetch) {
  if (!env.RAJAONGKIR_API_KEY) return ongkirNotConfigured();
  let input;
  try { input = await request.json(); } catch { return json({ error: "Permintaan tidak valid." }, 400); }
  const destinationId = String(input?.destinationId ?? "").trim();
  if (!/^[A-Za-z0-9-]{1,40}$/.test(destinationId)) {
    return json({ error: "Pilih kecamatan tujuan dari daftar dulu." }, 400);
  }
  const weightGram = Math.round(Number(input?.weightGram));
  if (!Number.isFinite(weightGram) || weightGram < 1 || weightGram > MAX_WEIGHT_GRAM) {
    return json({ error: "Berat paket tidak valid." }, 400);
  }
  if (await rateLimited(env, request, "cost")) {
    return json({ error: "Terlalu banyak cek ongkir. Coba lagi nanti, atau tanya lewat WhatsApp." }, 429);
  }
  try {
    const services = await calculateCost(env, destinationId, weightGram, fetchFn);
    return json({ services, weightGram });
  } catch (err) {
    return json({ error: `Hitung ongkir gagal: ${err.message}` }, 502);
  }
}
