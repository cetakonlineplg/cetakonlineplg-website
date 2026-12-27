// DIHASILKAN OTOMATIS dari products-data.js oleh scripts/sync-server-prices.mjs.
// JANGAN edit manual. Setelah mengubah products-data.js jalankan:
//   node scripts/sync-server-prices.mjs
// Dipakai server hanya bila katalog KV kosong; katalog terbit admin (KV)
// selalu menang. Berisi harga sah agar server tidak percaya harga browser.
export const FALLBACK_PRICE_CATALOG = {
  "undangan-pernikahan": {
    "name": "Undangan Pernikahan",
    "cat": "kartu-undangan",
    "price": null,
    "weightGram": 200,
    "active": true,
    "image": "images/undangan-pernikahan.webp"
  },
  "kartu-nama-standar": {
    "name": "Kartu Nama Standar",
    "cat": "kartu-undangan",
    "price": 15000,
    "weightGram": 200,
    "active": true,
    "image": "images/kartu-nama-standar.webp"
  },
  "kartu-nama-tekstur-fancy": {
    "name": "Kartu Nama Tekstur Fancy",
    "cat": "kartu-undangan",
    "price": 30000,
    "weightGram": 200,
    "active": true,
    "image": "images/kartu-nama-tekstur-fancy.webp"
  },
  "kartu-nama-hotprint-emboss": {
    "name": "Kartu Nama Hotprint & Emboss",
    "cat": "kartu-undangan",
    "price": 200000,
    "weightGram": 200,
    "active": true,
    "image": "images/kartu-nama-hotprint-emboss.webp"
  },
  "kartu-nama-uv-spot": {
    "name": "Kartu Nama UV Spot",
    "cat": "kartu-undangan",
    "price": 140000,
    "weightGram": 200,
    "active": true,
    "image": "images/kartu-nama-uv-spot.webp"
  },
  "kartu-nama-plastik": {
    "name": "Kartu Nama Plastik",
    "cat": "kartu-undangan",
    "price": 130000,
    "weightGram": 200,
    "active": true,
    "image": "images/kartu-nama-plastik.webp"
  },
  "kartu-pelajar": {
    "name": "Kartu Pelajar",
    "cat": "kartu-undangan",
    "price": 25000,
    "weightGram": 200,
    "active": true,
    "image": "images/kartu-pelajar.webp"
  },
  "kartu-ucapan-terima-kasih": {
    "name": "Kartu Ucapan Terima Kasih",
    "cat": "kartu-undangan",
    "price": null,
    "weightGram": 200,
    "active": true,
    "image": "images/kartu-ucapan-terima-kasih.webp"
  },
  "stiker-bontak-kertas": {
    "name": "Stiker Bontak (Kertas)",
    "cat": "stiker-label",
    "price": 6500,
    "weightGram": 100,
    "active": true,
    "image": "images/stiker-bontak-kertas.webp"
  },
  "stiker-vinyl-plastik": {
    "name": "Stiker Vinyl (Plastik)",
    "cat": "stiker-label",
    "price": 13000,
    "weightGram": 100,
    "active": true,
    "image": "images/stiker-vinyl-plastik.webp"
  },
  "stiker-metalik": {
    "name": "Stiker Metalik",
    "cat": "stiker-label",
    "price": 20000,
    "weightGram": 100,
    "active": true,
    "image": "images/stiker-metalik.webp"
  },
  "stiker-hologram": {
    "name": "Stiker Hologram",
    "cat": "stiker-label",
    "price": 20000,
    "weightGram": 100,
    "active": true,
    "image": "images/stiker-hologram.webp"
  },
  "stiker-segel-pecah-telur": {
    "name": "Stiker Segel Pecah Telur",
    "cat": "stiker-label",
    "price": 52000,
    "weightGram": 100,
    "active": true,
    "image": "images/stiker-segel-pecah-telur.webp"
  },
  "stiker-kraft": {
    "name": "Stiker Kraft",
    "cat": "stiker-label",
    "price": 10000,
    "weightGram": 100,
    "active": true,
    "image": "images/stiker-kraft.webp"
  },
  "cutting-stiker": {
    "name": "Cutting Stiker",
    "cat": "stiker-label",
    "price": 100000,
    "weightGram": 100,
    "active": true,
    "image": "images/cutting-stiker.webp"
  },
  "stiker-kain-satin-taffeta": {
    "name": "Stiker Kain Satin & Taffeta",
    "cat": "stiker-label",
    "price": 20000,
    "weightGram": 100,
    "active": true,
    "image": "images/stiker-kain-satin-taffeta.webp"
  },
  "spanduk-banner-backdrop-vinyl-outdoor": {
    "name": "Spanduk/Banner/Backdrop Vinyl Outdoor",
    "cat": "spanduk-bendera",
    "price": 20000,
    "weightGram": 500,
    "active": true,
    "image": "images/spanduk-banner-backdrop-vinyl-outdoor.webp"
  },
  "spanduk-kain": {
    "name": "Spanduk Kain",
    "cat": "spanduk-bendera",
    "price": 40000,
    "weightGram": 500,
    "active": true,
    "image": "images/spanduk-kain.webp"
  },
  "umbul-umbul-penjor-kain": {
    "name": "Umbul-Umbul/Penjor Kain",
    "cat": "spanduk-bendera",
    "price": 40000,
    "weightGram": 500,
    "active": true,
    "image": "images/umbul-umbul-penjor-kain.webp"
  },
  "bendera-kain": {
    "name": "Bendera Kain",
    "cat": "spanduk-bendera",
    "price": 40000,
    "weightGram": 500,
    "active": true,
    "image": "images/bendera-kain.webp"
  },
  "roll-banner": {
    "name": "Roll Banner",
    "cat": "display",
    "price": 220000,
    "weightGram": 1000,
    "active": true,
    "image": "images/roll-banner.webp"
  },
  "x-banner": {
    "name": "X Banner",
    "cat": "display",
    "price": 60000,
    "weightGram": 1000,
    "active": true,
    "image": "images/x-banner.webp"
  },
  "tripod-banner": {
    "name": "Tripod Banner",
    "cat": "display",
    "price": null,
    "weightGram": 1000,
    "active": true,
    "image": "images/tripod-banner.webp"
  },
  "door-frame": {
    "name": "Door Frame",
    "cat": "display",
    "price": 220000,
    "weightGram": 1000,
    "active": true,
    "image": "images/door-frame.webp"
  },
  "mini-x-banner": {
    "name": "Mini X Banner",
    "cat": "display",
    "price": 19000,
    "weightGram": 1000,
    "active": true,
    "image": "images/mini-x-banner.webp"
  },
  "giant-banner-stand": {
    "name": "Giant Banner Stand",
    "cat": "display",
    "price": 1500000,
    "weightGram": 1000,
    "active": true,
    "image": "images/giant-banner-stand.webp"
  },
  "event-desk": {
    "name": "Event Desk",
    "cat": "display",
    "price": 1250000,
    "weightGram": 1000,
    "active": true,
    "image": "images/event-desk.webp"
  },
  "meja-polycontour": {
    "name": "Meja Polycontour",
    "cat": "display",
    "price": 2200000,
    "weightGram": 1000,
    "active": true,
    "image": "images/meja-polycontour.webp"
  },
  "backwall-backdrop-portable": {
    "name": "Backwall/Backdrop Portable",
    "cat": "display",
    "price": 4750000,
    "weightGram": 1000,
    "active": true,
    "image": "images/backwall-backdrop-portable.webp"
  },
  "kalender-dinding-digital-print": {
    "name": "Kalender Dinding Digital Print",
    "cat": "kalender",
    "price": 12000,
    "weightGram": 300,
    "active": true,
    "image": "images/kalender-dinding-digital-print.webp"
  },
  "kalender-dinding-big-order-offset": {
    "name": "Kalender Dinding Big Order (Offset)",
    "cat": "kalender",
    "price": 700,
    "weightGram": 300,
    "active": true,
    "image": "images/kalender-dinding-big-order-offset.webp"
  },
  "kalender-meja": {
    "name": "Kalender Meja",
    "cat": "kalender",
    "price": 27000,
    "weightGram": 300,
    "active": true,
    "image": "images/kalender-meja.webp"
  },
  "kalender-poster-digital-print": {
    "name": "Kalender Poster Digital Print",
    "cat": "kalender",
    "price": 5500,
    "weightGram": 300,
    "active": true,
    "image": "images/kalender-poster-digital-print.webp"
  },
  "kalender-harian": {
    "name": "Kalender Harian",
    "cat": "kalender",
    "price": 50000,
    "weightGram": 300,
    "active": true,
    "image": "images/kalender-harian.webp"
  },
  "buku-yasin-tahlil": {
    "name": "Buku Yasin & Tahlil",
    "cat": "buku",
    "price": 7000,
    "weightGram": 300,
    "active": true,
    "image": "images/buku-yasin-tahlil.webp"
  },
  "buku-tamu": {
    "name": "Buku Tamu",
    "cat": "buku",
    "price": null,
    "weightGram": 300,
    "active": true,
    "image": "images/buku-tamu.webp"
  },
  "buku-kenangan-sekolah-yearbook": {
    "name": "Buku Kenangan Sekolah (Yearbook)",
    "cat": "buku",
    "price": 16000,
    "weightGram": 300,
    "active": true,
    "image": "images/buku-kenangan-sekolah-yearbook.webp"
  },
  "buku-a5": {
    "name": "Buku A5",
    "cat": "buku",
    "price": 10500,
    "weightGram": 300,
    "active": true,
    "image": "images/buku-a5.webp"
  },
  "buku-a4": {
    "name": "Buku A4",
    "cat": "buku",
    "price": 14000,
    "weightGram": 300,
    "active": true,
    "image": "images/buku-a4.webp"
  },
  "buku-saku-a6": {
    "name": "Buku Saku A6",
    "cat": "buku",
    "price": 8500,
    "weightGram": 300,
    "active": true,
    "image": "images/buku-saku-a6.webp"
  },
  "amplop": {
    "name": "Amplop",
    "cat": "stationery",
    "price": 4250,
    "weightGram": 200,
    "active": true,
    "image": "images/amplop.webp"
  },
  "amplop-angpao": {
    "name": "Amplop Angpao",
    "cat": "stationery",
    "price": 26000,
    "weightGram": 200,
    "active": true,
    "image": "images/amplop-angpao.webp"
  },
  "kop-surat": {
    "name": "Kop Surat",
    "cat": "stationery",
    "price": 2200,
    "weightGram": 200,
    "active": true,
    "image": "images/kop-surat.webp"
  },
  "map-folder": {
    "name": "Map Folder",
    "cat": "stationery",
    "price": null,
    "weightGram": 200,
    "active": true,
    "image": "images/map-folder.webp"
  },
  "nota-surat-jalan-faktur-ncr": {
    "name": "Nota/Surat Jalan/Faktur NCR",
    "cat": "stationery",
    "price": 170000,
    "weightGram": 200,
    "active": true,
    "image": "images/nota-surat-jalan-faktur-ncr.webp"
  },
  "notebook-blocknotes": {
    "name": "Notebook/Blocknotes",
    "cat": "stationery",
    "price": 4100,
    "weightGram": 200,
    "active": true,
    "image": "images/notebook-blocknotes.webp"
  },
  "sertifikat-piagam": {
    "name": "Sertifikat & Piagam",
    "cat": "stationery",
    "price": 1700,
    "weightGram": 200,
    "active": true,
    "image": "images/sertifikat-piagam.webp"
  },
  "formulir": {
    "name": "Formulir",
    "cat": "stationery",
    "price": 170000,
    "weightGram": 200,
    "active": true,
    "image": "images/formulir.webp"
  },
  "stempel": {
    "name": "Stempel",
    "cat": "stationery",
    "price": null,
    "weightGram": 200,
    "active": true,
    "image": "images/stempel.webp"
  },
  "brosur-flyer": {
    "name": "Brosur & Flyer",
    "cat": "materi-promosi",
    "price": 625,
    "weightGram": 200,
    "active": true,
    "image": "images/brosur-flyer.webp"
  },
  "poster": {
    "name": "Poster",
    "cat": "materi-promosi",
    "price": 2500,
    "weightGram": 200,
    "active": true,
    "image": "images/poster.webp"
  },
  "kartu-member": {
    "name": "Kartu Member",
    "cat": "materi-promosi",
    "price": 25000,
    "weightGram": 200,
    "active": true,
    "image": "images/kartu-member.webp"
  },
  "kartu-member-embos": {
    "name": "Kartu Member Embos",
    "cat": "materi-promosi",
    "price": 26000,
    "weightGram": 200,
    "active": true,
    "image": "images/kartu-member-embos.webp"
  },
  "kupon-voucher": {
    "name": "Kupon/Voucher",
    "cat": "materi-promosi",
    "price": 4500,
    "weightGram": 200,
    "active": true,
    "image": "images/kupon-voucher.webp"
  },
  "tent-card": {
    "name": "Tent Card",
    "cat": "materi-promosi",
    "price": 3200,
    "weightGram": 200,
    "active": true,
    "image": "images/tent-card.webp"
  },
  "wobbler": {
    "name": "Wobbler",
    "cat": "materi-promosi",
    "price": 2500,
    "weightGram": 200,
    "active": true,
    "image": "images/wobbler.webp"
  },
  "snack-box-kotak-kue": {
    "name": "Snack Box/Kotak Kue",
    "cat": "packaging",
    "price": null,
    "weightGram": 500,
    "active": true,
    "image": "images/snack-box-kotak-kue.webp"
  },
  "kotak-nasi-catering-box": {
    "name": "Kotak Nasi/Catering Box",
    "cat": "packaging",
    "price": null,
    "weightGram": 500,
    "active": true,
    "image": "images/kotak-nasi-catering-box.webp"
  },
  "dus-kebab": {
    "name": "Dus Kebab",
    "cat": "packaging",
    "price": null,
    "weightGram": 500,
    "active": true,
    "image": "images/dus-kebab.webp"
  },
  "toast-box": {
    "name": "Toast Box",
    "cat": "packaging",
    "price": null,
    "weightGram": 500,
    "active": true,
    "image": "images/toast-box.webp"
  },
  "toast-tray": {
    "name": "Toast Tray",
    "cat": "packaging",
    "price": null,
    "weightGram": 500,
    "active": true,
    "image": "images/toast-tray.webp"
  },
  "dus-burger": {
    "name": "Dus Burger",
    "cat": "packaging",
    "price": null,
    "weightGram": 500,
    "active": true,
    "image": "images/dus-burger.webp"
  },
  "dus-donat": {
    "name": "Dus Donat",
    "cat": "packaging",
    "price": null,
    "weightGram": 500,
    "active": true,
    "image": "images/dus-donat.webp"
  },
  "pin-peniti": {
    "name": "Pin Peniti",
    "cat": "merchandise",
    "price": 7000,
    "weightGram": 300,
    "active": true,
    "image": "images/pin-peniti.webp"
  },
  "kipas-promosi": {
    "name": "Kipas Promosi",
    "cat": "merchandise",
    "price": 7500,
    "weightGram": 300,
    "active": true,
    "image": "images/kipas-promosi.webp"
  },
  "mug-custom": {
    "name": "Mug Custom",
    "cat": "merchandise",
    "price": 20000,
    "weightGram": 300,
    "active": true,
    "image": "images/mug-custom.webp"
  },
  "tumbler-stainless": {
    "name": "Tumbler Stainless",
    "cat": "merchandise",
    "price": 45000,
    "weightGram": 300,
    "active": true,
    "image": "images/tumbler-stainless.webp"
  },
  "jam-dinding": {
    "name": "Jam Dinding",
    "cat": "merchandise",
    "price": 50000,
    "weightGram": 300,
    "active": true,
    "image": "images/jam-dinding.webp"
  },
  "print-a3": {
    "name": "Print A3+",
    "cat": "print",
    "price": 3500,
    "weightGram": 200,
    "active": true,
    "image": "images/print-a3.webp"
  },
  "print-xl-a3": {
    "name": "Print XL A3+",
    "cat": "print",
    "price": 7500,
    "weightGram": 200,
    "active": true,
    "image": "images/print-xl-a3.webp"
  },
  "print-indoor-ecosolvent": {
    "name": "Print Indoor Ecosolvent",
    "cat": "print",
    "price": 40000,
    "weightGram": 200,
    "active": true,
    "image": "images/print-indoor-ecosolvent.webp"
  },
  "print-kain-sublim": {
    "name": "Print Kain Sublim",
    "cat": "print",
    "price": 40000,
    "weightGram": 200,
    "active": true,
    "image": "images/print-kain-sublim.webp"
  },
  "stiker-label-atk": {
    "name": "Stiker Label ATK",
    "cat": "sekolah",
    "price": 4000,
    "weightGram": 300,
    "active": true,
    "image": "images/stiker-label-atk.webp"
  },
  "stiker-label-nama": {
    "name": "Stiker Label Nama",
    "cat": "sekolah",
    "price": 2500,
    "weightGram": 300,
    "active": true,
    "image": "images/stiker-label-nama.webp"
  },
  "buku-tulis-custom": {
    "name": "Buku Tulis Custom",
    "cat": "sekolah",
    "price": 15000,
    "weightGram": 300,
    "active": true,
    "image": "images/buku-tulis-custom.webp"
  },
  "map-rapor": {
    "name": "Map Rapor",
    "cat": "sekolah",
    "price": 24250,
    "weightGram": 300,
    "active": true,
    "image": "images/map-rapor.webp"
  },
  "cover-map-ijazah": {
    "name": "Cover Map Ijazah",
    "cat": "sekolah",
    "price": 25000,
    "weightGram": 300,
    "active": true,
    "image": "images/cover-map-ijazah.webp"
  },
  "hangtag": {
    "name": "Hangtag",
    "cat": "hangtag",
    "price": 12500,
    "weightGram": 100,
    "active": true,
    "image": "images/hangtag.webp"
  },
  "sleeve-paperbelt": {
    "name": "Sleeve Paperbelt",
    "cat": "hangtag",
    "price": 615,
    "weightGram": 100,
    "active": true,
    "image": "images/sleeve-paperbelt.webp"
  },
  "door-hanger": {
    "name": "Door Hanger",
    "cat": "hangtag",
    "price": 1200,
    "weightGram": 100,
    "active": true,
    "image": "images/door-hanger.webp"
  }
};
