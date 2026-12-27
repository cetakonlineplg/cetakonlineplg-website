// /produk/<slug> — halaman produk tersendiri (bukan pop-up).
// Render server: shell index.html yang sama (header/footer/keranjang)
// dengan title/meta/canonical/OG/schema Product per produk dan isi
// awal produk yang terbaca mesin pencari; script.js lalu mengambil
// alih interaksi (varian, qty, keranjang, tab, terkait) di halaman
// yang sama. Data dasar dari _lib/product-pages.js (dihasilkan dari
// katalog statis); editan admin terbaru dibaca dari KV saat
// permintaan dan menang: visibilitas, override Shopee, katalog KV
// (produk lama), data sosial manual. Produk tersembunyi/tidak
// dikenal = 404 rapi.
import { PRODUCT_PAGES, PRODUCT_CATEGORIES } from "../_lib/product-pages.js";
import {
  CATALOG_KEY, VISIBILITY_KEY, SHOPEE_OVERRIDE_PREFIX, SHOPEE_SOCIAL_PREFIX,
  isSlugHidden,
} from "../_lib/shared.js";

const SITE = "https://cetakonlineplg.my.id";

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function cleanText(s, max) {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}
function rupiah(n) {
  return "Rp" + Number(n).toLocaleString("id-ID");
}
function absImage(image) {
  if (!image) return `${SITE}/images/og-image.png`;
  if (/^https?:\/\//.test(image)) return image;
  if (image.startsWith("data:")) return `${SITE}/images/og-image.png`;
  return `${SITE}/${image.replace(/^\//, "")}`;
}
async function kvJson(env, key) {
  if (!env.CATALOG_KV) return null;
  try { return await env.CATALOG_KV.get(key, "json"); } catch { return null; }
}

// Gabungkan data dasar dengan editan admin terbaru dari KV.
async function resolveProduct(env, slug) {
  const base = PRODUCT_PAGES[slug];
  if (!base) return null;
  const [visibility, overrideStored, socialStored, catalog] = await Promise.all([
    kvJson(env, VISIBILITY_KEY),
    base.source === "shopee" ? kvJson(env, SHOPEE_OVERRIDE_PREFIX + slug) : null,
    kvJson(env, SHOPEE_SOCIAL_PREFIX + slug),
    base.source !== "shopee" ? kvJson(env, CATALOG_KEY) : null,
  ]);
  const p = { ...base };
  if (base.source !== "shopee" && catalog && Array.isArray(catalog.products)) {
    const live = catalog.products.find((x) => x.slug === slug);
    if (!live) return null; // sudah dihapus admin dari katalog terbit
    p.name = live.name || p.name;
    p.cat = live.cat || p.cat;
    p.desc = cleanText(live.desc || p.desc, 300);
    p.descFull = String(live.desc || p.descFull || "").slice(0, 4000);
    p.price = live.price === null || live.price === undefined ? null : Number(live.price);
    const imgs = (Array.isArray(live.images) ? live.images : [live.image])
      .filter((x) => typeof x === "string" && x.trim());
    if (imgs.length) p.image = imgs[0];
    p.active = live.active !== false;
  }
  const override = overrideStored?.override;
  if (override && typeof override === "object") {
    if (override.name) p.name = override.name;
    if (override.cat) p.cat = override.cat;
    if (typeof override.descFull === "string" && override.descFull) {
      p.descFull = override.descFull.slice(0, 4000);
      p.desc = cleanText(override.descFull, 300);
    }
    if (Array.isArray(override.images) && override.images.length) {
      p.image = override.images[0];
    }
    if (Array.isArray(override.variants) && override.variants.length) {
      p.price = Math.min(...override.variants.map((v) => Number(v.price) || 0));
      p.stockTotal = override.variants.reduce((n, v) => n + (Number(v.stock) || 0), 0);
    }
  }
  if (isSlugHidden(slug, visibility, p.active)) return null;
  p.social = socialStored?.social && typeof socialStored.social === "object"
    ? socialStored.social : null;
  p.categoryName = PRODUCT_CATEGORIES[p.cat] || p.cat;
  return p;
}

function relatedProducts(p, visibility) {
  return Object.values(PRODUCT_PAGES)
    .filter((x) => x.cat === p.cat && x.slug !== p.slug &&
      !isSlugHidden(x.slug, visibility, x.active))
    .slice(0, 4);
}

function ssrArticle(p, related) {
  const price = p.price
    ? `<p class="detail-price">Mulai dari<strong>${rupiah(p.price)}</strong><small class="detail-price-note">harga mengikuti varian yang dipilih</small></p>`
    : `<p class="detail-price"><strong>Tanya harga</strong></p>`;
  const social = p.social && (p.social.rating != null || p.social.sold != null)
    ? `<p class="detail-rating">${[
        p.social.rating != null ? `★ ${Number(p.social.rating).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}` : "",
        p.social.reviewCount != null ? `${Number(p.social.reviewCount).toLocaleString("id-ID")} ulasan` : "",
        p.social.sold != null ? `${Number(p.social.sold).toLocaleString("id-ID")} terjual di Shopee` : "",
      ].filter(Boolean).join(" | ")}</p>` : "";
  const paras = String(p.descFull || p.desc || "").split(/\n+/)
    .map((t) => t.trim()).filter(Boolean)
    .map((t) => `<p>${esc(t)}</p>`).join("");
  return `
  <nav class="detail-crumb" aria-label="Breadcrumb">
    <a href="/">Beranda</a> <span aria-hidden="true">›</span>
    <a href="/#katalog">Katalog</a> <span aria-hidden="true">›</span>
    <a href="/?cat=${esc(p.cat)}#katalog">${esc(p.categoryName)}</a>
    <span aria-hidden="true">›</span> <span aria-current="page">${esc(p.name)}</span>
  </nav>
  <div class="detail-grid">
    <div class="detail-art">${p.image
      ? `<img class="product-img" src="${esc(absImage(p.image))}" alt="${esc(p.name)}">` : ""}</div>
    <div class="detail-main">
      <p class="product-cat">${esc(p.categoryName)}</p>
      <h1 class="detail-title" id="detail-title">${esc(p.name)}</h1>
      ${social}
      ${price}
      ${p.stockTotal === 0 ? '<p class="stock-out" role="status">Stok habis — tanyakan ketersediaan lewat WhatsApp.</p>' : ""}
      <div class="detail-desc-full">${paras}</div>
      <p><a class="btn btn-wa btn-big" href="https://wa.me/6285758300344?text=${encodeURIComponent(`Halo Cetak Online PLG, saya mau pesan ${p.name}. Mohon info harga dan ketentuannya.`)}" target="_blank" rel="noopener">Pesan via WhatsApp</a></p>
    </div>
  </div>
  ${related.length ? `<div class="detail-related"><h2>Produk Terkait</h2>
    <ul class="related-grid">${related.map((r) => `
      <li><a href="/produk/${esc(r.slug)}" aria-label="Lihat detail ${esc(r.name)}">
        ${r.image ? `<span class="related-art"><img class="product-img" src="${esc(absImage(r.image))}" alt="${esc(r.name)}" loading="lazy"></span>` : ""}
        <span class="related-name">${esc(r.name)}</span>
        <span class="related-price">${r.price ? "Mulai dari " + rupiah(r.price) : "Tanya harga"}</span>
      </a></li>`).join("")}</ul></div>` : ""}`;
}

function productSchema(p, url) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: cleanText(p.descFull || p.desc, 500),
    image: [absImage(p.image)],
    category: p.categoryName,
    brand: { "@type": "Brand", name: "Cetak Online PLG" },
    url,
  };
  if (p.price) {
    schema.offers = {
      "@type": "Offer",
      url,
      priceCurrency: "IDR",
      price: Math.round(p.price),
      availability: p.stockTotal === 0
        ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      seller: { "@type": "Organization", name: "Cetak Online Palembang" },
    };
  }
  const s = p.social;
  if (s && s.rating != null && Number(s.reviewCount) > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(s.rating),
      reviewCount: Math.round(Number(s.reviewCount)),
    };
  }
  return schema;
}

