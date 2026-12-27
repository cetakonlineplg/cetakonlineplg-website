// Cetak Online PLG — katalog produk, pencarian, dan filter kategori.
// Ilustrasi produk adalah SVG buatan sendiri dengan brand Cetak Online PLG.
// Field `harga`: angka rupiah harga awal ("Mulai dari Rp…"), atau null bila
// harga belum dikonfirmasi (kartu menampilkan "Tanya harga").

const WA_NUMBER = "6285758300344";

// Data katalog dari products-data.js; mode pratinjau (?preview=draft) memakai
// draft admin dari localStorage perangkat yang sama.
const DRAFT_KEY = "cop-catalog-draft-v1";
let isDraftPreview = false;
function loadCatalogData() {
  const params = new URLSearchParams(location.search);
  if (params.get("preview") === "draft") {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (draft && Array.isArray(draft.categories) && Array.isArray(draft.products)) {
        isDraftPreview = true;
        document.addEventListener("DOMContentLoaded", () => {
          const bar = document.createElement("div");
          bar.className = "preview-bar";
          bar.innerHTML = "Mode pratinjau draft admin — perubahan belum terbit. <a href=\"admin.html\">Kembali ke admin</a>";
          document.body.prepend(bar);
        });
        return draft;
      }
    } catch (e) { /* draft rusak: pakai data terbit */ }
  }
  return window.CATALOG_DATA || { categories: [], products: [] };
}
let CATALOG = loadCatalogData();
let CATEGORIES = CATALOG.categories;

// Pembayaran: data dari katalog (bisa diubah admin); data lama tanpa
// `payment` memakai default ini.
const PAYMENT_DEFAULTS = {
  qrImage: "images/qris-dana.png", qrLabel: "DANA", bankName: "BCA",
  accountNumber: "8530375120", accountHolder: "TRI KURNIATY",
  note: "Setelah pembayaran, kirim bukti transfer/scan ke WhatsApp kami agar pesanan segera diproses. Produksi dimulai setelah pembayaran terkonfirmasi.",
};
function normalizePayment(pay) {
  const p = (pay && typeof pay === "object" && !Array.isArray(pay)) ? pay : {};
  const str = (v, d) => (typeof v === "string" && v.trim() ? v.trim() : d);
  const qr = typeof p.qrImage === "string" ? p.qrImage.trim() : "";
  return {
    qrImage: /^(https?:\/\/|data:image\/|\/?images\/[A-Za-z0-9._/-]+$)/.test(qr) && !qr.includes("..") ? (qr.startsWith("images/") ? "/" + qr : qr) : "/" + PAYMENT_DEFAULTS.qrImage,
    qrLabel: str(p.qrLabel, PAYMENT_DEFAULTS.qrLabel),
    bankName: str(p.bankName, PAYMENT_DEFAULTS.bankName),
    accountNumber: String(p.accountNumber || "").replace(/[^0-9]/g, "") || PAYMENT_DEFAULTS.accountNumber,
    accountHolder: str(p.accountHolder, PAYMENT_DEFAULTS.accountHolder),
    note: str(p.note, PAYMENT_DEFAULTS.note),
  };
}
let PAYMENT = normalizePayment(CATALOG.payment);
// Halaman produk tersendiri /produk/<slug> (render server); di sana
// detail tampil sebagai halaman penuh, bukan pop-up.
const PRODUCT_PAGE_SLUG = window.__PRODUCT_PAGE_SLUG ||
  (location.pathname.match(/^\/produk\/([a-z0-9-]+)\/?$/) || [])[1] || null;
const IS_PRODUCT_PAGE = Boolean(PRODUCT_PAGE_SLUG) ||
  document.body.classList.contains("product-page");
function assetURL(src) {
  return typeof src === "string" && src.startsWith("images/") ? "/" + src : src;
}
function formatAccount(num) {
  return String(num).replace(/(\d{4})(?=\d)/g, "$1 ");
}
// Pengiriman: data dari katalog (bisa diubah admin); data lama tanpa
// `shipping` memakai default ini.
const SHIPPING_DEFAULTS = {
  originCity: "Sematang Borang",
  originAddress: "Jl. Kencana IX No.22, Lebong Gajah, Kec. Sematang Borang, Kota Palembang, Sumatera Selatan 30961",
  openingHours: "Senin–Sabtu 09.00–17.00 · Minggu tutup",
  note: "Ongkir dihitung dari berat/volume paket setelah packing. Tarif yang dicek sendiri di situs ekspedisi hanya estimasi — ongkir final dikonfirmasi lewat WhatsApp sebelum pembayaran. Nomor resi dikirim lewat WhatsApp setelah paket diserahkan ke ekspedisi.",
  couriers: [
    { id: "jnt-reg", name: "J&T Express", type: "Reguler", desc: "Untuk paket kecil sampai sedang.", active: true, tariffUrl: "https://jet.co.id/rates", trackingUrl: "https://jet.co.id/track" },
    { id: "jnt-cargo", name: "J&T Cargo", type: "Cargo", desc: "Untuk paket besar/berat (minimum 10 kg), lebih hemat per kg.", active: true, tariffUrl: "https://www.jtcargo.id/", trackingUrl: "https://www.jtcargo.id/" },
    { id: "jne-reg", name: "JNE Reguler", type: "Reguler", desc: "Untuk paket kecil sampai sedang.", active: true, tariffUrl: "https://www.jne.co.id/id/tracking/tarif", trackingUrl: "https://www.jne.co.id/id/tracking/trace" },
    { id: "jne-jtr", name: "JNE Trucking (JTR)", type: "Cargo", desc: "Cargo untuk paket besar/berat, lebih hemat per kg.", active: true, tariffUrl: "https://www.jne.co.id/id/tracking/tarif", trackingUrl: "https://www.jne.co.id/id/tracking/trace" },
  ],
};
function normalizeShipping(ship) {
  const s = (ship && typeof ship === "object" && !Array.isArray(ship)) ? ship : {};
  const str = (v, d) => (typeof v === "string" && v.trim() ? v.trim() : d);
  const url = (v) => (typeof v === "string" && /^https?:\/\//.test(v.trim()) ? v.trim() : "");
  let couriers = Array.isArray(s.couriers) ? s.couriers.slice(0, 8)
    .filter((c) => c && typeof c === "object" && typeof c.name === "string" && c.name.trim())
    .map((c, i) => ({
      id: typeof c.id === "string" && /^[a-z0-9-]+$/.test(c.id) ? c.id : `ekspedisi-${i + 1}`,
      name: c.name.trim(),
      type: typeof c.type === "string" ? c.type.trim() : "",
      desc: typeof c.desc === "string" ? c.desc.trim() : "",
      active: c.active !== false,
      tariffUrl: url(c.tariffUrl),
      trackingUrl: url(c.trackingUrl),
    })) : [];
  if (!couriers.length) couriers = SHIPPING_DEFAULTS.couriers.map((c) => ({ ...c }));
  return {
    // Data lama "Palembang" = sebelum alamat toko diketahui; kecamatan asalnya Sematang Borang.
    originCity: str(s.originCity, SHIPPING_DEFAULTS.originCity) === "Palembang"
      ? SHIPPING_DEFAULTS.originCity : str(s.originCity, SHIPPING_DEFAULTS.originCity),
    originAddress: str(s.originAddress, SHIPPING_DEFAULTS.originAddress),
    openingHours: str(s.openingHours, SHIPPING_DEFAULTS.openingHours),
    note: str(s.note, SHIPPING_DEFAULTS.note),
    couriers,
  };
}
let SHIPPING = normalizeShipping(CATALOG.shipping);
function activeCouriers() { return SHIPPING.couriers.filter((c) => c.active); }
function renderShipping() {
  const grid = document.getElementById("ship-grid");
  if (!grid) return;
  document.getElementById("ship-origin").textContent =
    `Dikirim dari ${SHIPPING.originAddress} (Kec. ${SHIPPING.originCity}, Palembang). Pilih ekspedisinya, ongkir otomatis dihitung saat checkout, atau cek sendiri perkiraan tarifnya.`;
  const addrEl = document.getElementById("footer-address");
  if (addrEl) addrEl.textContent = SHIPPING.originAddress;
  const mapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(SHIPPING.originAddress);
  for (const id of ["footer-maps", "ship-maps", "faq-maps"]) {
    const a = document.getElementById(id);
    if (a) a.href = mapsUrl;
  }
  for (const id of ["footer-hours", "faq-hours", "ship-hours"]) {
    const el = document.getElementById(id);
    if (el) el.textContent = SHIPPING.openingHours;
  }
  const faqAddr = document.getElementById("faq-address");
  if (faqAddr) faqAddr.textContent = SHIPPING.originAddress;
  document.getElementById("ship-note").textContent = SHIPPING.note;
  const list = activeCouriers();
  grid.innerHTML = list.length ? list.map((c) => `
    <article class="ship-card">
      <h3>${esc(c.name)}${c.type ? ` <span class="ship-badge">${esc(c.type)}</span>` : ""}</h3>
      ${c.desc ? `<p>${esc(c.desc)}</p>` : ""}
      <div class="ship-actions">
        ${c.tariffUrl ? `<a class="btn btn-navy btn-small" href="${esc(c.tariffUrl)}" target="_blank" rel="noopener">Cek tarif</a>` : ""}
        ${c.trackingUrl ? `<a class="btn btn-small ship-track-btn" href="${esc(c.trackingUrl)}" target="_blank" rel="noopener">Lacak resi</a>` : ""}
      </div>
    </article>`).join("")
    : `<p class="ship-empty">Pilihan ekspedisi sedang diatur — tanyakan lewat WhatsApp, kami bantu carikan yang paling pas.</p>`;
}

// Palet ilustrasi: [latar, utama, aksen, teks-di-utama]
const PALETTES = [
  ["#eaf4ff", "#0b2a5b", "#00adef", "#ffffff"],
  ["#fdeef6", "#e6007e", "#ffd400", "#ffffff"],
  ["#fff6d6", "#c79a00", "#0b2a5b", "#ffffff"],
  ["#e9eefb", "#123a7d", "#e6007e", "#ffffff"],
  ["#e7f4ec", "#14532d", "#ffd400", "#ffffff"],
];
const BRAND = "CETAK ONLINE PLG";
const FONT = "Archivo,sans-serif";

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function label(x, y, text, size, fill, anchor = "middle", weight = 900) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(text)}</text>`;
}
function lines(x, y, widths, gap = 14, fill = "#d5dbe8", h = 7) {
  return widths.map((w, i) => `<rect x="${x}" y="${y + i * gap}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>`).join("");
}
function brandLine(x, y, fill = "#8b98b3", anchor = "middle") {
  return label(x, y, BRAND, 10, fill, anchor, 800);
}

