# Cetak Online PLG — Website Percetakan

Website statis untuk **Cetak Online PLG** (percetakan di Palembang),
domain [cetakonlineplg.my.id](https://cetakonlineplg.my.id/).
Tanpa framework dan tanpa build step: HTML, CSS, dan JavaScript kecil.
Deploy otomatis via Cloudflare Pages dari branch `main` repo ini.

## Isi folder

| File | Fungsi |
| --- | --- |
| `index.html` | Halaman utama (hero, katalog, cara order, marketplace, FAQ, footer) |
| `products-data.js` | **Data katalog**: kategori + produk (nama, harga, deskripsi, gambar, aktif) |
| `script.js` | Render katalog, pencarian/filter, detail produk, pesan WhatsApp |
| `styles.css` | Tampilan halaman utama |
| `admin.html` + `admin.js` + `admin.css` | Dashboard admin katalog (noindex) |
| `favicon.svg` | Ikon tab browser (kotak CMYK) |

## Mengatur produk (dashboard admin)

Buka `https://cetakonlineplg.my.id/admin.html`:

1. **Edit / tambah / hapus produk**, ubah harga (kosong = "Tanya harga"),
   deskripsi, label, ilustrasi, gambar produk (upload foto atau URL),
   tampil/sembunyi, urutan, dan kategori. Perubahan tersimpan otomatis
   sebagai draft di perangkat itu saja (localStorage).
2. **Lihat pratinjau** membuka halaman utama dengan draft diterapkan
   (`index.html?preview=draft`) sebelum terbit.
3. **Terbitkan ke website** menyimpan `products-data.js` baru ke GitHub
   lewat API memakai token GitHub pemilik repo; Cloudflare Pages lalu
   memperbarui website live otomatis ±1 menit.
4. **Ekspor/Impor JSON** untuk cadangan katalog atau pindah perangkat.
   **Buang draft** kembali ke data yang sedang terbit.

### Token GitHub untuk menerbitkan

Token dibuat sekali oleh pemilik akun GitHub `cetakonlineplg`:
<https://github.com/settings/personal-access-tokens/new> —
*Only select repositories* → `cetakonlineplg-website`,
*Repository permissions → Contents* → **Read and write**.
Token ditempel di kolom token pada admin, hanya disimpan di
sessionStorage browser itu, dan tidak pernah ditulis ke file/repo.
Tanpa token, tidak ada yang bisa menerbitkan perubahan.

### Struktur data `products-data.js`

`window.CATALOG_DATA = { categories: [...], products: [...] }`.
Produk: `slug, name, cat, desc, art, label, palette, price, image, active`.
`price: null` menampilkan "Tanya harga". `image` kosong memakai ilustrasi
SVG bawaan; terisi URL/data URL menampilkan gambar itu. `active: false`
menyembunyikan produk. File ini dihasilkan admin — edit manual hanya bila perlu.

## Cara lihat hasil edit di komputer

```bash
python3 -m http.server 8000
# lalu buka http://localhost:8000 (admin: /admin.html)
```

## Deploy (Cloudflare Pages)

Push ke branch `main` → Pages deploy otomatis
(build command kosong, output directory `/`).
Domain `cetakonlineplg.my.id` terhubung sebagai custom domain Pages.
Website ini terpisah total dari hosting/domain lain; jangan mengubah
pengaturan domain atau hosting website lain saat deploy situs ini.

## Kontak usaha

- WhatsApp: 0857-5844-4703 · 0857-5830-0344
- Shopee: shopee.co.id/cetakonlineplg
