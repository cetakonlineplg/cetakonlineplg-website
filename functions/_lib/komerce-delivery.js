// Resi + label otomatis via Komerce Shipping Delivery (Komship OpenAPI)
// + label manual cadangan ala Shopee. HANYA di server; API key dibaca
// dari env KOMERCE_DELIVERY_API_KEY (secret Cloudflare) dan TIDAK pernah
// dikirim ke browser.
//
// PENTING soal API key: Shipping Delivery memakai API key TERPISAH dari
// Shipping Cost (cek ongkir, env RAJAONGKIR_API_KEY, header `key:`).
// Dokumentasi RajaOngkir menyatakan API key Shipping Delivery tidak
// muncul setelah registrasi — akun harus upgrade/Enterprise + verifikasi
// (Go Live/UAT) dulu, dan sandbox/production punya key sendiri-sendiri
// (header `x-api-key:`). Karena itu key cek ongkir TIDAK dipakai di sini.
//
// Alur resmi: store order (saldo terpotong untuk BANK TRANSFER)
//   -> pickup request (AWB/resi keluar) -> print label PDF.
// Docs: rajaongkir.com/docs/delivery-order-api/{getting_started/base-url,
// Store_order/store_order,pickup_order,label_order,cancel_order}
import {
  json, isAuthenticated, ORDER_NUMBER_RE, normalizePhone,
  generateInternalResi, isValidInternalResi,
} from "./shared.js";
import { searchDestinations, resolveOriginId } from "./rajaongkir.js";

export const DELIVERY_SETTINGS_KEY = "delivery-settings";
export const DELIVERY_BASES = {
  production: "https://api.collaborator.komerce.id",
  sandbox: "https://api-sandbox.collaborator.komerce.id",
};
export const LABEL_PAGES = {
  "10x10": "page_5", // thermal 10x10 cm
  "10x15": "page_6", // thermal 10x15 cm
  a6: "page_4",     // A6 (4 label per A4)
  a4: "page_1",
};
export const DEFAULT_DELIVERY_SETTINGS = {
  shipperName: "Cetak Online Palembang",
  pickupAddress: "Jl. Kencana IX No.22, Lebong Gajah, Kec. Sematang Borang, Kota Palembang, Sumatera Selatan 30961",
  pickupPhone: "085758300344",
  pickupVehicle: "Motor",
  labelSize: "10x10",
  originDestinationId: "",
};

// Kurir yang didukung Shipping Delivery menurut dokumentasi store order:
// JNE/SICEPAT/SAP/IDEXPRESS/J&T/NINJA. Sentral Cargo (pilihan checkout
// cek ongkir) TIDAK ada di daftar itu, jadi admin harus ganti kurir.
export const DELIVERY_COURIERS = [
  { code: "JNE", label: "JNE", services: ["REG23", "JTR23", "REG19", "JTR18"] },
  { code: "J&T", label: "J&T Express", services: ["EZ"] },
  { code: "SICEPAT", label: "SiCepat", services: ["REGULER", "GOKIL"] },
  { code: "SAP", label: "SAP Express", services: ["REGULER", "SAPFlat"] },
  { code: "IDEXPRESS", label: "ID Express", services: ["IDlite", "Idtruck"] },
  { code: "NINJA", label: "Ninja Xpress", services: ["Standard"] },
];

// Petakan pilihan pembeli di checkout (courierCode/service hasil cek
// ongkir Shipping Cost) ke kode Shipping Delivery. Service checkout
// (REG/EZ/JTR) berbeda format dari shipping_type Delivery
// (REG23/EZ/JTR23), jadi dipetakan dan tetap bisa diubah admin di
// layar konfirmasi sebelum booking.
export function mapCheckoutCourier(order) {
  const code = String(order?.shipping?.courierCode || "").trim().toLowerCase();
  const service = String(order?.shipping?.service || "").trim().toUpperCase();
  const courierText = String(order?.courier || "");
  if (/ambil sendiri/i.test(courierText)) {
    return { supported: false, reason: "Pembeli memilih ambil sendiri — tidak perlu booking ekspedisi. Pakai label manual bila perlu." };
  }
  if (code === "jne" || (!code && /\bjne\b/i.test(courierText))) {
    const cargo = /jtr|trucking|cargo/i.test(service + " " + courierText);
    return { supported: true, courier: "JNE", service: cargo ? "JTR23" : "REG23" };
  }
  if (code === "jnt" || (!code && /j\s*&\s*t/i.test(courierText))) {
    if (/cargo/i.test(courierText)) {
      return { supported: false, reason: "J&T Cargo belum ada di daftar kurir Shipping Delivery Komerce (JNE/SiCepat/SAP/ID Express/J&T reguler/Ninja). Ganti kurir di bawah sebelum booking, atau kirim manual lalu cetak label manual." };
    }
    return { supported: true, courier: "J&T", service: "EZ" };
  }
  if (code === "sentral" || /sentral/i.test(courierText)) {
    return { supported: false, reason: "Sentral Cargo belum ada di daftar kurir Shipping Delivery Komerce (JNE/SiCepat/SAP/ID Express/J&T/Ninja). Ganti kurir di bawah sebelum booking, atau kirim manual lalu cetak label manual." };
  }
  return { supported: false, reason: "Ekspedisi pilihan pembeli belum terpetakan ke Shipping Delivery. Pilih kurir + layanan di bawah sebelum booking." };
}