// Sistem mockup SVG per jenis produk (viewBox 400x300), semua buatan sendiri.
const ART = {
  card: (p, t) => `
    <g transform="rotate(-3 200 150)"><rect x="70" y="82" width="260" height="150" rx="12" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="70" y="82" width="260" height="26" rx="12" fill="${p[2]}"/>
    ${label(92, 152, t, 21, p[1], "start")}${lines(92, 166, [150, 108])}${brandLine(308, 216, "#8b98b3", "end")}</g>`,
  invite: (p, t) => `
    <g transform="rotate(3 200 150)"><rect x="128" y="34" width="144" height="232" rx="9" fill="#fff" stroke="#e6c9d8" stroke-width="2"/>
    <rect x="128" y="34" width="144" height="52" rx="9" fill="${p[1]}"/>${label(200, 68, t, 17, p[3])}
    <path d="M200 118c7-10 24-3 24 8 0 12-14 18-24 27-10-9-24-15-24-27 0-11 17-18 24-8Z" fill="${p[1]}"/>
    ${lines(158, 172, [84, 62], 15)}${brandLine(200, 248)}</g>`,
  idcard: (p, t) => `
    <rect x="188" y="26" width="24" height="34" rx="6" fill="${p[1]}"/>
    <g transform="rotate(-2 200 165)"><rect x="132" y="56" width="136" height="212" rx="12" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="132" y="56" width="136" height="40" rx="12" fill="${p[1]}"/>${label(200, 82, t, 15, p[3])}
    <circle cx="200" cy="140" r="27" fill="${p[0]}"/><circle cx="200" cy="132" r="11" fill="${p[2]}"/>
    <path d="M182 158c4-11 32-11 36 0Z" fill="${p[2]}"/>${lines(162, 182, [76, 56], 15)}
    <rect x="150" y="222" width="100" height="26" rx="5" fill="${p[1]}"/>${label(200, 240, BRAND, 9.5, "#fff", "middle", 800)}</g>`,
  stickerRound: (p, t) => `
    <circle cx="200" cy="150" r="102" fill="#fff" stroke="${p[2]}" stroke-width="5" stroke-dasharray="11 8"/>
    <circle cx="200" cy="150" r="78" fill="${p[1]}"/>
    ${label(200, 144, t, t.length > 11 ? 16 : t.length > 9 ? 19 : 24, p[3])}${label(200, 172, "custom · full color", 14, p[3], "middle", 700)}
    ${brandLine(200, 196, "rgba(255,255,255,.75)")}`,
  stickerRect: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="72" y="78" width="256" height="144" rx="14" fill="#fff" stroke="${p[2]}" stroke-width="4" stroke-dasharray="10 7"/>
    <rect x="92" y="98" width="216" height="104" rx="9" fill="${p[1]}"/>
    ${label(200, 146, t, t.length > 13 ? 19 : 23, p[3])}${brandLine(200, 178, "rgba(255,255,255,.8)")}</g>`,
  stickerCut: (p, t) => `
    <path d="M200 42l28 58 64-9-46 45 11 63-57-30-57 30 11-63-46-45 64 9Z" fill="${p[1]}" stroke="#fff" stroke-width="7" stroke-linejoin="round"/>
    ${label(200, 142, t, 20, p[3])}${label(200, 166, "potong bentuk", 13, p[3], "middle", 700)}${brandLine(200, 262)}`,
  label: (p, t) => `
    <rect x="168" y="34" width="64" height="26" rx="5" fill="${p[1]}"/>
    <path d="M176 60h48l14 34v152a16 16 0 0 1-16 16h-44a16 16 0 0 1-16-16V94Z" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="162" y="128" width="76" height="96" rx="7" fill="${p[1]}"/>
    ${label(200, 166, "LABEL", 17, p[3])}${label(200, 188, "PRODUK", 17, p[3])}${label(200, 212, BRAND, 7.5, "rgba(255,255,255,.85)", "middle", 800)}`,
  banner: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="42" y="82" width="316" height="136" rx="10" fill="${p[1]}"/>
    <rect x="42" y="82" width="316" height="24" rx="10" fill="${p[2]}"/>
    <circle cx="58" cy="94" r="5" fill="#fff"/><circle cx="342" cy="94" r="5" fill="#fff"/>
    ${label(200, 158, t, 30, p[3])}${label(200, 188, "ukuran custom · desain dibantu", 15, p[2] === "#ffd400" ? "#ffd400" : "#ffffff", "middle", 700)}
    ${brandLine(200, 206, "rgba(255,255,255,.75)")}</g>`,
  xbanner: (p, t) => `
    <path d="M158 262 200 60l42 202M168 214h64" stroke="#5b6b8c" stroke-width="6" fill="none" stroke-linecap="round"/>
    <rect x="146" y="38" width="108" height="196" rx="7" fill="${p[1]}"/>
    <rect x="146" y="38" width="108" height="34" rx="7" fill="${p[2]}"/>
    ${label(200, 122, "X-", 26, p[3])}${label(200, 152, "BANNER", 21, p[3])}${brandLine(200, 214, "rgba(255,255,255,.8)")}`,
  rollbanner: (p, t) => `
    <rect x="150" y="34" width="100" height="196" rx="7" fill="${p[1]}"/>
    <rect x="150" y="34" width="100" height="32" rx="7" fill="${p[2]}"/>
    ${label(200, 116, "ROLL", 24, p[3])}${label(200, 146, "BANNER", 20, p[3])}${brandLine(200, 204, "rgba(255,255,255,.8)")}
    <rect x="132" y="230" width="136" height="20" rx="9" fill="#33415e"/><rect x="118" y="250" width="164" height="9" rx="4.5" fill="#5b6b8c"/>`,
  flag: (p, t) => `
    <rect x="118" y="30" width="8" height="242" rx="4" fill="#5b6b8c"/>
    <path d="M126 38h118l-26 92 26 92H126Z" fill="${p[1]}"/>
    <path d="M126 38h118l-9 32H126Z" fill="${p[2]}"/>
    ${label(178, 138, "UMBUL", 19, p[3])}${label(178, 162, "UMBUL", 19, p[3])}${brandLine(178, 198, "rgba(255,255,255,.85)")}`,
  billboard: (p, t) => `
    <rect x="52" y="52" width="296" height="140" rx="9" fill="${p[1]}"/>
    <rect x="52" y="52" width="296" height="26" rx="9" fill="${p[2]}"/>
    ${label(200, 138, t, 34, p[3])}${brandLine(200, 168, "rgba(255,255,255,.8)")}
    <rect x="118" y="192" width="14" height="66" fill="#5b6b8c"/><rect x="268" y="192" width="14" height="66" fill="#5b6b8c"/>
    <rect x="86" y="256" width="228" height="9" rx="4.5" fill="#93a3bf"/>`,
  backdrop: (p, t) => `
    <rect x="46" y="58" width="308" height="168" rx="9" fill="${p[1]}"/>
    <circle cx="104" cy="104" r="30" fill="${p[2]}" opacity=".55"/><circle cx="308" cy="188" r="38" fill="${p[2]}" opacity=".4"/>
    ${label(200, 140, t, 29, p[3])}${label(200, 170, "panggung · photobooth · acara", 14.5, "#ffffff", "middle", 700)}
    ${brandLine(200, 202, "rgba(255,255,255,.8)")}
    <rect x="70" y="226" width="10" height="38" fill="#5b6b8c"/><rect x="320" y="226" width="10" height="38" fill="#5b6b8c"/>`,
  calendar: (p, t) => `
    <rect x="116" y="40" width="168" height="220" rx="10" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="116" y="40" width="168" height="54" rx="10" fill="${p[1]}"/>${label(200, 76, t, 19, p[3])}
    ${[0,1,2,3].map(r => [0,1,2,3,4,5,6].map(c =>
      `<rect x="${132 + c * 20}" y="${112 + r * 30}" width="15" height="20" rx="3" fill="${(r * 7 + c) % 9 === 4 ? p[2] : "#eef2f9"}"/>`).join("")).join("")}
    ${brandLine(200, 250)}`,
  calendarDesk: (p, t) => `
    <path d="M112 238 146 84h128l22 154Z" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <path d="M146 84h128l7 48H137Z" fill="${p[1]}"/>${label(210, 116, "KALENDER", 18, p[3])}
    ${[0,1,2].map(r => [0,1,2,3,4,5,6].map(c =>
      `<rect x="${146 + c * 19}" y="${146 + r * 24}" width="14" height="16" rx="3" fill="${(r * 7 + c) % 8 === 3 ? p[2] : "#eef2f9"}"/>`).join("")).join("")}
    <path d="M96 254h228l-18-16H112Z" fill="${p[1]}"/>${brandLine(210, 250, "rgba(255,255,255,.9)")}`,
  book: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="126" y="36" width="150" height="228" rx="8" fill="${p[1]}"/>
    <rect x="126" y="36" width="17" height="228" fill="rgba(0,0,0,.28)"/>
    <rect x="162" y="70" width="82" height="82" rx="8" fill="none" stroke="${p[2]}" stroke-width="3.5"/>
    ${t.split(" ").map((w, i, a) => label(203, 118 + (i - (a.length - 1) / 2) * 24, w, w.length > 8 ? 14 : 17, p[2])).join("")}
    ${brandLine(203, 232, "rgba(255,255,255,.85)")}</g>`,
  menu: (p, t) => `
    <g transform="rotate(-3 168 150)"><rect x="92" y="44" width="150" height="212" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="92" y="44" width="150" height="44" rx="8" fill="${p[1]}"/>${label(167, 74, t, 17, p[3])}
    ${lines(112, 112, [96, 110, 84, 104, 90], 24)}</g>
    <g transform="rotate(4 262 160)"><rect x="196" y="62" width="132" height="196" rx="8" fill="${p[0]}" stroke="#d7e3f2" stroke-width="2"/>
    ${lines(216, 96, [88, 72, 92, 66], 26, "#c3cfe2")}${brandLine(262, 236)}</g>`,
  envelope: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="58" y="84" width="284" height="140" rx="10" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <path d="M58 94 200 176 342 94" fill="none" stroke="${p[2]}" stroke-width="5"/>
    <rect x="58" y="84" width="284" height="22" rx="10" fill="${p[1]}"/>
    ${label(80, 140, t, 19, p[1], "start")}${lines(80, 152, [120, 88], 15)}${brandLine(320, 208, "#8b98b3", "end")}</g>`,
  letterhead: (p, t) => `
    <rect x="118" y="30" width="164" height="240" rx="7" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="118" y="30" width="164" height="46" rx="7" fill="${p[1]}"/>
    <circle cx="146" cy="53" r="13" fill="${p[2]}"/>${label(168, 60, t, 15, p[3], "start")}
    ${lines(140, 100, [120, 132, 104, 126, 92, 116], 22)}
    <rect x="118" y="248" width="164" height="22" rx="7" fill="${p[2]}"/>${brandLine(200, 263, "#fff")}`,
  nota: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="104" y="44" width="192" height="214" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="104" y="44" width="192" height="44" rx="8" fill="${p[1]}"/>${label(200, 74, t, 19, p[3])}
    ${[0,1,2,3].map(i => `<rect x="124" y="${108 + i * 30}" width="104" height="8" rx="4" fill="#d5dbe8"/><rect x="240" y="${108 + i * 30}" width="36" height="8" rx="4" fill="${p[2]}"/>`).join("")}
    <rect x="124" y="230" width="152" height="3" fill="#b9c4da"/>${brandLine(200, 250)}</g>`,
  folder: (p, t) => `
    <path d="M84 84a12 12 0 0 1 12-12h74l22 24h112a12 12 0 0 1 12 12v138a12 12 0 0 1-12 12H96a12 12 0 0 1-12-12Z" fill="${p[1]}"/>
    <rect x="84" y="128" width="232" height="16" fill="${p[2]}"/>
    ${label(200, 196, t, 23, p[3])}${brandLine(200, 226, "rgba(255,255,255,.85)")}`,
  brochure: (p, t) => `
    <g><rect x="86" y="52" width="76" height="196" rx="6" fill="${p[1]}"/>
    <rect x="162" y="52" width="76" height="196" rx="6" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="238" y="52" width="76" height="196" rx="6" fill="${p[2]}"/>
    ${label(124, 120, t, 16, p[3])}${brandLine(124, 222, "rgba(255,255,255,.85)")}
    ${lines(176, 84, [48, 52, 40, 50], 24)}
    <circle cx="276" cy="112" r="24" fill="#fff" opacity=".85"/>${lines(254, 156, [44, 36], 20, "rgba(255,255,255,.75)")}</g>`,
  flyer: (p, t) => `
    <g transform="rotate(-3 200 150)"><rect x="122" y="34" width="156" height="232" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="122" y="34" width="156" height="86" rx="8" fill="${p[1]}"/>
    ${label(200, 84, t, 24, p[3])}${label(200, 108, "promo · info · acara", 12.5, "#ffffff", "middle", 700)}
    ${lines(144, 142, [112, 96, 106], 20)}
    <rect x="152" y="212" width="96" height="30" rx="15" fill="${p[2]}"/>${label(200, 232, "PESAN", 14, "#17233b")}</g>`,
  poster: (p, t) => `
    <g transform="rotate(2 200 150)"><rect x="116" y="28" width="168" height="244" rx="8" fill="${p[1]}"/>
    <circle cx="248" cy="84" r="34" fill="${p[2]}"/>
    ${t.split(" ").map((w, i) => label(140, 150 + i * 32, w, 25, p[3], "start")).join("")}
    ${lines(140, 216, [96, 72], 18, "rgba(255,255,255,.55)")}
    ${brandLine(200, 258, "rgba(255,255,255,.85)")}</g>`,
  voucher: (p, t) => `
    <g transform="rotate(-2 200 150)"><path d="M64 96h272v34a18 18 0 0 0 0 36v34H64v-34a18 18 0 0 0 0-36Z" fill="${p[1]}"/>
    <line x1="258" y1="104" x2="258" y2="192" stroke="#fff" stroke-width="3" stroke-dasharray="7 7"/>
    ${label(158, 146, t, 25, p[3])}${brandLine(158, 174, "rgba(255,255,255,.85)")}
    ${label(296, 156, "%", 34, p[2])}</g>`,
  box: (p, t) => `
    <path d="M200 62 312 108v104l-112 46-112-46V108Z" fill="${p[1]}"/>
    <path d="M88 108l112 46 112-46-112-46Z" fill="${p[2]}"/>
    <path d="M200 154v104" stroke="rgba(0,0,0,.22)" stroke-width="4"/>
    <path d="M88 108v104l112 46V154Z" fill="rgba(0,0,0,.14)"/>
    ${label(200, 196, t, t.length > 10 ? 17 : 20, p[3])}${brandLine(200, 222, "rgba(255,255,255,.85)")}`,
  paperbag: (p, t) => `
    <path d="M156 96a44 40 0 0 1 88 0" fill="none" stroke="#5b6b8c" stroke-width="8"/>
    <path d="M118 92h164l14 166a12 12 0 0 1-12 13H116a12 12 0 0 1-12-13Z" fill="${p[1]}"/>
    <rect x="104" y="92" width="192" height="20" fill="${p[2]}"/>
    ${label(200, 178, t, 22, p[3])}${brandLine(200, 206, "rgba(255,255,255,.85)")}`,
  hangtag: (p, t) => `
    <path d="M200 44c26 8 40 26 44 48" fill="none" stroke="#5b6b8c" stroke-width="5"/>
    <g transform="rotate(6 200 170)"><path d="M146 92h108l34 44v122a12 12 0 0 1-12 12H146a12 12 0 0 1-12-12V104a12 12 0 0 1 12-12Z" fill="${p[1]}"/>
    <circle cx="168" cy="118" r="10" fill="#fff"/>
    ${label(206, 188, t, 21, p[3])}${brandLine(206, 216, "rgba(255,255,255,.85)")}</g>`,
  sleeve: (p, t) => `
    <rect x="128" y="74" width="144" height="152" rx="10" fill="#e8edf6"/>
    <rect x="104" y="118" width="192" height="78" rx="9" fill="${p[1]}"/>
    <rect x="104" y="118" width="192" height="16" fill="${p[2]}"/>
    ${label(200, 168, t, 21, p[3])}${brandLine(200, 188, "rgba(255,255,255,.85)")}`,
  mug: (p, t) => `
    <path d="M268 116h22a40 42 0 0 1 0 84h-24" fill="none" stroke="${p[1]}" stroke-width="17"/>
    <path d="M118 82h156l-12 168a16 16 0 0 1-16 15H146a16 16 0 0 1-16-15Z" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="118" y="82" width="156" height="22" fill="${p[2]}"/>
    <circle cx="196" cy="162" r="37" fill="${p[1]}"/>
    ${label(196, 158, "MUG", 18, p[3])}${label(196, 180, "CUSTOM", 13, p[3])}
    ${brandLine(196, 240)}`,
  shirt: (p, t) => `
    <path d="M158 58 92 92l30 48 24-14v132a12 12 0 0 0 12 12h84a12 12 0 0 0 12-12V126l24 14 30-48-66-34a46 30 0 0 1-84 0Z" fill="${p[1]}"/>
    <circle cx="200" cy="164" r="42" fill="#fff"/>
    ${label(200, 160, "KAOS", 19, p[1])}${label(200, 183, "CUSTOM", 14, p[1])}
    ${brandLine(200, 244, "rgba(255,255,255,.9)")}`,
  tote: (p, t) => `
    <path d="M158 104a42 46 0 0 1 84 0" fill="none" stroke="${p[1]}" stroke-width="11"/>
    <path d="M108 100h184l12 156a14 14 0 0 1-14 15H110a14 14 0 0 1-14-15Z" fill="${p[1]}"/>
    <circle cx="200" cy="176" r="40" fill="#fff"/>
    ${label(200, 172, "TAS", 18, p[1])}${label(200, 194, "CUSTOM", 13, p[1])}
    ${brandLine(200, 248, "rgba(255,255,255,.9)")}`,
  tumbler: (p, t) => `
    <rect x="164" y="40" width="72" height="30" rx="9" fill="#33415e"/>
    <path d="M158 70h84l-9 188a16 16 0 0 1-16 15h-34a16 16 0 0 1-16-15Z" fill="${p[1]}"/>
    <rect x="158" y="104" width="84" height="16" fill="${p[2]}"/>
    ${label(200, 172, "TUMBLER", 14.5, p[3])}${label(200, 194, "CUSTOM", 14, p[3])}
    ${brandLine(200, 238, "rgba(255,255,255,.85)")}`,
  keychain: (p, t) => `
    <circle cx="200" cy="72" r="30" fill="none" stroke="#93a3bf" stroke-width="9"/>
    <rect x="192" y="96" width="16" height="26" rx="6" fill="#93a3bf"/>
    <circle cx="200" cy="192" r="72" fill="${p[1]}" stroke="#fff" stroke-width="6"/>
    ${label(200, 188, "AKRILIK", 21, p[3])}${label(200, 212, "custom", 14, p[3], "middle", 700)}
    ${brandLine(200, 238, "rgba(255,255,255,.85)")}`,
  doc: (p, t) => `
    <rect x="122" y="30" width="156" height="240" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="122" y="30" width="156" height="42" rx="8" fill="${p[1]}"/>${label(200, 59, t, t.length > 12 ? 14 : 16, p[3])}
    ${lines(144, 96, [112, 124, 96, 118, 84, 108], 23)}
    ${brandLine(200, 252)}`,
  spiral: (p, t) => `
    <rect x="128" y="38" width="150" height="226" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="128" y="38" width="150" height="46" rx="8" fill="${p[1]}"/>${label(212, 69, t, 18, p[3])}
    ${[0,1,2,3,4,5,6,7].map(i => `<circle cx="128" cy="${58 + i * 27}" r="8" fill="none" stroke="#5b6b8c" stroke-width="4"/>`).join("")}
    ${lines(156, 112, [96, 108, 80, 100], 24)}${brandLine(212, 246)}`,
  photo: (p, t) => `
    <g transform="rotate(-3 200 150)"><rect x="76" y="62" width="248" height="176" rx="9" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="92" y="78" width="216" height="128" fill="${p[0]}"/>
    <circle cx="140" cy="112" r="19" fill="${p[2]}"/>
    <path d="M92 206l62-58 42 36 38-30 74 52Z" fill="${p[1]}"/>
    ${label(200, 228, t, 14, "#5b6b8c")}</g>`,
  certificate: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="58" y="66" width="284" height="170" rx="9" fill="#fff" stroke="${p[2]}" stroke-width="4"/>
    ${label(200, 112, t, 22, p[1])}${lines(128, 130, [144, 104], 19)}
    <circle cx="292" cy="196" r="24" fill="${p[2]}"/>
    <path d="M282 214l-8 34 18-10 18 10-8-34Z" fill="${p[1]}"/>
    ${brandLine(112, 214, "#8b98b3", "start")}</g>`,
  stamp: (p, t) => `
    <rect x="168" y="42" width="64" height="58" rx="14" fill="${p[1]}"/>
    <path d="M148 100h104l16 74H132Z" fill="#33415e"/>
    <rect x="118" y="174" width="164" height="30" rx="8" fill="${p[1]}"/>
    <ellipse cx="200" cy="240" rx="104" ry="26" fill="none" stroke="${p[1]}" stroke-width="4"/>
    ${label(200, 247, t, 18, p[1])}`,
  stampWood: (p, t) => `
    <circle cx="200" cy="76" r="30" fill="#b07a45"/>
    <rect x="184" y="96" width="32" height="34" fill="#96653a"/>
    <rect x="112" y="130" width="176" height="42" rx="8" fill="#b07a45"/>
    <rect x="112" y="130" width="176" height="14" fill="#96653a"/>
    <rect x="96" y="196" width="208" height="58" rx="8" fill="none" stroke="${p[1]}" stroke-width="4"/>
    ${label(200, 222, t, 17, p[1])}${brandLine(200, 243, p[1])}`,
  polaroid: (p, t) => `
    <g transform="rotate(-4 168 150)"><rect x="86" y="44" width="164" height="212" rx="7" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="102" y="60" width="132" height="132" fill="${p[0]}"/>
    <circle cx="140" cy="94" r="16" fill="${p[2]}"/>
    <path d="M102 192l44-42 32 26 26-20 30 36Z" fill="${p[1]}"/>
    ${label(168, 228, t, 14, "#5b6b8c")}</g>
    <g transform="rotate(6 282 168)"><rect x="216" y="76" width="132" height="176" rx="7" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="230" y="90" width="104" height="104" fill="${p[1]}" opacity=".28"/>
    ${brandLine(282, 228)}</g>`,
  canvas: (p, t) => `
    <rect x="66" y="52" width="268" height="196" rx="8" fill="#8a5a33"/>
    <rect x="80" y="66" width="240" height="168" fill="${p[0]}"/>
    <circle cx="138" cy="112" r="24" fill="${p[2]}"/>
    <path d="M80 234l76-70 50 42 42-34 72 62Z" fill="${p[1]}"/>
    ${label(200, 272, t, 14, "#5b6b8c")}`,
  doorframe: (p, t) => `
    <rect x="118" y="34" width="164" height="232" rx="8" fill="${p[1]}"/>
    <rect x="146" y="74" width="108" height="192" fill="${p[0]}"/>
    ${label(200, 58, t, 15, p[3])}${brandLine(200, 252, p[1])}`,
  desk: (p, t) => `
    <rect x="92" y="96" width="216" height="20" rx="8" fill="#33415e"/>
    <path d="M116 116h168l14 140a12 12 0 0 1-12 13H114a12 12 0 0 1-12-13Z" fill="${p[1]}"/>
    <rect x="104" y="140" width="192" height="16" fill="${p[2]}"/>
    ${label(200, 202, t, t.length > 11 ? 18 : 21, p[3])}${brandLine(200, 230, "rgba(255,255,255,.85)")}`,
  tentcard: (p, t) => `
    <path d="M200 52 322 252H78Z" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <path d="M200 52 262 252H138Z" fill="${p[1]}"/>
    ${label(200, 176, "TENT", 21, p[3])}${label(200, 202, "CARD", 21, p[3])}
    ${brandLine(200, 234, "rgba(255,255,255,.85)")}`,
  wobbler: (p, t) => `
    <rect x="70" y="120" width="120" height="26" rx="8" fill="#93a3bf"/>
    <path d="M186 133c34-4 44 10 58 6" fill="none" stroke="#5b6b8c" stroke-width="6"/>
    <circle cx="298" cy="140" r="66" fill="${p[1]}" stroke="#fff" stroke-width="6"/>
    ${label(298, 134, t, 19, p[3])}${label(298, 160, "promo!", 15, p[2] === "#ffd400" ? "#ffd400" : "#ffffff", "middle", 800)}
    ${brandLine(298, 186, "rgba(255,255,255,.85)")}`,
  pin: (p, t) => `
    <circle cx="200" cy="150" r="96" fill="${p[1]}" stroke="#fff" stroke-width="7"/>
    <circle cx="200" cy="150" r="74" fill="none" stroke="${p[2]}" stroke-width="4" stroke-dasharray="9 7"/>
    ${label(200, 146, t, 30, p[3])}${brandLine(200, 182, "rgba(255,255,255,.85)")}`,
  fan: (p, t) => `
    <path d="M200 262 92 118a150 150 0 0 1 216 0Z" fill="${p[1]}"/>
    <path d="M200 262 140 84M200 262V66M200 262l60-178" stroke="rgba(255,255,255,.5)" stroke-width="5"/>
    ${label(200, 150, t, 24, p[3])}${brandLine(200, 180, "rgba(255,255,255,.9)")}
    <circle cx="200" cy="262" r="13" fill="#33415e"/>`,
  clock: (p, t) => `
    <circle cx="200" cy="150" r="104" fill="#fff" stroke="${p[1]}" stroke-width="12"/>
    ${[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>{const a=i*Math.PI/6;return `<circle cx="${(200+84*Math.sin(a)).toFixed(1)}" cy="${(150-84*Math.cos(a)).toFixed(1)}" r="5" fill="${p[1]}"/>`}).join("")}
    <path d="M200 150V96M200 150l38 24" stroke="#17233b" stroke-width="9" stroke-linecap="round"/>
    <circle cx="200" cy="150" r="9" fill="${p[2]}"/>
    ${brandLine(200, 208, "#5b6b8c")}`,

};

function artSVG(type, paletteIdx, text) {
  const p = PALETTES[paletteIdx % PALETTES.length];
  const draw = ART[type] || ART.card;
  return `<svg viewBox="0 0 400 300" role="img" aria-label="Ilustrasi ${esc(text)} Cetak Online PLG" preserveAspectRatio="xMidYMid slice">
    <rect width="400" height="300" fill="${p[0]}"/>
    <circle cx="356" cy="34" r="46" fill="${p[2]}" opacity=".22"/>
    <circle cx="34" cy="272" r="38" fill="${p[1]}" opacity=".12"/>
    ${draw(p, text)}
  </svg>`;
}

// ---------- katalog: render, pencarian, filter ----------
let catById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
function slugify(s) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
// Galeri foto: `images` array (maks 10); data lama hanya `image` tetap jalan.
// Foto pertama = sampul untuk kartu katalog & produk terkait.
function productImages(p) {
  let imgs = Array.isArray(p?.images)
    ? p.images.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim())
    : [];
  if (!imgs.length && typeof p?.image === "string" && p.image.trim()) imgs = [p.image.trim()];
  return imgs.slice(0, 10);
}
function buildProducts(catalog) {
  return catalog.products
    .map((p) => {
      const images = productImages(p);
      return {
        name: p.name, cat: p.cat, desc: p.desc || "", art: p.art || "card",
        labelText: p.label || p.name.toUpperCase(), palette: p.palette || 0,
        harga: (p.price === null || p.price === undefined || p.price === "") ? null : Number(p.price),
        slug: p.slug || slugify(p.name), images, image: images[0] || "",
        weightGram: p.weightGram ?? null,
        source: p.source || "", descFull: p.descFull || "",
        varGroup: p.varGroup || "", minOrder: p.minOrder ?? null,
        stockTotal: p.stockTotal ?? null,
        catalogActive: p.active !== false,
        variants: Array.isArray(p.variants) ? p.variants : null,
      };
    });
}
// Visibilitas produk: bawaan 80 produk lama tersembunyi
// (visibility-defaults.js); pilihan Erik di admin disimpan server
// (/api/visibility) dan menimpa bawaan. `products` HANYA berisi produk
// yang tampil, jadi katalog/pencarian/detail/terkait/keranjang semua
// menghormati visibilitas. Kategori tanpa produk tampil tidak dirender.
const state = { cat: "semua", query: "", shown: 48 };
const PAGE_SIZE = 48;
let visibilityOverrides = {};
const defaultHiddenSlugs = new Set(window.DEFAULT_HIDDEN_SLUGS || []);
function isProductVisible(prod) {
  if (Object.prototype.hasOwnProperty.call(visibilityOverrides, prod.slug)) {
    return visibilityOverrides[prod.slug] === true;
  }
  if (defaultHiddenSlugs.has(prod.slug)) return false;
  return prod.catalogActive !== false;
}
let allCategories = [...CATEGORIES];
let baseProducts = buildProducts(CATALOG);
let shopeeCategories = [];
let shopeeProducts = [];
let products = [];
function rebuildCatalogView() {
  const seenCat = new Set();
  const cats = [];
  for (const c of [...allCategories, ...shopeeCategories]) {
    if (!seenCat.has(c.id)) { seenCat.add(c.id); cats.push(c); }
  }
  const seenSlug = new Set();
  products = [...baseProducts, ...shopeeProducts].filter((prod) => {
    if (seenSlug.has(prod.slug)) return false;
    seenSlug.add(prod.slug);
    return isProductVisible(prod);
  });
  const usedCats = new Set(products.map((x) => x.cat));
  CATEGORIES = cats.filter((c) => usedCats.has(c.id));
  catById = Object.fromEntries(cats.map((c) => [c.id, c]));
  if (state.cat !== "semua" && !usedCats.has(state.cat)) state.cat = "semua";
  document.querySelectorAll("[data-product-count]").forEach((el) => {
    el.textContent = products.length;
  });
}
rebuildCatalogView();
async function refreshVisibilityFromApi() {
  if (isDraftPreview || typeof fetch !== "function") return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch("/api/visibility", { signal: ctrl.signal, headers: { Accept: "application/json" } });
    clearTimeout(timer);
    if (!res.ok) return;
    const data = await res.json();
    if (!data || typeof data.overrides !== "object" || !data.overrides) return;
    if (JSON.stringify(data.overrides) === JSON.stringify(visibilityOverrides)) return;
    visibilityOverrides = data.overrides;
    rebuildCatalogView();
    renderCatNav(); renderTiles(); renderFooterCats(); renderProducts(); renderFeatured();
    document.dispatchEvent(new CustomEvent("cop-catalog-updated"));
    ensureProductPage();
  } catch (e) { /* API tidak tersedia: bawaan tetap berlaku */ }
}

// Katalog Shopee (183 produk) terpisah dari katalog admin: dimuat lazy
// dari shopee-data.js setelah render awal agar halaman HP tetap ringan,
// lalu digabung di tampilan. Menerbitkan katalog admin (KV) tidak
// menghapus produk Shopee karena sumber datanya berbeda.
let shopeeLoaded = false;
let shopeeLoading = null;
let shopeeOverrides = {};
// Data sosial Shopee per produk (terjual/bintang/ulasan/komentar
// pilihan) diisi manual admin dari data asli Shopee; produk tanpa
// data tampil seperti biasa, tidak ada angka contoh.
let shopeeSocial = {};
function socialOf(p) {
  const s = shopeeSocial[p.slug];
  return s && typeof s === "object" ? s : null;
}
function fmtRating(r) {
  return Number(r).toLocaleString("id-ID",
    { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
function fmtSold(n) {
  return Number(n).toLocaleString("id-ID");
}
// Baris ringkas kartu ala referensi: ★ 4,9 · 3.938 terjual
function socialCardHTML(p) {
  const s = socialOf(p);
  if (!s) return "";
  const parts = [];
  if (s.rating !== null && s.rating !== undefined) {
    parts.push(`<span class="social-star" aria-hidden="true">★</span> ${fmtRating(s.rating)}`);
  }
  if (s.sold !== null && s.sold !== undefined) {
    parts.push(`${fmtSold(s.sold)} terjual`);
  }
  if (!parts.length) return "";
  return `<p class="product-social" aria-label="Rating dan penjualan di Shopee">${parts.join(' <span aria-hidden="true">·</span> ')}</p>`;
}
function socialDetailHTML(p) {
  const s = socialOf(p);
  if (!s) return "";
  const stats = [];
  if (s.rating !== null && s.rating !== undefined) {
    stats.push(`<span><span class="social-star" aria-hidden="true">★</span> <strong>${fmtRating(s.rating)}</strong></span>`);
  }
  if (s.reviewCount !== null && s.reviewCount !== undefined) {
    stats.push(`<span><strong>${fmtSold(s.reviewCount)}</strong> ulasan</span>`);
  }
  if (s.sold !== null && s.sold !== undefined) {
    stats.push(`<span><strong>${fmtSold(s.sold)}</strong> terjual</span>`);
  }
  const comments = Array.isArray(s.comments) ? s.comments : [];
  if (!stats.length && !comments.length) return "";
  const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.updatedAt || "");
  const dateText = dm
    ? `${Number(dm[3])} ${MONTHS[Number(dm[2]) - 1] || ""} ${dm[1]}` : "";
  return `<section class="social-detail" aria-label="Penjualan dan ulasan di Shopee">
    ${stats.length ? `<p class="social-stats">${stats.join('<span class="social-dot" aria-hidden="true">·</span>')}</p>` : ""}
    <p class="social-source">Data dari Shopee${dateText ? `, diperbarui ${esc(dateText)}` : ""}</p>
    ${comments.length ? `<h3 class="social-comments-title">Komentar pilihan pembeli di Shopee</h3>
    <ul class="social-comments">${comments.map((c) => `
      <li class="social-comment-card">
        <p class="social-comment-head"><strong>${esc(c.name)}</strong>${c.stars ? ` <span class="social-star" aria-label="Bintang ${c.stars} dari 5">${"★".repeat(c.stars)}<span class="social-star-empty">${"★".repeat(5 - c.stars)}</span></span>` : ""}</p>
        <p class="social-comment-text">${esc(c.text)}</p>
        ${c.variant || c.date ? `<p class="social-comment-meta">${esc([c.variant, c.date].filter(Boolean).join(" · "))}</p>` : ""}
      </li>`).join("")}
    </ul>` : ""}
  </section>`;
}

// Baris rating di bawah nama produk (susunan referensi): hanya tampil
// bila data sosial asli Shopee sudah diisi admin.
function socialRatingRowHTML(p) {
  const s = socialOf(p);
  if (!s) return "";
  const parts = [];
  if (s.rating !== null && s.rating !== undefined) {
    const full = Math.max(0, Math.min(5, Math.round(Number(s.rating))));
    parts.push(`<span class="social-stars" aria-hidden="true">${"★".repeat(full)}<span class="social-star-empty">${"★".repeat(5 - full)}</span></span> <strong>${fmtRating(s.rating)}</strong>`);
  }
  if (s.reviewCount !== null && s.reviewCount !== undefined) {
    parts.push(`<span>${fmtSold(s.reviewCount)} ulasan</span>`);
  }
  if (s.sold !== null && s.sold !== undefined) {
    parts.push(`<span>${fmtSold(s.sold)} terjual di Shopee</span>`);
  }
  if (!parts.length) return "";
  return `<p class="detail-rating" aria-label="Rating dan penjualan di Shopee">${parts.join('<span class="social-dot" aria-hidden="true">|</span>')}</p>`;
}
function detailDescHTML(p) {
  const text = (isShopee(p) && p.descFull ? p.descFull : p.desc) || "";
  const paras = text.split(/\n+/).map((t) => t.trim()).filter(Boolean);
  if (!paras.length) return `<p>Deskripsi produk ini belum tersedia. Tanyakan detailnya lewat WhatsApp, kami bantu jelaskan.</p>`;
  return paras.map((t) => `<p>${esc(t)}</p>`).join("");
}
function fmtWeight(gram) {
  const g = Number(gram);
  if (!g || g <= 0) return "";
  return g >= 1000 ? `${fmtNum(g / 1000)} kg` : `${fmtSold(Math.round(g))} gram`;
}
// Tabel Informasi Tambahan: hanya fakta produk yang benar-benar ada.
function detailInfoHTML(p, s) {
  const rows = [];
  rows.push(["Kategori", (catById[p.cat] || { name: p.cat }).name]);
  if (isShopee(p)) {
    const v = selectedVariant(p, s);
    rows.push([p.varGroup || "Varian", `${p.variants.length} pilihan`]);
    const prices = p.variants.map((x) => x.price);
    const lo = Math.min(...prices), hi = Math.max(...prices);
    rows.push(["Rentang harga varian", lo === hi ? formatRupiah(lo) : `${formatRupiah(lo)} – ${formatRupiah(hi)}`]);
    rows.push(["Minimal pembelian", `${minQtyFor(p, s)}${unitLabel(p) ? " " + unitLabel(p) : ""} untuk varian terpilih`]);
    const w = fmtWeight(v?.weightGram ?? p.weightGram);
    if (w) rows.push(["Berat perkiraan", `${w} per pcs`]);
    if (p.stockTotal !== null && p.stockTotal !== undefined) {
      rows.push(["Stok", p.stockTotal === 0 ? "Stok habis" : `${fmtSold(p.stockTotal)} tersedia`]);
    }
  } else {
    specGroups(p).forEach((grp) => rows.push([grp.label, grp.options.join(", ")]));
    if (needsArea(p)) rows.push(["Harga", "Dihitung per m², minimum hitung 1 m²"]);
    const w = fmtWeight(p.weightGram);
    if (w) rows.push(["Berat perkiraan", w]);
  }
  rows.push(["Pengiriman dari", `Kec. ${SHIPPING.originCity}, Palembang`]);
  return `<table class="detail-info-table"><tbody>${rows.map(([k, v]) =>
    `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>`;
}
function detailReviewsHTML(p) {
  const social = socialDetailHTML(p);
  if (social) return social;
  return `<p class="detail-reviews-empty">Ulasan pembeli untuk produk ini belum ditampilkan di website. Penilaian toko kami di Shopee bisa dilihat di toko <strong>Cetak Online Palembang</strong>, atau tanyakan contoh hasil cetak lewat WhatsApp.</p>`;
}
async function fetchShopeeSocial() {
  if (isDraftPreview || typeof fetch !== "function") return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch("/api/shopee-social", {
      signal: ctrl.signal, headers: { Accept: "application/json" },
    });
    clearTimeout(timer);
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.social && typeof data.social === "object") {
      shopeeSocial = data.social;
    }
  } catch (e) { /* tanpa data sosial: tampilan biasa */ }
}
// Editan Erik di admin (override per produk, /api/shopee-overrides)
// menang di atas data Shopee asli: nama, kategori, deskripsi, foto,
// varian/harga/stok/minimal beli hasil edit yang tampil & terjual.
function applyShopeeOverridesClient(products) {
  return products.map((p) => {
    const o = shopeeOverrides[p.slug];
    if (!o || typeof o !== "object") return p;
    const variants = Array.isArray(o.variants) && o.variants.length ? o.variants : p.variants;
    const images = Array.isArray(o.images) && o.images.length ? o.images : p.images;
    return {
      ...p,
      name: o.name || p.name,
      cat: o.cat || p.cat,
      descFull: typeof o.descFull === "string" ? o.descFull : p.descFull,
      desc: typeof o.descFull === "string" && o.descFull
        ? o.descFull.replace(/\s+/g, " ").slice(0, 160) : p.desc,
      varGroup: o.varGroup || p.varGroup,
      images, image: images[0] || "",
      variants,
      price: variants?.length ? Math.min(...variants.map((v) => v.price)) : p.price,
      stockTotal: variants?.length
        ? variants.reduce((n, v) => n + (Number(v.stock) || 0), 0) : p.stockTotal,
      minOrder: variants?.length
        ? Math.min(...variants.map((v) => Math.max(1, Number(v.min) || 1))) : p.minOrder,
      weightGram: variants?.[0]?.weightGram ?? p.weightGram,
    };
  });
}
async function fetchShopeeOverrides() {
  if (isDraftPreview || typeof fetch !== "function") return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch("/api/shopee-overrides", {
      signal: ctrl.signal, headers: { Accept: "application/json" },
    });
    clearTimeout(timer);
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.overrides && typeof data.overrides === "object") {
      shopeeOverrides = data.overrides;
    }
  } catch (e) { /* API tidak tersedia: data Shopee asli tetap tampil */ }
}
function mergeShopeeCatalog() {
  const sc = window.SHOPEE_CATALOG;
  if (!sc || !Array.isArray(sc.products)) return false;
  shopeeCategories = sc.categories || [];
  shopeeProducts = buildProducts({ ...sc, products: applyShopeeOverridesClient(sc.products) });
  shopeeLoaded = true;
  rebuildCatalogView();
  renderCatNav(); renderTiles(); renderFooterCats(); renderProducts(); renderFeatured();
  document.dispatchEvent(new CustomEvent("cop-catalog-updated"));
  ensureProductPage();
  return true;
}
function loadShopeeCatalog() {
  if (shopeeLoaded) return Promise.resolve(true);
  if (shopeeLoading) return shopeeLoading;
  shopeeLoading = new Promise((resolve) => {
    const el = document.createElement("script");
    el.src = "/shopee-data.js?v=1";
    // Editan admin dimuat bersamaan; katalog digabung setelah keduanya
    // siap agar harga/nama hasil edit langsung yang tampil.
    const overridesReady = Promise.all([fetchShopeeOverrides(), fetchShopeeSocial()]);
    el.onload = () => { overridesReady.then(() => resolve(mergeShopeeCatalog())); };
    el.onerror = () => { shopeeLoading = null; resolve(false); };
    document.head.appendChild(el);
  });
  return shopeeLoading;
}
function thumbURL(p, src) {
  // Foto CDN Shopee punya versi thumbnail ringan dengan akhiran _tn.
  return p.source === "shopee" && /^https:\/\/cf\.shopee\.co\.id\//.test(src) ? src + "_tn" : src;
}
function productVisual(p) {
  if (p.image) return `<img class="product-img" src="${esc(assetURL(thumbURL(p, p.image)))}" alt="${esc(p.name)}" loading="lazy">`;
  return artSVG(p.art, p.palette, p.labelText);
}

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revealObserver = (!prefersReducedMotion && "IntersectionObserver" in window)
  ? new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) { en.target.classList.add("reveal-in"); revealObserver.unobserve(en.target); }
      }
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" })
  : null;
