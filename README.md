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
| `shopee-data.js` | **183 produk Shopee terpisah** (kategori baru, varian, harga & foto Shopee apa adanya); dimuat lazy, tidak masuk katalog admin/KV |
| `script.js` | Render katalog, pencarian/filter, detail produk, pesan WhatsApp; mengambil katalog live dari `/api/catalog` |
| `cart.js` | Keranjang belanja (localStorage), checkout, buat pesanan ke `/api/orders`, teruskan ke WhatsApp |
| `styles.css` | Tampilan halaman utama |
| `admin.html` + `admin.js` + `admin.css` | Dashboard admin katalog (noindex), login email + password |
| `visibility-defaults.js` | **Hasil generate** 80 slug produk lama yang tersembunyi bawaan (jangan edit manual) |
| `functions/api/` | Pages Functions: `login`, `logout`, `session`, `catalog`, `orders`, `visibility`, `shopee-overrides`, `shopee-social`, `track`, `order-files`, `delivery`, `nota`, `ongkir/*` |
| `functions/_lib/shared.js` | Helper bersama Functions (sesi HMAC, validasi katalog + pesanan, harga server) |
| `functions/_lib/catalog-prices.js` | **Hasil generate** salinan harga server dari `products-data.js` (jangan edit manual) |
| `scripts/sync-server-prices.mjs` | Generate/cek sinkron `catalog-prices.js` dari `products-data.js` |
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
   atau hapus pesanan. Selama tab admin terbuka, pesanan dicek otomatis
   tiap 30 detik; pesanan baru memicu toast, badge, hitungan judul tab,
   dan (bila diizinkan lewat tombol **Aktifkan notifikasi**) notifikasi
   browser + bunyi. File desain upload pembeli bisa diunduh dari detail
   pesanan (hanya sesi admin).
7. **Tampilkan / Jangan tampilkan** di menu Produk: semua 263 produk
   (80 lama + 183 Shopee, ada penanda sumber dan saringan) punya tombol
   tampil/sembunyi yang **langsung berlaku** di website publik lewat
   `PUT /api/visibility` (login admin), tersimpan persisten di KV key
   `visibility` terpisah dari katalog — menerbitkan katalog tidak
   menimpanya. Ada tombol massal menyembunyikan 80 produk lama /
   menampilkan semua Shopee. **Keadaan awal: 80 produk lama tidak
   ditampilkan, 183 Shopee ditampilkan** (bawaan di
   `visibility-defaults.js` + `functions/_lib/visibility-defaults.js`,
   dihasilkan `scripts/sync-visibility-defaults.mjs` dari
   `products-data.js`; pilihan admin menimpa bawaan). Produk sembunyi
   tidak muncul di katalog/pencarian/detail dan pesanan untuknya
   ditolak server; datanya tidak dihapus.
