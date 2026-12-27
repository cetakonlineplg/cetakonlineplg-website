// Sinkronkan salinan harga server dari products-data.js.
// Jalankan setelah mengubah harga/nama/kategori/berat/aktif di
// products-data.js:  node scripts/sync-server-prices.mjs
// Tambahkan --check untuk hanya memeriksa (exit 1 bila drift), tanpa menulis.
// Catatan: bila katalog KV sudah terbit dari admin, server memakai KV dan
// file hasil generate ini hanya cadangan saat KV kosong.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "products-data.js"), "utf8");
const jsonText = src.replace(/^\s*window\.CATALOG_DATA\s*=\s*/, "").replace(/;\s*$/, "");
const catalog = JSON.parse(jsonText);
const products = {};
for (const p of catalog.products) {
  products[p.slug] = {
    name: p.name,
    cat: p.cat,
    price: p.price === undefined ? null : p.price,
    weightGram: p.weightGram === undefined ? null : p.weightGram,
    active: p.active !== false,
    image: (Array.isArray(p.images) && p.images[0]) || p.image || "",
  };
}
// Katalog Shopee terpisah (shopee-data.js): harga per varian ikut masuk
// agar server memvalidasi item Shopee walau katalog admin (KV) terbit.
try {
  const shopeeSrc = readFileSync(join(root, "shopee-data.js"), "utf8");
  const shopee = JSON.parse(shopeeSrc.replace(/^[^=]*=\s*/, "").replace(/;\s*$/, ""));
  for (const p of shopee.products) {
    products[p.slug] = {
      name: p.name, cat: p.cat, price: p.price, weightGram: p.weightGram,
      active: true, image: (p.images && p.images[0]) || "",
      source: "shopee", varGroup: p.varGroup, minOrder: p.minOrder,
      stockTotal: p.stockTotal,
      variants: (p.variants || []).map((v) => ({
        name: v.name, price: v.price, stock: v.stock, min: v.min,
        weightGram: v.weightGram,
      })),
    };
  }
} catch (e) {
  console.error("shopee-data.js tidak terbaca:", e.message);
  process.exit(1);
}
const out = `// DIHASILKAN OTOMATIS dari products-data.js + shopee-data.js oleh scripts/sync-server-prices.mjs.
// JANGAN edit manual. Setelah mengubah products-data.js jalankan:
//   node scripts/sync-server-prices.mjs
// Dipakai server hanya bila katalog KV kosong; katalog terbit admin (KV)
// selalu menang. Berisi harga sah agar server tidak percaya harga browser.
export const FALLBACK_PRICE_CATALOG = ${JSON.stringify(products)};
`;
const target = join(root, "functions/_lib/catalog-prices.js");
if (process.argv.includes("--check")) {
  let current = "";
  try { current = readFileSync(target, "utf8"); } catch { /* belum ada */ }
  if (current !== out) {
    console.error("catalog-prices.js tidak sinkron dengan products-data.js/shopee-data.js. Jalankan: node scripts/sync-server-prices.mjs");
    process.exit(1);
  }
  console.log(`Sinkron: ${Object.keys(products).length} produk.`);
} else {
  writeFileSync(target, out);
  console.log(`Menulis ${target} (${Object.keys(products).length} produk).`);
}