function observeReveals(root) {
  if (!revealObserver || !root) return;
  root.querySelectorAll(".product-card:not(.reveal), .tile:not(.reveal)").forEach((el, i) => {
    el.classList.add("reveal");
    el.style.transitionDelay = `${Math.min(i % 8, 7) * 45}ms`;
    revealObserver.observe(el);
  });
}
const grid = document.getElementById("product-grid");
const emptyState = document.getElementById("empty-state");
const resultCount = document.getElementById("result-count");
const catNav = document.getElementById("cat-nav");
const tileGrid = document.getElementById("tile-grid");
const searchInput = document.getElementById("search-input");

const WA_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.4 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/></svg>`;

function formatRupiah(n) {
  return "Rp" + Number(n).toLocaleString("id-ID");
}
function priceHTML(p) {
  return p.harga
    ? `<span class="product-price">Mulai dari ${formatRupiah(p.harga)}</span>`
    : `<span class="product-price">Tanya harga</span>`;
}
function waOrderLink(p) {
  const text = `Halo Cetak Online PLG, saya mau pesan ${p.name}. Mohon info harga dan ketentuannya.`;
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
}
function normalize(s) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function matches(p) {
  if (state.cat !== "semua" && p.cat !== state.cat) return false;
  if (!state.query) return true;
  const haystack = normalize(`${p.name} ${(catById[p.cat]||{name:p.cat}).name} ${p.desc}`);
  return normalize(state.query).split(/\s+/).filter(Boolean).every((w) => haystack.includes(w));
}

function cardActionHTML(p) {
  if (p.source === "shopee" && p.stockTotal === 0) {
    return `<button type="button" class="btn-add-cart" disabled aria-label="${esc(p.name)} stok habis">Stok habis</button>`;
  }
  if (p.source === "shopee" && p.variants && p.variants.length > 1) {
    return `<a class="btn-add-cart" href="/produk/${p.slug}" data-open="${p.slug}" aria-label="Pilih varian ${esc(p.name)}">Pilih varian</a>`;
  }
  if (needsArea(p) || needsSizeText(p)) {
    return `<a class="btn-add-cart" href="/produk/${p.slug}" data-open="${p.slug}" aria-label="Atur ukuran ${esc(p.name)} sebelum masuk keranjang">Atur ukuran</a>`;
  }
  return `<button type="button" class="btn-add-cart" data-add-cart="${p.slug}" aria-label="Tambah ${esc(p.name)} ke keranjang">+ Keranjang</button>`;
}
function cardHTML(p) {
  return `
    <li class="product-card">
      <a class="product-art product-open" href="/produk/${p.slug}" data-open="${p.slug}" aria-label="Lihat detail ${esc(p.name)}">${productVisual(p)}</a>
      <div class="product-body">
        <p class="product-cat">${esc((catById[p.cat]||{name:p.cat}).name)}${p.source === "shopee" ? ' <span class="badge-shopee">Shopee</span>' : ""}</p>
        <h3 class="product-name"><a class="product-open" href="/produk/${p.slug}" data-open="${p.slug}">${esc(p.name)}</a></h3>
        ${socialCardHTML(p)}
        <p class="product-desc">${esc(p.desc)}</p>
        <div class="product-foot">
          ${priceHTML(p)}
          <span class="product-actions">
            ${cardActionHTML(p)}
            <a class="btn-order" href="${waOrderLink(p)}" target="_blank" rel="noopener" aria-label="Pesan ${esc(p.name)} via WhatsApp">${WA_ICON}Pesan</a>
          </span>
        </div>
      </div>
    </li>`;
}
function renderProducts() {
  const list = products.filter(matches);
  const visible = list.slice(0, state.shown);
  grid.innerHTML = visible.map(cardHTML).join("");
  observeReveals(grid);
  emptyState.hidden = list.length > 0;
  grid.hidden = list.length === 0;
  const moreBtn = document.getElementById("load-more");
  if (moreBtn) {
    moreBtn.hidden = list.length <= state.shown;
    moreBtn.textContent = `Muat lagi (${Math.min(state.shown, list.length)} dari ${list.length} produk)`;
  }
  const catName = state.cat === "semua" ? "semua kategori" : (catById[state.cat]||{name:state.cat}).name;
  resultCount.textContent = state.query
    ? `${list.length} produk untuk “${state.query}”`
    : `${list.length} produk · ${catName}`;
}

function renderCatNav() {
  const counts = {};
  products.forEach((p) => { counts[p.cat] = (counts[p.cat] || 0) + 1; });
  const pill = (id, name, count) =>
    `<button type="button" class="cat-pill" data-cat="${id}" aria-pressed="${state.cat === id}">${esc(name)}<span class="count">${count}</span></button>`;
  catNav.innerHTML =
    pill("semua", "Semua Produk", products.length) +
    CATEGORIES.map((c) => pill(c.id, c.name, counts[c.id] || 0)).join("");
}

function renderTiles() {
  const counts = {};
  products.forEach((p) => { counts[p.cat] = (counts[p.cat] || 0) + 1; });
  tileGrid.innerHTML = CATEGORIES.map((c) => `
    <button type="button" class="tile" data-cat="${c.id}" aria-label="Lihat kategori ${esc(c.name)}">
      <span class="tile-art">${artSVG(c.art, c.palette, c.name.split(" &")[0].toUpperCase())}</span>
      <span class="tile-label"><strong>${esc(c.name)}</strong><span>${counts[c.id] || 0} produk</span></span>
    </button>`).join("");
}

function renderFooterCats() {
  const el = document.getElementById("footer-cats");
  if (!el) return;
  el.innerHTML = CATEGORIES.map((c) =>
    `<li><button type="button" data-cat="${c.id}">${esc(c.name)}</button></li>`).join("");
}

function setCategory(cat, scroll) {
  state.cat = cat;
  state.shown = PAGE_SIZE;
  renderCatNav();
  renderProducts();
  if (scroll) document.getElementById("katalog").scrollIntoView({ behavior: "smooth" });
}

catNav.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cat]");
  if (!btn) return;
  if (IS_PRODUCT_PAGE) { location.href = `/?cat=${encodeURIComponent(btn.dataset.cat)}#katalog`; return; }
  setCategory(btn.dataset.cat, false);
});
tileGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cat]");
  if (btn) setCategory(btn.dataset.cat, true);
});
document.getElementById("footer-cats").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cat]");
  if (!btn) return;
  if (IS_PRODUCT_PAGE) { location.href = `/?cat=${encodeURIComponent(btn.dataset.cat)}#katalog`; return; }
  setCategory(btn.dataset.cat, true);
});

