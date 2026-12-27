// Menghasilkan functions/_lib/product-pages.js (data ringkas per produk
// untuk render server halaman /produk/<slug> + sitemap) dan sitemap.xml
// statis dari products-data.js + shopee-data.js.
// Jalankan setelah katalog berubah: node scripts/build-product-pages.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
function loadWindowData(file, key) {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(join(root, file), "utf8"), sandbox);
  return sandbox.window[key];
}
const oldCatalog = loadWindowData("products-data.js", "CATALOG_DATA");
const shopeeCatalog = loadWindowData("shopee-data.js", "SHOPEE_CATALOG");
const hiddenDefaults = new Set(loadWindowData("visibility-defaults.js", "DEFAULT_HIDDEN_SLUGS") || []);

const categories = {};
for (const c of [...(oldCatalog.categories || []), ...(shopeeCatalog.categories || [])]) {
  categories[c.id] = c.name;
}
const products = {};
function addProduct(p, source) {
  if (!p.slug || products[p.slug]) return;
  const images = (Array.isArray(p.images) ? p.images : [p.image])
    .filter((x) => typeof x === "string" && x.trim()).slice(0, 10);
  products[p.slug] = {
    slug: p.slug,
    name: p.name || "",
    cat: p.cat || "",
    desc: String(p.desc || "").replace(/\s+/g, " ").slice(0, 300),
    descFull: String(p.descFull || p.desc || "").slice(0, 4000),
    price: p.price === null || p.price === undefined ? null : Number(p.price),
    image: images[0] || "",
    stockTotal: p.stockTotal === null || p.stockTotal === undefined ? null : Number(p.stockTotal),
    source,
    active: p.active !== false,
  };
}
for (const p of oldCatalog.products || []) addProduct(p, p.source || "lama");
for (const p of shopeeCatalog.products || []) addProduct(p, "shopee");

const lib = `// DIHASILKAN OTOMATIS oleh scripts/build-product-pages.mjs dari
// products-data.js + shopee-data.js. JANGAN edit manual; jalankan
// node scripts/build-product-pages.mjs setelah katalog berubah.
// Dipakai functions/produk/[slug].js + functions/sitemap.xml.js untuk
// render server halaman produk dan sitemap. Editan admin (override
// Shopee, katalog KV, visibilitas, data sosial) dibaca dari KV saat
// permintaan dan menang atas data ini.
export const PRODUCT_CATEGORIES = ${JSON.stringify(categories)};
export const PRODUCT_PAGES = ${JSON.stringify(products)};
`;
writeFileSync(join(root, "functions/_lib/product-pages.js"), lib);

// Sitemap statis cadangan (fungsi /sitemap.xml dinamis menimpanya dan
// menghormati visibilitas admin): beranda + produk tampil bawaan.
const today = new Date().toISOString().slice(0, 10);
const visible = Object.values(products)
  .filter((p) => p.active && !hiddenDefaults.has(p.slug));
const urls = [
  { loc: "https://cetakonlineplg.my.id/", priority: "1.0", freq: "weekly" },
  ...visible.map((p) => ({
    loc: `https://cetakonlineplg.my.id/produk/${p.slug}`,
    priority: "0.8", freq: "weekly",
  })),
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.freq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join("\n")}
</urlset>
`;
writeFileSync(join(root, "sitemap.xml"), sitemap);
console.log(`product-pages: ${Object.keys(products).length} produk, sitemap: ${urls.length} URL (${visible.length} produk tampil bawaan)`);
