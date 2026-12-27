// Bangun shopee-data.js dari ekspor Seller Centre yang sudah digabung
// (../shopee-import/produk-shopee.json). Produk Shopee adalah katalog
// TERPISAH dari 80 produk lama: file ini tidak menyentuh products-data.js
// dan tidak masuk blob katalog admin (KV), jadi menerbitkan katalog dari
// admin tidak menghapus produk Shopee dari website.
// Jalankan: node scripts/build-shopee-data.mjs
// Setelah itu sinkronkan harga server: node scripts/sync-server-prices.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = JSON.parse(readFileSync(join(root, "..", "shopee-import", "produk-shopee.json"), "utf8"));

const CATEGORIES = [
  { id: "shopee-stiker-label", name: "Stiker & Label Custom", art: "stickerRound", palette: 0 },
  { id: "shopee-yasin", name: "Buku Yasin & Tahlil", art: "book", palette: 4 },
  { id: "shopee-tas-souvenir", name: "Tas, Pouch & Souvenir", art: "box", palette: 2 },
  { id: "shopee-undangan", name: "Undangan & Buku Tamu", art: "invite", palette: 1 },
  { id: "shopee-kartu-ucapan", name: "Kartu Ucapan & Thank You", art: "card", palette: 3 },
  { id: "shopee-hangtag", name: "Hangtag & Kartu Nama", art: "hangtag", palette: 1 },
  { id: "shopee-stationery", name: "Amplop & Stationery", art: "envelope", palette: 0 },
  { id: "shopee-banner-dekorasi", name: "Banner, Backdrop & Dekorasi", art: "banner", palette: 3 },
  { id: "shopee-jasa-lainnya", name: "Jasa & Lainnya", art: "doc", palette: 2 },
];

function categoryFor(p) {
  const n = p.name.toLowerCase();
  if (/yasin|tahlil|tasbih|tile yasin|tambah foto di depan|tambahan siku/.test(n)) return "shopee-yasin";
  if (/label (undangan|undanga)|label nama/.test(n)) return "shopee-stiker-label";
  if (/undangan|buku tamu/.test(n)) return "shopee-undangan";
  if (/stiker|sticker|label|paper belt|paper sleeve/.test(n)) return "shopee-stiker-label";
  if (/hang ?tag|kartu nama|id card|name ?tag|tali loop|loop pin|lock string/.test(n)) return "shopee-hangtag";
  if (/kartu ucapan|thank|thanks|tag idul|tag souvenir|kartu tasyakuran/.test(n)) return "shopee-kartu-ucapan";
  if (/\btas\b|goodiebag|goodie bag|pouch|plastik ultah|plastik hampers|ransel|blacu|spunbon/.test(n)) return "shopee-tas-souvenir";
  if (/banner|backdrop|spanduk|bendera|styrofoam|selempang|topi|kipas/.test(n)) return "shopee-banner-dekorasi";
  if (/amplop|\bmap\b|stopmap|nota|kwitansi|lakban|tali|lem tembak|tisu|cd-rw|pas foto|kalender|brosur|pin custom|art carton|kartu iuran|plastik mika/.test(n)) return "shopee-stationery";
  return "shopee-jasa-lainnya";
}

const slugify = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90).replace(/-+$/, "");
const int = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : null;
};

const usedSlugs = new Set();
const products = src.map((p) => {
  let slug = slugify(p.name) || `produk-shopee-${p.id}`;
  if (usedSlugs.has(slug)) {
    let i = 2;
    while (usedSlugs.has(`${slug}-${i}`)) i++;
    slug = `${slug}-${i}`;
  }
  usedSlugs.add(slug);
  const variants = (p.variants || []).map((v) => ({
    name: String(v.name || "Standar"),
    price: int(v.price),
    stock: int(v.stock) ?? 0,
    min: int(v.min),
    weightGram: Math.max(1, int(v.weight) ?? 100),
  }));
  const descFull = String(p.desc || "").trim();
  const descShort = descFull.replace(/\s+/g, " ").slice(0, 150);
  return {
    slug,
    name: p.name,
    cat: categoryFor(p),
    desc: descShort,
    descFull,
    price: int(p.price_min),
    images: (p.photos || []).filter((u) => /^https:\/\//.test(u)),
    weightGram: variants.length ? Math.min(...variants.map((v) => v.weightGram)) : 100,
    source: "shopee",
    shopeeId: String(p.id),
    varGroup: p.var_group || "Varian",
    minOrder: int(p.min_order),
    stockTotal: int(p.stock_total) ?? 0,
    variants,
  };
});

const counts = {};
for (const p of products) counts[p.cat] = (counts[p.cat] || 0) + 1;
const out = `// DIHASILKAN OTOMATIS oleh scripts/build-shopee-data.mjs dari ekspor
// Shopee Seller Centre Erik (harga & foto apa adanya, foto hotlink CDN
// Shopee). Katalog terpisah dari products-data.js/admin: menerbitkan
// katalog admin TIDAK menghapus produk ini. JANGAN edit manual.
window.SHOPEE_CATALOG = ${JSON.stringify({ categories: CATEGORIES, products })};
`;
writeFileSync(join(root, "shopee-data.js"), out);
console.log(`shopee-data.js: ${products.length} produk, ${products.reduce((a, p) => a + p.variants.length, 0)} varian, ${out.length} byte`);
console.log(counts);