let searchTimer;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.query = searchInput.value.trim();
    state.shown = PAGE_SIZE;
    renderProducts();
  }, 120);
});
document.getElementById("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (IS_PRODUCT_PAGE) {
    location.href = `/?q=${encodeURIComponent(searchInput.value.trim())}#katalog`;
    return;
  }
  state.query = searchInput.value.trim();
  state.shown = PAGE_SIZE;
  renderProducts();
  document.getElementById("katalog").scrollIntoView({ behavior: "smooth" });
});
document.getElementById("reset-filter").addEventListener("click", () => {
  state.query = "";
  searchInput.value = "";
  setCategory("semua", false);
});

document.getElementById("load-more")?.addEventListener("click", () => {
  state.shown += PAGE_SIZE;
  renderProducts();
});

// Keadaan awal bisa dari URL: ?q=stiker&cat=stiker-label
const params = new URLSearchParams(location.search);
if (params.get("cat") && CATEGORIES.some((c) => c.id === params.get("cat"))) state.cat = params.get("cat");
if (params.get("q")) {
  state.query = params.get("q");
  searchInput.value = state.query;
}

// Kembali dari halaman produk: pulihkan filter + posisi katalog.
if (!IS_PRODUCT_PAGE && !params.get("q") && !params.get("cat")) {
  try {
    const saved = JSON.parse(sessionStorage.getItem("cop-catalog-state") || "null");
    if (saved && typeof saved === "object") {
      if (saved.cat) state.cat = saved.cat;
      if (saved.query) { state.query = saved.query; searchInput.value = saved.query; }
      if (saved.shown) state.shown = saved.shown;
      if (saved.scrollY) {
        const restoreScroll = () => window.scrollTo(0, saved.scrollY);
        if ("requestIdleCallback" in window) requestIdleCallback(restoreScroll, { timeout: 1500 });
        else setTimeout(restoreScroll, 700);
      }
    }
  } catch (e) { /* abaikan */ }
}
renderCatNav();
renderTiles();
renderFooterCats();
renderProducts();
renderShipping();
document.getElementById("year").textContent = new Date().getFullYear();

