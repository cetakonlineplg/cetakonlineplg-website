// /api/order-files — file desain yang diupload pembeli saat checkout.
// POST multipart (orderNumber, phone, file): pembeli mengupload file ke
//   pesanannya sendiri; nomor HP harus cocok dengan pesanan. File disimpan
//   biner di KV key "file:<nomor>:<id>" + metadata; record pesanan hanya
//   menyimpan daftar {id,name,size,type,uploadedAt}. Maks 3 file, 10 MB/file.
// GET ?order=<nomor>&id=<id>: unduh file, HANYA sesi admin (401 tanpa login).
import {
  json, isAuthenticated, normalizePhone, ORDER_NUMBER_RE,
  MAX_DESIGN_FILES, MAX_DESIGN_FILE_BYTES, validateDesignFile,
  sanitizeFileName, designContentType,
} from "../_lib/shared.js";

const MAX_UPLOADS_PER_HOUR = 20;
const FILE_ID_RE = /^[a-z0-9-]{8,64}$/;

export async function onRequestPost({ request, env }) {
  if (!env.CATALOG_KV) {
    return json({ error: "Penyimpanan file belum diatur di server. Kirim file lewat WhatsApp dulu ya." }, 500);
  }
  const kv = env.CATALOG_KV;
  const declared = Number(request.headers.get("Content-Length")) || 0;
  if (declared > MAX_DESIGN_FILE_BYTES + 1024 * 1024) {
    return json({ error: "File melebihi batas 10 MB. Kecilkan atau kirim lewat WhatsApp/link Drive." }, 413);
  }
  let form;
  try { form = await request.formData(); } catch {
    return json({ error: "Upload tidak valid. Coba lagi, atau kirim file lewat WhatsApp." }, 400);
  }
  const orderNumber = String(form.get("orderNumber") || "").trim().toUpperCase();
  const phone = normalizePhone(form.get("phone") || "");
  const file = form.get("file");
  if (!ORDER_NUMBER_RE.test(orderNumber) || !file || typeof file === "string") {
    return json({ error: "Upload tidak valid. Coba lagi, atau kirim file lewat WhatsApp." }, 400);
  }
  const check = validateDesignFile(file.name, file.size);
  if (!check.ok) return json({ error: check.error }, 400);

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const rateKey = `upload-rate:${ip}`;
  const count = Number(await kv.get(rateKey)) || 0;
  if (count >= MAX_UPLOADS_PER_HOUR) {
    return json({ error: "Terlalu banyak upload dari perangkat ini. Kirim file lewat WhatsApp saja ya." }, 429);
  }

  const order = await kv.get(`order:${orderNumber}`, "json");
  // Error generik: jangan bocorkan apakah nomor pesanan ada.
  if (!order || normalizePhone(order.customer?.phone) !== phone) {
    return json({ error: "File tidak bisa dilampirkan ke pesanan ini. Kirim lewat WhatsApp saja ya." }, 404);
  }
  if (order.status === "batal" || order.status === "selesai") {
    return json({ error: "Pesanan ini sudah selesai/dibatalkan, file tidak bisa ditambah." }, 409);
  }
  const files = Array.isArray(order.files) ? order.files : [];
  if (files.length >= MAX_DESIGN_FILES) {
    return json({ error: `Maksimal ${MAX_DESIGN_FILES} file per pesanan. File tambahan kirim lewat WhatsApp.` }, 409);
  }

  const name = sanitizeFileName(file.name);
  const type = designContentType(name);
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  const uploadedAt = new Date().toISOString();
  const data = await file.arrayBuffer();
  if (data.byteLength !== file.size || data.byteLength > MAX_DESIGN_FILE_BYTES) {
    return json({ error: "File melebihi batas 10 MB. Kecilkan atau kirim lewat WhatsApp/link Drive." }, 413);
  }
  await kv.put(`file:${orderNumber}:${id}`, data, {
    metadata: { name, size: file.size, type, uploadedAt },
  });
  const meta = { id, name, size: file.size, type, uploadedAt };
  order.files = [...files, meta];
  order.updatedAt = uploadedAt;
  await kv.put(`order:${orderNumber}`, JSON.stringify(order));
  await kv.put(rateKey, String(count + 1), { expirationTtl: 3600 });
  return json({ ok: true, file: meta });
}

export async function onRequestGet({ request, env }) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) return json({ error: "Penyimpanan file (KV) belum diatur di server." }, 500);
  const url = new URL(request.url);
  const orderNumber = (url.searchParams.get("order") || "").trim().toUpperCase();
  const id = url.searchParams.get("id") || "";
  if (!ORDER_NUMBER_RE.test(orderNumber) || !FILE_ID_RE.test(id)) {
    return json({ error: "File tidak valid." }, 400);
  }
  const { value, metadata } = await env.CATALOG_KV.getWithMetadata(
    `file:${orderNumber}:${id}`, { type: "arrayBuffer" });
  if (!value) return json({ error: "File tidak ditemukan." }, 404);
  const name = sanitizeFileName(metadata?.name || "file-desain");
  const asciiName = name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
  return new Response(value, {
    headers: {
      "Content-Type": metadata?.type || designContentType(name),
      "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Content-Length": String(value.byteLength),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