8. **Ekspor/Impor JSON** untuk cadangan katalog atau pindah perangkat.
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
`shipping: { originCity, originAddress, openingHours, note, couriers: [{ id, name, type, desc, active,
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
(key `order:<nomor>` + indeks `orders:index`, indeks cadangan maks 5000; daftar admin membaca key `order:` langsung;
rate-limit 10 pesanan/jam/IP + honeypot anti-bot), menampilkan nomor
pesanan + instruksi pembayaran, dan membuka WhatsApp toko berisi
rincian pesanan lengkap. Harga di keranjang/checkout adalah estimasi
dari harga mulai (item "tanya harga" tidak masuk subtotal); harga
final + ongkir dikonfirmasi lewat WhatsApp. Daftar pesanan hanya bisa
dibaca/diubah sesi admin (`GET/PATCH/DELETE /api/orders`).

**Upload file desain:** di checkout pembeli boleh melampirkan maks 3 file
(10 MB/file; PDF/JPG/PNG/WEBP/SVG/TIFF/EPS/AI/PSD/CDR/ZIP/RAR). Pesanan
dibuat dulu, lalu file diupload satu per satu ke `POST /api/order-files`
(nomor HP harus cocok dengan pesanan) dan disimpan biner di KV key
`file:<nomor>:<id>` — bukan di blob katalog. Bila upload gagal, pesanan
tetap tercatat dan pembeli diminta mengirim file lewat WhatsApp. Unduh
file hanya untuk sesi admin (`GET /api/order-files?order=…&id=…`, tanpa
login 401); menghapus pesanan ikut menghapus file-nya.

**Lacak pesanan:** menu **Lacak Pesanan** (`#lacak-pesanan`) di header/
footer/halaman sukses. Pembeli memasukkan nomor pesanan atau nomor resi internal + nomor
WhatsApp checkout ke `POST /api/track` (rate-limit 30/jam/IP, error generik bila
tidak cocok, alamat lengkap tidak ditampilkan). Status + riwayat waktu
tiap perubahan status (dicatat server sejak pesanan dibuat dan setiap
admin mengubah status), ringkasan item, total, pembayaran, ekspedisi/
resi, dan nama file ditampilkan. Halaman sukses tersimpan di
localStorage perangkat pembeli sehingga refresh tidak mengosongkannya.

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
   - `RAJAONGKIR_API_KEY` — (opsional, Secret) API key RajaOngkir Shipping
     Cost untuk ongkir otomatis di checkout. Tanpa ini checkout tetap jalan
     dengan ongkir manual dikonfirmasi WhatsApp.
   - `RAJAONGKIR_ORIGIN_ID` — (opsional) ID kecamatan asal dari pencarian
     RajaOngkir. Kosong = dicari otomatis dari kota asal di Pengaturan
     Pengiriman admin (bawaan Sematang Borang, Palembang;
     `originAddress` = alamat toko yang tampil di footer/Pengiriman/FAQ).
   - `KOMERCE_DELIVERY_API_KEY` — (opsional, Secret) API key Komerce
     **Shipping Delivery** untuk resi + label otomatis dari admin.
     Key ini TERPISAH dari `RAJAONGKIR_API_KEY` (Shipping Cost/cek
     ongkir): menurut dokumentasi RajaOngkir, API key Shipping Delivery
     tidak muncul setelah registrasi — akun perlu upgrade
     paket/Enterprise + verifikasi (Go Live/UAT), dan sandbox/production
     punya key sendiri-sendiri. Tanpa key ini tombol Buat Pengiriman
     menampilkan panduan aktivasi dan Cetak Label Manual tetap bekerja.
   - `KOMERCE_DELIVERY_ENV` — `sandbox` atau `production` (bawaan
     production). Harus cocok dengan jenis key di atas.
3. Deploy ulang (push ke `main` atau Retry deployment) agar binding dan
   variabel terbaca Functions.

**Reset password admin:** ubah `ADMIN_PASSWORD` di Cloudflare lalu deploy
ulang. Mengganti `SESSION_SECRET` membatalkan semua sesi login yang aktif.

Keamanan: cookie sesi `HttpOnly; Secure; SameSite=Lax`, token sesi
bertanda tangan HMAC-SHA256 (payload hanya waktu kedaluwarsa),
perbandingan kredensial timing-safe, dan pembatasan percobaan login
gagal per IP. Tanpa login yang valid, `PUT /api/catalog` ditolak (401).

## Ongkir otomatis (RajaOngkir)

Checkout: pelanggan mengetik kecamatan/kota tujuan, memilih dari daftar,
lalu ongkir JNE/J&T/Sentral Cargo (termasuk layanan cargo seperti JTR bila
tersedia) muncul otomatis dan masuk total sementara. Berat dihitung dari
`weightGram` tiap produk (bisa diubah di admin; produk per m² dihitung per
m²). Endpoint server `functions/api/ongkir/destination.js` dan
`functions/api/ongkir/cost.js` mem-proxy RajaOngkir
(`rajaongkir.komerce.id/api/v1`, header `key`) agar API key tidak pernah
tampil di browser; hasil pencarian kecamatan di-cache di KV 7 hari dan
tarif 1 jam, dengan rate-limit per IP. Bila API key belum diatur (501),
gagal, atau tujuan tidak ditemukan, checkout otomatis kembali ke pilihan
ekspedisi manual + ongkir dikonfirmasi WhatsApp. Ongkir otomatis adalah
estimasi dari berat perkiraan — ongkir final tetap bisa dikoreksi admin di
panel Pesanan Masuk (ongkir final/total final/resi).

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

