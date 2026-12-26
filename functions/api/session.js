// GET /api/session — apakah browser ini sedang login sebagai admin.
import { json, isAuthenticated } from "../_lib/shared.js";

export async function onRequestGet({ request, env }) {
  return json({ authenticated: await isAuthenticated(request, env) });
}