// Katalog live dari dashboard admin (/api/catalog, Cloudflare KV).
// Halaman sudah ter-render dari data statis products-data.js; bila API
// memberi data valid yang berbeda, katalog diperbarui di tempat.
// Mode pratinjau draft admin selalu menang atas API.
async function refreshCatalogFromApi() {
  if (isDraftPreview || typeof fetch !== "function") return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch("/api/catalog", { signal: ctrl.signal, headers: { Accept: "application/json" } });
    clearTimeout(timer);
    if (!res.ok) return;
    const data = await res.json();
    if (!data || data.empty || !Array.isArray(data.categories) || !Array.isArray(data.products)) return;
    if (!data.categories.length) return;
    const next = { categories: data.categories, products: data.products, payment: data.payment, shipping: data.shipping };
    if (JSON.stringify(next) === JSON.stringify({ categories: CATALOG.categories, products: CATALOG.products, payment: CATALOG.payment, shipping: CATALOG.shipping })) return;
    CATALOG = next;
    PAYMENT = normalizePayment(next.payment);
    SHIPPING = normalizeShipping(next.shipping);
    renderShipping();
    allCategories = next.categories;
    baseProducts = buildProducts(next);
    rebuildCatalogView();
    renderCatNav();
    renderTiles();
    renderFooterCats();
    renderProducts();
    document.dispatchEvent(new CustomEvent("cop-catalog-updated"));
    ensureProductPage();
  } catch (e) { /* API tidak tersedia: tetap pakai data statis */ }
}
refreshCatalogFromApi();
refreshVisibilityFromApi();
// Muat katalog Shopee setelah render awal (idle / jeda singkat), atau
// segera bila URL menunjuk produk/kategori/pencarian yang belum dikenal.
(function scheduleShopee() {
  const hash = location.hash.match(/^#produk\/(.+)$/);
  const urgent = IS_PRODUCT_PAGE || products.length === 0 ||
    (hash && !products.some((x) => x.slug === hash[1])) ||
    (params.get("cat") && !catById[params.get("cat")]) || Boolean(params.get("q"));
  if (urgent) { loadShopeeCatalog(); return; }
  if ("requestIdleCallback" in window) requestIdleCallback(() => loadShopeeCatalog(), { timeout: 2500 });
  else setTimeout(loadShopeeCatalog, 600);
})();

// ---------- detail produk: spesifikasi, jumlah, ringkasan, pesan WA ----------
// Grup spesifikasi disusun per kategori dengan penyesuaian nama produk,
// agar tidak menawarkan bahan yang bertentangan dengan nama produknya.
const G = (label, options) => ({ label, options });

function specGroups(p) {
  const n = p.name.toLowerCase();
  const sisi = G("Sisi cetak", ["1 sisi", "2 sisi"]);
  const laminasi = G("Laminasi", ["Tanpa laminasi", "Glossy (mengkilap)", "Doff (matte)"]);
  const cutting = G("Cutting / potong", ["Tanpa cutting (lembaran)", "Kiss cut (stiker tetap di lembaran)", "Die cut (potong mengikuti bentuk)"]);

  switch (p.cat) {
    case "kartu-undangan":
      if (n.includes("undangan")) return [
        G("Model undangan", ["Softcover", "Hardcover", "Isi + amplop"]),
        G("Bahan kertas", ["Art Carton 260 gr", "Art Carton 310 gr", "Kertas jasmine / fancy"]),
        G("Finishing", ["Laminasi doff", "Laminasi glossy", "Tanpa laminasi", "Aksen foil (tanyakan via WhatsApp)"]),
      ];
      if (n.includes("hotprint")) return [
        G("Warna foil hotprint", ["Emas", "Perak", "Rose gold", "Lainnya (tulis di catatan)"]),
        G("Efek timbul", ["Emboss (timbul ke atas)", "Deboss (timbul ke bawah)"]),
        sisi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];
      if (n.includes("uv spot")) return [
        G("Bahan dasar", ["Art Paper 310 gr + laminasi doff", "Art Paper 260 gr + laminasi doff"]),
        sisi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];
      if (n.includes("plastik")) return [
        G("Jenis plastik", ["Bening transparan", "Opaque (semi transparan)", "White solid (putih pekat)"]),
        sisi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];
      if (n.includes("fancy")) return [
        G("Bahan kertas", ["Kertas tekstur fancy", "Kertas jasmine"]),
        sisi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];
      if (n.includes("pelajar")) return [
        G("Bahan kartu", ["PVC (seperti kartu ATM)", "Art Paper + laminasi"]),
        sisi,
      ];
      if (n.includes("ucapan")) return [
        G("Bahan kertas", ["Art Carton 260 gr", "Art Carton 310 gr", "Kertas jasmine / fancy"]),
        sisi, laminasi,
      ];
      return [ // kartu nama standar
        G("Bahan kertas", ["Art Paper 260 gr", "Art Paper 310 gr"]),
        sisi, laminasi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];

    case "stiker-label":
      if (n.includes("segel")) return [
        G("Bentuk segel", ["Bulat", "Kotak / persegi panjang", "Custom (tulis di catatan)"]),
        G("Ukuran segel", ["Kecil (tulis ukuran di catatan)", "Sedang", "Besar"]),
      ];
      if (n.includes("kain")) return [
        G("Bahan label", ["Satin", "Taffeta"]),
        G("Cara pasang", ["Jahit", "Setrika (iron on)"]),
      ];
      if (n.includes("cutting")) return [
        G("Bahan stiker", ["Vinyl (tahan air)", "Vinyl reflektif", "Lainnya (tulis di catatan)"]),
        G("Finishing", ["Tanpa laminasi", "Laminasi glossy", "Laminasi doff"]),
      ];
      return [cutting, laminasi];

    case "spanduk-bendera":
      if (n.includes("vinyl")) return [
        G("Bahan vinyl", ["Flexi standar (280 gr)", "Flexi tebal (340 gr)"]),
        G("Finishing tepi", ["Mata ayam di pojok", "Mata ayam tiap ±1 meter", "Lipat + jahit tepi", "Tanpa finishing"]),
      ];
      return [
        G("Bahan kain", ["Kain standar", "Kain tebal / premium"]),
        G("Finishing", ["Jahit tepi + tali", "Mata ayam", "Selongsong tiang", "Tanpa finishing"]),
      ];

    case "display":
      if (n.includes("event desk") || n.includes("polycontour") || n.includes("door frame") || n.includes("backwall"))
        return [
          G("Cetak branding", ["Full branding sesuai desain", "Polos tanpa cetak"]),
          G("Kelengkapan", ["Unit + tas / kemasan bawa", "Unit saja"]),
        ];
      return [
        G("Bahan cetakan", ["Flexi standar", "Albatros / bahan indoor halus", "Bahan tebal premium"]),
        G("Stand / rangka", ["Termasuk stand", "Cetak saja (sudah punya stand)"]),
      ];

    case "kalender":
      if (n.includes("meja")) return [
        G("Ukuran kalender meja", ["A5 landscape", "A6 landscape", "Custom (tulis di catatan)"]),
        G("Jumlah lembar", ["7 lembar (2 bulan per lembar)", "13 lembar (1 bulan per lembar)"]),
        G("Bahan kertas", ["Art Carton 260 gr", "Art Paper 210 gr"]),
        G("Jilid & dudukan", ["Spiral + dudukan hardcover", "Spiral saja"]),
      ];
      if (n.includes("poster")) return [
        G("Ukuran poster", ["A3 (29,7 × 42 cm)", "A2 (42 × 59,4 cm)", "50 × 70 cm", "Custom (tulis di catatan)"]),
        G("Bahan kertas", ["Art Paper 150 gr", "Art Paper 210 gr", "Art Carton 260 gr"]),
        laminasi,
      ];
      if (n.includes("harian")) return [
        G("Ukuran kalender harian", ["Standar", "Besar (tulis ukuran di catatan)"]),
        G("Sampul", ["Softcover", "Hardcover"]),
      ];
      return [ // kalender dinding
        G("Ukuran kalender", ["32 × 48 cm", "38 × 54 cm", "50 × 70 cm", "Custom (tulis di catatan)"]),
        G("Jumlah lembar", ["1 lembar", "4 lembar (3 bulan per lembar)", "6 lembar (2 bulan per lembar)", "12 lembar (1 bulan per lembar)"]),
        G("Bahan kertas", ["Art Paper 150 gr", "Art Paper 210 gr", "Art Carton 260 gr"]),
        G("Laminasi sampul", ["Tanpa laminasi", "Laminasi glossy", "Laminasi doff"]),
        G("Jilid", ["Spiral kawat", "Klip seng (penjepit atas)"]),
      ];

    case "buku":
      if (n.includes("yasin")) return [
        G("Sampul buku Yasin", ["Softcover", "Hardcover", "Bludru busa"]),
        G("Isi buku", ["Yasin & tahlil", "Yasin, tahlil & doa pilihan", "Lainnya (tulis di catatan)"]),
        G("Foto & nama di sampul", ["Pakai foto + nama", "Nama saja, tanpa foto"]),
      ];
      if (n.includes("tamu")) return [
        G("Sampul buku tamu", ["Softcover", "Hardcover"]),
        G("Ukuran buku", ["A4", "A5"]),
        G("Isi halaman", ["Kolom nama & alamat standar", "Custom (tulis di catatan)"]),
      ];
      if (n.includes("yearbook") || n.includes("kenangan")) return [
        G("Ukuran buku", ["A4", "A5", "Custom (tulis di catatan)"]),
        G("Sampul", ["Hardcover", "Softcover"]),
        G("Kertas isi", ["Art Paper 120 gr", "Art Paper 150 gr", "HVS 100 gr"]),
        G("Jilid", ["Lem panas (perfect binding)", "Jahit benang", "Spiral"]),
      ];
      return [ // buku A5/A4/saku: ukuran sudah dari nama produk
        G("Sampul", ["Softcover", "Hardcover"]),
        G("Kertas isi", ["HVS 70 gr", "HVS 80 gr", "Art Paper 120 gr"]),
        G("Cetak isi", ["Hitam putih", "Full color", "Campuran (tulis di catatan)"]),
        G("Jilid", ["Lem panas (perfect binding)", "Spiral", "Jahit / staples tengah"]),
      ];

    case "stationery":
      if (n.includes("stempel")) return [
        G("Jenis stempel", ["Otomatis (tinta di dalam)", "Kayu (pakai bantalan tinta)"]),
        G("Warna tinta", ["Hitam", "Biru", "Merah", "Ungu", "Lainnya (tulis di catatan)"]),
      ];
      if (n.includes("angpao")) return [
        G("Bahan kertas", ["Art Paper 150 gr", "Art Carton 260 gr"]),
        G("Finishing", ["Tanpa laminasi", "Laminasi doff", "Aksen foil (tanyakan via WhatsApp)"]),
      ];
      if (n.includes("amplop")) return [
        G("Ukuran amplop", ["DL (11 × 22 cm)", "C5 (16 × 23 cm)", "C4 / folio", "Custom (tulis di catatan)"]),
        G("Bahan kertas", ["HVS 100 gr", "Art Paper 120 gr"]),
        G("Cetak", ["1 sisi (depan)", "2 sisi"]),
      ];
      if (n.includes("kop surat")) return [
        G("Ukuran kertas", ["A4", "F4 / folio"]),
        G("Bahan kertas", ["HVS 80 gr", "HVS 100 gr", "Concord"]),
      ];
      if (n.includes("map folder")) return [
        G("Bahan map", ["Art Carton 310 gr", "Art Carton 350 gr"]),
        laminasi, G("Kantong dalam", ["Ada kantong + slot kartu nama", "Tanpa kantong"]),
      ];
      if (n.includes("nota")) return [
        G("Ukuran nota", ["A6 (1/4 folio)", "A5 (1/2 folio)", "A4 / folio"]),
        G("Rangkap NCR", ["2 ply (asli + 1 copy)", "3 ply (asli + 2 copy)", "4 ply"]),
        G("Nomor urut", ["Pakai nomor urut", "Tanpa nomor urut"]),
      ];
      if (n.includes("notebook")) return [
        G("Ukuran notebook", ["A5", "A6", "Custom (tulis di catatan)"]),
        G("Jilid", ["Spiral", "Lem panas", "Staples tengah"]),
        G("Sampul", ["Softcover", "Hardcover"]),
      ];
      if (n.includes("sertifikat")) return [
        G("Ukuran sertifikat", ["A4", "A5"]),
        G("Bahan kertas", ["Art Carton 260 gr", "Kertas jasmine / fancy", "Concord"]),
        sisi,
      ];
      return [ // formulir
        G("Ukuran formulir", ["A4 / folio", "A5 (1/2 folio)"]),
        G("Rangkap NCR", ["Tanpa rangkap (HVS)", "2 ply", "3 ply"]),
        G("Nomor urut", ["Pakai nomor urut", "Tanpa nomor urut"]),
      ];

    case "materi-promosi":
      if (n.includes("brosur")) return [
        G("Ukuran brosur", ["A6", "A5", "A4"]),
        G("Lipat", ["Tanpa lipat (flyer)", "Lipat 2", "Lipat 3"]),
        G("Bahan kertas", ["Art Paper 120 gr", "Art Paper 150 gr"]),
        sisi,
      ];
      if (n.includes("poster")) return [
        G("Ukuran poster", ["A3", "A2", "A1", "Custom (tulis di catatan)"]),
        G("Bahan kertas", ["Art Paper 150 gr", "Art Carton 260 gr"]),
        laminasi,
      ];
      if (n.includes("member embos")) return [
        G("Warna dasar kartu", ["Hitam", "Putih", "Warna lain (tulis di catatan)"]),
        G("Data di kartu", ["Nama + nomor member timbul", "Nomor member saja"]),
      ];
      if (n.includes("member")) return [
        G("Bahan kartu", ["PVC (seperti kartu ATM)", "Art Paper + laminasi"]),
        sisi,
      ];
      if (n.includes("kupon") || n.includes("voucher")) return [
        G("Bahan kertas", ["Art Paper 150 gr", "Art Carton 260 gr"]),
        G("Nomor urut", ["Pakai nomor urut", "Tanpa nomor urut"]),
        G("Perforasi (garis sobek)", ["Pakai perforasi", "Tanpa perforasi"]),
      ];
      if (n.includes("tent card")) return [
        G("Bahan kertas", ["Art Carton 260 gr", "Art Carton 310 gr"]),
        laminasi, sisi,
      ];
      return [ // wobbler
        G("Bentuk wobbler", ["Bulat", "Kotak / persegi panjang", "Custom mengikuti desain"]),
        G("Bahan", ["Art Carton 260 gr", "Stiker + alas"]),
        laminasi,
      ];

    case "packaging": {
      const groups = [
        G("Bahan kemasan", ["Duplex", "Kraft cokelat", "Art Carton (ivory)"]),
        G("Laminasi luar", ["Tanpa laminasi", "Laminasi glossy", "Laminasi doff"]),
      ];
      if (n.includes("donat")) groups.push(G("Jendela mika", ["Pakai jendela mika", "Tanpa jendela"]));
      return groups;
    }

    case "merchandise":
      if (n.includes("pin")) return [
        G("Diameter pin", ["44 mm", "58 mm", "75 mm"]),
        G("Finishing permukaan", ["Glossy", "Doff"]),
      ];
      if (n.includes("kipas")) return [
        G("Bahan kipas", ["Art Carton tebal", "PVC / plastik"]),
        sisi,
      ];
      if (n.includes("mug")) return [
        G("Warna mug", ["Putih", "Warna (tulis di catatan)"]),
        G("Area cetak", ["1 sisi", "2 sisi", "Full keliling"]),
      ];
      if (n.includes("tumbler")) return [
        G("Cara cetak logo", ["Print UV full color", "Grafir laser"]),
        G("Warna tumbler", ["Hitam", "Putih", "Silver stainless", "Lainnya (tulis di catatan)"]),
      ];
      return [ // jam dinding
        G("Diameter jam", ["30 cm", "40 cm", "Custom (tulis di catatan)"]),
        G("Warna bingkai", ["Hitam", "Putih", "Lainnya (tulis di catatan)"]),
      ];

    case "print":
      if (n.includes("ecosolvent") || n.includes("sublim")) return [
        G("Finishing", ["Mata ayam di pojok", "Lipat + jahit tepi", "Tanpa finishing"]),
      ];
      return [
        G("Jenis kertas", ["Art Paper 150 gr", "Art Paper 260 gr", "HVS 100 gr", "Kertas foto glossy"]),
        sisi,
      ];

    case "sekolah":
      if (n.includes("stiker")) return [cutting, laminasi];
      if (n.includes("buku tulis")) return [
        G("Ukuran buku", ["Buku tulis standar", "A5", "Custom (tulis di catatan)"]),
        G("Jumlah halaman", ["38 halaman", "58 halaman", "Lainnya (tulis di catatan)"]),
        G("Sampul", ["Sampul identitas sekolah", "Sampul nama anak", "Sampul custom penuh"]),
      ];
      return [ // map rapor / cover ijazah
        G("Bahan map", ["Art Carton 310 gr", "Art Carton 350 gr", "Bahan tebal berlapis (hardcover)"]),
        laminasi,
        G("Tulisan di sampul", ["Nama + logo sekolah", "Logo sekolah saja"]),
      ];

    case "hangtag":
      if (n.includes("sleeve")) return [
        G("Bahan sleeve", ["Art Paper 150 gr", "Art Carton 260 gr", "Kraft cokelat"]),
        laminasi,
      ];
      if (n.includes("door hanger")) return [
        G("Bahan kertas", ["Art Carton 260 gr", "Art Carton 310 gr"]),
        sisi, laminasi,
      ];
      return [
        G("Bahan hangtag", ["Art Carton 260 gr", "Art Carton 310 gr", "Kraft cokelat"]),
        G("Lubang & tali", ["Lubang + tali", "Lubang saja", "Tanpa lubang"]),
        laminasi, sisi,
      ];

    default:
      return [sisi, laminasi];
  }
}

// Produk yang harganya dihitung per luas: ada isian panjang × lebar (meter).
function needsArea(p) {
  return p.cat === "spanduk-bendera" ||
    (p.cat === "print" && /ecosolvent|sublim/i.test(p.name));
}
// Produk dengan isian ukuran bebas (teks).
function needsSizeText(p) {
  return ["stiker-label", "display", "packaging", "hangtag"].includes(p.cat) ||
    /stempel/i.test(p.name);
}
function unitLabel(p) {
  if (needsArea(p)) return "lembar";
  if (p.cat === "merchandise" || p.cat === "display" || p.cat === "packaging" ||
      p.cat === "kalender" || /stempel/i.test(p.name)) return "pcs";
  if (p.cat === "buku" || /buku tulis/i.test(p.name)) return "eksemplar";
  if (p.cat === "stiker-label" || p.cat === "print" || /poster|brosur/i.test(p.name)) return "lembar";
  return "";
}

const overlay = document.getElementById("detail-overlay");
const detailContent = document.getElementById("detail-content");
const detailPanel = document.getElementById("detail-panel");
let detailState = null; // {product, selections:{}, qty, design, link, note, length, width, sizeText}
let lastTrigger = null;

function isShopee(p) { return p.source === "shopee" && Array.isArray(p.variants) && p.variants.length > 0; }
function selectedVariant(p, s) {
  if (!isShopee(p)) return null;
  return p.variants[Math.min(Math.max(s.variantIndex || 0, 0), p.variants.length - 1)];
}
function defaultVariantIndex(p) {
  if (!isShopee(p)) return 0;
  let best = 0;
  p.variants.forEach((v, i) => {
    const cur = p.variants[best];
    const vOk = v.stock > 0, curOk = cur.stock > 0;
    if ((vOk && !curOk) || (vOk === curOk && v.price < cur.price)) best = i;
  });
  return best;
}
function minQtyFor(p, s) {
  const v = selectedVariant(p, s);
  return Math.max(1, Math.floor(v?.min || p.minOrder || 1));
}
function estimate(p, qty, area, variantPrice) {
  const base = variantPrice !== undefined && variantPrice !== null ? variantPrice : p.harga;
  if (!base && base !== 0) return null;
  if (!base) return null;
  const mult = needsArea(p) ? Math.max(area || 0, 1) : 1;
  return Math.round(base * mult) * qty; // sama dengan hitungan server
}
function fmtNum(x) {
  return Number(x).toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

function detailWA(p, s) {
  const lines = [
    `Halo Cetak Online PLG, saya mau pesan *${p.name}*.`,
    "",
    "Spesifikasi pilihan saya:",
  ];
  if (isShopee(p)) {
    const v = selectedVariant(p, s);
    lines.push(`- ${p.varGroup || "Varian"}: ${v.name} (${formatRupiah(v.price)})`);
  } else {
    specGroups(p).forEach((grp) => lines.push(`- ${grp.label}: ${s.selections[grp.label]}`));
  }
  if (needsArea(p)) {
    const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
    lines.push(`- Ukuran: ${fmtNum(s.length || 0)} × ${fmtNum(s.width || 0)} m (${fmtNum(area)} m²)`);
  } else if (needsSizeText(p) && s.sizeText.trim()) {
    lines.push(`- Ukuran: ${s.sizeText.trim()}`);
  }
  lines.push(`- Jumlah: ${s.qty}${unitLabel(p) ? " " + unitLabel(p) : ""}`);
  lines.push(`- Desain: ${s.design}`);
  if (s.design.startsWith("Kirim link") && s.link.trim()) lines.push(`- Link file: ${s.link.trim()}`);
  if (s.note.trim()) lines.push(`- Catatan: ${s.note.trim()}`);
  const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
  const est = estimate(p, s.qty, area, selectedVariant(p, s)?.price);
  lines.push("");
  if (est) lines.push(`Estimasi awal: ${formatRupiah(est)} (harga final mohon dikonfirmasi).`);
  else lines.push("Mohon info harga finalnya.");
  if (s.courier) lines.push(`Pengiriman: ${s.courier} (ongkir dikonfirmasi via WhatsApp).`);
  lines.push(`Pembayaran: scan QR ${PAYMENT.qrLabel} / transfer ${PAYMENT.bankName} (info pembayaran tampil saat checkout).`);
  lines.push("Terima kasih.");
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function detailGallery(p) {
  const imgs = p.images || [];
  if (imgs.length <= 1) return productVisual(p);
  const idx = Math.min(detailState?.photoIndex || 0, imgs.length - 1);
  return `<img class="product-img" id="detail-main-img" src="${esc(assetURL(imgs[idx]))}" alt="${esc(p.name)} — foto ${idx + 1} dari ${imgs.length}">
    <div class="detail-thumbs" role="group" aria-label="Galeri foto ${esc(p.name)}">
      ${imgs.map((src, i) => `<button type="button" class="detail-thumb" data-gallery-index="${i}" aria-pressed="${i === idx}" aria-label="Lihat foto ${i + 1} dari ${imgs.length}"><img src="${esc(assetURL(thumbURL(p, src)))}" alt="" loading="lazy"></button>`).join("")}
    </div>`;
}

function renderDetail() {
  const p = detailState.product;
  const s = detailState;
  const groups = isShopee(p) ? [] : specGroups(p);
  const variant = selectedVariant(p, s);
  const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
  const est = estimate(p, s.qty, area, variant?.price);
  const related = products.filter((x) => x.cat === p.cat && x.slug !== p.slug).slice(0, 4);
  const stockOut = isShopee(p) && p.stockTotal === 0;

  detailContent.innerHTML = `
  <nav class="detail-crumb" aria-label="Breadcrumb">
    <a href="/">Beranda</a> <span aria-hidden="true">›</span>
    <a href="/#katalog" data-close-detail>Katalog</a> <span aria-hidden="true">›</span>
    <button type="button" class="crumb-cat" data-crumb-cat="${p.cat}">${esc((catById[p.cat]||{name:p.cat}).name)}</button>
    <span aria-hidden="true">›</span> <span aria-current="page">${esc(p.name)}</span>
  </nav>
  <div class="detail-grid">
    <div class="detail-art">${detailGallery(p)}
      ${p.image ? "" : '<p class="detail-art-note">Ilustrasi produk Cetak Online PLG — contoh hasil cetak asli bisa diminta lewat WhatsApp.</p>'}
    </div>
    <div class="detail-main">
      <p class="product-cat">${esc((catById[p.cat]||{name:p.cat}).name)}</p>
      <${IS_PRODUCT_PAGE ? "h1" : "h2"} class="detail-title" id="detail-title">${esc(p.name)}</${IS_PRODUCT_PAGE ? "h1" : "h2"}>
      ${socialRatingRowHTML(p)}
      <p class="detail-price">${p.harga ? `Mulai dari<strong>${formatRupiah(p.harga)}${needsArea(p) ? " <small>/ m²</small>" : ""}</strong><small class="detail-price-note">harga mengikuti varian yang dipilih</small>` : "<strong>Tanya harga</strong>"}</p>
      ${stockOut ? '<p class="stock-out" role="status">Stok habis — tanyakan ketersediaan lewat WhatsApp.</p>' : ""}
      ${isShopee(p) ? `
      <div class="spec-group">
        <span class="field-label" id="variant-label">${esc(p.varGroup || "Varian")} (${p.variants.length} pilihan)</span>
        ${p.variants.length <= 8 ? `
        <div class="variant-chips" role="group" aria-labelledby="variant-label">
          ${p.variants.map((v, i) => `
          <button type="button" class="variant-chip" data-variant-index="${i}" ${v.stock <= 0 ? "disabled" : ""}
            aria-pressed="${i === s.variantIndex}" aria-label="Varian ${esc(v.name)}, ${formatRupiah(v.price)}${v.stock <= 0 ? ", stok habis" : ""}">
            <span>${esc(v.name)}</span><small>${formatRupiah(v.price)}${v.stock <= 0 ? " · stok habis" : ""}</small>
          </button>`).join("")}
        </div>` : `
        ${p.variants.length > 12 ? '<input type="search" id="d-variant-search" class="field-input variant-search" placeholder="Cari varian…" aria-label="Cari varian">' : ""}
        <select id="d-variant" class="field-input variant-select" size="${Math.min(8, Math.max(2, p.variants.length))}" aria-label="Pilih ${esc(p.varGroup || "varian")}">
          ${p.variants.map((v, i) => `<option value="${i}" ${i === s.variantIndex ? "selected" : ""} ${v.stock <= 0 ? "disabled" : ""}>${esc(v.name)} — ${formatRupiah(v.price)}${v.stock <= 0 ? " (stok habis)" : ""}</option>`).join("")}
        </select>`}
        <p class="field-note" id="variant-note">${variant ? `Harga varian terpilih: <strong>${formatRupiah(variant.price)}</strong>${minQtyFor(p, s) > 1 ? ` · minimal pembelian ${minQtyFor(p, s)}` : ""}` : ""}</p>
      </div>` : ""}

      ${groups.map((grp) => `
      <fieldset class="spec-group">
        <legend>${esc(grp.label)}</legend>
        <div class="spec-options">
          ${grp.options.map((opt) => `
          <button type="button" class="spec-opt" data-spec="${esc(grp.label)}" data-value="${esc(opt)}"
            aria-pressed="${s.selections[grp.label] === opt}">
            <span class="spec-check" aria-hidden="true">✓</span>${esc(opt)}
          </button>`).join("")}
        </div>
      </fieldset>`).join("")}

      ${needsArea(p) ? `
      <fieldset class="spec-group">
        <legend>Ukuran (meter)</legend>
        <div class="size-row">
          <label>Panjang <span class="size-input"><input type="number" id="d-length" min="0.1" step="0.1" inputmode="decimal" value="${esc(s.length)}"> m</span></label>
          <span class="size-x" aria-hidden="true">×</span>
          <label>Lebar <span class="size-input"><input type="number" id="d-width" min="0.1" step="0.1" inputmode="decimal" value="${esc(s.width)}"> m</span></label>
          <span class="size-area" id="d-area">= ${fmtNum(area)} m²</span>
        </div>
      </fieldset>` : ""}
      ${needsSizeText(p) ? `
      <div class="spec-group">
        <label class="field-label" for="d-size">Ukuran yang diinginkan</label>
        <input type="text" id="d-size" class="field-input" placeholder="Contoh: 5 × 5 cm, atau A3" value="${esc(s.sizeText)}">
      </div>` : ""}

      <div class="spec-group">
        <span class="field-label" id="qty-label">Jumlah${unitLabel(p) ? ` (${unitLabel(p)})` : ""}</span>
        <div class="qty-row">
          <div class="qty-stepper" role="group" aria-labelledby="qty-label">
            <button type="button" id="qty-minus" aria-label="Kurangi jumlah">−</button>
            <input type="number" id="d-qty" min="${minQtyFor(p, s)}" step="1" inputmode="numeric" value="${s.qty}" aria-label="Jumlah pesanan">
            <button type="button" id="qty-plus" aria-label="Tambah jumlah">+</button>
          </div>
          <p class="qty-note">${isShopee(p) && minQtyFor(p, s) > 1 ? `Minimal pembelian ${minQtyFor(p, s)} untuk varian ini.` : "Pesan jumlah besar biasanya lebih hemat per pcs — tanyakan harga partai lewat WhatsApp."}</p>
        </div>
      </div>

      <div class="detail-opts">
      <fieldset class="spec-group detail-opt-box">
        <legend>File desain</legend>
        <div class="design-options">
          ${["Sudah punya file (upload saat checkout / kirim via WhatsApp)", "Kirim link file", "Belum punya desain, minta dibantu"].map((opt) => `
          <label class="design-opt">
            <input type="radio" name="d-design" value="${esc(opt)}" ${s.design === opt ? "checked" : ""}>
            <span>${esc(opt)}</span>
          </label>`).join("")}
        </div>
        <div id="link-wrap" ${s.design.startsWith("Kirim link") ? "" : "hidden"}>
          <label class="field-label" for="d-link">Link file desain (Google Drive, dll.)</label>
          <input type="url" id="d-link" class="field-input" placeholder="https://…" value="${esc(s.link)}">
        </div>
        <p class="field-note">File desain bisa diupload saat checkout (maks 3 file, 10 MB per file), dikirim lewat WhatsApp, atau lewat link file di atas.</p>
      </fieldset>

      <fieldset class="spec-group detail-opt-box">
        <legend>Pengiriman (dari ${esc(SHIPPING.originCity)})</legend>
        <div class="design-options">
          ${[...activeCouriers().map((c) => c.name), "Belum tahu / tanya dulu"].map((opt) => `
          <label class="design-opt">
            <input type="radio" name="d-courier" value="${esc(opt)}" ${s.courier === opt ? "checked" : ""}>
            <span>${esc(opt)}</span>
          </label>`).join("")}
        </div>
        <p class="field-note">Ongkir otomatis dihitung saat checkout. Perkiraan tarif bisa dicek sendiri di bagian <a href="/#pengiriman" data-close-detail>Pengiriman</a>.</p>
      </fieldset>
      </div>

      <div class="spec-group">
        <label class="field-label" for="d-note">Keterangan / catatan</label>
        <textarea id="d-note" class="field-input" rows="3" placeholder="Tulis kebutuhan khusus: warna, tulisan, tenggat acara, dll.">${esc(s.note)}</textarea>
      </div>

      <div class="summary" aria-live="polite">
        <h3>Estimasi</h3>
        <dl>${summaryRowsHTML(p, s, area, est)}</dl>
        <p class="summary-note">Estimasi awal dari harga mulai; harga final menyesuaikan spesifikasi dan dikonfirmasi lewat WhatsApp sebelum cetak. Waktu pengerjaan juga dikonfirmasi lewat WhatsApp.</p>
      </div>

      <div class="detail-actions">
        <button type="button" class="btn btn-cart-detail btn-big detail-order" id="d-add-cart" ${stockOut ? "disabled" : ""}>${stockOut ? "Stok Habis" : "🛒 + Keranjang"}</button>
        <a class="btn btn-wa btn-big detail-order" id="d-order" href="${detailWA(p, s)}" target="_blank" rel="noopener">${WA_ICON} Pesan via WhatsApp</a>
      </div>
    </div>
  </div>

  <section class="detail-tabs" aria-label="Deskripsi, informasi tambahan, dan ulasan produk">
    <div class="detail-tabhead" role="tablist" aria-label="Informasi produk">
      <button type="button" role="tab" id="tab-desc" aria-controls="panel-desc" aria-selected="true" data-detail-tab="desc">Deskripsi</button>
      <button type="button" role="tab" id="tab-info" aria-controls="panel-info" aria-selected="false" tabindex="-1" data-detail-tab="info">Informasi Tambahan</button>
      <button type="button" role="tab" id="tab-reviews" aria-controls="panel-reviews" aria-selected="false" tabindex="-1" data-detail-tab="reviews">Ulasan${socialOf(p)?.reviewCount ? ` (${fmtSold(socialOf(p).reviewCount)})` : ""}</button>
    </div>
    <div class="detail-tabbody" role="tabpanel" id="panel-desc" aria-labelledby="tab-desc" data-detail-panel="desc">
      <div class="detail-desc-full">${detailDescHTML(p)}</div>
    </div>
    <div class="detail-tabbody" role="tabpanel" id="panel-info" aria-labelledby="tab-info" data-detail-panel="info" hidden>
      ${detailInfoHTML(p, s)}
      <div class="detail-file-guide">
        <h3>Ketentuan file siap cetak</h3>
        <ul>
          <li>Format yang disarankan: <strong>PDF, JPG, PNG</strong>, atau file desain <strong>CDR</strong> — file lain kirim saja dulu, nanti kami cek.</li>
          <li>Resolusi tinggi, idealnya <strong>300 dpi</strong> untuk cetak kertas, agar hasil tidak pecah.</li>
          <li>Gunakan mode warna <strong>CMYK</strong> untuk hasil yang mendekati warna cetak; warna layar (RGB) bisa sedikit berbeda saat dicetak.</li>
          <li>Beri <strong>margin aman 2–3 mm</strong> dari tepi potong untuk tulisan dan logo penting.</li>
          <li>Periksa ejaan nama, nomor HP, dan tanggal — yang dicetak adalah desain yang sudah kamu setujui.</li>
        </ul>
      </div>
    </div>
    <div class="detail-tabbody" role="tabpanel" id="panel-reviews" aria-labelledby="tab-reviews" data-detail-panel="reviews" hidden>
      ${detailReviewsHTML(p)}
    </div>
  </section>

  ${related.length ? `
  <div class="detail-related">
    <h3>Produk Terkait</h3>
    <ul class="related-grid">
      ${related.map((r) => `
      <li>
        <a href="/produk/${r.slug}" data-open="${r.slug}" aria-label="Lihat detail ${esc(r.name)}">
          <span class="related-art">${productVisual(r)}</span>
          <span class="related-name">${esc(r.name)}</span>
          ${socialCardHTML(r)}
          <span class="related-price">${r.harga ? "Mulai dari " + formatRupiah(r.harga) : "Tanya harga"}</span>
        </a>
      </li>`).join("")}
    </ul>
  </div>` : ""}`;

  bindDetailEvents();
}

function summaryRowsHTML(p, s, area, est) {
  const v = selectedVariant(p, s);
  return `
    ${v ? `<div><dt>${esc(p.varGroup || "Varian")}</dt><dd>${esc(v.name)}</dd></div>
    <div><dt>Harga varian</dt><dd>${formatRupiah(v.price)}</dd></div>`
    : `<div><dt>Harga mulai dari</dt><dd>${p.harga ? formatRupiah(p.harga) + (needsArea(p) ? " / m²" : "") : "Tanya harga"}</dd></div>`}
    ${needsArea(p) ? `<div><dt>Luas</dt><dd>${fmtNum(Math.max(area, 1))} m²${area < 1 ? " (minimum hitung 1 m²)" : ""}</dd></div>` : ""}
    <div><dt>Jumlah</dt><dd>${s.qty}${unitLabel(p) ? " " + unitLabel(p) : ""}</dd></div>
    <div><dt>Pengiriman</dt><dd>${esc(s.courier || "Belum tahu / tanya dulu")}</dd></div>
    <div class="summary-total"><dt>Estimasi awal</dt><dd>${est ? formatRupiah(est) : "Dihitung via WhatsApp"}</dd></div>`;
}
function refreshSummary() {
  const p = detailState.product, s = detailState;
  const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
  const est = estimate(p, s.qty, area, selectedVariant(p, s)?.price);
  const areaEl = document.getElementById("d-area");
  if (areaEl) areaEl.textContent = `= ${fmtNum(area)} m²`;
  const summary = detailContent.querySelector(".summary dl");
  if (summary) summary.innerHTML = summaryRowsHTML(p, s, area, est);
  const order = document.getElementById("d-order");
  if (order) order.href = detailWA(p, s);
}

function bindDetailEvents() {
  const s = detailState;
  detailContent.querySelectorAll("[data-spec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      s.selections[btn.dataset.spec] = btn.dataset.value;
      detailContent.querySelectorAll(`[data-spec="${CSS.escape(btn.dataset.spec)}"]`).forEach((b) =>
        b.setAttribute("aria-pressed", String(b === btn)));
      refreshSummary();
    });
  });
  const applyVariant = (index) => {
    s.variantIndex = index;
    const min = minQtyFor(s.product, s);
    if (s.qty < min) { s.qty = min; const qi = document.getElementById("d-qty"); if (qi) { qi.value = min; qi.min = min; } }
    const note = document.getElementById("variant-note");
    const v = selectedVariant(s.product, s);
    if (note && v) note.innerHTML = `Harga varian terpilih: <strong>${formatRupiah(v.price)}</strong>${min > 1 ? ` · minimal pembelian ${min}` : ""}`;
    detailContent.querySelectorAll("[data-variant-index]").forEach((b) =>
      b.setAttribute("aria-pressed", String(Number(b.dataset.variantIndex) === index)));
    refreshSummary();
  };
  detailContent.querySelectorAll("[data-variant-index]").forEach((btn) => {
    btn.addEventListener("click", () => applyVariant(Number(btn.dataset.variantIndex)));
  });
  const tabButtons = [...detailContent.querySelectorAll("[data-detail-tab]")];
  const activateTab = (btn, focus = false) => {
    tabButtons.forEach((b) => {
      const on = b === btn;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      const panel = detailContent.querySelector(`[data-detail-panel="${b.dataset.detailTab}"]`);
      if (panel) panel.hidden = !on;
    });
    if (focus) btn.focus();
  };
  tabButtons.forEach((btn, i) => {
    btn.addEventListener("click", () => activateTab(btn));
    btn.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const next = tabButtons[(i + (e.key === "ArrowRight" ? 1 : -1) + tabButtons.length) % tabButtons.length];
      activateTab(next, true);
    });
  });
  const variantSelect = document.getElementById("d-variant");
  if (variantSelect) {
    variantSelect.addEventListener("change", () => applyVariant(Number(variantSelect.value)));
    const vSearch = document.getElementById("d-variant-search");
    if (vSearch) vSearch.addEventListener("input", () => {
      const q = normalize(vSearch.value.trim());
      [...variantSelect.options].forEach((opt) => {
        opt.hidden = Boolean(q) && !normalize(opt.textContent).includes(q);
      });
    });
  }
  const qtyInput = document.getElementById("d-qty");
  const setQty = (v) => {
    s.qty = Math.max(minQtyFor(s.product, s), Math.floor(Number(v) || minQtyFor(s.product, s)));
    qtyInput.value = s.qty;
    refreshSummary();
  };
  document.getElementById("qty-minus").addEventListener("click", () => setQty(s.qty - 1));
  document.getElementById("qty-plus").addEventListener("click", () => setQty(s.qty + 1));
  qtyInput.addEventListener("input", () => { s.qty = Math.max(minQtyFor(s.product, s), Math.floor(Number(qtyInput.value) || minQtyFor(s.product, s))); refreshSummary(); });
  qtyInput.addEventListener("change", () => setQty(qtyInput.value));

  const len = document.getElementById("d-length"), wid = document.getElementById("d-width");
  if (len) len.addEventListener("input", () => { s.length = len.value; refreshSummary(); });
  if (wid) wid.addEventListener("input", () => { s.width = wid.value; refreshSummary(); });
  const size = document.getElementById("d-size");
  if (size) size.addEventListener("input", () => { s.sizeText = size.value; refreshSummary(); });

  detailContent.querySelectorAll('input[name="d-design"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      s.design = radio.value;
      document.getElementById("link-wrap").hidden = !s.design.startsWith("Kirim link");
      refreshSummary();
    });
  });
  detailContent.querySelectorAll('input[name="d-courier"]').forEach((radio) => {
    radio.addEventListener("change", () => { s.courier = radio.value; refreshSummary(); });
  });
  const link = document.getElementById("d-link");
  if (link) link.addEventListener("input", () => { s.link = link.value; refreshSummary(); });
  const note = document.getElementById("d-note");
  note.addEventListener("input", () => { s.note = note.value; refreshSummary(); });

  detailContent.querySelectorAll("[data-gallery-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.galleryIndex);
      s.photoIndex = i;
      const main = document.getElementById("detail-main-img");
      if (main) { main.src = assetURL(s.product.images[i]); main.alt = `${s.product.name} — foto ${i + 1} dari ${s.product.images.length}`; }
      detailContent.querySelectorAll("[data-gallery-index]").forEach((b) =>
        b.setAttribute("aria-pressed", String(Number(b.dataset.galleryIndex) === i)));
    });
  });

  const crumbCat = detailContent.querySelector("[data-crumb-cat]");
  if (crumbCat) crumbCat.addEventListener("click", () => {
    if (IS_PRODUCT_PAGE) {
      location.href = `/?cat=${encodeURIComponent(crumbCat.dataset.crumbCat)}#katalog`;
      return;
    }
    closeDetail();
    setCategory(crumbCat.dataset.crumbCat, true);
  });
}

