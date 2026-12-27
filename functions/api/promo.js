// /api/promo — promo musiman dengan countdown di beranda.
// Diatur Erik dari admin (menu Promo): judul, teks, tombol/tautan,
// tanggal-jam mulai & berakhir, tampil/sembunyi. Tersimpan di KV
// key "promo-banner", langsung berlaku tanpa publish katalog.
// Bawaan: tidak ada promo (banner sembunyi) sampai Erik mengisi
// promo sungguhan. GET publik hanya mengembalikan promo yang
// sedang aktif; PUT hanya sesi admin.
import { json, isAuthenticated } from "../_lib/shared.js";

export const PROMO_KEY = "promo-banner";

export function validatePromo(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Data promo tidak valid." };
  }
  const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const promo = {
    enabled: input.enabled === true,
    title: str(input.title, 120),
    text: str(input.text, 300),
    linkLabel: str(input.linkLabel, 60) || "Lihat katalog",
    linkUrl: str(input.linkUrl, 500) || "#katalog",
    startsAt: str(input.startsAt, 40),
    endsAt: str(input.endsAt, 40),
  };
  if (!/^(https?:\/\/|\/|#)/.test(promo.linkUrl)) {
    return { ok: false, error: "Tautan tombol harus diawali https://, /, atau #." };
  }
  const starts = promo.startsAt ? Date.parse(promo.startsAt) : NaN;
  const ends = promo.endsAt ? Date.parse(promo.endsAt) : NaN;
  if (promo.startsAt && !Number.isFinite(starts)) {
    return { ok: false, error: "Tanggal mulai tidak valid." };
  }
  if (promo.endsAt && !Number.isFinite(ends)) {
    return { ok: false, error: "Tanggal berakhir tidak valid." };
  }
  if (promo.enabled) {
    if (!promo.title) return { ok: false, error: "Judul promo wajib diisi bila promo ditampilkan." };
    if (!Number.isFinite(ends)) return { ok: false, error: "Tanggal berakhir wajib diisi bila promo ditampilkan." };
    if (Number.isFinite(starts) && ends <= starts) {
      return { ok: false, error: "Tanggal berakhir harus sesudah tanggal mulai." };
    }
  }
  return { ok: true, promo };
}

export function activePromo(promo, now = Date.now()) {
  if (!promo || promo.enabled !== true || !promo.title) return null;
  const starts = Date.parse(promo.startsAt || "");
  const ends = Date.parse(promo.endsAt || "");
  if (!Number.isFinite(ends) || ends <= now) return null;
  if (Number.isFinite(starts) && starts > now) return null;
  return promo;
}

async function readPromo(env) {
  if (!env.CATALOG_KV) return null;
  try {
    const stored = await env.CATALOG_KV.get(PROMO_KEY, "json");
    return stored && stored.promo ? stored.promo : null;
  } catch {
    return null;
  }
}

export async function onRequestGet({ request, env }) {
  const promo = await readPromo(env);
  // Sesi admin boleh melihat pengaturan lengkap untuk form admin;
  // publik hanya menerima promo yang sedang aktif.
  if (await isAuthenticated(request, env)) {
    return json({ promo: promo || null, active: activePromo(promo) });
  }
  return json({ promo: activePromo(promo) });
}

export async function onRequestPut({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) {
    return json({ error: "Penyimpanan promo (KV) belum diatur di server." }, 500);
  }
  let input;
  try { input = await request.json(); } catch {
    return json({ error: "Permintaan tidak valid." }, 400);
  }
  const result = validatePromo(input?.promo ?? input);
  if (!result.ok) return json({ error: result.error }, 400);
  await env.CATALOG_KV.put(
    PROMO_KEY,
    JSON.stringify({ promo: result.promo, savedAt: new Date().toISOString() }),
  );
  return json({ ok: true, promo: result.promo, active: activePromo(result.promo) });
}
