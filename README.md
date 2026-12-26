# Cetak Online PLG — Website Percetakan

Website untuk **Cetak Online PLG** (percetakan di Palembang),
domain [cetakonlineplg.my.id](https://cetakonlineplg.my.id/).
Tanpa framework dan tanpa build step: HTML, CSS, JavaScript kecil,
plus Cloudflare Pages Functions + KV untuk dashboard admin.
Deploy otomatis via Cloudflare Pages dari branch `main` repo ini.

## Isi folder

| File | Fungsi |
| --- | --- |
| `index.html` | Halaman utama (hero, katalog, cara order, pembayaran, pengiriman, marketplace, FAQ, footer) |
| `products-data.js` | **Data katalog awal/cadangan**: kategori + produk (nama, harga, deskripsi, gambar, aktif) |
| `script.js` | Render katalog, pencarian/filter, detail produk, pesan WhatsApp; mengambil katalog live dari `/api/catalog` |
| `cart.js` | Keranjang belanja (localStorage), checkout, buat pesanan ke `/api/orders`, teruskan ke WhatsApp |
| `styles.css` | Tampilan halaman utama |
| `admin.html` + `admin.js` + `admin.css` | Dashboard admin katalog (noindex), login email + password |
| `functions/api/` | Pages Functions: `login`, `logout`, `session`, `catalog`, `orders` |
| `functions/_lib/shared.js` | Helper bersama Functions (sesi HMAC, validasi katalog) |
| `favicon.svg` | Ikon tab browser (kotak CMYK) |

## Mengatur produk (dashboard admin)

Buka `https://cetakonlineplg.my.id/admin.html`, login dengan
**email + password admin** (khusus dashboard, bukan password
GitHub/Google; sesi berlaku ±7 hari):

1. **Edit / tambah / hapus produk**, ubah harga (kosong = "Tanya harga"),
   deskripsi, label, ilustrasi, galeri foto produk (upload beberapa foto
   sekaligus atau tambah URL, maks 10 foto; foto pertama = sampul),
   tampil/sembunyi, urutan, dan kategori. Perubahan tersimpan otomatis
   sebagai draft di perangkat itu saja (localStorage).
2. **Lihat pratinjau** membuka halaman utama dengan draft diterapkan
   (`index.html?preview=draft`) sebelum terbit.
3. **Simpan & terbitkan** menyimpan katalog ke Cloudflare KV lewat
   `PUT /api/catalog`; website langsung memakai data itu untuk semua
   pengunjung (halaman utama mengambilnya dari `GET /api/catalog`).
4. **Pengaturan Pembayaran**: ganti barcode QR (upload/URL), label QR,
   bank, nomor rekening, nama pemilik, dan catatan yang tampil di bagian
   Pembayaran website. Simpan ke draft, lalu **Simpan & terbitkan**.
5. **Pengaturan Pengiriman**: kota asal, catatan ongkir, dan ekspedisi
   (J&T Express, J&T Cargo, JNE Reguler, JNE Trucking/JTR — tampil/tidak,
   nama, jenis, keterangan, link cek tarif, link lacak resi) yang tampil
   di bagian Pengiriman website; pelanggan bisa cek tarif dan lacak resi
   sendiri di situs resmi ekspedisi, ongkir final dikonfirmasi via
   WhatsApp. Simpan ke draft, lalu **Simpan & terbitkan**.
6. **Pesanan Masuk**: pesanan checkout website (nomor `COP-YYYYMMDD-XXXX`)
   tampil di panel teratas dashboard — rincian item/alamat, tombol chat
   WhatsApp pelanggan, ubah status (baru/dikonfirmasi/dibayar/produksi/
   dikirim/selesai/batal), isi ongkir final, total final, dan nomor resi,
   atau hapus pesanan.
7. **Ekspor/Impor JSON** untuk cadangan katalog atau pindah perangkat.
   **Buang draft** kembali ke data yang sedang terbit.

Data live katalog ada di KV. `products-data.js` adalah data awal dan
cadangan: dipakai bila KV masih kosong atau API tidak terjangkau,
sekaligus membuat halaman tetap ter-render cepat dan terbaca mesin pencari.

### Struktur data katalog

`{ categories: [...], products: [...], payment: {...}, shipping: {...} }` (di `products-data.js` sebagai
`window.CATALOG_DATA`, di KV sebagai JSON key `catalog`).
Produk: `slug, name, cat, desc, art, label, palette, price, images, image, active`.
`price: null` menampilkan "Tanya harga". `images` adalah galeri foto
(array URL/data URL, maks 10); foto pertama menjadi sampul kartu katalog
dan sisanya tampil sebagai galeri di detail produk. `image` dipertahankan
untuk kompatibilitas data lama dan selalu sama dengan `images[0]`; data
lama yang hanya punya `image` tetap terbaca sebagai galeri 1 foto.
Galeri kosong memakai ilustrasi SVG bawaan. `active: false`
menyembunyikan produk. `payment: { qrImage, qrLabel, bankName,
accountNumber, accountHolder, note }` adalah info pembayaran publik
(barcode QR + rekening bank, diatur di panel Pengaturan Pembayaran
admin); data lama tanpa `payment` memakai default di `products-data.js`.
`shipping: { originCity, note, couriers: [{ id, name, type, desc, active,
tariffUrl, trackingUrl }] }` adalah info pengiriman publik (diatur di
panel Pengaturan Pengiriman admin, maks 8 ekspedisi, link http/https
saja); data lama tanpa `shipping` memakai default J&T/JNE di
`products-data.js`.
`qrImage`/foto produk boleh URL http(s), data URL hasil upload, atau
path relatif `images/...`.

## Keranjang, checkout, dan pesanan

Pelanggan bisa menambahkan produk ke keranjang dari detail produk
(dengan spesifikasi/jumlah/catatan per item) atau cepat dari kartu
katalog, melihat keranjang (`#keranjang`), lalu checkout (`#checkout`):
nama, alamat, kota/kecamatan, kode pos, No HP/WA, ekspedisi
(J&T/JNE reguler+cargo, ambil sendiri), metode pembayaran (scan QR /
transfer bank dari Pengaturan Pembayaran), dan catatan.
**Buat pesanan** menyimpan pesanan lewat `POST /api/orders` ke KV
(key `order:<nomor>` + indeks `orders:index`, maks 500 pesanan terbaru;
rate-limit 10 pesanan/jam/IP + honeypot anti-bot), menampilkan nomor
pesanan + instruksi pembayaran, dan membuka WhatsApp toko berisi
rincian pesanan lengkap. Harga di keranjang/checkout adalah estimasi
dari harga mulai (item "tanya harga" tidak masuk subtotal); harga
final + ongkir dikonfirmasi lewat WhatsApp. Daftar pesanan hanya bisa
dibaca/diubah sesi admin (`GET/PATCH/DELETE /api/orders`).

## Setup Cloudflare (sekali saja)

Di proyek Cloudflare Pages `cetakonlineplg-website`:

1. **KV namespace** untuk katalog, lalu bind ke Pages dengan nama
   binding persis **`CATALOG_KV`** (Settings → Bindings → KV namespace),
   untuk environment Production (dan Preview bila perlu).
2. **Environment variables / secrets** (Settings → Variables and secrets,
   Production) — atur sendiri, **jangan pernah commit ke repo**:
   - `ADMIN_EMAIL` — email login admin.
   - `ADMIN_PASSWORD` — password login admin (pilih yang kuat, khusus dashboard).
   - `SESSION_SECRET` — kunci acak panjang untuk tanda tangan cookie sesi
     (mis. hasil `openssl rand -hex 32`).
3. Deploy ulang (push ke `main` atau Retry deployment) agar binding dan
   variabel terbaca Functions.

**Reset password admin:** ubah `ADMIN_PASSWORD` di Cloudflare lalu deploy
ulang. Mengganti `SESSION_SECRET` membatalkan semua sesi login yang aktif.

Keamanan: cookie sesi `HttpOnly; Secure; SameSite=Lax`, token sesi
bertanda tangan HMAC-SHA256 (payload hanya waktu kedaluwarsa),
perbandingan kredensial timing-safe, dan pembatasan percobaan login
gagal per IP. Tanpa login yang valid, `PUT /api/catalog` ditolak (401).

## Cara lihat hasil edit di komputer

```bash
python3 -m http.server 8000
# lalu buka http://localhost:8000 (admin: /admin.html)
```

Catatan: server statis lokal tidak menjalankan Pages Functions, jadi
login/simpan admin hanya berfungsi di Cloudflare Pages (atau
`wrangler pages dev .` dengan binding KV + variabel lokal di `.dev.vars`,
yang tidak boleh di-commit).

## Deploy (Cloudflare Pages)

Push ke branch `main` → Pages deploy otomatis
(build command kosong, output directory `/`; folder `functions/`
otomatis menjadi Pages Functions).
Domain `cetakonlineplg.my.id` terhubung sebagai custom domain Pages.
Website ini terpisah total dari hosting/domain lain; jangan mengubah
pengaturan domain atau hosting website lain saat deploy situs ini.

## Kontak usaha

- WhatsApp: 0857-5844-4703 · 0857-5830-0344
- Shopee: shopee.co.id/cetakonlineplg
