// Hasilkan daftar bawaan produk tersembunyi dari products-data.js.
// 80 produk lama disembunyikan secara bawaan atas permintaan Erik;
// pilihan Erik di admin disimpan di KV dan menimpa bawaan ini.
// Jalankan setelah products-data.js berubah:
//   node scripts/sync-visibility-defaults.mjs   (--check = periksa saja)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "products-data.js"), "utf8");
const catalog = JSON.parse(
  src.replace(/^\s*window\.CATALOG_DATA\s*=\s*/, "").replace(/;\s*$/, ""));
const slugs = catalog.products.map((p) => p.slug);
const files = [
  [join(root, "visibility-defaults.js"),
`// DIHASILKAN dari products-data.js: 80 produk lama disembunyikan secara
// bawaan atas permintaan Erik (27 Des 2026). Pilihan Erik di admin
// (tombol Tampilkan/Jangan tampilkan) disimpan di server dan menimpa
// bawaan ini. JANGAN edit manual; jalankan scripts/sync-visibility-defaults.mjs.
window.DEFAULT_HIDDEN_SLUGS = ${JSON.stringify(slugs)};
`],
  [join(root, "functions/_lib/visibility-defaults.js"),
`// DIHASILKAN dari products-data.js oleh scripts/sync-visibility-defaults.mjs.
// 80 produk lama disembunyikan secara bawaan; override admin di KV
// (key "visibility") menimpa bawaan ini. JANGAN edit manual.
export const DEFAULT_HIDDEN_SLUGS = ${JSON.stringify(slugs)};
`],
];
let drift = false;
for (const [target, out] of files) {
  let current = "";
  try { current = readFileSync(target, "utf8"); } catch { /* belum ada */ }
  if (current !== out) {
    drift = true;
    if (!process.argv.includes("--check")) writeFileSync(target, out);
  }
}
if (process.argv.includes("--check") && drift) {
  console.error("visibility-defaults tidak sinkron. Jalankan: node scripts/sync-visibility-defaults.mjs");
  process.exit(1);
}
console.log(`Sinkron: ${slugs.length} slug produk lama tersembunyi bawaan.`);