// Ubah shell index.html menjadi halaman produk: meta per produk,
// aset berawalan /, isi awal server di panel detail.
function transformShell(html, { title, description, url, image, schema, slug, ssr, noindex }) {
  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  out = out.replace(/<meta name="description" content="[^"]*">/,
    `<meta name="description" content="${esc(description)}">`);
  out = out.replace(/<link rel="canonical" href="[^"]*">/,
    `<link rel="canonical" href="${esc(url)}">`);
  out = out.replace(/<meta property="og:type" content="[^"]*">/,
    `<meta property="og:type" content="product">`);
  const setMeta = (attr, key, value) => {
    const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*">`);
    if (re.test(out)) out = out.replace(re, `<meta ${attr}="${key}" content="${esc(value)}">`);
  };
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:url", url);
  setMeta("property", "og:image", image);
  setMeta("property", "og:image:alt", title);
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
  setMeta("name", "twitter:image", image);
  setMeta("name", "twitter:image:alt", title);
  // Schema FAQ beranda tidak relevan di halaman produk.
  out = out.replace(/<script type="application\/ld\+json">\{"@context": "https:\/\/schema\.org", "@type": "FAQPage"[\s\S]*?<\/script>/, "");
  const headExtra = [
    noindex ? `<meta name="robots" content="noindex">` : "",
    schema ? `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script>` : "",
    `<script>window.__PRODUCT_PAGE_SLUG=${JSON.stringify(slug)};</script>`,
  ].join("\n");
  out = out.replace("</head>", `${headExtra}\n</head>`);
  out = out.replace("<body>", `<body class="product-page">`);
  // Aset relatif -> absolut agar tidak rusak di /produk/<slug>.
  out = out.replace(/(href|src)="(styles\.css|script\.js|cart\.js|products-data\.js|visibility-defaults\.js|shopee-data\.js|nota-png\.js|admin\.html|images\/)/g,
    '$1="/$2');
  out = out.replace('class="brand" href="#"', 'class="brand" href="/"');
  out = out.replace(/href="#(katalog|cara-order|pengiriman|faq)"/g, 'href="/#$1"');
  // Panel detail menjadi isi halaman: tampil sejak awal, tanpa pop-up.
  out = out.replace('<div class="detail-overlay" id="detail-overlay" hidden>',
    '<div class="detail-overlay" id="detail-overlay">');
  out = out.replace('<div class="detail-scroll" id="detail-content"></div>',
    `<div class="detail-scroll" id="detail-content">${ssr}</div>`);
  return out;
}