function openDetail(slug, trigger) {
  const p = products.find((x) => x.slug === slug);
  if (!p) {
    if (!shopeeLoaded) loadShopeeCatalog();
    return false;
  }
  if (trigger) lastTrigger = trigger;
  const selections = {};
  if (!isShopee(p)) specGroups(p).forEach((grp) => { selections[grp.label] = grp.options[0]; });
  detailState = {
    product: p, selections, variantIndex: defaultVariantIndex(p),
    qty: isShopee(p) ? Math.max(1, Math.floor(p.variants[defaultVariantIndex(p)]?.min || p.minOrder || 1)) : 1,
    design: "Sudah punya file (upload saat checkout / kirim via WhatsApp)",
    link: "", note: "", length: "3", width: "1", sizeText: "", photoIndex: 0,
    courier: activeCouriers()[0]?.name || "Belum tahu / tanya dulu",
  };
  renderDetail();
  overlay.hidden = false;
  if (IS_PRODUCT_PAGE) {
    // Halaman penuh: panel detail dipindah di atas footer, tanpa pop-up.
    const main = document.querySelector("main");
    if (main && overlay.previousElementSibling !== main) main.after(overlay);
    document.title = `${p.name} — Cetak Online Palembang`;
  } else {
    document.body.classList.add("detail-open");
    detailContent.scrollTop = 0;
    document.getElementById("detail-close").focus();
  }
  return true;
}
// Di halaman produk: buka detail sekali produknya dikenal; bila
// produk ternyata tersembunyi setelah data terbaru masuk, tampilkan
// pesan tidak ditemukan (server juga menjawab 404 untuk itu).
function ensureProductPage() {
  if (!IS_PRODUCT_PAGE || !PRODUCT_PAGE_SLUG) return;
  if (detailState && detailState.product.slug === PRODUCT_PAGE_SLUG) {
    if (!products.some((x) => x.slug === PRODUCT_PAGE_SLUG) && shopeeLoaded) {
      detailState = null;
      detailContent.innerHTML = `<div class="product-notfound">
        <h1 class="detail-title">Produk tidak ditemukan</h1>
        <p>Produk ini mungkin sudah tidak ditampilkan atau alamatnya keliru.</p>
        <p><a class="btn btn-navy btn-big" href="/#katalog">Lihat katalog produk</a></p></div>`;
    }
    return;
  }
  openDetail(PRODUCT_PAGE_SLUG);
}
function closeDetail(updateHash = true) {
  if (IS_PRODUCT_PAGE) return; // halaman penuh: tidak ada pop-up ditutup
  if (overlay.hidden) return;
  overlay.hidden = true;
  document.body.classList.remove("detail-open");
  detailState = null;
  if (updateHash && location.hash.startsWith("#produk/")) {
    history.pushState(null, "", location.pathname + location.search);
  }
  if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
  lastTrigger = null;
}

