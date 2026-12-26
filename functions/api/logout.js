// POST /api/logout — hapus cookie sesi admin.
import { json, clearCookieHeader } from "../_lib/shared.js";

export async function onRequestPost() {
  return json({ ok: true }, 200, { "Set-Cookie": clearCookieHeader() });
}