- WhatsApp: 0857-5830-0344
- Shopee: shopee.co.id/cetakonlineplg

## Keamanan harga & keranjang

Harga pesanan **dihitung ulang di server** (`POST /api/orders`) dari katalog:
katalog KV terbit admin bila ada, atau `functions/_lib/catalog-prices.js`
bila KV kosong. Harga/subtotal/total kiriman browser tidak dipercaya;
bila berbeda, yang tersimpan dan dikembalikan ke halaman sukses/WhatsApp
adalah angka server. Item per m² dihitung harga mulai × maks(luas, 1 m²)
× qty; item "tanya harga" tidak masuk subtotal. Slug tidak dikenal atau
produk disembunyikan ditolak. Ongkir otomatis hanya diterima bila wajar
(Rp1.000–Rp20.000.000 dan lengkap); selain itu ongkir manual via WhatsApp.
Berat paket juga dihitung server dari katalog.

Setelah mengubah harga/nama/kategori/berat/aktif di `products-data.js`,
jalankan `node scripts/sync-server-prices.mjs` (cek tanpa menulis:
tambah `--check`) agar salinan harga server tidak drift. Perubahan harga
lewat dashboard admin tidak perlu langkah ini karena server membaca KV.

Keranjang pembeli divalidasi ulang ke katalog saat dibuka: harga berubah
diperbarui dengan pemberitahuan, produk hilang/tersembunyi ditandai dan
memblokir checkout, keranjang kedaluwarsa setelah 30 hari. Produk yang
butuh ukuran diarahkan ke detail ("Atur ukuran"), bukan quick-add dengan
ukuran asumsi. Pilihan ekspedisi di detail produk terbawa ke checkout.
Item keranjang bisa diedit catatannya langsung atau lewat "Ubah spek".

Daftar pesanan admin membaca semua key `order:` di KV secara paralel
(bukan indeks), bisa dicari (nomor/nama/No HP) dan disaring per status.
Total final terhitung otomatis dari subtotal + ongkir final (override
manual tetap bisa, selisihnya ditampilkan). Template Chat WA pelanggan
menyesuaikan status pesanan.


## Katalog Shopee terpisah (183 produk)

Produk Shopee ditambahkan sebagai produk BARU terpisah dari 80 produk
lama. Sejak 27 Des 2026 malam katalog publik hanya menampilkan
183 produk Shopee ini; 80 produk lama disembunyikan lewat visibilitas
(lihat di atas) dan bisa ditampilkan lagi dari admin. Data di `shopee-data.js` dihasilkan oleh
`scripts/build-shopee-data.mjs` dari ekspor Seller Centre yang digabung
di `../shopee-import/produk-shopee.json`; foto hotlink CDN Shopee
(thumbnail kartu memakai akhiran `_tn`). File dimuat lazy setelah render
awal dan digabung di tampilan, jadi menerbitkan katalog admin (KV)
tidak menghapus produk Shopee.

**Edit produk Shopee di admin:** di menu Produk, tombol **Edit** pada
produk Shopee mengubah nama, kategori (9 kategori Shopee), deskripsi,
foto (upload sendiri/URL, maks 10, foto pertama sampul), dan varian
(nama, harga, stok, minimal beli, berat; tambah/hapus varian, pencarian
varian). **Simpan editan** langsung berlaku di website + checkout
tanpa Simpan & terbitkan; produk bereditan ditandai **Sudah diedit**.
Editan disimpan sebagai *override per produk* di KV key
`shopee-override:<slug>` lewat `/api/shopee-overrides` (PUT/DELETE
wajib login admin, GET publik untuk penggabungan), terpisah dari blob
katalog sehingga tidak mentok batas 4 MB. Override **menang** atas
data Shopee asli — termasuk bila data Shopee diperbarui dari ekspor
baru (jalankan ulang generator + `node scripts/sync-server-prices.mjs`;
harga per varian masuk katalog harga server, lalu override menimpanya
saat validasi checkout). Tombol **Kembalikan ke data Shopee asli**
menghapus override produk itu. Slug tidak berubah saat nama diedit.

