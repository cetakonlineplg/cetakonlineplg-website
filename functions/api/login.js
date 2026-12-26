// POST /api/login — login admin dengan email + password.
// Kredensial dibandingkan dengan env ADMIN_EMAIL / ADMIN_PASSWORD
// (secret Cloudflare, diatur pemilik sendiri — tidak ada di kode).
import {
  json, timingSafeEqualStr, createSessionToken, sessionCookieHeader,
} from "../_lib/shared.js";

const MAX_FAILS = 10;          // percobaan gagal per IP per jendela
const WINDOW_SECONDS = 15 * 60;
const FAIL_DELAY_MS = 600;     // penundaan tetap setiap login gagal

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
    return json({ error: "Login admin belum diatur di server. Hubungi pengelola website." }, 500);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const failKey = `login-fail:${ip}`;
  const kv = env.CATALOG_KV || null;

  if (kv) {
    const fails = Number(await kv.get(failKey)) || 0;
    if (fails >= MAX_FAILS) {
      return json({ error: "Terlalu banyak percobaan login gagal. Coba lagi ±15 menit lagi." }, 429);
    }
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Permintaan tidak valid." }, 400);
  }
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");

  // Bandingkan keduanya selalu (tanpa short-circuit) agar waktu proses
  // tidak membocorkan bagian mana yang salah.
  const [emailOk, passwordOk] = await Promise.all([
    timingSafeEqualStr(email, String(env.ADMIN_EMAIL).trim().toLowerCase()),
    timingSafeEqualStr(password, String(env.ADMIN_PASSWORD)),
  ]);

  if (!emailOk || !passwordOk) {
    if (kv) {
      const fails = (Number(await kv.get(failKey)) || 0) + 1;
      await kv.put(failKey, String(fails), { expirationTtl: WINDOW_SECONDS });
    }
    await sleep(FAIL_DELAY_MS);
    return json({ error: "Email atau password salah." }, 401);
  }

  if (kv) await kv.delete(failKey);
  const token = await createSessionToken(env.SESSION_SECRET);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookieHeader(token) });
}