document.addEventListener("click", (e) => {
  const opener = e.target.closest("[data-open]");
  if (opener) {
    // Detail produk adalah halaman tersendiri /produk/<slug>:
    // simpan keadaan katalog agar tombol kembali memulihkannya,
    // lalu biarkan tautan bernavigasi wajar.
    try {
      sessionStorage.setItem("cop-catalog-state", JSON.stringify({
        cat: state.cat, query: state.query, shown: state.shown,
        scrollY: window.scrollY,
      }));
    } catch (err) { /* abaikan */ }
    if (!opener.getAttribute("href")?.startsWith("/produk/")) {
      e.preventDefault();
      location.href = `/produk/${opener.dataset.open}`;
    }
    return;
  }
  if (e.target.closest("[data-close-detail]") && !IS_PRODUCT_PAGE) {
    e.preventDefault();
    closeDetail();
  }
});
document.getElementById("detail-close").addEventListener("click", () => closeDetail());
document.addEventListener("keydown", (e) => {
  if (overlay.hidden) return;
  if (e.key === "Escape") { closeDetail(); return; }
  if (e.key === "Tab") { // jaga fokus tetap di dalam panel
    const focusables = detailPanel.querySelectorAll(
      'a[href], button:not([disabled]), input, textarea, select, [tabindex]:not([tabindex="-1"])');
    const list = [...focusables].filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

// ---------- efek tahap 1-2: animasi masuk, carousel Produk Pilihan,
// promo countdown, navigasi bawah HP ----------
function initSectionReveals() {
  if (!revealObserver) return;
  document.querySelectorAll("main .section-head, .trust-strip li, .step-list li, .ship-card, .faq-list details").forEach((el) => {
    el.classList.add("reveal");
    revealObserver.observe(el);
  });
}

// Produk Pilihan: satu wakil tiap kategori tampil (stok ada, foto ada),
// diutamakan yang datanya sosial aslinya terisi bila nanti ada.
let featuredTimer = null;
function featuredProducts() {
  const byCat = new Map();
  const ranked = [...products].sort((a, b) => {
    const sa = socialOf(a) ? 1 : 0, sb = socialOf(b) ? 1 : 0;
    return sb - sa;
  });
  for (const p of ranked) {
    if (!p.image || p.stockTotal === 0) continue;
    if (!byCat.has(p.cat)) byCat.set(p.cat, p);
  }
  return [...byCat.values()].slice(0, 9);
}
function renderFeatured() {
  const section = document.getElementById("produk-pilihan");
  const track = document.getElementById("featured-track");
  if (!section || !track || IS_PRODUCT_PAGE) return;
  const list = featuredProducts();
  if (list.length < 3) { section.hidden = true; return; }
  section.hidden = false;
  track.innerHTML = list.map(cardHTML).join("");
  observeReveals(track);
  buildFeaturedDots();
}
function featuredPageCount() {
  const vp = document.getElementById("featured-viewport");
  if (!vp || !vp.clientWidth) return 1;
  return Math.max(1, Math.ceil(vp.scrollWidth / vp.clientWidth));
}
function buildFeaturedDots() {
  const dots = document.getElementById("featured-dots");
  const vp = document.getElementById("featured-viewport");
  if (!dots || !vp) return;
  const pages = featuredPageCount();
  dots.innerHTML = Array.from({ length: pages }, (_, i) =>
    `<button type="button" role="tab" data-featured-page="${i}" aria-selected="${i === 0}" aria-label="Halaman produk pilihan ${i + 1}"></button>`).join("");
}
function featuredGoTo(page) {
  const vp = document.getElementById("featured-viewport");
  if (!vp) return;
  const pages = featuredPageCount();
  const target = ((page % pages) + pages) % pages;
  vp.scrollTo({ left: target * vp.clientWidth, behavior: prefersReducedMotion ? "auto" : "smooth" });
}
function featuredCurrentPage() {
  const vp = document.getElementById("featured-viewport");
  if (!vp || !vp.clientWidth) return 0;
  return Math.min(featuredPageCount() - 1, Math.round(vp.scrollLeft / vp.clientWidth));
}
function syncFeaturedDots() {
  const cur = featuredCurrentPage();
  document.querySelectorAll("#featured-dots button").forEach((b, i) =>
    b.setAttribute("aria-selected", String(i === cur)));
}
function restartFeaturedAutoplay() {
  clearInterval(featuredTimer);
  if (prefersReducedMotion || IS_PRODUCT_PAGE) return;
  featuredTimer = setInterval(() => {
    const section = document.getElementById("produk-pilihan");
    if (!section || section.hidden || document.hidden) return;
    const rect = section.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    featuredGoTo(featuredCurrentPage() + 1);
  }, 4500);
}
function initFeaturedCarousel() {
  const vp = document.getElementById("featured-viewport");
  if (!vp) return;
  document.getElementById("featured-prev")?.addEventListener("click", () => { featuredGoTo(featuredCurrentPage() - 1); restartFeaturedAutoplay(); });
  document.getElementById("featured-next")?.addEventListener("click", () => { featuredGoTo(featuredCurrentPage() + 1); restartFeaturedAutoplay(); });
  document.getElementById("featured-dots")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-featured-page]");
    if (btn) { featuredGoTo(Number(btn.dataset.featuredPage)); restartFeaturedAutoplay(); }
  });
  let scrollTick = false;
  vp.addEventListener("scroll", () => {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(() => { syncFeaturedDots(); scrollTick = false; });
  }, { passive: true });
  vp.addEventListener("pointerdown", restartFeaturedAutoplay, { passive: true });
  window.addEventListener("resize", buildFeaturedDots);
  restartFeaturedAutoplay();
}