**Terjual & ulasan Shopee (isi manual):** bagian **Terjual & ulasan
di Shopee** di form Edit produk (Shopee maupun lama) menampung jumlah
terjual, rating bintang, jumlah ulasan, tanggal data, dan maks 5
komentar pilihan — diisi manual dari data asli Shopee; kosong berarti
tidak tampil, tidak ada angka contoh. Kartu produk menampilkan
`★ 4,9 · 3.938 terjual` di bawah nama sebelum harga; detail produk
menampilkan rating, jumlah ulasan, terjual, label "Data dari Shopee,
diperbarui <tanggal>", dan komentar pilihan. Data disimpan terpisah
di KV key `shopee-social:<slug>` lewat `/api/shopee-social` (GET
publik; PUT/POST wajib login admin), jadi tidak tertimpa publish
katalog/ekspor Shopee baru dan tidak ikut terhapus saat override
dikembalikan ke data asli. Isi massal: tombol **Ekspor CSV daftar
produk** + **Impor CSV terisi** di menu Produk admin (kolom
`id_shopee,slug,nama,terjual,rating,jumlah_ulasan,tanggal_data`;
impor menampilkan pratinjau berubah/ditolak sebelum diterapkan,
komentar pilihan per produk tidak tertimpa).

**Halaman produk tersendiri (28 Desember 2026, permintaan Erik):**
detail produk bukan pop-up lagi — tiap produk tampil mempunyai
alamat `/produk/<slug>` (klik kartu katalog membuka halaman itu;
tautan lama `#produk/<slug>` dialihkan ke sana; produk tersembunyi/
tidak dikenal = 404). Halaman dirender server oleh
`functions/produk/[slug].js` (shell header/footer/keranjang yang
sama + title/meta/canonical/OG/schema Product per produk + isi awal
terbaca mesin pencari; editan admin terbaru — visibilitas, override
Shopee, katalog KV, data sosial — dibaca dari KV saat permintaan),
lalu `script.js` mengambil alih interaksi varian/qty/keranjang/tab/
terkait di halaman yang sama. Data dasar server ada di
`functions/_lib/product-pages.js` (dihasilkan
`scripts/build-product-pages.mjs` dari katalog statis — jalankan
ulang setelah katalog berubah). `functions/sitemap.xml.js`
menghasilkan sitemap dinamis beranda + produk yang sedang tampil;
`sitemap.xml` statis adalah cadangan isi bawaan yang sama. Setelah
deploy, kirim ulang sitemap di Search Console dan pantau
pengindeksan halaman produk.

**Susunan detail produk (28 Desember 2026, disetujui Erik dari gambar
rencana ala Tokopress LarisManis):** halaman detail dua kolom (galeri
foto + thumbnail di kiri; kategori, nama, baris rating/ulasan/terjual
bila data asli terisi, harga mulai dari, varian — chip bila ≤8
pilihan, daftar cari bila banyak — jumlah, tombol +Keranjang/Pesan
WhatsApp, kotak File desain & Pengiriman, estimasi di kanan; HP
bertumpuk), lalu tab **Deskripsi | Informasi Tambahan | Ulasan**
(informasi tambahan = tabel fakta produk + ketentuan file; ulasan
kosong ditampilkan jujur), dan **Produk Terkait** 4 kartu sekategori
yang tampil.


## Resi + label otomatis (Komerce Shipping Delivery)