export async function onRequestGet({ request, env, params }) {
  const slug = String(params.slug || "");
  const shellRes = await env.ASSETS.fetch(new URL("/index.html", request.url));
  const shell = await shellRes.text();
  const p = /^[a-z0-9-]+$/.test(slug) ? await resolveProduct(env, slug) : null;

  if (!p) {
    const ssr = `<div class="product-notfound">
      <h1 class="detail-title">Produk tidak ditemukan</h1>
      <p>Produk ini mungkin sudah tidak ditampilkan atau alamatnya keliru.</p>
      <p><a class="btn btn-navy btn-big" href="/#katalog">Lihat katalog produk</a></p>
    </div>`;
    return new Response(transformShell(shell, {
      title: "Produk tidak ditemukan — Cetak Online Palembang",
      description: "Produk tidak ditemukan di katalog Cetak Online Palembang. Lihat katalog produk cetak lainnya.",
      url: `${SITE}/produk/${slug}`,
      image: `${SITE}/images/og-image.png`,
      schema: null, slug: null, ssr, noindex: true,
    }), {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const visibility = await kvJson(env, VISIBILITY_KEY);
  const url = `${SITE}/produk/${p.slug}`;
  const title = `${cleanText(p.name, 90)} — Cetak Online Palembang`;
  const description = cleanText(
    `${p.desc || p.name} Pesan di Cetak Online Palembang, kirim ke seluruh Indonesia.`, 160);
  return new Response(transformShell(shell, {
    title,
    description,
    url,
    image: absImage(p.image),
    schema: productSchema(p, url),
    slug: p.slug,
    ssr: ssrArticle(p, relatedProducts(p, visibility)),
    noindex: false,
  }), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
}
