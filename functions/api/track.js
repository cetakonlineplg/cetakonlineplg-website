// POST /api/track — lacak pesanan untuk pembeli.
// Wajib nomor pesanan ATAU nomor resi internal toko, + nomor WhatsApp
// yang sama dengan saat checkout.
// Error generik bila tidak cocok (tidak membocorkan data apa pun) dan
// jawaban tidak memuat alamat lengkap/nama/nomor HP pemesan.
import {
  json, normalizePhone, ORDER_NUMBER_RE, ORDER_STATUS_LABELS,
  isValidInternalResi,
} from "../_lib/shared.js";

const MAX_TRACK_PER_HOUR = 30;
const GENERIC_ERROR = "Pesanan tidak ditemukan. Periksa nomor pesanan / nomor resi dan nomor WhatsApp yang dipakai saat checkout.";

export async function onRequestPost({ request, env }) {
  if (!env.CATALOG_KV) {
    return json({ error: "Lacak pesanan belum tersedia. Tanyakan lewat WhatsApp dulu ya." }, 500);
  }
  const kv = env.CATALOG_KV;
  let input;
  try { input = await request.json(); } catch {
    return json({ error: GENERIC_ERROR }, 400);
  }
  const code = String(input?.orderNumber || input?.trackingCode || "")
    .trim().toUpperCase().replace(/\s/g, "");
  const phone = normalizePhone(input?.phone || "");
  const isOrderNo = ORDER_NUMBER_RE.test(code);
  const isInternalResi = !isOrderNo && isValidInternalResi(code.replace(/-/g, ""));
  if ((!isOrderNo && !isInternalResi) || !phone) {
    return json({ error: GENERIC_ERROR }, 404);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const rateKey = `track-rate:${ip}`;
  const count = Number(await kv.get(rateKey)) || 0;
  if (count >= MAX_TRACK_PER_HOUR) {
    return json({ error: "Terlalu banyak percobaan. Coba lagi ±1 jam lagi, atau tanyakan lewat WhatsApp." }, 429);
  }
  await kv.put(rateKey, String(count + 1), { expirationTtl: 3600 });

  let orderNumber = code;
  if (isInternalResi) {
    orderNumber = await kv.get(`internal-resi:${code.replace(/-/g, "")}`) || "";
    if (!ORDER_NUMBER_RE.test(orderNumber)) {
      return json({ error: GENERIC_ERROR }, 404);
    }
  }
  const order = await kv.get(`order:${orderNumber}`, "json");
  if (!order || normalizePhone(order.customer?.phone) !== phone) {
    return json({ error: GENERIC_ERROR }, 404);
  }

  // Riwayat status; pesanan lama tanpa history ditampilkan dari createdAt.
  let history = Array.isArray(order.history)
    ? order.history.filter((h) => h && ORDER_STATUS_LABELS[h.status] && h.at)
    : [];
  if (!history.length) {
    history = [{ status: "baru", at: order.createdAt }];
    if (order.status && order.status !== "baru") {
      history.push({ status: order.status, at: order.updatedAt || order.createdAt });
    }
  }
  const total = order.totalFinal ?? order.totalEstimate ??
    (order.shipping?.ongkir != null ? (order.subtotal || 0) + order.shipping.ongkir : null);

  return json({
    ok: true,
    order: {
      orderNumber: order.orderNumber,
      notaNumber: order.notaNumber || "",
      status: order.status,
      statusLabel: ORDER_STATUS_LABELS[order.status] || order.status,
      history: history.map((h) => ({
        status: h.status,
        label: ORDER_STATUS_LABELS[h.status] || h.status,
        at: h.at,
      })),
      items: (order.items || []).map((it) => ({
        name: it.name, qty: it.qty, unit: it.unit || "",
        sizeText: it.sizeText || "",
        specs: Array.isArray(it.specs) ? it.specs : [],
        lineTotal: it.lineTotal ?? null,
      })),
      subtotal: order.subtotal ?? null,
      hasAskPrice: Boolean(order.hasAskPrice),
      ongkir: order.ongkirFinal ?? order.shipping?.ongkir ?? null,
      total,
      totalIsFinal: order.totalFinal != null,
      paymentLabel: order.paymentLabel || "",
      courier: order.courier || "",
      internalResi: order.internalResi || "",
      resi: order.resi || order.delivery?.awb || "",
      pickup: order.delivery?.status === "pickup_requested"
        ? { date: order.delivery.pickupDate || "", time: order.delivery.pickupTime || "" }
        : null,
      files: (Array.isArray(order.files) ? order.files : [])
        .map((f) => ({ name: f.name, size: f.size })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt || order.createdAt,
    },
  });
}
