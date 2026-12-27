// /sitemap.xml dinamis: beranda + halaman produk yang sedang tampil
// (menghormati visibilitas admin di KV). sitemap.xml statis di repo
// adalah cadangan dengan isi bawaan yang sama.
import { PRODUCT_PAGES } from "./_lib/product-pages.js";
import { VISIBILITY_KEY, isSlugHidden } from "./_lib/shared.js";

export async function onRequestGet({ env }) {
  let visibility = null;
  if (env.CATALOG_KV) {
    try { visibility = await env.CATALOG_KV.get(VISIBILITY_KEY, "json"); }
    catch { visibility = null; }
  }
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: "https://cetakonlineplg.my.id/", priority: "1.0" },
    ...Object.values(PRODUCT_PAGES)
      .filter((p) => !isSlugHidden(p.slug, visibility, p.active))
      .map((p) => ({
        loc: `https://cetakonlineplg.my.id/produk/${p.slug}`,
        priority: "0.8",
      })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join("\n")}
</urlset>
`;
  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
