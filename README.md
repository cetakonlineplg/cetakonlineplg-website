# Cetak Online PLG — Website Percetakan

Website statis satu halaman untuk **Cetak Online PLG** (percetakan di Palembang),
domain [cetakonlineplg.my.id](https://cetakonlineplg.my.id/).
Tanpa framework dan tanpa build step: cukup HTML, CSS, dan JavaScript kecil.

## Isi folder

| File | Fungsi |
| --- | --- |
| `index.html` | Seluruh isi halaman (hero, layanan, cara pesan, Shopee, FAQ, footer) |
| `styles.css` | Tampilan: tema cetak CMYK di atas kertas terang, responsif mobile-first |
| `script.js` | Skrip kecil (tahun footer otomatis) |
| `favicon.svg` | Ikon tab browser (kotak CMYK) |
| `.gitignore` | File yang tidak ikut disimpan ke Git |

## Cara edit

- **Teks & layanan**: edit `index.html`. Setiap layanan ada di dalam `<li class="service">…</li>`.
- **Nomor WhatsApp**: cari `6285758444703` di `index.html` lalu ganti semuanya.
  Teks pesan otomatis ada di parameter `?text=…` (sudah di-URL-encode).
- **Link Shopee**: cari `shopee.co.id/cetakonlineplg` di `index.html`.
- **Warna & tampilan**: ubah variabel di bagian atas `styles.css` (`--cyan`, `--magenta`, `--yellow`, `--ink`, `--paper`).
- **Alamat toko / jam buka**: saat ini sengaja tidak ditulis (belum ada data pasti).
  Kalau sudah ada, tambahkan di bagian FAQ dan footer `index.html`.

## Cara lihat hasil edit di komputer

Buka `index.html` langsung di browser, atau jalankan server kecil:

```bash
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

## Cara deploy (Cloudflare Pages)

1. Push perubahan ke branch `main` di GitHub.
2. Cloudflare Pages yang terhubung ke repo ini akan deploy otomatis.
   - Build command: *(kosong)*
   - Build output directory: `/` (root)
3. Domain `cetakonlineplg.my.id` diarahkan ke proyek Pages tersebut
   lewat menu Custom domains di Cloudflare.

Catatan: website ini terpisah total dari hosting/domain lain. Jangan mengubah
pengaturan domain atau hosting website lain saat deploy situs ini.

## Kontak usaha

- WhatsApp: 0857-5844-4703
- Shopee: https://shopee.co.id/cetakonlineplg
