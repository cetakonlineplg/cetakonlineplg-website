// Data katalog AWAL/CADANGAN Cetak Online PLG.
// Data live diatur lewat dashboard admin (admin.html, login email+password)
// dan tersimpan di Cloudflare KV; halaman utama mengambilnya dari /api/catalog.
// File ini dipakai bila KV kosong/API tidak terjangkau. Jangan edit manual
// kecuali perlu — perubahan di sini tidak menimpa data live di KV.
// price: angka rupiah harga awal ("Mulai dari Rp…") atau null = "Tanya harga".
// image: URL gambar atau data URL hasil upload admin; kosong = ilustrasi SVG bawaan.
// active: false = produk disembunyikan dari katalog.
// payment: info pembayaran (QR DANA + rekening bank), bisa diubah di admin.
// shipping: info pengiriman (ekspedisi + link cek tarif/lacak resi), bisa diubah di admin.
// weightGram: berat perkiraan per item (gram) untuk hitung ongkir otomatis;
// produk per m² dihitung per m². Bisa diubah per produk di admin.
window.CATALOG_DATA = {
  "categories": [
    {
      "id": "kartu-undangan",
      "name": "Kartu & Undangan",
      "art": "invite",
      "palette": 1
    },
    {
      "id": "stiker-label",
      "name": "Stiker & Label",
      "art": "stickerRound",
      "palette": 0
    },
    {
      "id": "spanduk-bendera",
      "name": "Spanduk, Umbul & Bendera",
      "art": "banner",
      "palette": 3
    },
    {
      "id": "display",
      "name": "Display Promosi",
      "art": "xbanner",
      "palette": 0
    },
    {
      "id": "kalender",
      "name": "Kalender",
      "art": "calendar",
      "palette": 2
    },
    {
      "id": "buku",
      "name": "Buku",
      "art": "book",
      "palette": 4
    },
    {
      "id": "stationery",
      "name": "Stationery & Amplop",
      "art": "envelope",
      "palette": 0
    },
    {
      "id": "materi-promosi",
      "name": "Materi Promosi",
      "art": "brochure",
      "palette": 1
    },
    {
      "id": "packaging",
      "name": "Packaging & Kemasan",
      "art": "box",
      "palette": 2
    },
    {
      "id": "merchandise",
      "name": "Merchandise",
      "art": "mug",
      "palette": 3
    },
    {
      "id": "print",
      "name": "Print Kertas & Large Format",
      "art": "doc",
      "palette": 0
    },
    {
      "id": "sekolah",
      "name": "Kebutuhan Sekolah",
      "art": "certificate",
      "palette": 4
    },
    {
      "id": "hangtag",
      "name": "Hangtag & Sleeve",
      "art": "hangtag",
      "palette": 1
    }
  ],
  "payment": {
    "qrImage": "images/qris-dana.png",
    "qrLabel": "DANA",
    "bankName": "BCA",
    "accountNumber": "8530375120",
    "accountHolder": "TRI KURNIATY",
    "note": "Setelah pembayaran, kirim bukti transfer/scan ke WhatsApp kami agar pesanan segera diproses. Produksi dimulai setelah pembayaran terkonfirmasi."
  },
  "shipping": {
    "originCity": "Sematang Borang",
    "originAddress": "Jl. Kencana IX No.22, Lebong Gajah, Kec. Sematang Borang, Kota Palembang, Sumatera Selatan 30961",
    "note": "Ongkir dihitung dari berat/volume paket setelah packing. Tarif yang dicek sendiri di situs ekspedisi hanya estimasi — ongkir final dikonfirmasi lewat WhatsApp sebelum pembayaran. Nomor resi dikirim lewat WhatsApp setelah paket diserahkan ke ekspedisi.",
    "couriers": [
      {
        "id": "jnt-reg",
        "name": "J&T Express",
        "type": "Reguler",
        "desc": "Untuk paket kecil sampai sedang.",
        "active": true,
        "tariffUrl": "https://jet.co.id/rates",
        "trackingUrl": "https://jet.co.id/track"
      },
      {
        "id": "jnt-cargo",
        "name": "J&T Cargo",
        "type": "Cargo",
        "desc": "Untuk paket besar/berat (minimum 10 kg), lebih hemat per kg.",
        "active": true,
        "tariffUrl": "https://www.jtcargo.id/",
        "trackingUrl": "https://www.jtcargo.id/"
      },
      {
        "id": "jne-reg",
        "name": "JNE Reguler",
        "type": "Reguler",
        "desc": "Untuk paket kecil sampai sedang.",
        "active": true,
        "tariffUrl": "https://www.jne.co.id/id/tracking/tarif",
        "trackingUrl": "https://www.jne.co.id/id/tracking/trace"
      },
      {
        "id": "jne-jtr",
        "name": "JNE Trucking (JTR)",
        "type": "Cargo",
        "desc": "Cargo untuk paket besar/berat, lebih hemat per kg.",
        "active": true,
        "tariffUrl": "https://www.jne.co.id/id/tracking/tarif",
        "trackingUrl": "https://www.jne.co.id/id/tracking/trace"
      }
    ]
  },
  "products": [
    {
      "slug": "undangan-pernikahan",
      "name": "Undangan Pernikahan",
      "cat": "kartu-undangan",
      "desc": "Undangan cetak untuk hari bahagia, desain bisa dibantu dari data mempelai.",
      "art": "invite",
      "label": "UNDANGAN",
      "palette": 1,
      "price": null,
      "image": "images/undangan-pernikahan.webp",
      "active": true,
      "images": [
        "images/undangan-pernikahan.webp",
        "images/undangan-pernikahan-2.webp",
        "images/undangan-pernikahan-3.webp",
        "images/undangan-pernikahan-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kartu-nama-standar",
      "name": "Kartu Nama Standar",
      "cat": "kartu-undangan",
      "desc": "Kartu nama art paper untuk usaha dan pribadi, satu atau dua sisi.",
      "art": "card",
      "label": "KARTU NAMA",
      "palette": 0,
      "price": 15000,
      "image": "images/kartu-nama-standar.webp",
      "active": true,
      "images": [
        "images/kartu-nama-standar.webp",
        "images/kartu-nama-standar-2.webp",
        "images/kartu-nama-standar-3.webp",
        "images/kartu-nama-standar-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kartu-nama-tekstur-fancy",
      "name": "Kartu Nama Tekstur Fancy",
      "cat": "kartu-undangan",
      "desc": "Kartu nama kertas bertekstur, terasa lebih premium di tangan.",
      "art": "card",
      "label": "FANCY",
      "palette": 2,
      "price": 30000,
      "image": "images/kartu-nama-tekstur-fancy.webp",
      "active": true,
      "images": [
        "images/kartu-nama-tekstur-fancy.webp",
        "images/kartu-nama-tekstur-fancy-2.webp",
        "images/kartu-nama-tekstur-fancy-3.webp",
        "images/kartu-nama-tekstur-fancy-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kartu-nama-hotprint-emboss",
      "name": "Kartu Nama Hotprint & Emboss",
      "cat": "kartu-undangan",
      "desc": "Logo dan nama timbul dengan aksen foil mengkilap.",
      "art": "card",
      "label": "HOTPRINT",
      "palette": 4,
      "price": 200000,
      "image": "images/kartu-nama-hotprint-emboss.webp",
      "active": true,
      "images": [
        "images/kartu-nama-hotprint-emboss.webp",
        "images/kartu-nama-hotprint-emboss-2.webp",
        "images/kartu-nama-hotprint-emboss-3.webp",
        "images/kartu-nama-hotprint-emboss-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kartu-nama-uv-spot",
      "name": "Kartu Nama UV Spot",
      "cat": "kartu-undangan",
      "desc": "Bagian tertentu dibuat mengkilap di atas dasar doff.",
      "art": "card",
      "label": "UV SPOT",
      "palette": 3,
      "price": 140000,
      "image": "images/kartu-nama-uv-spot.webp",
      "active": true,
      "images": [
        "images/kartu-nama-uv-spot.webp",
        "images/kartu-nama-uv-spot-2.webp",
        "images/kartu-nama-uv-spot-3.webp",
        "images/kartu-nama-uv-spot-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kartu-nama-plastik",
      "name": "Kartu Nama Plastik",
      "cat": "kartu-undangan",
      "desc": "Kartu nama bahan plastik, awet dan tidak mudah rusak.",
      "art": "idcard",
      "label": "PLASTIK",
      "palette": 0,
      "price": 130000,
      "image": "images/kartu-nama-plastik.webp",
      "active": true,
      "images": [
        "images/kartu-nama-plastik.webp",
        "images/kartu-nama-plastik-2.webp",
        "images/kartu-nama-plastik-3.webp",
        "images/kartu-nama-plastik-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kartu-pelajar",
      "name": "Kartu Pelajar",
      "cat": "kartu-undangan",
      "desc": "Kartu identitas siswa dengan foto dan data sekolah.",
      "art": "idcard",
      "label": "KARTU PELAJAR",
      "palette": 0,
      "price": 25000,
      "image": "images/kartu-pelajar.webp",
      "active": true,
      "images": [
        "images/kartu-pelajar.webp",
        "images/kartu-pelajar-2.webp",
        "images/kartu-pelajar-3.webp",
        "images/kartu-pelajar-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kartu-ucapan-terima-kasih",
      "name": "Kartu Ucapan Terima Kasih",
      "cat": "kartu-undangan",
      "desc": "Kartu ucapan untuk souvenir dan bingkisan, nama pilihan sendiri.",
      "art": "card",
      "label": "TERIMA KASIH",
      "palette": 1,
      "price": null,
      "image": "images/kartu-ucapan-terima-kasih.webp",
      "active": true,
      "images": [
        "images/kartu-ucapan-terima-kasih.webp",
        "images/kartu-ucapan-terima-kasih-2.webp",
        "images/kartu-ucapan-terima-kasih-3.webp",
        "images/kartu-ucapan-terima-kasih-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "stiker-bontak-kertas",
      "name": "Stiker Bontak (Kertas)",
      "cat": "stiker-label",
      "desc": "Stiker kertas ekonomis untuk label kemasan dan segel produk.",
      "art": "stickerRect",
      "label": "STIKER BONTAK",
      "palette": 2,
      "price": 6500,
      "image": "images/stiker-bontak-kertas.webp",
      "active": true,
      "images": [
        "images/stiker-bontak-kertas.webp",
        "images/stiker-bontak-kertas-2.webp",
        "images/stiker-bontak-kertas-3.webp",
        "images/stiker-bontak-kertas-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "stiker-vinyl-plastik",
      "name": "Stiker Vinyl (Plastik)",
      "cat": "stiker-label",
      "desc": "Stiker tahan air untuk label produk, botol, dan luar ruang.",
      "art": "stickerRound",
      "label": "STIKER VINYL",
      "palette": 0,
      "price": 13000,
      "image": "images/stiker-vinyl-plastik.webp",
      "active": true,
      "images": [
        "images/stiker-vinyl-plastik.webp",
        "images/stiker-vinyl-plastik-2.webp",
        "images/stiker-vinyl-plastik-3.webp",
        "images/stiker-vinyl-plastik-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "stiker-metalik",
      "name": "Stiker Metalik",
      "cat": "stiker-label",
      "desc": "Stiker efek metal mengkilap untuk kemasan premium.",
      "art": "stickerRound",
      "label": "METALIK",
      "palette": 2,
      "price": 20000,
      "image": "images/stiker-metalik.webp",
      "active": true,
      "images": [
        "images/stiker-metalik.webp",
        "images/stiker-metalik-2.webp",
        "images/stiker-metalik-3.webp",
        "images/stiker-metalik-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "stiker-hologram",
      "name": "Stiker Hologram",
      "cat": "stiker-label",
      "desc": "Stiker hologram berkilau untuk label dan segel keaslian.",
      "art": "stickerRound",
      "label": "HOLOGRAM",
      "palette": 3,
      "price": 20000,
      "image": "images/stiker-hologram.webp",
      "active": true,
      "images": [
        "images/stiker-hologram.webp",
        "images/stiker-hologram-2.webp",
        "images/stiker-hologram-3.webp",
        "images/stiker-hologram-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "stiker-segel-pecah-telur",
      "name": "Stiker Segel Pecah Telur",
      "cat": "stiker-label",
      "desc": "Segel garansi yang rusak saat dibuka, untuk elektronik dan kemasan.",
      "art": "stickerRect",
      "label": "SEGEL",
      "palette": 4,
      "price": 52000,
      "image": "images/stiker-segel-pecah-telur.webp",
      "active": true,
      "images": [
        "images/stiker-segel-pecah-telur.webp",
        "images/stiker-segel-pecah-telur-2.webp",
        "images/stiker-segel-pecah-telur-3.webp",
        "images/stiker-segel-pecah-telur-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "stiker-kraft",
      "name": "Stiker Kraft",
      "cat": "stiker-label",
      "desc": "Stiker kertas kraft cokelat, cocok untuk produk homemade.",
      "art": "label",
      "label": "KRAFT",
      "palette": 2,
      "price": 10000,
      "image": "images/stiker-kraft.webp",
      "active": true,
      "images": [
        "images/stiker-kraft.webp",
        "images/stiker-kraft-2.webp",
        "images/stiker-kraft-3.webp",
        "images/stiker-kraft-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "cutting-stiker",
      "name": "Cutting Stiker",
      "cat": "stiker-label",
      "desc": "Stiker potong mengikuti bentuk desain, untuk logo dan kaca.",
      "art": "stickerCut",
      "label": "CUTTING",
      "palette": 1,
      "price": 100000,
      "image": "images/cutting-stiker.webp",
      "active": true,
      "images": [
        "images/cutting-stiker.webp",
        "images/cutting-stiker-2.webp",
        "images/cutting-stiker-3.webp",
        "images/cutting-stiker-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "stiker-kain-satin-taffeta",
      "name": "Stiker Kain Satin & Taffeta",
      "cat": "stiker-label",
      "desc": "Label kain untuk pakaian, hijab, dan produk fashion.",
      "art": "label",
      "label": "LABEL KAIN",
      "palette": 1,
      "price": 20000,
      "image": "images/stiker-kain-satin-taffeta.webp",
      "active": true,
      "images": [
        "images/stiker-kain-satin-taffeta.webp",
        "images/stiker-kain-satin-taffeta-2.webp",
        "images/stiker-kain-satin-taffeta-3.webp",
        "images/stiker-kain-satin-taffeta-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "spanduk-banner-backdrop-vinyl-outdoor",
      "name": "Spanduk/Banner/Backdrop Vinyl Outdoor",
      "cat": "spanduk-bendera",
      "desc": "Cetak vinyl luar ruang untuk toko, acara, dan promosi.",
      "art": "banner",
      "label": "SPANDUK",
      "palette": 3,
      "price": 20000,
      "image": "images/spanduk-banner-backdrop-vinyl-outdoor.webp",
      "active": true,
      "images": [
        "images/spanduk-banner-backdrop-vinyl-outdoor.webp",
        "images/spanduk-banner-backdrop-vinyl-outdoor-2.webp",
        "images/spanduk-banner-backdrop-vinyl-outdoor-3.webp",
        "images/spanduk-banner-backdrop-vinyl-outdoor-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "spanduk-kain",
      "name": "Spanduk Kain",
      "cat": "spanduk-bendera",
      "desc": "Spanduk bahan kain, lentur dan mudah dipasang di mana saja.",
      "art": "banner",
      "label": "SPANDUK KAIN",
      "palette": 0,
      "price": 40000,
      "image": "images/spanduk-kain.webp",
      "active": true,
      "images": [
        "images/spanduk-kain.webp",
        "images/spanduk-kain-2.webp",
        "images/spanduk-kain-3.webp",
        "images/spanduk-kain-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "umbul-umbul-penjor-kain",
      "name": "Umbul-Umbul/Penjor Kain",
      "cat": "spanduk-bendera",
      "desc": "Umbul-umbul kain penanda acara, perumahan, dan promosi jalan.",
      "art": "flag",
      "label": "UMBUL-UMBUL",
      "palette": 2,
      "price": 40000,
      "image": "images/umbul-umbul-penjor-kain.webp",
      "active": true,
      "images": [
        "images/umbul-umbul-penjor-kain.webp",
        "images/umbul-umbul-penjor-kain-2.webp",
        "images/umbul-umbul-penjor-kain-3.webp",
        "images/umbul-umbul-penjor-kain-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "bendera-kain",
      "name": "Bendera Kain",
      "cat": "spanduk-bendera",
      "desc": "Bendera kain custom untuk komunitas, instansi, dan acara.",
      "art": "flag",
      "label": "BENDERA",
      "palette": 1,
      "price": 40000,
      "image": "images/bendera-kain.webp",
      "active": true,
      "images": [
        "images/bendera-kain.webp",
        "images/bendera-kain-2.webp",
        "images/bendera-kain-3.webp",
        "images/bendera-kain-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "roll-banner",
      "name": "Roll Banner",
      "cat": "display",
      "desc": "Roll up banner praktis dibawa, cocok untuk booth dan presentasi.",
      "art": "rollbanner",
      "label": "ROLL BANNER",
      "palette": 1,
      "price": 220000,
      "image": "images/roll-banner.webp",
      "active": true,
      "images": [
        "images/roll-banner.webp",
        "images/roll-banner-2.webp",
        "images/roll-banner-3.webp",
        "images/roll-banner-4.webp"
      ],
      "weightGram": 2000
    },
    {
      "slug": "x-banner",
      "name": "X Banner",
      "cat": "display",
      "desc": "Display berdiri untuk promosi toko, pameran, dan acara.",
      "art": "xbanner",
      "label": "X BANNER",
      "palette": 0,
      "price": 60000,
      "image": "images/x-banner.webp",
      "active": true,
      "images": [
        "images/x-banner.webp",
        "images/x-banner-2.webp",
        "images/x-banner-3.webp",
        "images/x-banner-4.webp"
      ],
      "weightGram": 2000
    },
    {
      "slug": "tripod-banner",
      "name": "Tripod Banner",
      "cat": "display",
      "desc": "Stand tripod kokoh untuk banner promosi di area ramai.",
      "art": "xbanner",
      "label": "TRIPOD",
      "palette": 3,
      "price": null,
      "image": "images/tripod-banner.webp",
      "active": true,
      "images": [
        "images/tripod-banner.webp",
        "images/tripod-banner-2.webp",
        "images/tripod-banner-3.webp",
        "images/tripod-banner-4.webp"
      ],
      "weightGram": 2000
    },
    {
      "slug": "door-frame",
      "name": "Door Frame",
      "cat": "display",
      "desc": "Rangka pintu promosi untuk menyambut pengunjung toko dan event.",
      "art": "doorframe",
      "label": "DOOR FRAME",
      "palette": 0,
      "price": 220000,
      "image": "images/door-frame.webp",
      "active": true,
      "images": [
        "images/door-frame.webp",
        "images/door-frame-2.webp",
        "images/door-frame-3.webp",
        "images/door-frame-4.webp"
      ],
      "weightGram": 2000
    },
    {
      "slug": "mini-x-banner",
      "name": "Mini X Banner",
      "cat": "display",
      "desc": "Display mini untuk meja kasir, etalase, dan meja pameran.",
      "art": "xbanner",
      "label": "MINI X",
      "palette": 2,
      "price": 19000,
      "image": "images/mini-x-banner.webp",
      "active": true,
      "images": [
        "images/mini-x-banner.webp",
        "images/mini-x-banner-2.webp",
        "images/mini-x-banner-3.webp",
        "images/mini-x-banner-4.webp"
      ],
      "weightGram": 2000
    },
    {
      "slug": "giant-banner-stand",
      "name": "Giant Banner Stand",
      "cat": "display",
      "desc": "Stand banner ukuran raksasa untuk promosi skala besar.",
      "art": "billboard",
      "label": "GIANT BANNER",
      "palette": 4,
      "price": 1500000,
      "image": "images/giant-banner-stand.webp",
      "active": true,
      "images": [
        "images/giant-banner-stand.webp",
        "images/giant-banner-stand-2.webp",
        "images/giant-banner-stand-3.webp",
        "images/giant-banner-stand-4.webp"
      ],
      "weightGram": 2000
    },
    {
      "slug": "event-desk",
      "name": "Event Desk",
      "cat": "display",
      "desc": "Meja promosi portable berbranding untuk pameran dan sampling.",
      "art": "desk",
      "label": "EVENT DESK",
      "palette": 1,
      "price": 1250000,
      "image": "images/event-desk.webp",
      "active": true,
      "images": [
        "images/event-desk.webp",
        "images/event-desk-2.webp",
        "images/event-desk-3.webp",
        "images/event-desk-4.webp"
      ],
      "weightGram": 2000
    },
    {
      "slug": "meja-polycontour",
      "name": "Meja Polycontour",
      "cat": "display",
      "desc": "Meja display lengkung berbranding, tampil beda di pameran.",
      "art": "desk",
      "label": "POLYCONTOUR",
      "palette": 3,
      "price": 2200000,
      "image": "images/meja-polycontour.webp",
      "active": true,
      "images": [
        "images/meja-polycontour.webp",
        "images/meja-polycontour-2.webp",
        "images/meja-polycontour-3.webp",
        "images/meja-polycontour-4.webp"
      ],
      "weightGram": 2000
    },
    {
      "slug": "backwall-backdrop-portable",
      "name": "Backwall/Backdrop Portable",
      "cat": "display",
      "desc": "Dinding latar portable untuk booth, seminar, dan photobooth.",
      "art": "backdrop",
      "label": "BACKWALL",
      "palette": 1,
      "price": 4750000,
      "image": "images/backwall-backdrop-portable.webp",
      "active": true,
      "images": [
        "images/backwall-backdrop-portable.webp",
        "images/backwall-backdrop-portable-2.webp",
        "images/backwall-backdrop-portable-3.webp",
        "images/backwall-backdrop-portable-4.webp"
      ],
      "weightGram": 2000
    },
    {
      "slug": "kalender-dinding-digital-print",
      "name": "Kalender Dinding Digital Print",
      "cat": "kalender",
      "desc": "Kalender dinding custom foto dan logo, cetak digital satuan bisa.",
      "art": "calendar",
      "label": "KALENDER",
      "palette": 2,
      "price": 12000,
      "image": "images/kalender-dinding-digital-print.webp",
      "active": true,
      "images": [
        "images/kalender-dinding-digital-print.webp",
        "images/kalender-dinding-digital-print-2.webp",
        "images/kalender-dinding-digital-print-3.webp",
        "images/kalender-dinding-digital-print-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "kalender-dinding-big-order-offset",
      "name": "Kalender Dinding Big Order (Offset)",
      "cat": "kalender",
      "desc": "Kalender dinding partai besar harga offset, untuk perusahaan.",
      "art": "calendar",
      "label": "KALENDER",
      "palette": 0,
      "price": 700,
      "image": "images/kalender-dinding-big-order-offset.webp",
      "active": true,
      "images": [
        "images/kalender-dinding-big-order-offset.webp",
        "images/kalender-dinding-big-order-offset-2.webp",
        "images/kalender-dinding-big-order-offset-3.webp",
        "images/kalender-dinding-big-order-offset-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "kalender-meja",
      "name": "Kalender Meja",
      "cat": "kalender",
      "desc": "Kalender meja untuk kantor dan suvenir perusahaan.",
      "art": "calendarDesk",
      "label": "KALENDER MEJA",
      "palette": 0,
      "price": 27000,
      "image": "images/kalender-meja.webp",
      "active": true,
      "images": [
        "images/kalender-meja.webp",
        "images/kalender-meja-2.webp",
        "images/kalender-meja-3.webp",
        "images/kalender-meja-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "kalender-poster-digital-print",
      "name": "Kalender Poster Digital Print",
      "cat": "kalender",
      "desc": "Satu lembar besar berisi 12 bulan untuk dinding toko dan kantor.",
      "art": "poster",
      "label": "KALENDER POSTER",
      "palette": 3,
      "price": 5500,
      "image": "images/kalender-poster-digital-print.webp",
      "active": true,
      "images": [
        "images/kalender-poster-digital-print.webp",
        "images/kalender-poster-digital-print-2.webp",
        "images/kalender-poster-digital-print-3.webp",
        "images/kalender-poster-digital-print-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "kalender-harian",
      "name": "Kalender Harian",
      "cat": "kalender",
      "desc": "Kalender sobek harian, lengkap dengan penanggalan dan hari penting.",
      "art": "calendar",
      "label": "KALENDER HARIAN",
      "palette": 4,
      "price": 50000,
      "image": "images/kalender-harian.webp",
      "active": true,
      "images": [
        "images/kalender-harian.webp",
        "images/kalender-harian-2.webp",
        "images/kalender-harian-3.webp",
        "images/kalender-harian-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "buku-yasin-tahlil",
      "name": "Buku Yasin & Tahlil",
      "cat": "buku",
      "desc": "Buku Yasin untuk tahlilan dan pengajian, sampul bisa pakai nama dan foto.",
      "art": "book",
      "label": "BUKU YASIN",
      "palette": 4,
      "price": 7000,
      "image": "images/buku-yasin-tahlil.webp",
      "active": true,
      "images": [
        "images/buku-yasin-tahlil.webp",
        "images/buku-yasin-tahlil-2.webp",
        "images/buku-yasin-tahlil-3.webp",
        "images/buku-yasin-tahlil-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "buku-tamu",
      "name": "Buku Tamu",
      "cat": "buku",
      "desc": "Buku tamu pernikahan dan acara, sampul menyesuaikan tema.",
      "art": "book",
      "label": "BUKU TAMU",
      "palette": 1,
      "price": null,
      "image": "images/buku-tamu.webp",
      "active": true,
      "images": [
        "images/buku-tamu.webp",
        "images/buku-tamu-2.webp",
        "images/buku-tamu-3.webp",
        "images/buku-tamu-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "buku-kenangan-sekolah-yearbook",
      "name": "Buku Kenangan Sekolah (Yearbook)",
      "cat": "buku",
      "desc": "Buku tahunan sekolah berisi foto dan kenangan satu angkatan.",
      "art": "book",
      "label": "YEARBOOK",
      "palette": 3,
      "price": 16000,
      "image": "images/buku-kenangan-sekolah-yearbook.webp",
      "active": true,
      "images": [
        "images/buku-kenangan-sekolah-yearbook.webp",
        "images/buku-kenangan-sekolah-yearbook-2.webp",
        "images/buku-kenangan-sekolah-yearbook-3.webp",
        "images/buku-kenangan-sekolah-yearbook-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "buku-a5",
      "name": "Buku A5",
      "cat": "buku",
      "desc": "Cetak buku ukuran A5 dari file sendiri: modul, novel, laporan.",
      "art": "book",
      "label": "BUKU A5",
      "palette": 0,
      "price": 10500,
      "image": "images/buku-a5.webp",
      "active": true,
      "images": [
        "images/buku-a5.webp",
        "images/buku-a5-2.webp",
        "images/buku-a5-3.webp",
        "images/buku-a5-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "buku-a4",
      "name": "Buku A4",
      "cat": "buku",
      "desc": "Cetak buku ukuran A4 untuk modul pelatihan dan dokumen tebal.",
      "art": "book",
      "label": "BUKU A4",
      "palette": 2,
      "price": 14000,
      "image": "images/buku-a4.webp",
      "active": true,
      "images": [
        "images/buku-a4.webp",
        "images/buku-a4-2.webp",
        "images/buku-a4-3.webp",
        "images/buku-a4-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "buku-saku-a6",
      "name": "Buku Saku A6",
      "cat": "buku",
      "desc": "Buku saku mungil untuk panduan, doa, dan catatan harian.",
      "art": "book",
      "label": "BUKU SAKU",
      "palette": 1,
      "price": 8500,
      "image": "images/buku-saku-a6.webp",
      "active": true,
      "images": [
        "images/buku-saku-a6.webp",
        "images/buku-saku-a6-2.webp",
        "images/buku-saku-a6-3.webp",
        "images/buku-saku-a6-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "amplop",
      "name": "Amplop",
      "cat": "stationery",
      "desc": "Amplop usaha dan instansi dengan nama serta logo sendiri.",
      "art": "envelope",
      "label": "AMPLOP",
      "palette": 0,
      "price": 4250,
      "image": "images/amplop.webp",
      "active": true,
      "images": [
        "images/amplop.webp",
        "images/amplop-2.webp",
        "images/amplop-3.webp",
        "images/amplop-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "amplop-angpao",
      "name": "Amplop Angpao",
      "cat": "stationery",
      "desc": "Amplop angpao custom untuk Lebaran, Imlek, dan acara keluarga.",
      "art": "envelope",
      "label": "ANGPAO",
      "palette": 1,
      "price": 26000,
      "image": "images/amplop-angpao.webp",
      "active": true,
      "images": [
        "images/amplop-angpao.webp",
        "images/amplop-angpao-2.webp",
        "images/amplop-angpao-3.webp",
        "images/amplop-angpao-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kop-surat",
      "name": "Kop Surat",
      "cat": "stationery",
      "desc": "Kertas kop surat resmi untuk perusahaan, sekolah, dan organisasi.",
      "art": "letterhead",
      "label": "KOP SURAT",
      "palette": 3,
      "price": 2200,
      "image": "images/kop-surat.webp",
      "active": true,
      "images": [
        "images/kop-surat.webp",
        "images/kop-surat-2.webp",
        "images/kop-surat-3.webp",
        "images/kop-surat-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "map-folder",
      "name": "Map Folder",
      "cat": "stationery",
      "desc": "Map dokumen berlogo untuk proposal, ijazah, dan berkas penting.",
      "art": "folder",
      "label": "MAP FOLDER",
      "palette": 1,
      "price": null,
      "image": "images/map-folder.webp",
      "active": true,
      "images": [
        "images/map-folder.webp",
        "images/map-folder-2.webp",
        "images/map-folder-3.webp",
        "images/map-folder-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "nota-surat-jalan-faktur-ncr",
      "name": "Nota/Surat Jalan/Faktur NCR",
      "cat": "stationery",
      "desc": "Nota rangkap NCR dengan nama toko dan nomor urut.",
      "art": "nota",
      "label": "NOTA NCR",
      "palette": 2,
      "price": 170000,
      "image": "images/nota-surat-jalan-faktur-ncr.webp",
      "active": true,
      "images": [
        "images/nota-surat-jalan-faktur-ncr.webp",
        "images/nota-surat-jalan-faktur-ncr-2.webp",
        "images/nota-surat-jalan-faktur-ncr-3.webp",
        "images/nota-surat-jalan-faktur-ncr-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "notebook-blocknotes",
      "name": "Notebook/Blocknotes",
      "cat": "stationery",
      "desc": "Notebook dan blocknotes berlogo untuk kantor dan seminar kit.",
      "art": "spiral",
      "label": "NOTEBOOK",
      "palette": 3,
      "price": 4100,
      "image": "images/notebook-blocknotes.webp",
      "active": true,
      "images": [
        "images/notebook-blocknotes.webp",
        "images/notebook-blocknotes-2.webp",
        "images/notebook-blocknotes-3.webp",
        "images/notebook-blocknotes-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "sertifikat-piagam",
      "name": "Sertifikat & Piagam",
      "cat": "stationery",
      "desc": "Sertifikat pelatihan, lomba, dan penghargaan dengan nama peserta.",
      "art": "certificate",
      "label": "SERTIFIKAT",
      "palette": 4,
      "price": 1700,
      "image": "images/sertifikat-piagam.webp",
      "active": true,
      "images": [
        "images/sertifikat-piagam.webp",
        "images/sertifikat-piagam-2.webp",
        "images/sertifikat-piagam-3.webp",
        "images/sertifikat-piagam-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "formulir",
      "name": "Formulir",
      "cat": "stationery",
      "desc": "Formulir rangkap untuk pendaftaran, survei, dan administrasi.",
      "art": "doc",
      "label": "FORMULIR",
      "palette": 0,
      "price": 170000,
      "image": "images/formulir.webp",
      "active": true,
      "images": [
        "images/formulir.webp",
        "images/formulir-2.webp",
        "images/formulir-3.webp",
        "images/formulir-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "stempel",
      "name": "Stempel",
      "cat": "stationery",
      "desc": "Stempel otomatis dan kayu untuk toko, kantor, dan tanda lunas.",
      "art": "stamp",
      "label": "STEMPEL",
      "palette": 1,
      "price": null,
      "image": "images/stempel.webp",
      "active": true,
      "images": [
        "images/stempel.webp",
        "images/stempel-2.webp",
        "images/stempel-3.webp",
        "images/stempel-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "brosur-flyer",
      "name": "Brosur & Flyer",
      "cat": "materi-promosi",
      "desc": "Brosur dan selebaran promosi produk, jasa, dan penerimaan siswa.",
      "art": "brochure",
      "label": "BROSUR",
      "palette": 1,
      "price": 625,
      "image": "images/brosur-flyer.webp",
      "active": true,
      "images": [
        "images/brosur-flyer.webp",
        "images/brosur-flyer-2.webp",
        "images/brosur-flyer-3.webp",
        "images/brosur-flyer-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "poster",
      "name": "Poster",
      "cat": "materi-promosi",
      "desc": "Poster acara, pengumuman, dan promosi ukuran besar.",
      "art": "poster",
      "label": "POSTER",
      "palette": 0,
      "price": 2500,
      "image": "images/poster.webp",
      "active": true,
      "images": [
        "images/poster.webp",
        "images/poster-2.webp",
        "images/poster-3.webp",
        "images/poster-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kartu-member",
      "name": "Kartu Member",
      "cat": "materi-promosi",
      "desc": "Kartu member pelanggan untuk program loyalitas usaha.",
      "art": "card",
      "label": "MEMBER",
      "palette": 3,
      "price": 25000,
      "image": "images/kartu-member.webp",
      "active": true,
      "images": [
        "images/kartu-member.webp",
        "images/kartu-member-2.webp",
        "images/kartu-member-3.webp",
        "images/kartu-member-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kartu-member-embos",
      "name": "Kartu Member Embos",
      "cat": "materi-promosi",
      "desc": "Kartu member dengan huruf timbul seperti kartu bank.",
      "art": "card",
      "label": "MEMBER EMBOS",
      "palette": 4,
      "price": 26000,
      "image": "images/kartu-member-embos.webp",
      "active": true,
      "images": [
        "images/kartu-member-embos.webp",
        "images/kartu-member-embos-2.webp",
        "images/kartu-member-embos-3.webp",
        "images/kartu-member-embos-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "kupon-voucher",
      "name": "Kupon/Voucher",
      "cat": "materi-promosi",
      "desc": "Voucher diskon dan kupon undian dengan nomor urut.",
      "art": "voucher",
      "label": "VOUCHER",
      "palette": 4,
      "price": 4500,
      "image": "images/kupon-voucher.webp",
      "active": true,
      "images": [
        "images/kupon-voucher.webp",
        "images/kupon-voucher-2.webp",
        "images/kupon-voucher-3.webp",
        "images/kupon-voucher-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "tent-card",
      "name": "Tent Card",
      "cat": "materi-promosi",
      "desc": "Kartu meja berdiri untuk menu promo dan info di meja kafe.",
      "art": "tentcard",
      "label": "TENT CARD",
      "palette": 2,
      "price": 3200,
      "image": "images/tent-card.webp",
      "active": true,
      "images": [
        "images/tent-card.webp",
        "images/tent-card-2.webp",
        "images/tent-card-3.webp",
        "images/tent-card-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "wobbler",
      "name": "Wobbler",
      "cat": "materi-promosi",
      "desc": "Label promosi bergoyang di rak toko, menarik mata pembeli.",
      "art": "wobbler",
      "label": "WOBBLER",
      "palette": 1,
      "price": 2500,
      "image": "images/wobbler.webp",
      "active": true,
      "images": [
        "images/wobbler.webp",
        "images/wobbler-2.webp",
        "images/wobbler-3.webp",
        "images/wobbler-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "snack-box-kotak-kue",
      "name": "Snack Box/Kotak Kue",
      "cat": "packaging",
      "desc": "Kotak kue dan snack custom untuk acara dan usaha kuliner.",
      "art": "box",
      "label": "SNACK BOX",
      "palette": 2,
      "price": null,
      "image": "images/snack-box-kotak-kue.webp",
      "active": true,
      "images": [
        "images/snack-box-kotak-kue.webp",
        "images/snack-box-kotak-kue-2.webp",
        "images/snack-box-kotak-kue-3.webp",
        "images/snack-box-kotak-kue-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "kotak-nasi-catering-box",
      "name": "Kotak Nasi/Catering Box",
      "cat": "packaging",
      "desc": "Kotak nasi catering dengan desain nama usaha sendiri.",
      "art": "box",
      "label": "KOTAK NASI",
      "palette": 4,
      "price": null,
      "image": "images/kotak-nasi-catering-box.webp",
      "active": true,
      "images": [
        "images/kotak-nasi-catering-box.webp",
        "images/kotak-nasi-catering-box-2.webp",
        "images/kotak-nasi-catering-box-3.webp",
        "images/kotak-nasi-catering-box-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "dus-kebab",
      "name": "Dus Kebab",
      "cat": "packaging",
      "desc": "Kemasan kebab praktis dengan branding usaha.",
      "art": "box",
      "label": "DUS KEBAB",
      "palette": 1,
      "price": null,
      "image": "images/dus-kebab.webp",
      "active": true,
      "images": [
        "images/dus-kebab.webp",
        "images/dus-kebab-2.webp",
        "images/dus-kebab-3.webp",
        "images/dus-kebab-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "toast-box",
      "name": "Toast Box",
      "cat": "packaging",
      "desc": "Box roti bakar dan toast kekinian untuk usaha kuliner.",
      "art": "box",
      "label": "TOAST BOX",
      "palette": 2,
      "price": null,
      "image": "images/toast-box.webp",
      "active": true,
      "images": [
        "images/toast-box.webp",
        "images/toast-box-2.webp",
        "images/toast-box-3.webp",
        "images/toast-box-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "toast-tray",
      "name": "Toast Tray",
      "cat": "packaging",
      "desc": "Tray alas toast dan makanan ringan, rapi saat disajikan.",
      "art": "box",
      "label": "TOAST TRAY",
      "palette": 0,
      "price": null,
      "image": "images/toast-tray.webp",
      "active": true,
      "images": [
        "images/toast-tray.webp",
        "images/toast-tray-2.webp",
        "images/toast-tray-3.webp",
        "images/toast-tray-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "dus-burger",
      "name": "Dus Burger",
      "cat": "packaging",
      "desc": "Dus burger custom, kokoh dan food grade.",
      "art": "box",
      "label": "DUS BURGER",
      "palette": 3,
      "price": null,
      "image": "images/dus-burger.webp",
      "active": true,
      "images": [
        "images/dus-burger.webp",
        "images/dus-burger-2.webp",
        "images/dus-burger-3.webp",
        "images/dus-burger-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "dus-donat",
      "name": "Dus Donat",
      "cat": "packaging",
      "desc": "Dus donat dengan jendela dan desain menarik untuk etalase.",
      "art": "box",
      "label": "DUS DONAT",
      "palette": 1,
      "price": null,
      "image": "images/dus-donat.webp",
      "active": true,
      "images": [
        "images/dus-donat.webp",
        "images/dus-donat-2.webp",
        "images/dus-donat-3.webp",
        "images/dus-donat-4.webp"
      ],
      "weightGram": 1000
    },
    {
      "slug": "pin-peniti",
      "name": "Pin Peniti",
      "cat": "merchandise",
      "desc": "Pin peniti custom untuk komunitas, acara, dan promosi.",
      "art": "pin",
      "label": "PIN",
      "palette": 0,
      "price": 7000,
      "image": "images/pin-peniti.webp",
      "active": true,
      "images": [
        "images/pin-peniti.webp",
        "images/pin-peniti-2.webp",
        "images/pin-peniti-3.webp",
        "images/pin-peniti-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "kipas-promosi",
      "name": "Kipas Promosi",
      "cat": "merchandise",
      "desc": "Kipas tangan berlogo, suvenir acara yang pasti dipakai.",
      "art": "fan",
      "label": "KIPAS",
      "palette": 2,
      "price": 7500,
      "image": "images/kipas-promosi.webp",
      "active": true,
      "images": [
        "images/kipas-promosi.webp",
        "images/kipas-promosi-2.webp",
        "images/kipas-promosi-3.webp",
        "images/kipas-promosi-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "mug-custom",
      "name": "Mug Custom",
      "cat": "merchandise",
      "desc": "Mug cetak foto dan logo untuk suvenir acara dan perusahaan.",
      "art": "mug",
      "label": "MUG CUSTOM",
      "palette": 3,
      "price": 20000,
      "image": "images/mug-custom.webp",
      "active": true,
      "images": [
        "images/mug-custom.webp",
        "images/mug-custom-2.webp",
        "images/mug-custom-3.webp",
        "images/mug-custom-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "tumbler-stainless",
      "name": "Tumbler Stainless",
      "cat": "merchandise",
      "desc": "Tumbler stainless cetak nama dan logo untuk hadiah kantor.",
      "art": "tumbler",
      "label": "TUMBLER",
      "palette": 0,
      "price": 45000,
      "image": "images/tumbler-stainless.webp",
      "active": true,
      "images": [
        "images/tumbler-stainless.webp",
        "images/tumbler-stainless-2.webp",
        "images/tumbler-stainless-3.webp",
        "images/tumbler-stainless-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "jam-dinding",
      "name": "Jam Dinding",
      "cat": "merchandise",
      "desc": "Jam dinding custom foto dan logo, suvenir yang terpajang tiap hari.",
      "art": "clock",
      "label": "JAM DINDING",
      "palette": 4,
      "price": 50000,
      "image": "images/jam-dinding.webp",
      "active": true,
      "images": [
        "images/jam-dinding.webp",
        "images/jam-dinding-2.webp",
        "images/jam-dinding-3.webp",
        "images/jam-dinding-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "print-a3",
      "name": "Print A3+",
      "cat": "print",
      "desc": "Cetak warna ukuran A3+ untuk poster kecil, foto, dan dokumen.",
      "art": "doc",
      "label": "PRINT A3+",
      "palette": 0,
      "price": 3500,
      "image": "images/print-a3.webp",
      "active": true,
      "images": [
        "images/print-a3.webp",
        "images/print-a3-2.webp",
        "images/print-a3-3.webp",
        "images/print-a3-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "print-xl-a3",
      "name": "Print XL A3+",
      "cat": "print",
      "desc": "Print A3+ format ekstra untuk kebutuhan cetak lebih besar.",
      "art": "doc",
      "label": "PRINT XL",
      "palette": 3,
      "price": 7500,
      "image": "images/print-xl-a3.webp",
      "active": true,
      "images": [
        "images/print-xl-a3.webp",
        "images/print-xl-a3-2.webp",
        "images/print-xl-a3-3.webp",
        "images/print-xl-a3-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "print-indoor-ecosolvent",
      "name": "Print Indoor Ecosolvent",
      "cat": "print",
      "desc": "Cetak indoor resolusi tinggi untuk display dan dekorasi ruangan.",
      "art": "banner",
      "label": "INDOOR",
      "palette": 1,
      "price": 40000,
      "image": "images/print-indoor-ecosolvent.webp",
      "active": true,
      "images": [
        "images/print-indoor-ecosolvent.webp",
        "images/print-indoor-ecosolvent-2.webp",
        "images/print-indoor-ecosolvent-3.webp",
        "images/print-indoor-ecosolvent-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "print-kain-sublim",
      "name": "Print Kain Sublim",
      "cat": "print",
      "desc": "Cetak kain sublim full color untuk bendera, backdrop, dan jersey.",
      "art": "flag",
      "label": "KAIN SUBLIM",
      "palette": 2,
      "price": 40000,
      "image": "images/print-kain-sublim.webp",
      "active": true,
      "images": [
        "images/print-kain-sublim.webp",
        "images/print-kain-sublim-2.webp",
        "images/print-kain-sublim-3.webp",
        "images/print-kain-sublim-4.webp"
      ],
      "weightGram": 300
    },
    {
      "slug": "stiker-label-atk",
      "name": "Stiker Label ATK",
      "cat": "sekolah",
      "desc": "Label nama untuk alat tulis dan perlengkapan sekolah anak.",
      "art": "stickerRect",
      "label": "LABEL ATK",
      "palette": 2,
      "price": 4000,
      "image": "images/stiker-label-atk.webp",
      "active": true,
      "images": [
        "images/stiker-label-atk.webp",
        "images/stiker-label-atk-2.webp",
        "images/stiker-label-atk-3.webp",
        "images/stiker-label-atk-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "stiker-label-nama",
      "name": "Stiker Label Nama",
      "cat": "sekolah",
      "desc": "Stiker nama siswa untuk buku, botol minum, dan bekal.",
      "art": "stickerRound",
      "label": "LABEL NAMA",
      "palette": 1,
      "price": 2500,
      "image": "images/stiker-label-nama.webp",
      "active": true,
      "images": [
        "images/stiker-label-nama.webp",
        "images/stiker-label-nama-2.webp",
        "images/stiker-label-nama-3.webp",
        "images/stiker-label-nama-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "buku-tulis-custom",
      "name": "Buku Tulis Custom",
      "cat": "sekolah",
      "desc": "Buku tulis bersampul identitas sekolah atau nama anak.",
      "art": "book",
      "label": "BUKU TULIS",
      "palette": 3,
      "price": 15000,
      "image": "images/buku-tulis-custom.webp",
      "active": true,
      "images": [
        "images/buku-tulis-custom.webp",
        "images/buku-tulis-custom-2.webp",
        "images/buku-tulis-custom-3.webp",
        "images/buku-tulis-custom-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "map-rapor",
      "name": "Map Rapor",
      "cat": "sekolah",
      "desc": "Map rapor siswa dengan nama dan logo sekolah.",
      "art": "folder",
      "label": "MAP RAPOR",
      "palette": 0,
      "price": 24250,
      "image": "images/map-rapor.webp",
      "active": true,
      "images": [
        "images/map-rapor.webp",
        "images/map-rapor-2.webp",
        "images/map-rapor-3.webp",
        "images/map-rapor-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "cover-map-ijazah",
      "name": "Cover Map Ijazah",
      "cat": "sekolah",
      "desc": "Sampul map ijazah resmi untuk kelulusan sekolah dan kampus.",
      "art": "folder",
      "label": "MAP IJAZAH",
      "palette": 4,
      "price": 25000,
      "image": "images/cover-map-ijazah.webp",
      "active": true,
      "images": [
        "images/cover-map-ijazah.webp",
        "images/cover-map-ijazah-2.webp",
        "images/cover-map-ijazah-3.webp",
        "images/cover-map-ijazah-4.webp"
      ],
      "weightGram": 500
    },
    {
      "slug": "hangtag",
      "name": "Hangtag",
      "cat": "hangtag",
      "desc": "Label gantung pakaian dan produk fashion, lengkap lubang tali.",
      "art": "hangtag",
      "label": "HANGTAG",
      "palette": 0,
      "price": 12500,
      "image": "images/hangtag.webp",
      "active": true,
      "images": [
        "images/hangtag.webp",
        "images/hangtag-2.webp",
        "images/hangtag-3.webp",
        "images/hangtag-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "sleeve-paperbelt",
      "name": "Sleeve Paperbelt",
      "cat": "hangtag",
      "desc": "Selongsong kertas pembungkus box dan toples agar tampil premium.",
      "art": "sleeve",
      "label": "SLEEVE",
      "palette": 3,
      "price": 615,
      "image": "images/sleeve-paperbelt.webp",
      "active": true,
      "images": [
        "images/sleeve-paperbelt.webp",
        "images/sleeve-paperbelt-2.webp",
        "images/sleeve-paperbelt-3.webp",
        "images/sleeve-paperbelt-4.webp"
      ],
      "weightGram": 200
    },
    {
      "slug": "door-hanger",
      "name": "Door Hanger",
      "cat": "hangtag",
      "desc": "Gantungan pintu promosi untuk hotel, laundry, dan perumahan.",
      "art": "hangtag",
      "label": "DOOR HANGER",
      "palette": 1,
      "price": 1200,
      "image": "images/door-hanger.webp",
      "active": true,
      "images": [
        "images/door-hanger.webp",
        "images/door-hanger-2.webp",
        "images/door-hanger-3.webp",
        "images/door-hanger-4.webp"
      ],
      "weightGram": 200
    }
  ]
};