Di detail pesanan berstatus **Dibayar/Produksi** ada kotak **Resi &
label**: **Buat Pengiriman (resi otomatis)** membuka layar konfirmasi
(kurir, layanan, berat, ongkir booking, jadwal + kendaraan pickup,
peringatan saldo terpotong), lalu server (`POST /api/delivery?action=book`,
hanya sesi admin) menjalankan alur resmi Komerce: *store order* →
*pickup request* (AWB/resi keluar) → status pesanan **Dikirim** + resi
tampil di Lacak Pesanan dan template WA. **Cetak Label Komerce**
mengambil PDF label lewat proxy admin (`?action=label`, ukuran thermal
10×10 `page_5` / 10×15 `page_6` / A6 `page_4`); **Batalkan
Pengiriman** memanggil cancel order Komerce (hanya sebelum pickup).
Booking ganda ditolak (pesanan ber-booking aktif + kunci anti-klik-dobel).
Kurir Delivery yang didukung dokumentasi: JNE, J&T, SiCepat, SAP,
ID Express, Ninja — pilihan checkout Sentral Cargo/J&T Cargo harus
diganti kurir di layar konfirmasi atau dikirim manual. Ongkir booking
BANK TRANSFER dipotong otomatis dari saldo Komerce; saldo kurang =
booking gagal tanpa resi. Pengaturan pickup (alamat toko
Jl. Kencana IX No.22 Lebong Gajah Sematang Borang Palembang 30961,
HP 085758300344, kendaraan, ukuran label) ada di panel Pengiriman
admin dan tersimpan di KV key `delivery-settings`.

**Label manual cadangan** (`?action=manual-label`, hanya sesi admin)
selalu bekerja tanpa akun Komerce: label siap cetak ala Shopee
(pengirim Cetak Online Palembang 085758300344, penerima, alamat,
tujuan, berat, isi paket, nomor pesanan, barcode Code 39 dari nomor
resi) ukuran thermal 10×10/10×15/A6/A4 — untuk paket yang diantar
sendiri ke agen dan resinya diisi manual di kolom Nomor resi.

**Nomor resi internal toko** (`POST /api/delivery?action=internal-resi`,
hanya sesi admin): tombol **Buat Nomor Resi** di kotak Resi & label
membuat nomor buatan toko format `COP+YYMMDD+5 acak+digit cek`
(mis. `COP261227K7P2Q4`), unik lewat indeks KV `internal-resi:<nomor>`,
anti klik dobel (pesanan yang sudah punya tidak dibuatkan lagi).
Status pesanan menjadi **Dikirim** (kecuali sudah Selesai; pesanan
Batal ditolak), label dicetak lewat label manual `kind=internal`
(barcode Code 39 dari nomor internal, tertulis "No. Resi (internal
toko)"). Nomor ini **bukan resi resmi** J&T/JNE/SPX — agen ekspedisi
tetap menerbitkan resi resmi mereka, yang diisi di kolom **Resi
ekspedisi (resmi)** (`order.resi`) dan tampil terpisah. Pembeli
melihat nomor internal di Lacak Pesanan dan bisa melacak memakai
nomor resi internal + nomor WhatsApp checkout (`POST /api/track`
menerima keduanya, error generik). **Hapus Nomor Resi**
(`?action=internal-resi-delete`) menghapus indeks dan, bila belum ada
resi/booking resmi, mengembalikan status ke Produksi. Menghapus
pesanan ikut menghapus indeks resi internalnya.

**Aktivasi resi otomatis (sekali saja, oleh pemilik):** (1) di
dashboard Komerce aktifkan API Shipping Delivery (upgrade
paket/Enterprise + verifikasi Go Live/UAT); (2) ambil API key
Shipping Delivery (Developer → Settings/API Key), Sandbox untuk uji
coba, Production untuk kirim sungguhan; (3) tempel sendiri sebagai
secret Cloudflare `KOMERCE_DELIVERY_API_KEY` + `KOMERCE_DELIVERY_ENV`
lalu redeploy — jangan kirim key lewat chat; (4) isi saldo Komerce;
(5) uji satu pesanan di sandbox dulu, baru production.

## Nota / SPK cetak thermal