export function deliveryEnvName(env) {
  return String(env?.KOMERCE_DELIVERY_ENV || "").trim().toLowerCase() === "sandbox"
    ? "sandbox" : "production";
}
export function deliveryConfigured(env) {
  return Boolean(env && typeof env.KOMERCE_DELIVERY_API_KEY === "string" &&
    env.KOMERCE_DELIVERY_API_KEY.trim());
}

export const ACTIVATION_STEPS = [
  "Di dashboard Komerce (collaborator.komerce.id), aktifkan API Shipping Delivery: menurut dokumentasi RajaOngkir, API key Shipping Delivery tidak muncul setelah registrasi — akun perlu upgrade paket/Enterprise dan verifikasi (Go Live/UAT). Ini key TERPISAH dari API key Shipping Cost (cek ongkir) yang sudah aktif.",
  "Setelah disetujui, ambil API key Shipping Delivery di dashboard Komerce (Developer → Settings/API Key). Untuk uji coba pakai key Sandbox; untuk kirim sungguhan pakai key Production.",
  "Di Cloudflare Pages proyek cetakonlineplg-website → Settings → Environment variables (Production), tambahkan secret KOMERCE_DELIVERY_API_KEY berisi key itu (tempel sendiri, jangan kirim lewat chat), dan KOMERCE_DELIVERY_ENV = sandbox atau production. Lalu redeploy.",
  "Isi saldo Komerce secukupnya — ongkir booking BANK TRANSFER dipotong otomatis dari saldo saat order dibuat; saldo kurang membuat booking gagal.",
  "Uji satu pesanan di sandbox dulu (resi sandbox bukan resi sungguhan), baru ganti ke production.",
];

export function normalizeDeliverySettings(input) {
  const s = (input && typeof input === "object" && !Array.isArray(input)) ? input : {};
  const str = (v, d, max) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : d);
  const vehicle = ["Motor", "Mobil", "Truk"].includes(s.pickupVehicle)
    ? s.pickupVehicle : DEFAULT_DELIVERY_SETTINGS.pickupVehicle;
  const labelSize = LABEL_PAGES[s.labelSize] ? s.labelSize : DEFAULT_DELIVERY_SETTINGS.labelSize;
  const phone = normalizePhone(s.pickupPhone) || DEFAULT_DELIVERY_SETTINGS.pickupPhone;
  return {
    shipperName: str(s.shipperName, DEFAULT_DELIVERY_SETTINGS.shipperName, 80),
    pickupAddress: str(s.pickupAddress, DEFAULT_DELIVERY_SETTINGS.pickupAddress, 300),
    pickupPhone: phone,
    pickupVehicle: vehicle,
    labelSize,
    originDestinationId: String(s.originDestinationId ?? "").replace(/[^0-9]/g, "").slice(0, 20),
  };
}

async function readSettings(env) {
  let saved = null;
  try { saved = await env.CATALOG_KV?.get(DELIVERY_SETTINGS_KEY, "json"); } catch { saved = null; }
  return normalizeDeliverySettings(saved);
}

function orderWeightGram(order) {
  const fromShipping = Math.round(Number(order?.shipping?.weightGram));
  if (Number.isFinite(fromShipping) && fromShipping >= 1) return Math.min(500000, fromShipping);
  const sum = (order?.items || []).reduce((n, it) =>
    n + (Math.round(Number(it.weightGram)) || 500) * (Math.max(1, Math.floor(Number(it.qty)) || 1)), 0);
  return Math.max(1, Math.min(500000, sum || 500));
}

function bookingEligibility(order) {
  const problems = [];
  if (!order) return ["Pesanan tidak ditemukan."];
  if (order.status === "batal") problems.push("Pesanan sudah dibatalkan.");
  if (order.status === "selesai") problems.push("Pesanan sudah selesai.");
  if (!["dibayar", "produksi"].includes(order.status)) {
    problems.push(`Status pesanan masih "${order.status}". Booking resi hanya untuk pesanan berstatus Dibayar atau Produksi — ubah statusnya dulu setelah pembayaran terkonfirmasi.`);
  }
  if (!order.customer?.name) problems.push("Nama penerima kosong.");
  if (!order.customer?.address || String(order.customer.address).length < 10) problems.push("Alamat penerima belum lengkap.");
  if (!normalizePhone(order.customer?.phone)) problems.push("Nomor HP penerima tidak valid.");
  if (!order.customer?.city && !order.shipping?.destinationLabel) problems.push("Kecamatan/kota tujuan kosong.");
  if (!(order.items || []).length) problems.push("Item pesanan kosong.");
  return problems;
}