// Promo musiman: hanya tampil bila Erik menyalakannya di admin dan
// waktunya sedang berjalan; sesudah berakhir hilang sendiri.
let promoCountdownTimer = null;
function renderPromo(promo) {
  const banner = document.getElementById("promo-banner");
  if (!banner) return;
  clearInterval(promoCountdownTimer);
  const now = Date.now();
  const starts = Date.parse(promo?.startsAt || "");
  const ends = Date.parse(promo?.endsAt || "");
  if (!promo || promo.enabled !== true || !promo.title ||
      !Number.isFinite(ends) || ends <= now ||
      (Number.isFinite(starts) && starts > now)) {
    banner.hidden = true;
    banner.innerHTML = "";
    return;
  }
  const link = typeof promo.linkUrl === "string" && (/^https?:\/\//.test(promo.linkUrl) || promo.linkUrl.startsWith("/"))
    ? promo.linkUrl : "#katalog";
  banner.innerHTML = `<div class="wrap promo-inner">
    <div class="promo-copy">
      <p class="promo-kicker">Promo toko</p>
      <h2>${esc(promo.title)}</h2>
      ${promo.text ? `<p>${esc(promo.text)}</p>` : ""}
    </div>
    <div class="promo-side">
      <div class="countdown" role="timer" aria-label="Sisa waktu promo">
        <div><strong data-cd="d">0</strong><span>Hari</span></div>
        <div><strong data-cd="h">0</strong><span>Jam</span></div>
        <div><strong data-cd="m">0</strong><span>Menit</span></div>
        <div><strong data-cd="s">0</strong><span>Detik</span></div>
      </div>
      <a class="btn btn-light" href="${esc(link)}">${esc(promo.linkLabel || "Lihat katalog")}</a>
    </div>
  </div>`;
  banner.hidden = false;
  const tick = () => {
    let diff = ends - Date.now();
    if (diff <= 0) { renderPromo(null); return; }
    const d = Math.floor(diff / 86400000); diff -= d * 86400000;
    const h = Math.floor(diff / 3600000); diff -= h * 3600000;
    const m = Math.floor(diff / 60000); diff -= m * 60000;
    const sec = Math.floor(diff / 1000);
    const set = (k, v) => { const el = banner.querySelector(`[data-cd="${k}"]`); if (el) el.textContent = String(v).padStart(2, "0"); };
    set("d", d); set("h", h); set("m", m); set("s", sec);
  };
  tick();
  promoCountdownTimer = setInterval(tick, 1000);
}
async function loadPromo() {
  if (isDraftPreview || typeof fetch !== "function") return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch("/api/promo", { signal: ctrl.signal, headers: { Accept: "application/json" } });
    clearTimeout(timer);
    if (!res.ok) return;
    const data = await res.json();
    renderPromo(data?.promo || null);
  } catch (e) { /* tanpa promo: banner tetap sembunyi */ }
}

// Navigasi bawah HP: keranjang membuka drawer yang sama, lencana
// mengikuti lencana keranjang header.
function initBottomNav() {
  const cartBtn = document.querySelector('[data-bottom-nav="keranjang"]');
  cartBtn?.addEventListener("click", () => document.getElementById("cart-btn")?.click());
  const badge = document.getElementById("cart-badge");
  const bottomBadge = document.getElementById("bottom-cart-badge");
  const syncBadge = () => {
    if (!badge || !bottomBadge) return;
    bottomBadge.hidden = badge.hidden;
    bottomBadge.textContent = badge.textContent;
  };
  if (badge && "MutationObserver" in window) {
    new MutationObserver(syncBadge).observe(badge, { attributes: true, childList: true, characterData: true, subtree: true });
  }
  syncBadge();
  const here = IS_PRODUCT_PAGE ? "katalog"
    : location.hash === "#katalog" ? "katalog"
    : location.hash === "#lacak-pesanan" ? "lacak" : "beranda";
  document.querySelectorAll("[data-bottom-nav]").forEach((el) => {
    if (el.dataset.bottomNav === here) el.setAttribute("aria-current", "page");
  });
}
initSectionReveals();
initFeaturedCarousel();
initBottomNav();
loadPromo();
renderFeatured();

// Tautan lama #produk/<slug> dialihkan ke halaman produk barunya.
function redirectLegacyProductHash() {
  const m = location.hash.match(/^#produk\/([a-z0-9-]+)$/);
  if (m && !IS_PRODUCT_PAGE) { location.replace(`/produk/${m[1]}`); return true; }
  return false;
}
window.addEventListener("hashchange", () => { redirectLegacyProductHash(); });
if (!redirectLegacyProductHash()) ensureProductPage();