Menu **Nota / SPK** di admin membuat nota cetak thermal 80 mm / 58 mm
ala nota percetakan (header Cetak Online Palembang + nomor urut besar
dalam kotak hitam, judul NOTA / SPK, nama pelanggan/No WA/sumber,
item qty × harga satuan + keterangan, TOTAL, kotak
BELUM DIBAYAR/DP/LUNAS, barcode nomor nota, lalu tulisan bawah nota
yang bisa diubah admin).

- **Pelanggan datang langsung / WhatsApp**: form kasir di menu Nota / SPK
  (nama, No WA, sumber, petugas/FO, tanggal ambil, item bebas
  tambah/hapus baris, diskon, ongkir, status bayar + nominal DP,
  metode bayar, catatan). Item juga bisa **dipilih dari katalog
  website**: pencarian hanya menampilkan produk yang tampil di website
  (produk lama terbit + 183 Shopee dengan override editan, visibilitas
  dihormati), pilih varian bila ada (pencarian varian bila >12), harga
  satuan + qty minimal varian terisi otomatis dan tetap bisa diubah;
  beberapa produk katalog bisa dicampur item bebas dalam satu nota.
  Harga tersimpan adalah harga yang tampil di form saat disimpan.
  Nama petugas dan lebar kertas diingat di perangkat. Daftar nota bisa
  dicari (nomor/nama/No WA), dicetak ulang, diubah status bayarnya
  (DP → LUNAS, riwayat tercatat), atau dibatalkan (record tetap ada,
  nomor tidak dipakai ulang).
- **Pelanggan website — nota otomatis**: begitu checkout berhasil,
  server langsung menerbitkan nota pesanan itu (sumber WEBSITE, BELUM
  DIBAYAR) dan nota muncul di daftar Nota / SPK tanpa klik admin.
  `checkoutId` dari browser membuat retry/klik dobel checkout
  idempoten (pesanan + nota yang sama, pemetaan
  `checkout-request:<id>` 7 hari). Kegagalan menerbitkan nota tidak
  menggagalkan pesanan: dicatat di `order.notaError`, tombol **Cetak
  Nota / SPK** di detail pesanan menjadi fallback penerbitan. Isi nota
  — item + varian/spek, ongkir, total final bila sudah diisi
  (selisihnya tampil sebagai penyesuaian), total hanya ditandai sementara
  bila ada item tanya harga atau ongkir ekspedisi belum diketahui
  dan total final belum diisi; semua item berharga + ongkir
  diketahui (atau ambil sendiri) adalah total pasti, status LUNAS untuk pesanan
  dibayar/produksi/dikirim/selesai dan BELUM DIBAYAR untuk
  baru/dikonfirmasi — disegarkan dari pesanan terakhir saat pesanan
  diubah admin dan saat dicetak ulang. Nomor nota persisten per
  pesanan (`nota-by-order:<nomor pesanan>` + `order.notaNumber`) dan
  tampil ke pembeli di halaman sukses checkout, pesan WhatsApp, dan
  Lacak Pesanan. Pesanan lama tanpa nota tidak diterbitkan massal;
  nomornya dibuat saat pertama dicetak.
- **Cetak otomatis (opsional)**: toast pesanan baru di tab admin memuat
  nomor nota + tombol **Cetak Nota**. Sakelar **Cetak nota otomatis
  saat pesanan masuk** di menu Pesanan Masuk (localStorage perangkat,
  awalnya mati): bila menyala dan tab admin terbuka/login, pesanan
  baru membuka dialog cetak nota lewat iframe tersembunyi di tab yang
  sama (bukan popup, jadi tidak kena popup blocker; antrean menunggu
  `afterprint`). Dialog Chrome tetap dikonfirmasi manual (Enter) —
  browser tidak mencetak diam-diam, dan tidak jalan saat tab tertutup.
- **Penomoran**: format `COP-MFO-MMYY-XXXX` (mis. `COP-MFO-1226-0390`),
  satu urutan bersama nota website dan manual dari counter server
  `nota-counter` dengan kunci + verifikasi anti-dobel. Record nota di
  KV `nota:<nomor>`.