export function deliveryPreview(order, settings, env) {
  const mapped = mapCheckoutCourier(order);
  const ongkir = order?.ongkirFinal ?? order?.shipping?.ongkir ?? null;
  return {
    configured: deliveryConfigured(env),
    env: deliveryEnvName(env),
    activationSteps: deliveryConfigured(env) ? [] : ACTIVATION_STEPS,
    settings,
    couriers: DELIVERY_COURIERS,
    eligible: bookingEligibility(order).length === 0,
    problems: bookingEligibility(order),
    mapped,
    alreadyBooked: Boolean(order?.delivery?.orderNo && order.delivery.status !== "cancelled"),
    delivery: order?.delivery || null,
    weightGram: orderWeightGram(order),
    shippingCostEstimate: ongkir,
    destinationId: order?.shipping?.destinationId || "",
    destinationLabel: order?.shipping?.destinationLabel || order?.customer?.city || "",
    courierText: order?.courier || "",
  };
}

// ---------- panggilan Komerce ----------
async function komerceFetch(env, path, init = {}, fetchFn = fetch) {
  const base = DELIVERY_BASES[deliveryEnvName(env)];
  const res = await fetchFn(`${base}${path}`, {
    ...init,
    headers: {
      "x-api-key": env.KOMERCE_DELIVERY_API_KEY.trim(),
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  const body = await res.json().catch(() => null);
  const status = body?.meta?.status;
  if (!res.ok || status === "failed" || status === "error") {
    const msg = body?.meta?.message ||
      (typeof body?.data === "string" ? body.data : "") ||
      `Komerce menjawab ${res.status}.`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return body;
}

// Cari destination id lewat endpoint Delivery; bila gagal, pakai id
// tersimpan dari checkout (cek ongkir) sebagai cadangan.
async function resolveDeliveryDestination(env, keyword, fallbackId, fetchFn) {
  const q = String(keyword || "").trim();
  if (q.length >= 3) {
    try {
      const body = await komerceFetch(env,
        `/tariff/api/v1/destination/search?keyword=${encodeURIComponent(q)}`, {}, fetchFn);
      const rows = Array.isArray(body?.data) ? body.data : [];
      const pick = rows.find((r) => r && (r.id ?? r.destination_id)) || null;
      if (pick) return String(pick.id ?? pick.destination_id);
    } catch { /* jatuh ke fallback di bawah */ }
  }
  return fallbackId ? String(fallbackId) : "";
}

async function resolveOriginDestination(env, settings, fetchFn) {
  if (settings.originDestinationId) return settings.originDestinationId;
  const viaDelivery = await resolveDeliveryDestination(env, "Sematang Borang Palembang", "", fetchFn);
  if (viaDelivery) return viaDelivery;
  // Cadangan: id asal dari integrasi cek ongkir yang sudah live.
  if (env.RAJAONGKIR_API_KEY) {
    try { return await resolveOriginId(env, fetchFn); } catch { /* abaikan */ }
  }
  return "";
}

export function buildStoreOrderPayload(order, settings, opts) {
  const items = (order.items || []).map((it) => {
    const qty = Math.max(1, Math.floor(Number(it.qty)) || 1);
    const price = it.unitPrice === null || it.unitPrice === undefined
      ? 0 : Math.max(0, Math.round(Number(it.unitPrice)) || 0);
    return {
      product_name: String(it.name || "Produk cetak").slice(0, 200),
      product_variant_name: String(it.variantName ||
        (it.specs || []).map((sp) => sp.value).join(", ") || "-").slice(0, 200),
      product_price: price,
      product_weight: Math.max(1, Math.round(Number(it.weightGram)) || 500),
      product_width: 10,
      product_height: 5,
      product_length: 20,
      qty,
      subtotal: price * qty,
    };
  });
  const productTotal = items.reduce((n, it) => n + it.subtotal, 0);
  const shippingCost = Math.max(0, Math.round(Number(opts.shippingCost)) || 0);
  return {
    order_date: new Date().toISOString().slice(0, 10),
    brand_name: settings.shipperName,
    shipper_name: settings.shipperName,
    shipper_phone: settings.pickupPhone,
    shipper_destination_id: Number(opts.originDestinationId),
    shipper_address: settings.pickupAddress,
    receiver_name: String(order.customer.name).slice(0, 120),
    receiver_phone: normalizePhone(order.customer.phone),
    receiver_destination_id: Number(opts.receiverDestinationId),
    receiver_address: [order.customer.address, order.customer.city,
      order.customer.postalCode].filter(Boolean).join(", ").slice(0, 500),
    shipping: opts.courier,
    shipping_type: opts.service,
    payment_method: "BANK TRANSFER",
    shipping_cost: shippingCost,
    shipping_cashback: 0,
    service_fee: 0,
    additional_cost: 0,
    grand_total: productTotal + shippingCost,
    cod_value: 0,
    insurance_value: 0,
    notes: `Pesanan website ${order.orderNumber}`.slice(0, 200),
    order_details: items,
  };
}

function notConfigured() {
  return json({
    error: "Resi otomatis belum aktif: API key Shipping Delivery Komerce belum diatur di server. Ikuti panduan aktivasi di panel Pengiriman admin — sementara pakai Cetak Label Manual.",
    code: "delivery_not_configured",
    activationSteps: ACTIVATION_STEPS,
  }, 501);
}

async function requireAdmin(request, env) {
  if (!(await isAuthenticated(request, env))) {
    return json({ error: "Sesi login habis atau belum login. Silakan login lagi." }, 401);
  }
  if (!env.CATALOG_KV) return json({ error: "Penyimpanan (KV) belum diatur di server." }, 500);
  return null;
}
function orderIdFrom(request) {
  const id = new URL(request.url).searchParams.get("id") || "";
  return ORDER_NUMBER_RE.test(id) ? id : "";
}
async function loadOrder(env, id) {
  return env.CATALOG_KV.get(`order:${id}`, "json").catch(() => null);
}
async function saveOrder(env, order) {
  order.updatedAt = new Date().toISOString();
  await env.CATALOG_KV.put(`order:${order.orderNumber}`, JSON.stringify(order));
  return order;
}

// ---------- handler utama /api/delivery ----------
export async function handleDelivery({ request, env }, fetchFn = fetch) {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "status";
  const settings = await readSettings(env);

  if (request.method === "GET" && action === "status") {
    return json({
      ok: true, configured: deliveryConfigured(env), env: deliveryEnvName(env),
      settings, couriers: DELIVERY_COURIERS,
      activationSteps: deliveryConfigured(env) ? [] : ACTIVATION_STEPS,
    });
  }

  if (request.method === "PUT" && action === "settings") {
    let input;
    try { input = await request.json(); } catch { return json({ error: "Permintaan tidak valid." }, 400); }
    const next = normalizeDeliverySettings({ ...settings, ...input });
    await env.CATALOG_KV.put(DELIVERY_SETTINGS_KEY, JSON.stringify(next));
    return json({ ok: true, settings: next, configured: deliveryConfigured(env), env: deliveryEnvName(env) });
  }

  const id = orderIdFrom(request);
  if (!id) return json({ error: "Nomor pesanan tidak valid." }, 400);
  const order = await loadOrder(env, id);
  if (!order) return json({ error: "Pesanan tidak ditemukan." }, 404);

  if (request.method === "GET" && action === "preview") {
    return json({ ok: true, preview: deliveryPreview(order, settings, env) });
  }

  if (request.method === "POST" && action === "internal-resi") {
    return createInternalResi(env, order);
  }

  if (request.method === "POST" && action === "internal-resi-delete") {
    return deleteInternalResi(env, order);
  }

  if (request.method === "GET" && action === "manual-label") {
    const size = url.searchParams.get("size") || settings.labelSize;
    const resiOverride = (url.searchParams.get("resi") || "").trim().slice(0, 80);
    const kind = url.searchParams.get("kind") || "";
    const html = manualLabelHtml(order, settings, size, resiOverride, kind);
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  if (request.method === "GET" && action === "label") {
    if (!deliveryConfigured(env)) return notConfigured();
    const orderNo = order.delivery?.orderNo;
    if (!orderNo || order.delivery.status === "cancelled") {
      return json({ error: "Pesanan ini belum punya booking Komerce. Buat pengiriman dulu, atau cetak label manual." }, 409);
    }
    const size = url.searchParams.get("size") || settings.labelSize;
    const page = LABEL_PAGES[size] || LABEL_PAGES[settings.labelSize] || "page_5";
    try {
      const body = await komerceFetch(env,
        `/order/api/v1/orders/print-label?page=${encodeURIComponent(page)}&order_no=${encodeURIComponent(orderNo)}`,
        { method: "POST" }, fetchFn);
      const b64 = body?.data?.base_64;
      if (!b64 || typeof b64 !== "string") {
        return json({ error: "Komerce tidak mengembalikan file label. Coba lagi sebentar, atau cetak label manual." }, 502);
      }
      const bin = atob(b64.replace(/\s/g, ""));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Response(bytes, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="label-${order.orderNumber}.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    } catch (err) {
      return json({ error: `Label Komerce gagal dibuat: ${err.message}` }, 502);
    }
  }

  if (request.method === "POST" && action === "book") {
    if (!deliveryConfigured(env)) return notConfigured();
    let input = {};
    try { input = await request.json(); } catch { /* pakai bawaan */ }
    return bookDelivery(env, order, settings, input || {}, fetchFn);
  }

  if (request.method === "POST" && action === "cancel") {
    if (!deliveryConfigured(env)) return notConfigured();
    const orderNo = order.delivery?.orderNo;
    if (!orderNo || order.delivery.status === "cancelled") {
      return json({ error: "Tidak ada booking Komerce aktif untuk pesanan ini." }, 409);
    }
    try {
      await komerceFetch(env, "/order/api/v1/orders/cancel", {
        method: "PUT", body: JSON.stringify({ order_no: orderNo }),
      }, fetchFn);
    } catch (err) {
      return json({ error: `Pembatalan di Komerce gagal: ${err.message}. Bila paket sudah dijemput kurir, booking memang tidak bisa dibatalkan.` }, 502);
    }
    order.delivery = { ...order.delivery, status: "cancelled", cancelledAt: new Date().toISOString() };
    if (order.status === "dikirim") {
      order.status = "produksi";
      order.history = [...(Array.isArray(order.history) ? order.history : []),
        { status: "produksi", at: new Date().toISOString() }];
    }
    if (order.resi && order.resi === order.delivery.awb) order.resi = "";
    await saveOrder(env, order);
    return json({ ok: true, order });
  }

  return json({ error: "Aksi pengiriman tidak dikenal." }, 400);
}

// ---------- nomor resi internal toko ----------
// Nomor buatan sendiri (COP+YYMMDD+acak+digit cek) untuk label dan
// lacak di website. BUKAN resi resmi ekspedisi: agen J&T/JNE/SPX tetap
// menerbitkan resi mereka sendiri. Disimpan terpisah dari order.resi
// (resi ekspedisi resmi) + indeks KV "internal-resi:<nomor>".
export async function createInternalResi(env, order, now = new Date(), rand = Math.random) {
  if (order.internalResi && isValidInternalResi(order.internalResi)) {
    return json({ ok: true, order, alreadyExists: true });
  }
  if (order.status === "batal") {
    return json({ error: "Pesanan sudah dibatalkan, tidak bisa dibuatkan nomor resi." }, 422);
  }
  const lockKey = `internal-resi-lock:${order.orderNumber}`;
  const existingLock = await env.CATALOG_KV.get(lockKey).catch(() => null);
  if (existingLock && Date.now() - Number(existingLock) < 60 * 1000) {
    return json({ error: "Nomor resi pesanan ini sedang dibuat. Tunggu sebentar lalu muat ulang pesanan." }, 409);
  }
  await env.CATALOG_KV.put(lockKey, String(Date.now()), { expirationTtl: 120 }).catch(() => {});
  try {
    const fresh = await loadOrder(env, order.orderNumber);
    if (fresh?.internalResi && isValidInternalResi(fresh.internalResi)) {
      return json({ ok: true, order: fresh, alreadyExists: true });
    }
    let resi = "";
    for (let i = 0; i < 12; i++) {
      const candidate = generateInternalResi(now, rand);
      if (!(await env.CATALOG_KV.get(`internal-resi:${candidate}`).catch(() => null))) {
        resi = candidate;
        break;
      }
    }
    if (!resi) return json({ error: "Server sibuk membuat nomor resi. Coba lagi sebentar." }, 503);
    const at = new Date().toISOString();
    order.internalResi = resi;
    order.internalResiCreatedAt = at;
    if (!["selesai", "batal", "dikirim"].includes(order.status)) {
      order.status = "dikirim";
      order.history = [...(Array.isArray(order.history) ? order.history : []),
        { status: "dikirim", at }];
    }
    await env.CATALOG_KV.put(`internal-resi:${resi}`, order.orderNumber);
    await saveOrder(env, order);
    return json({ ok: true, order });
  } finally {
    await env.CATALOG_KV.delete(lockKey).catch(() => {});
  }
}

export async function deleteInternalResi(env, order) {
  const resi = String(order.internalResi || "").trim().toUpperCase();
  if (!resi) return json({ error: "Pesanan ini belum punya nomor resi internal." }, 409);
  await env.CATALOG_KV.delete(`internal-resi:${resi}`).catch(() => {});
  order.internalResi = "";
  delete order.internalResiCreatedAt;
  // Kembalikan ke Produksi bila status Dikirim hanya karena resi
  // internal ini (belum ada resi/booking ekspedisi resmi).
  const hasOfficial = Boolean(order.resi || order.delivery?.awb ||
    (order.delivery?.orderNo && order.delivery.status !== "cancelled"));
  if (order.status === "dikirim" && !hasOfficial) {
    order.status = "produksi";
    order.history = [...(Array.isArray(order.history) ? order.history : []),
      { status: "produksi", at: new Date().toISOString() }];
  }
  await saveOrder(env, order);
  return json({ ok: true, order });
}

async function bookDelivery(env, order, settings, input, fetchFn) {
  // Idempotency: booking aktif tidak boleh dobel (saldo terpotong 2x).
  if (order.delivery?.orderNo && order.delivery.status !== "cancelled") {
    return json({
      error: `Pesanan ini sudah dibooking di Komerce (order ${order.delivery.orderNo}${order.delivery.awb ? `, resi ${order.delivery.awb}` : ""}). Batalkan dulu bila mau booking ulang.`,
      code: "already_booked",
    }, 409);
  }
  const problems = bookingEligibility(order);
  if (problems.length) return json({ error: problems.join(" ") }, 422);

  const mapped = mapCheckoutCourier(order);
  const courier = String(input.courier || mapped.courier || "").trim();
  const service = String(input.service || mapped.service || "").trim();
  const known = DELIVERY_COURIERS.find((c) => c.code === courier);
  if (!known || !service) {
    return json({ error: mapped.reason || "Pilih kurir + layanan Shipping Delivery dulu." }, 422);
  }
  const shippingCost = Math.round(Number(
    input.shippingCost ?? order.ongkirFinal ?? order.shipping?.ongkir));
  if (!Number.isFinite(shippingCost) || shippingCost < 1000 || shippingCost > 20000000) {
    return json({ error: "Ongkir booking belum ada/tidak wajar. Isi ongkir final di pesanan atau ongkir booking di layar konfirmasi." }, 422);
  }
  const weightGram = Math.max(1, Math.min(500000,
    Math.round(Number(input.weightGram)) || orderWeightGram(order)));
  const pickupDate = /^\d{4}-\d{2}-\d{2}$/.test(input.pickupDate || "")
    ? input.pickupDate : new Date().toISOString().slice(0, 10);
  const pickupTime = /^\d{2}:\d{2}$/.test(input.pickupTime || "") ? input.pickupTime : "15:00";
  const pickupVehicle = ["Motor", "Mobil", "Truk"].includes(input.pickupVehicle)
    ? input.pickupVehicle : settings.pickupVehicle;

  // Kunci anti-klik-dobel (best-effort di KV).
  const lockKey = `delivery-lock:${order.orderNumber}`;
  const existingLock = await env.CATALOG_KV.get(lockKey).catch(() => null);
  if (existingLock && Date.now() - Number(existingLock) < 5 * 60 * 1000) {
    return json({ error: "Booking pesanan ini sedang diproses. Tunggu sebentar lalu muat ulang pesanan." }, 409);
  }
  await env.CATALOG_KV.put(lockKey, String(Date.now()), { expirationTtl: 600 }).catch(() => {});
  try {
    const fresh = await loadOrder(env, order.orderNumber);
    if (fresh?.delivery?.orderNo && fresh.delivery.status !== "cancelled") {
      return json({ error: "Pesanan ini baru saja dibooking. Muat ulang pesanan.", code: "already_booked" }, 409);
    }
    const originId = await resolveOriginDestination(env, settings, fetchFn);
    if (!originId) {
      return json({ error: "Kecamatan asal pickup (Sematang Borang) tidak ditemukan di Komerce. Isi Origin Destination ID di Pengaturan Pengiriman admin." }, 422);
    }
    const receiverId = await resolveDeliveryDestination(env,
      order.shipping?.destinationLabel || order.customer.city,
      order.shipping?.destinationId, fetchFn);
    if (!receiverId) {
      return json({ error: "Kecamatan tujuan tidak ditemukan di Komerce. Periksa kota/kecamatan pesanan, atau kirim manual + label manual." }, 422);
    }
    const payload = buildStoreOrderPayload(order, settings, {
      courier, service, shippingCost,
      originDestinationId: originId, receiverDestinationId: receiverId,
    });
    // Berat paket hasil konfirmasi admin menimpa berat item bila diubah.
    const itemWeightTotal = payload.order_details.reduce((n, it) => n + it.product_weight * it.qty, 0);
    if (weightGram !== itemWeightTotal && payload.order_details.length === 1) {
      payload.order_details[0].product_weight =
        Math.max(1, Math.round(weightGram / payload.order_details[0].qty));
    }

    let stored;
    try {
      stored = await komerceFetch(env, "/order/api/v1/orders/store", {
        method: "POST", body: JSON.stringify(payload),
      }, fetchFn);
    } catch (err) {
      return json({ error: `Booking di Komerce gagal: ${err.message}. Periksa saldo, kurir/layanan, dan alamat tujuan; belum ada resi terbit.` }, 502);
    }
    const orderNo = stored?.data?.order_no;
    const orderId = stored?.data?.order_id ?? null;
    if (!orderNo) {
      return json({ error: "Komerce tidak mengembalikan nomor order. Periksa dashboard Komerce sebelum mencoba lagi agar tidak dobel." }, 502);
    }
    order.delivery = {
      provider: "komerce", env: deliveryEnvName(env),
      orderNo, orderId, awb: "", courier, service,
      shippingCost, weightGram, pickupDate, pickupTime, pickupVehicle,
      status: "booked", bookedAt: new Date().toISOString(),
    };
    await saveOrder(env, order);

    // Pickup request -> AWB/resi keluar.
    let pickupError = "";
    try {
      const pickup = await komerceFetch(env, "/order/api/v1/pickup/request", {
        method: "POST",
        body: JSON.stringify({
          pickup_date: pickupDate, pickup_time: pickupTime,
          pickup_vehicle: pickupVehicle, orders: [{ order_no: orderNo }],
        }),
      }, fetchFn);
      const row = Array.isArray(pickup?.data) ? pickup.data[0] : pickup?.data;
      if (row?.status === "success" && row.awb) {
        order.delivery = { ...order.delivery, awb: String(row.awb), status: "pickup_requested" };
        order.resi = String(row.awb);
        order.courier = `${known.label} ${service}`;
        if (order.status !== "dikirim") {
          order.status = "dikirim";
          order.history = [...(Array.isArray(order.history) ? order.history : []),
            { status: "dikirim", at: new Date().toISOString() }];
        }
      } else {
        pickupError = "Booking tersimpan di Komerce, tetapi permintaan pickup belum berhasil (jadwal/kurir). Coba lagi dari dashboard Komerce atau batalkan lalu booking ulang dengan jadwal lain.";
        order.delivery = { ...order.delivery, status: "pickup_failed" };
      }
    } catch (err) {
      pickupError = `Booking tersimpan di Komerce (order ${orderNo}), tetapi permintaan pickup gagal: ${err.message}. Jadwal pickup harus minimal ±90 menit dari sekarang.`;
      order.delivery = { ...order.delivery, status: "pickup_failed" };
    }
    await saveOrder(env, order);
    return json({ ok: true, order, pickupError: pickupError || undefined });
  } finally {
    await env.CATALOG_KV.delete(lockKey).catch(() => {});
  }
}

// ---------- label manual cadangan (tanpa Komerce) ----------
// Barcode Code 39 (huruf besar/angka/tanda hubung) sebagai SVG.
const CODE39 = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", A: "wnnnnwnnw", B: "nnwnnwnnw",
  C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn",
  G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
  K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww",
  O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn",
  S: "nnwnnnwwn", T: "nnnnwnwwn", U: "wwnnnnnnw", V: "nwwnnnnnw",
  W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "*": "nwnnwnwnn",
  $: "nwnwnwnnn", "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn",
};
// Batang barcode Code 39 dalam satuan abstrak (sempit 2, lebar 5,
// jeda 2) — dipakai SVG label/nota dan PDF unduhan nota.
export function code39Bars(text) {
  const clean = String(text || "").toUpperCase().split("")
    .filter((ch) => CODE39[ch]).join("") || "COP";
  const full = `*${clean}*`;
  const narrow = 2, wide = 5, gap = 2;
  let x = 0;
  const bars = [];
  for (const ch of full) {
    const pattern = CODE39[ch];
    for (let i = 0; i < pattern.length; i++) {
      const w = pattern[i] === "w" ? wide : narrow;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    }
    x += gap;
  }
  return { clean, bars, totalWidth: x };
}
export function code39Svg(text, height = 64) {
  const { clean, bars, totalWidth } = code39Bars(text);
  const rects = bars.map((b) =>
    `<rect x="${b.x}" y="0" width="${b.w}" height="${height}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${height}" ` +
    `preserveAspectRatio="none" role="img" aria-label="Barcode ${clean}">${rects.join("")}</svg>`;
}

const escHtml = (s) => String(s ?? "").replace(/[&<>"]/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function manualLabelHtml(order, settings, size = "10x10", resiOverride = "", kind = "") {
  const dims = { "10x10": [100, 100], "10x15": [100, 150], a6: [105, 148], a4: [210, 297] }[size] || [100, 100];
  const resi = (resiOverride || (kind === "internal" ? order.internalResi : "") ||
    order.resi || order.delivery?.awb || order.internalResi || order.orderNumber || "").trim();
  // Resi internal toko harus jujur di label: bukan resi resmi ekspedisi.
  const isInternal = kind === "internal" ||
    (order.internalResi && resi.toUpperCase() === String(order.internalResi).toUpperCase());
  const resiLabel = isInternal ? "No. Resi (internal toko)" : "No. Resi";
  const officialResi = (order.resi || order.delivery?.awb || "").trim();
  const weight = orderWeightGram(order);
  const weightText = weight >= 1000
    ? `${(weight / 1000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} kg`
    : `${weight} gram`;
  const items = (order.items || []).map((it) =>
    `<tr><td>${escHtml(it.name)}${it.variantName ? ` — ${escHtml(it.variantName)}` : ""}</td><td class="qty">×${escHtml(it.qty)}</td></tr>`).join("");
  const dest = order.shipping?.destinationLabel || order.customer?.city || "";
  const compact = dims[1] <= 100;
  return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">
<title>Label ${escHtml(order.orderNumber)} — Cetak Online Palembang</title>
<style>
@page{size:${dims[0]}mm ${dims[1]}mm;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:Arial,Helvetica,sans-serif;color:#111;display:flex;flex-direction:column;align-items:center;gap:10px;padding:12px}
.label{width:${dims[0]}mm;height:${dims[1]}mm;padding:${compact ? "3mm" : "4mm"};border:1.5px solid #111;overflow:hidden;page-break-inside:avoid;break-inside:avoid;page-break-after:avoid;break-after:avoid;background:#fff}
.fit{display:flex;flex-direction:column;gap:${compact ? "1.4mm" : "2mm"};transform-origin:top left}
.head{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #111;padding-bottom:${compact ? "1.4mm" : "2mm"};gap:3mm}
.brand{font-weight:900;font-size:${compact ? "11.5pt" : "13pt"};line-height:1.15}.courier{font-weight:900;font-size:${compact ? "10pt" : "11pt"};text-transform:uppercase;text-align:right;line-height:1.15}
.resi{font-weight:900;font-size:${compact ? "12pt" : "13pt"};letter-spacing:.5px;word-break:break-all;line-height:1.15}
.barcode svg{width:100%;height:${compact ? "11mm" : "14mm"};display:block}
.grid{display:grid;grid-template-columns:1.2fr .8fr;gap:3mm;border-top:1px solid #111;border-bottom:1px solid #111;padding:${compact ? "1.4mm" : "2mm"} 0}
.small{font-size:7.5pt;color:#333;text-transform:uppercase;font-weight:700}
.name{font-weight:900;font-size:${compact ? "10pt" : "11pt"};line-height:1.2;overflow-wrap:break-word}.addr{font-size:${compact ? "8.5pt" : "9.5pt"};line-height:1.3;overflow-wrap:break-word}
.meta{display:flex;gap:3mm;flex-wrap:wrap;font-size:${compact ? "8.5pt" : "9pt"};line-height:1.3}
table{border-collapse:collapse;width:100%;font-size:${compact ? "8.5pt" : "9pt"};line-height:1.3}td{border-top:1px dashed #999;padding:${compact ? ".9mm" : "1.2mm"} 0;vertical-align:top;overflow-wrap:break-word}.qty{text-align:right;font-weight:900;white-space:nowrap;padding-left:2mm}
.foot{margin-top:auto;font-size:8pt;display:flex;justify-content:space-between;gap:3mm;border-top:1px solid #111;padding-top:1.6mm;line-height:1.3}
.printbar{max-width:${dims[0]}mm;text-align:center;font-size:13px;line-height:1.5}
.printbar button{font:inherit;font-weight:800;padding:10px 22px;border-radius:999px;cursor:pointer}
.printbar p{margin:8px 0 0;color:#444}
@media print{
  html,body{width:${dims[0]}mm;height:${dims[1]}mm;overflow:hidden}
  body{display:block;padding:0}
  .printbar{display:none!important}
  .label{margin:0;border:none}
}
</style></head><body>
<div class="printbar"><button onclick="window.print()">🖨 Cetak label ${dims[0]}×${dims[1]} mm</button>
<p>Setelan cetak: ukuran kertas <strong>${dims[0]}×${dims[1]} mm</strong>, skala <strong>100%</strong>, matikan <strong>Header dan footer</strong>.${compact ? " Untuk printer thermal, pilih kertas 100×100 mm." : ""}</p></div>
<div class="label"><div class="fit">
  <div class="head"><div class="brand">Cetak Online Palembang</div><div class="courier">${escHtml(order.courier || "Ekspedisi")}</div></div>
  <div><div class="small">${resiLabel}</div><div class="resi">${escHtml(resi)}</div>
  ${isInternal && officialResi && officialResi !== resi ? `<div class="addr"><strong>Resi ekspedisi:</strong> ${escHtml(officialResi)}</div>` : ""}</div>
  <div class="barcode">${code39Svg(resi)}</div>
  <div class="grid">
    <div><div class="small">Penerima</div><div class="name">${escHtml(order.customer?.name || "")}</div>
      <div class="addr">${escHtml(order.customer?.address || "")}<br>${escHtml(order.customer?.city || "")}${order.customer?.postalCode ? " " + escHtml(order.customer.postalCode) : ""}<br>${escHtml(order.customer?.phone || "")}</div></div>
    <div><div class="small">Pengirim</div><div class="name">${escHtml(settings.shipperName)}</div>
      <div class="addr">${escHtml(settings.pickupPhone)}<br>${escHtml(settings.pickupAddress)}</div></div>
  </div>
  <div class="meta"><span><strong>Tujuan:</strong> ${escHtml(dest)}</span><span><strong>Berat:</strong> ${weightText}</span><span><strong>No. Pesanan:</strong> ${escHtml(order.orderNumber)}</span></div>
  <table>${items}</table>
  ${order.note ? `<div class="addr"><strong>Catatan:</strong> ${escHtml(order.note)}</div>` : ""}
  <div class="foot"><span>${isInternal ? "Nomor internal Cetak Online PLG — lacak di cetakonlineplg.my.id" : "Terima kasih sudah pesan di Cetak Online PLG"}</span><span>cetakonlineplg.my.id</span></div>
</div></div>
<script>
// Isi panjang (alamat/isi/catatan) dikecilkan proporsional agar label
// selalu muat tepat satu halaman, tidak meluber ke halaman berikutnya.
function fitLabel(){
  var label=document.querySelector(".label"),fit=document.querySelector(".fit");
  if(!label||!fit)return;
  fit.style.transform="";fit.style.width="";fit.style.height="auto";
  var avail=label.clientHeight-parseFloat(getComputedStyle(label).paddingTop)-parseFloat(getComputedStyle(label).paddingBottom);
  if(fit.scrollHeight<=avail){fit.style.height="100%";return;}
  // Cari skala s terbesar yang membuat tinggi ter-render (layout pada
  // lebar kompensasi 100/s %, lalu diskala s) tidak melebihi ruang label.
  var lo=0.25,hi=1,s=lo;
  for(var i=0;i<14;i++){
    s=(lo+hi)/2;
    fit.style.width=(100/s)+"%";
    if(fit.scrollHeight*s<=avail)lo=s;else hi=s;
  }
  s=lo;
  fit.style.width=(100/s)+"%";
  fit.style.transform="scale("+s+")";
}
window.addEventListener("load",fitLabel);
window.addEventListener("beforeprint",fitLabel);
fitLabel();
if(new URLSearchParams(location.search).get("print")==="1")window.print();
</script>
</body></html>`;
}