- **API** `/api/nota` semua hanya sesi admin (tanpa login 401):
  `GET` daftar, `POST` buat manual, `POST ?action=from-order&id=…`
  nota pesanan website, `GET ?action=print&id=…&width=80|58` HTML nota
  siap cetak, `GET ?action=download&id=…&width=80|58` unduh PDF nota
  thermal (vektor, dibuat server tanpa pustaka luar, nama file
  `nota-COP-MFO-….pdf`), `PATCH ?id=…` status bayar/DP/metode/catatan/deadline,
  `DELETE ?id=…` batalkan, `GET|PUT ?action=settings` tulisan bawah
  nota. Validasi server: qty/harga/diskon/ongkir
  tidak negatif, DP > Rp0 dan tidak melebihi total.
- **Tulisan bawah nota**: kotak **✏️ Tulisan bawah nota** di menu
  Nota / SPK mengubah teks di bawah barcode (maks 12 baris/1000
  karakter, boleh kosong), tersimpan di KV `nota-settings`, langsung
  berlaku untuk nota website + manual pada cetak HTML, PDF, dan PNG.
  Default: pembayaran hanya melalui rekening BCA a/n Tri Kurniaty
  8530201563, terima kasih + konfirmasi sebelum pengambilan, dan
  alamat On Maps Cetak Online Palembang. Teks lama "silakan bayar di
  kasir", kotak simpan struk, dan footer alamat/WA/jam sudah dihapus.
- **Cetak**: `@page` lebar persis 80/58 mm margin 0, tinggi halaman
  mengikuti isi nota (satu lembar thermal mengalir, tidak terpotong),
  tombol tidak ikut tercetak. Di dialog cetak Chrome pilih kertas
  80 mm (atau 58 mm), skala 100%, matikan Header dan footer.
- **Download nota**: tombol **⬇ Download Nota (PDF)** ada di halaman
  cetak nota, tiap baris daftar Nota / SPK, dan kotak Nota / SPK detail
  pesanan website — file PDF thermal 80/58 mm langsung terunduh
  (bukan dialog cetak) dengan isi sama seperti nota cetak ringkas.
  Tombol **⬇ Gambar (PNG)** di tempat yang sama mengunduh gambar nota
  (dirender browser dari halaman nota, tanpa CDN) untuk dikirim ke
  pelanggan via WhatsApp. Unduhan tetap wajib login admin; tidak ada
  tautan publik nota berisi data pelanggan.

## Efek toko tahap 1-2 + titik kembali (28 Desember 2026)

- **Titik kembali** sebelum perubahan ini: cabang GitHub
  `titik-kembali-2026-12-28-sebelum-efek` menunjuk commit
  `0a6534b88d6cbfeb4b074f76195767b0bc16d5e1`, plus arsip lokal
  `~/workspace/titik-kembali/` (tar.gz + CARA-KEMBALI.md). Erik cukup
  bilang "kembalikan ke titik kembali"; data KV/admin tidak berubah.
- **Tahap 1**: animasi masuk halus (IntersectionObserver, hormat
  `prefers-reduced-motion`), hover kartu lembut di desktop, carousel
  **Produk Pilihan** (satu wakil tiap kategori tampil, geser otomatis,
  titik indikator, tombol sebelum/sesudah, geser jari), strip
  kepercayaan jujur (cek file gratis, desain dibantu, kirim
  se-Indonesia, respon cepat WhatsApp), navigasi bawah HP
  (Beranda/Katalog/Keranjang/Lacak/WhatsApp).
- **Tahap 2**: banner promo countdown diatur di admin menu **Promo**
  (judul, teks, tombol/tautan, mulai & berakhir, tampil/sembunyi),
  tersimpan KV `promo-banner` lewat `/api/promo`, langsung berlaku,
  bawaan mati/sembunyi, hilang sendiri setelah berakhir. GET publik
  hanya promo aktif; PUT wajib sesi admin.
