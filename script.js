// Cetak Online PLG — katalog produk, pencarian, dan filter kategori.
// Ilustrasi produk adalah SVG buatan sendiri dengan brand Cetak Online PLG.
// Field `harga`: angka rupiah harga awal ("Mulai dari Rp…"), atau null bila
// harga belum dikonfirmasi (kartu menampilkan "Tanya harga").

const WA_NUMBER = "6285758444703";

const CATEGORIES = [
  { id: "kartu-undangan", name: "Kartu & Undangan", art: "invite", palette: 1 },
  { id: "stiker-label", name: "Stiker & Label", art: "stickerRound", palette: 0 },
  { id: "spanduk-bendera", name: "Spanduk, Umbul & Bendera", art: "banner", palette: 3 },
  { id: "display", name: "Display Promosi", art: "xbanner", palette: 0 },
  { id: "kalender", name: "Kalender", art: "calendar", palette: 2 },
  { id: "buku", name: "Buku", art: "book", palette: 4 },
  { id: "stationery", name: "Stationery & Amplop", art: "envelope", palette: 0 },
  { id: "materi-promosi", name: "Materi Promosi", art: "brochure", palette: 1 },
  { id: "packaging", name: "Packaging & Kemasan", art: "box", palette: 2 },
  { id: "merchandise", name: "Merchandise", art: "mug", palette: 3 },
  { id: "print", name: "Print Kertas & Large Format", art: "doc", palette: 0 },
  { id: "sekolah", name: "Kebutuhan Sekolah", art: "certificate", palette: 4 },
  { id: "hangtag", name: "Hangtag & Sleeve", art: "hangtag", palette: 1 },
];

// [nama, kategori, deskripsi, jenis ilustrasi, label mockup, palet, harga]
const PRODUCTS = [
  // Kartu & Undangan
  ["Undangan Pernikahan", "kartu-undangan", "Undangan cetak untuk hari bahagia, desain bisa dibantu dari data mempelai.", "invite", "UNDANGAN", 1, null],
  ["Kartu Nama Standar", "kartu-undangan", "Kartu nama art paper untuk usaha dan pribadi, satu atau dua sisi.", "card", "KARTU NAMA", 0, 15000],
  ["Kartu Nama Tekstur Fancy", "kartu-undangan", "Kartu nama kertas bertekstur, terasa lebih premium di tangan.", "card", "FANCY", 2, 30000],
  ["Kartu Nama Hotprint & Emboss", "kartu-undangan", "Logo dan nama timbul dengan aksen foil mengkilap.", "card", "HOTPRINT", 4, 200000],
  ["Kartu Nama UV Spot", "kartu-undangan", "Bagian tertentu dibuat mengkilap di atas dasar doff.", "card", "UV SPOT", 3, 140000],
  ["Kartu Nama Plastik", "kartu-undangan", "Kartu nama bahan plastik, awet dan tidak mudah rusak.", "idcard", "PLASTIK", 0, 130000],
  ["Kartu Pelajar", "kartu-undangan", "Kartu identitas siswa dengan foto dan data sekolah.", "idcard", "KARTU PELAJAR", 0, 25000],
  ["Kartu Ucapan Terima Kasih", "kartu-undangan", "Kartu ucapan untuk souvenir dan bingkisan, nama pilihan sendiri.", "card", "TERIMA KASIH", 1, null],
  // Stiker & Label
  ["Stiker Bontak (Kertas)", "stiker-label", "Stiker kertas ekonomis untuk label kemasan dan segel produk.", "stickerRect", "STIKER BONTAK", 2, 6500],
  ["Stiker Vinyl (Plastik)", "stiker-label", "Stiker tahan air untuk label produk, botol, dan luar ruang.", "stickerRound", "STIKER VINYL", 0, 13000],
  ["Stiker Metalik", "stiker-label", "Stiker efek metal mengkilap untuk kemasan premium.", "stickerRound", "METALIK", 2, 20000],
  ["Stiker Hologram", "stiker-label", "Stiker hologram berkilau untuk label dan segel keaslian.", "stickerRound", "HOLOGRAM", 3, 20000],
  ["Stiker Segel Pecah Telur", "stiker-label", "Segel garansi yang rusak saat dibuka, untuk elektronik dan kemasan.", "stickerRect", "SEGEL", 4, 52000],
  ["Stiker Kraft", "stiker-label", "Stiker kertas kraft cokelat, cocok untuk produk homemade.", "label", "KRAFT", 2, 10000],
  ["Cutting Stiker", "stiker-label", "Stiker potong mengikuti bentuk desain, untuk logo dan kaca.", "stickerCut", "CUTTING", 1, 100000],
  ["Stiker Kain Satin & Taffeta", "stiker-label", "Label kain untuk pakaian, hijab, dan produk fashion.", "label", "LABEL KAIN", 1, 20000],
  // Spanduk, Umbul & Bendera
  ["Spanduk/Banner/Backdrop Vinyl Outdoor", "spanduk-bendera", "Cetak vinyl luar ruang untuk toko, acara, dan promosi.", "banner", "SPANDUK", 3, 20000],
  ["Spanduk Kain", "spanduk-bendera", "Spanduk bahan kain, lentur dan mudah dipasang di mana saja.", "banner", "SPANDUK KAIN", 0, 40000],
  ["Umbul-Umbul/Penjor Kain", "spanduk-bendera", "Umbul-umbul kain penanda acara, perumahan, dan promosi jalan.", "flag", "UMBUL-UMBUL", 2, 40000],
  ["Bendera Kain", "spanduk-bendera", "Bendera kain custom untuk komunitas, instansi, dan acara.", "flag", "BENDERA", 1, 40000],
  // Display Promosi
  ["Roll Banner", "display", "Roll up banner praktis dibawa, cocok untuk booth dan presentasi.", "rollbanner", "ROLL BANNER", 1, 220000],
  ["X Banner", "display", "Display berdiri untuk promosi toko, pameran, dan acara.", "xbanner", "X BANNER", 0, 60000],
  ["Tripod Banner", "display", "Stand tripod kokoh untuk banner promosi di area ramai.", "xbanner", "TRIPOD", 3, null],
  ["Door Frame", "display", "Rangka pintu promosi untuk menyambut pengunjung toko dan event.", "doorframe", "DOOR FRAME", 0, 220000],
  ["Mini X Banner", "display", "Display mini untuk meja kasir, etalase, dan meja pameran.", "xbanner", "MINI X", 2, 19000],
  ["Giant Banner Stand", "display", "Stand banner ukuran raksasa untuk promosi skala besar.", "billboard", "GIANT BANNER", 4, 1500000],
  ["Event Desk", "display", "Meja promosi portable berbranding untuk pameran dan sampling.", "desk", "EVENT DESK", 1, 1250000],
  ["Meja Polycontour", "display", "Meja display lengkung berbranding, tampil beda di pameran.", "desk", "POLYCONTOUR", 3, 2200000],
  ["Backwall/Backdrop Portable", "display", "Dinding latar portable untuk booth, seminar, dan photobooth.", "backdrop", "BACKWALL", 1, 4750000],
  // Kalender
  ["Kalender Dinding Digital Print", "kalender", "Kalender dinding custom foto dan logo, cetak digital satuan bisa.", "calendar", "KALENDER", 2, 12000],
  ["Kalender Dinding Big Order (Offset)", "kalender", "Kalender dinding partai besar harga offset, untuk perusahaan.", "calendar", "KALENDER", 0, 700],
  ["Kalender Meja", "kalender", "Kalender meja untuk kantor dan suvenir perusahaan.", "calendarDesk", "KALENDER MEJA", 0, 27000],
  ["Kalender Poster Digital Print", "kalender", "Satu lembar besar berisi 12 bulan untuk dinding toko dan kantor.", "poster", "KALENDER POSTER", 3, 5500],
  ["Kalender Harian", "kalender", "Kalender sobek harian, lengkap dengan penanggalan dan hari penting.", "calendar", "KALENDER HARIAN", 4, 50000],
  // Buku
  ["Buku Yasin & Tahlil", "buku", "Buku Yasin untuk tahlilan dan pengajian, sampul bisa pakai nama dan foto.", "book", "BUKU YASIN", 4, 7000],
  ["Buku Tamu", "buku", "Buku tamu pernikahan dan acara, sampul menyesuaikan tema.", "book", "BUKU TAMU", 1, null],
  ["Buku Kenangan Sekolah (Yearbook)", "buku", "Buku tahunan sekolah berisi foto dan kenangan satu angkatan.", "book", "YEARBOOK", 3, 16000],
  ["Buku A5", "buku", "Cetak buku ukuran A5 dari file sendiri: modul, novel, laporan.", "book", "BUKU A5", 0, 10500],
  ["Buku A4", "buku", "Cetak buku ukuran A4 untuk modul pelatihan dan dokumen tebal.", "book", "BUKU A4", 2, 14000],
  ["Buku Saku A6", "buku", "Buku saku mungil untuk panduan, doa, dan catatan harian.", "book", "BUKU SAKU", 1, 8500],
  // Stationery & Amplop
  ["Amplop", "stationery", "Amplop usaha dan instansi dengan nama serta logo sendiri.", "envelope", "AMPLOP", 0, 4250],
  ["Amplop Angpao", "stationery", "Amplop angpao custom untuk Lebaran, Imlek, dan acara keluarga.", "envelope", "ANGPAO", 1, 26000],
  ["Kop Surat", "stationery", "Kertas kop surat resmi untuk perusahaan, sekolah, dan organisasi.", "letterhead", "KOP SURAT", 3, 2200],
  ["Map Folder", "stationery", "Map dokumen berlogo untuk proposal, ijazah, dan berkas penting.", "folder", "MAP FOLDER", 1, null],
  ["Nota/Surat Jalan/Faktur NCR", "stationery", "Nota rangkap NCR dengan nama toko dan nomor urut.", "nota", "NOTA NCR", 2, 170000],
  ["Notebook/Blocknotes", "stationery", "Notebook dan blocknotes berlogo untuk kantor dan seminar kit.", "spiral", "NOTEBOOK", 3, 4100],
  ["Sertifikat & Piagam", "stationery", "Sertifikat pelatihan, lomba, dan penghargaan dengan nama peserta.", "certificate", "SERTIFIKAT", 4, 1700],
  ["Formulir", "stationery", "Formulir rangkap untuk pendaftaran, survei, dan administrasi.", "doc", "FORMULIR", 0, 170000],
  ["Stempel", "stationery", "Stempel otomatis dan kayu untuk toko, kantor, dan tanda lunas.", "stamp", "STEMPEL", 1, null],
  // Materi Promosi
  ["Brosur & Flyer", "materi-promosi", "Brosur dan selebaran promosi produk, jasa, dan penerimaan siswa.", "brochure", "BROSUR", 1, 625],
  ["Poster", "materi-promosi", "Poster acara, pengumuman, dan promosi ukuran besar.", "poster", "POSTER", 0, 2500],
  ["Kartu Member", "materi-promosi", "Kartu member pelanggan untuk program loyalitas usaha.", "card", "MEMBER", 3, 25000],
  ["Kartu Member Embos", "materi-promosi", "Kartu member dengan huruf timbul seperti kartu bank.", "card", "MEMBER EMBOS", 4, 26000],
  ["Kupon/Voucher", "materi-promosi", "Voucher diskon dan kupon undian dengan nomor urut.", "voucher", "VOUCHER", 4, 4500],
  ["Tent Card", "materi-promosi", "Kartu meja berdiri untuk menu promo dan info di meja kafe.", "tentcard", "TENT CARD", 2, 3200],
  ["Wobbler", "materi-promosi", "Label promosi bergoyang di rak toko, menarik mata pembeli.", "wobbler", "WOBBLER", 1, 2500],
  // Packaging & Kemasan
  ["Snack Box/Kotak Kue", "packaging", "Kotak kue dan snack custom untuk acara dan usaha kuliner.", "box", "SNACK BOX", 2, null],
  ["Kotak Nasi/Catering Box", "packaging", "Kotak nasi catering dengan desain nama usaha sendiri.", "box", "KOTAK NASI", 4, null],
  ["Dus Kebab", "packaging", "Kemasan kebab praktis dengan branding usaha.", "box", "DUS KEBAB", 1, null],
  ["Toast Box", "packaging", "Box roti bakar dan toast kekinian untuk usaha kuliner.", "box", "TOAST BOX", 2, null],
  ["Toast Tray", "packaging", "Tray alas toast dan makanan ringan, rapi saat disajikan.", "box", "TOAST TRAY", 0, null],
  ["Dus Burger", "packaging", "Dus burger custom, kokoh dan food grade.", "box", "DUS BURGER", 3, null],
  ["Dus Donat", "packaging", "Dus donat dengan jendela dan desain menarik untuk etalase.", "box", "DUS DONAT", 1, null],
  // Merchandise
  ["Pin Peniti", "merchandise", "Pin peniti custom untuk komunitas, acara, dan promosi.", "pin", "PIN", 0, 7000],
  ["Kipas Promosi", "merchandise", "Kipas tangan berlogo, suvenir acara yang pasti dipakai.", "fan", "KIPAS", 2, 7500],
  ["Mug Custom", "merchandise", "Mug cetak foto dan logo untuk suvenir acara dan perusahaan.", "mug", "MUG CUSTOM", 3, 20000],
  ["Tumbler Stainless", "merchandise", "Tumbler stainless cetak nama dan logo untuk hadiah kantor.", "tumbler", "TUMBLER", 0, 45000],
  ["Jam Dinding", "merchandise", "Jam dinding custom foto dan logo, suvenir yang terpajang tiap hari.", "clock", "JAM DINDING", 4, 50000],
  // Print Kertas & Large Format
  ["Print A3+", "print", "Cetak warna ukuran A3+ untuk poster kecil, foto, dan dokumen.", "doc", "PRINT A3+", 0, 3500],
  ["Print XL A3+", "print", "Print A3+ format ekstra untuk kebutuhan cetak lebih besar.", "doc", "PRINT XL", 3, 7500],
  ["Print Indoor Ecosolvent", "print", "Cetak indoor resolusi tinggi untuk display dan dekorasi ruangan.", "banner", "INDOOR", 1, 40000],
  ["Print Kain Sublim", "print", "Cetak kain sublim full color untuk bendera, backdrop, dan jersey.", "flag", "KAIN SUBLIM", 2, 40000],
  // Kebutuhan Sekolah
  ["Stiker Label ATK", "sekolah", "Label nama untuk alat tulis dan perlengkapan sekolah anak.", "stickerRect", "LABEL ATK", 2, 4000],
  ["Stiker Label Nama", "sekolah", "Stiker nama siswa untuk buku, botol minum, dan bekal.", "stickerRound", "LABEL NAMA", 1, 2500],
  ["Buku Tulis Custom", "sekolah", "Buku tulis bersampul identitas sekolah atau nama anak.", "book", "BUKU TULIS", 3, 15000],
  ["Map Rapor", "sekolah", "Map rapor siswa dengan nama dan logo sekolah.", "folder", "MAP RAPOR", 0, 24250],
  ["Cover Map Ijazah", "sekolah", "Sampul map ijazah resmi untuk kelulusan sekolah dan kampus.", "folder", "MAP IJAZAH", 4, 25000],
  // Hangtag & Sleeve
  ["Hangtag", "hangtag", "Label gantung pakaian dan produk fashion, lengkap lubang tali.", "hangtag", "HANGTAG", 0, 12500],
  ["Sleeve Paperbelt", "hangtag", "Selongsong kertas pembungkus box dan toples agar tampil premium.", "sleeve", "SLEEVE", 3, 615],
  ["Door Hanger", "hangtag", "Gantungan pintu promosi untuk hotel, laundry, dan perumahan.", "hangtag", "DOOR HANGER", 1, 1200],
];

// Palet ilustrasi: [latar, utama, aksen, teks-di-utama]
const PALETTES = [
  ["#eaf4ff", "#0b2a5b", "#00adef", "#ffffff"],
  ["#fdeef6", "#e6007e", "#ffd400", "#ffffff"],
  ["#fff6d6", "#c79a00", "#0b2a5b", "#ffffff"],
  ["#e9eefb", "#123a7d", "#e6007e", "#ffffff"],
  ["#e7f4ec", "#14532d", "#ffd400", "#ffffff"],
];
const BRAND = "CETAK ONLINE PLG";
const FONT = "Archivo,sans-serif";

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function label(x, y, text, size, fill, anchor = "middle", weight = 900) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(text)}</text>`;
}
function lines(x, y, widths, gap = 14, fill = "#d5dbe8", h = 7) {
  return widths.map((w, i) => `<rect x="${x}" y="${y + i * gap}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>`).join("");
}
function brandLine(x, y, fill = "#8b98b3", anchor = "middle") {
  return label(x, y, BRAND, 10, fill, anchor, 800);
}

// Sistem mockup SVG per jenis produk (viewBox 400x300), semua buatan sendiri.
const ART = {
  card: (p, t) => `
    <g transform="rotate(-3 200 150)"><rect x="70" y="82" width="260" height="150" rx="12" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="70" y="82" width="260" height="26" rx="12" fill="${p[2]}"/>
    ${label(92, 152, t, 21, p[1], "start")}${lines(92, 166, [150, 108])}${brandLine(308, 216, "#8b98b3", "end")}</g>`,
  invite: (p, t) => `
    <g transform="rotate(3 200 150)"><rect x="128" y="34" width="144" height="232" rx="9" fill="#fff" stroke="#e6c9d8" stroke-width="2"/>
    <rect x="128" y="34" width="144" height="52" rx="9" fill="${p[1]}"/>${label(200, 68, t, 17, p[3])}
    <path d="M200 118c7-10 24-3 24 8 0 12-14 18-24 27-10-9-24-15-24-27 0-11 17-18 24-8Z" fill="${p[1]}"/>
    ${lines(158, 172, [84, 62], 15)}${brandLine(200, 248)}</g>`,
  idcard: (p, t) => `
    <rect x="188" y="26" width="24" height="34" rx="6" fill="${p[1]}"/>
    <g transform="rotate(-2 200 165)"><rect x="132" y="56" width="136" height="212" rx="12" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="132" y="56" width="136" height="40" rx="12" fill="${p[1]}"/>${label(200, 82, t, 15, p[3])}
    <circle cx="200" cy="140" r="27" fill="${p[0]}"/><circle cx="200" cy="132" r="11" fill="${p[2]}"/>
    <path d="M182 158c4-11 32-11 36 0Z" fill="${p[2]}"/>${lines(162, 182, [76, 56], 15)}
    <rect x="150" y="222" width="100" height="26" rx="5" fill="${p[1]}"/>${label(200, 240, BRAND, 9.5, "#fff", "middle", 800)}</g>`,
  stickerRound: (p, t) => `
    <circle cx="200" cy="150" r="102" fill="#fff" stroke="${p[2]}" stroke-width="5" stroke-dasharray="11 8"/>
    <circle cx="200" cy="150" r="78" fill="${p[1]}"/>
    ${label(200, 144, t, t.length > 11 ? 16 : t.length > 9 ? 19 : 24, p[3])}${label(200, 172, "custom · full color", 14, p[3], "middle", 700)}
    ${brandLine(200, 196, "rgba(255,255,255,.75)")}`,
  stickerRect: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="72" y="78" width="256" height="144" rx="14" fill="#fff" stroke="${p[2]}" stroke-width="4" stroke-dasharray="10 7"/>
    <rect x="92" y="98" width="216" height="104" rx="9" fill="${p[1]}"/>
    ${label(200, 146, t, t.length > 13 ? 19 : 23, p[3])}${brandLine(200, 178, "rgba(255,255,255,.8)")}</g>`,
  stickerCut: (p, t) => `
    <path d="M200 42l28 58 64-9-46 45 11 63-57-30-57 30 11-63-46-45 64 9Z" fill="${p[1]}" stroke="#fff" stroke-width="7" stroke-linejoin="round"/>
    ${label(200, 142, t, 20, p[3])}${label(200, 166, "potong bentuk", 13, p[3], "middle", 700)}${brandLine(200, 262)}`,
  label: (p, t) => `
    <rect x="168" y="34" width="64" height="26" rx="5" fill="${p[1]}"/>
    <path d="M176 60h48l14 34v152a16 16 0 0 1-16 16h-44a16 16 0 0 1-16-16V94Z" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="162" y="128" width="76" height="96" rx="7" fill="${p[1]}"/>
    ${label(200, 166, "LABEL", 17, p[3])}${label(200, 188, "PRODUK", 17, p[3])}${label(200, 212, BRAND, 7.5, "rgba(255,255,255,.85)", "middle", 800)}`,
  banner: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="42" y="82" width="316" height="136" rx="10" fill="${p[1]}"/>
    <rect x="42" y="82" width="316" height="24" rx="10" fill="${p[2]}"/>
    <circle cx="58" cy="94" r="5" fill="#fff"/><circle cx="342" cy="94" r="5" fill="#fff"/>
    ${label(200, 158, t, 30, p[3])}${label(200, 188, "ukuran custom · desain dibantu", 15, p[2] === "#ffd400" ? "#ffd400" : "#ffffff", "middle", 700)}
    ${brandLine(200, 206, "rgba(255,255,255,.75)")}</g>`,
  xbanner: (p, t) => `
    <path d="M158 262 200 60l42 202M168 214h64" stroke="#5b6b8c" stroke-width="6" fill="none" stroke-linecap="round"/>
    <rect x="146" y="38" width="108" height="196" rx="7" fill="${p[1]}"/>
    <rect x="146" y="38" width="108" height="34" rx="7" fill="${p[2]}"/>
    ${label(200, 122, "X-", 26, p[3])}${label(200, 152, "BANNER", 21, p[3])}${brandLine(200, 214, "rgba(255,255,255,.8)")}`,
  rollbanner: (p, t) => `
    <rect x="150" y="34" width="100" height="196" rx="7" fill="${p[1]}"/>
    <rect x="150" y="34" width="100" height="32" rx="7" fill="${p[2]}"/>
    ${label(200, 116, "ROLL", 24, p[3])}${label(200, 146, "BANNER", 20, p[3])}${brandLine(200, 204, "rgba(255,255,255,.8)")}
    <rect x="132" y="230" width="136" height="20" rx="9" fill="#33415e"/><rect x="118" y="250" width="164" height="9" rx="4.5" fill="#5b6b8c"/>`,
  flag: (p, t) => `
    <rect x="118" y="30" width="8" height="242" rx="4" fill="#5b6b8c"/>
    <path d="M126 38h118l-26 92 26 92H126Z" fill="${p[1]}"/>
    <path d="M126 38h118l-9 32H126Z" fill="${p[2]}"/>
    ${label(178, 138, "UMBUL", 19, p[3])}${label(178, 162, "UMBUL", 19, p[3])}${brandLine(178, 198, "rgba(255,255,255,.85)")}`,
  billboard: (p, t) => `
    <rect x="52" y="52" width="296" height="140" rx="9" fill="${p[1]}"/>
    <rect x="52" y="52" width="296" height="26" rx="9" fill="${p[2]}"/>
    ${label(200, 138, t, 34, p[3])}${brandLine(200, 168, "rgba(255,255,255,.8)")}
    <rect x="118" y="192" width="14" height="66" fill="#5b6b8c"/><rect x="268" y="192" width="14" height="66" fill="#5b6b8c"/>
    <rect x="86" y="256" width="228" height="9" rx="4.5" fill="#93a3bf"/>`,
  backdrop: (p, t) => `
    <rect x="46" y="58" width="308" height="168" rx="9" fill="${p[1]}"/>
    <circle cx="104" cy="104" r="30" fill="${p[2]}" opacity=".55"/><circle cx="308" cy="188" r="38" fill="${p[2]}" opacity=".4"/>
    ${label(200, 140, t, 29, p[3])}${label(200, 170, "panggung · photobooth · acara", 14.5, "#ffffff", "middle", 700)}
    ${brandLine(200, 202, "rgba(255,255,255,.8)")}
    <rect x="70" y="226" width="10" height="38" fill="#5b6b8c"/><rect x="320" y="226" width="10" height="38" fill="#5b6b8c"/>`,
  calendar: (p, t) => `
    <rect x="116" y="40" width="168" height="220" rx="10" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="116" y="40" width="168" height="54" rx="10" fill="${p[1]}"/>${label(200, 76, t, 19, p[3])}
    ${[0,1,2,3].map(r => [0,1,2,3,4,5,6].map(c =>
      `<rect x="${132 + c * 20}" y="${112 + r * 30}" width="15" height="20" rx="3" fill="${(r * 7 + c) % 9 === 4 ? p[2] : "#eef2f9"}"/>`).join("")).join("")}
    ${brandLine(200, 250)}`,
  calendarDesk: (p, t) => `
    <path d="M112 238 146 84h128l22 154Z" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <path d="M146 84h128l7 48H137Z" fill="${p[1]}"/>${label(210, 116, "KALENDER", 18, p[3])}
    ${[0,1,2].map(r => [0,1,2,3,4,5,6].map(c =>
      `<rect x="${146 + c * 19}" y="${146 + r * 24}" width="14" height="16" rx="3" fill="${(r * 7 + c) % 8 === 3 ? p[2] : "#eef2f9"}"/>`).join("")).join("")}
    <path d="M96 254h228l-18-16H112Z" fill="${p[1]}"/>${brandLine(210, 250, "rgba(255,255,255,.9)")}`,
  book: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="126" y="36" width="150" height="228" rx="8" fill="${p[1]}"/>
    <rect x="126" y="36" width="17" height="228" fill="rgba(0,0,0,.28)"/>
    <rect x="162" y="70" width="82" height="82" rx="8" fill="none" stroke="${p[2]}" stroke-width="3.5"/>
    ${t.split(" ").map((w, i, a) => label(203, 118 + (i - (a.length - 1) / 2) * 24, w, w.length > 8 ? 14 : 17, p[2])).join("")}
    ${brandLine(203, 232, "rgba(255,255,255,.85)")}</g>`,
  menu: (p, t) => `
    <g transform="rotate(-3 168 150)"><rect x="92" y="44" width="150" height="212" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="92" y="44" width="150" height="44" rx="8" fill="${p[1]}"/>${label(167, 74, t, 17, p[3])}
    ${lines(112, 112, [96, 110, 84, 104, 90], 24)}</g>
    <g transform="rotate(4 262 160)"><rect x="196" y="62" width="132" height="196" rx="8" fill="${p[0]}" stroke="#d7e3f2" stroke-width="2"/>
    ${lines(216, 96, [88, 72, 92, 66], 26, "#c3cfe2")}${brandLine(262, 236)}</g>`,
  envelope: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="58" y="84" width="284" height="140" rx="10" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <path d="M58 94 200 176 342 94" fill="none" stroke="${p[2]}" stroke-width="5"/>
    <rect x="58" y="84" width="284" height="22" rx="10" fill="${p[1]}"/>
    ${label(80, 140, t, 19, p[1], "start")}${lines(80, 152, [120, 88], 15)}${brandLine(320, 208, "#8b98b3", "end")}</g>`,
  letterhead: (p, t) => `
    <rect x="118" y="30" width="164" height="240" rx="7" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="118" y="30" width="164" height="46" rx="7" fill="${p[1]}"/>
    <circle cx="146" cy="53" r="13" fill="${p[2]}"/>${label(168, 60, t, 15, p[3], "start")}
    ${lines(140, 100, [120, 132, 104, 126, 92, 116], 22)}
    <rect x="118" y="248" width="164" height="22" rx="7" fill="${p[2]}"/>${brandLine(200, 263, "#fff")}`,
  nota: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="104" y="44" width="192" height="214" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="104" y="44" width="192" height="44" rx="8" fill="${p[1]}"/>${label(200, 74, t, 19, p[3])}
    ${[0,1,2,3].map(i => `<rect x="124" y="${108 + i * 30}" width="104" height="8" rx="4" fill="#d5dbe8"/><rect x="240" y="${108 + i * 30}" width="36" height="8" rx="4" fill="${p[2]}"/>`).join("")}
    <rect x="124" y="230" width="152" height="3" fill="#b9c4da"/>${brandLine(200, 250)}</g>`,
  folder: (p, t) => `
    <path d="M84 84a12 12 0 0 1 12-12h74l22 24h112a12 12 0 0 1 12 12v138a12 12 0 0 1-12 12H96a12 12 0 0 1-12-12Z" fill="${p[1]}"/>
    <rect x="84" y="128" width="232" height="16" fill="${p[2]}"/>
    ${label(200, 196, t, 23, p[3])}${brandLine(200, 226, "rgba(255,255,255,.85)")}`,
  brochure: (p, t) => `
    <g><rect x="86" y="52" width="76" height="196" rx="6" fill="${p[1]}"/>
    <rect x="162" y="52" width="76" height="196" rx="6" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="238" y="52" width="76" height="196" rx="6" fill="${p[2]}"/>
    ${label(124, 120, t, 16, p[3])}${brandLine(124, 222, "rgba(255,255,255,.85)")}
    ${lines(176, 84, [48, 52, 40, 50], 24)}
    <circle cx="276" cy="112" r="24" fill="#fff" opacity=".85"/>${lines(254, 156, [44, 36], 20, "rgba(255,255,255,.75)")}</g>`,
  flyer: (p, t) => `
    <g transform="rotate(-3 200 150)"><rect x="122" y="34" width="156" height="232" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="122" y="34" width="156" height="86" rx="8" fill="${p[1]}"/>
    ${label(200, 84, t, 24, p[3])}${label(200, 108, "promo · info · acara", 12.5, "#ffffff", "middle", 700)}
    ${lines(144, 142, [112, 96, 106], 20)}
    <rect x="152" y="212" width="96" height="30" rx="15" fill="${p[2]}"/>${label(200, 232, "PESAN", 14, "#17233b")}</g>`,
  poster: (p, t) => `
    <g transform="rotate(2 200 150)"><rect x="116" y="28" width="168" height="244" rx="8" fill="${p[1]}"/>
    <circle cx="248" cy="84" r="34" fill="${p[2]}"/>
    ${t.split(" ").map((w, i) => label(140, 150 + i * 32, w, 25, p[3], "start")).join("")}
    ${lines(140, 216, [96, 72], 18, "rgba(255,255,255,.55)")}
    ${brandLine(200, 258, "rgba(255,255,255,.85)")}</g>`,
  voucher: (p, t) => `
    <g transform="rotate(-2 200 150)"><path d="M64 96h272v34a18 18 0 0 0 0 36v34H64v-34a18 18 0 0 0 0-36Z" fill="${p[1]}"/>
    <line x1="258" y1="104" x2="258" y2="192" stroke="#fff" stroke-width="3" stroke-dasharray="7 7"/>
    ${label(158, 146, t, 25, p[3])}${brandLine(158, 174, "rgba(255,255,255,.85)")}
    ${label(296, 156, "%", 34, p[2])}</g>`,
  box: (p, t) => `
    <path d="M200 62 312 108v104l-112 46-112-46V108Z" fill="${p[1]}"/>
    <path d="M88 108l112 46 112-46-112-46Z" fill="${p[2]}"/>
    <path d="M200 154v104" stroke="rgba(0,0,0,.22)" stroke-width="4"/>
    <path d="M88 108v104l112 46V154Z" fill="rgba(0,0,0,.14)"/>
    ${label(200, 196, t, t.length > 10 ? 17 : 20, p[3])}${brandLine(200, 222, "rgba(255,255,255,.85)")}`,
  paperbag: (p, t) => `
    <path d="M156 96a44 40 0 0 1 88 0" fill="none" stroke="#5b6b8c" stroke-width="8"/>
    <path d="M118 92h164l14 166a12 12 0 0 1-12 13H116a12 12 0 0 1-12-13Z" fill="${p[1]}"/>
    <rect x="104" y="92" width="192" height="20" fill="${p[2]}"/>
    ${label(200, 178, t, 22, p[3])}${brandLine(200, 206, "rgba(255,255,255,.85)")}`,
  hangtag: (p, t) => `
    <path d="M200 44c26 8 40 26 44 48" fill="none" stroke="#5b6b8c" stroke-width="5"/>
    <g transform="rotate(6 200 170)"><path d="M146 92h108l34 44v122a12 12 0 0 1-12 12H146a12 12 0 0 1-12-12V104a12 12 0 0 1 12-12Z" fill="${p[1]}"/>
    <circle cx="168" cy="118" r="10" fill="#fff"/>
    ${label(206, 188, t, 21, p[3])}${brandLine(206, 216, "rgba(255,255,255,.85)")}</g>`,
  sleeve: (p, t) => `
    <rect x="128" y="74" width="144" height="152" rx="10" fill="#e8edf6"/>
    <rect x="104" y="118" width="192" height="78" rx="9" fill="${p[1]}"/>
    <rect x="104" y="118" width="192" height="16" fill="${p[2]}"/>
    ${label(200, 168, t, 21, p[3])}${brandLine(200, 188, "rgba(255,255,255,.85)")}`,
  mug: (p, t) => `
    <path d="M268 116h22a40 42 0 0 1 0 84h-24" fill="none" stroke="${p[1]}" stroke-width="17"/>
    <path d="M118 82h156l-12 168a16 16 0 0 1-16 15H146a16 16 0 0 1-16-15Z" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="118" y="82" width="156" height="22" fill="${p[2]}"/>
    <circle cx="196" cy="162" r="37" fill="${p[1]}"/>
    ${label(196, 158, "MUG", 18, p[3])}${label(196, 180, "CUSTOM", 13, p[3])}
    ${brandLine(196, 240)}`,
  shirt: (p, t) => `
    <path d="M158 58 92 92l30 48 24-14v132a12 12 0 0 0 12 12h84a12 12 0 0 0 12-12V126l24 14 30-48-66-34a46 30 0 0 1-84 0Z" fill="${p[1]}"/>
    <circle cx="200" cy="164" r="42" fill="#fff"/>
    ${label(200, 160, "KAOS", 19, p[1])}${label(200, 183, "CUSTOM", 14, p[1])}
    ${brandLine(200, 244, "rgba(255,255,255,.9)")}`,
  tote: (p, t) => `
    <path d="M158 104a42 46 0 0 1 84 0" fill="none" stroke="${p[1]}" stroke-width="11"/>
    <path d="M108 100h184l12 156a14 14 0 0 1-14 15H110a14 14 0 0 1-14-15Z" fill="${p[1]}"/>
    <circle cx="200" cy="176" r="40" fill="#fff"/>
    ${label(200, 172, "TAS", 18, p[1])}${label(200, 194, "CUSTOM", 13, p[1])}
    ${brandLine(200, 248, "rgba(255,255,255,.9)")}`,
  tumbler: (p, t) => `
    <rect x="164" y="40" width="72" height="30" rx="9" fill="#33415e"/>
    <path d="M158 70h84l-9 188a16 16 0 0 1-16 15h-34a16 16 0 0 1-16-15Z" fill="${p[1]}"/>
    <rect x="158" y="104" width="84" height="16" fill="${p[2]}"/>
    ${label(200, 172, "TUMBLER", 14.5, p[3])}${label(200, 194, "CUSTOM", 14, p[3])}
    ${brandLine(200, 238, "rgba(255,255,255,.85)")}`,
  keychain: (p, t) => `
    <circle cx="200" cy="72" r="30" fill="none" stroke="#93a3bf" stroke-width="9"/>
    <rect x="192" y="96" width="16" height="26" rx="6" fill="#93a3bf"/>
    <circle cx="200" cy="192" r="72" fill="${p[1]}" stroke="#fff" stroke-width="6"/>
    ${label(200, 188, "AKRILIK", 21, p[3])}${label(200, 212, "custom", 14, p[3], "middle", 700)}
    ${brandLine(200, 238, "rgba(255,255,255,.85)")}`,
  doc: (p, t) => `
    <rect x="122" y="30" width="156" height="240" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="122" y="30" width="156" height="42" rx="8" fill="${p[1]}"/>${label(200, 59, t, t.length > 12 ? 14 : 16, p[3])}
    ${lines(144, 96, [112, 124, 96, 118, 84, 108], 23)}
    ${brandLine(200, 252)}`,
  spiral: (p, t) => `
    <rect x="128" y="38" width="150" height="226" rx="8" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="128" y="38" width="150" height="46" rx="8" fill="${p[1]}"/>${label(212, 69, t, 18, p[3])}
    ${[0,1,2,3,4,5,6,7].map(i => `<circle cx="128" cy="${58 + i * 27}" r="8" fill="none" stroke="#5b6b8c" stroke-width="4"/>`).join("")}
    ${lines(156, 112, [96, 108, 80, 100], 24)}${brandLine(212, 246)}`,
  photo: (p, t) => `
    <g transform="rotate(-3 200 150)"><rect x="76" y="62" width="248" height="176" rx="9" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="92" y="78" width="216" height="128" fill="${p[0]}"/>
    <circle cx="140" cy="112" r="19" fill="${p[2]}"/>
    <path d="M92 206l62-58 42 36 38-30 74 52Z" fill="${p[1]}"/>
    ${label(200, 228, t, 14, "#5b6b8c")}</g>`,
  certificate: (p, t) => `
    <g transform="rotate(-2 200 150)"><rect x="58" y="66" width="284" height="170" rx="9" fill="#fff" stroke="${p[2]}" stroke-width="4"/>
    ${label(200, 112, t, 22, p[1])}${lines(128, 130, [144, 104], 19)}
    <circle cx="292" cy="196" r="24" fill="${p[2]}"/>
    <path d="M282 214l-8 34 18-10 18 10-8-34Z" fill="${p[1]}"/>
    ${brandLine(112, 214, "#8b98b3", "start")}</g>`,
  stamp: (p, t) => `
    <rect x="168" y="42" width="64" height="58" rx="14" fill="${p[1]}"/>
    <path d="M148 100h104l16 74H132Z" fill="#33415e"/>
    <rect x="118" y="174" width="164" height="30" rx="8" fill="${p[1]}"/>
    <ellipse cx="200" cy="240" rx="104" ry="26" fill="none" stroke="${p[1]}" stroke-width="4"/>
    ${label(200, 247, t, 18, p[1])}`,
  stampWood: (p, t) => `
    <circle cx="200" cy="76" r="30" fill="#b07a45"/>
    <rect x="184" y="96" width="32" height="34" fill="#96653a"/>
    <rect x="112" y="130" width="176" height="42" rx="8" fill="#b07a45"/>
    <rect x="112" y="130" width="176" height="14" fill="#96653a"/>
    <rect x="96" y="196" width="208" height="58" rx="8" fill="none" stroke="${p[1]}" stroke-width="4"/>
    ${label(200, 222, t, 17, p[1])}${brandLine(200, 243, p[1])}`,
  polaroid: (p, t) => `
    <g transform="rotate(-4 168 150)"><rect x="86" y="44" width="164" height="212" rx="7" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="102" y="60" width="132" height="132" fill="${p[0]}"/>
    <circle cx="140" cy="94" r="16" fill="${p[2]}"/>
    <path d="M102 192l44-42 32 26 26-20 30 36Z" fill="${p[1]}"/>
    ${label(168, 228, t, 14, "#5b6b8c")}</g>
    <g transform="rotate(6 282 168)"><rect x="216" y="76" width="132" height="176" rx="7" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <rect x="230" y="90" width="104" height="104" fill="${p[1]}" opacity=".28"/>
    ${brandLine(282, 228)}</g>`,
  canvas: (p, t) => `
    <rect x="66" y="52" width="268" height="196" rx="8" fill="#8a5a33"/>
    <rect x="80" y="66" width="240" height="168" fill="${p[0]}"/>
    <circle cx="138" cy="112" r="24" fill="${p[2]}"/>
    <path d="M80 234l76-70 50 42 42-34 72 62Z" fill="${p[1]}"/>
    ${label(200, 272, t, 14, "#5b6b8c")}`,
  doorframe: (p, t) => `
    <rect x="118" y="34" width="164" height="232" rx="8" fill="${p[1]}"/>
    <rect x="146" y="74" width="108" height="192" fill="${p[0]}"/>
    ${label(200, 58, t, 15, p[3])}${brandLine(200, 252, p[1])}`,
  desk: (p, t) => `
    <rect x="92" y="96" width="216" height="20" rx="8" fill="#33415e"/>
    <path d="M116 116h168l14 140a12 12 0 0 1-12 13H114a12 12 0 0 1-12-13Z" fill="${p[1]}"/>
    <rect x="104" y="140" width="192" height="16" fill="${p[2]}"/>
    ${label(200, 202, t, t.length > 11 ? 18 : 21, p[3])}${brandLine(200, 230, "rgba(255,255,255,.85)")}`,
  tentcard: (p, t) => `
    <path d="M200 52 322 252H78Z" fill="#fff" stroke="#d7e3f2" stroke-width="2"/>
    <path d="M200 52 262 252H138Z" fill="${p[1]}"/>
    ${label(200, 176, "TENT", 21, p[3])}${label(200, 202, "CARD", 21, p[3])}
    ${brandLine(200, 234, "rgba(255,255,255,.85)")}`,
  wobbler: (p, t) => `
    <rect x="70" y="120" width="120" height="26" rx="8" fill="#93a3bf"/>
    <path d="M186 133c34-4 44 10 58 6" fill="none" stroke="#5b6b8c" stroke-width="6"/>
    <circle cx="298" cy="140" r="66" fill="${p[1]}" stroke="#fff" stroke-width="6"/>
    ${label(298, 134, t, 19, p[3])}${label(298, 160, "promo!", 15, p[2] === "#ffd400" ? "#ffd400" : "#ffffff", "middle", 800)}
    ${brandLine(298, 186, "rgba(255,255,255,.85)")}`,
  pin: (p, t) => `
    <circle cx="200" cy="150" r="96" fill="${p[1]}" stroke="#fff" stroke-width="7"/>
    <circle cx="200" cy="150" r="74" fill="none" stroke="${p[2]}" stroke-width="4" stroke-dasharray="9 7"/>
    ${label(200, 146, t, 30, p[3])}${brandLine(200, 182, "rgba(255,255,255,.85)")}`,
  fan: (p, t) => `
    <path d="M200 262 92 118a150 150 0 0 1 216 0Z" fill="${p[1]}"/>
    <path d="M200 262 140 84M200 262V66M200 262l60-178" stroke="rgba(255,255,255,.5)" stroke-width="5"/>
    ${label(200, 150, t, 24, p[3])}${brandLine(200, 180, "rgba(255,255,255,.9)")}
    <circle cx="200" cy="262" r="13" fill="#33415e"/>`,
  clock: (p, t) => `
    <circle cx="200" cy="150" r="104" fill="#fff" stroke="${p[1]}" stroke-width="12"/>
    ${[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>{const a=i*Math.PI/6;return `<circle cx="${(200+84*Math.sin(a)).toFixed(1)}" cy="${(150-84*Math.cos(a)).toFixed(1)}" r="5" fill="${p[1]}"/>`}).join("")}
    <path d="M200 150V96M200 150l38 24" stroke="#17233b" stroke-width="9" stroke-linecap="round"/>
    <circle cx="200" cy="150" r="9" fill="${p[2]}"/>
    ${brandLine(200, 208, "#5b6b8c")}`,

};

function artSVG(type, paletteIdx, text) {
  const p = PALETTES[paletteIdx % PALETTES.length];
  const draw = ART[type] || ART.card;
  return `<svg viewBox="0 0 400 300" role="img" aria-label="Ilustrasi ${esc(text)} Cetak Online PLG" preserveAspectRatio="xMidYMid slice">
    <rect width="400" height="300" fill="${p[0]}"/>
    <circle cx="356" cy="34" r="46" fill="${p[2]}" opacity=".22"/>
    <circle cx="34" cy="272" r="38" fill="${p[1]}" opacity=".12"/>
    ${draw(p, text)}
  </svg>`;
}

// ---------- katalog: render, pencarian, filter ----------
const catById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
function slugify(s) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
const products = PRODUCTS.map(([name, cat, desc, art, labelText, palette, harga]) => ({
  name, cat, desc, art, labelText, palette, harga, slug: slugify(name),
}));

const state = { cat: "semua", query: "" };

const grid = document.getElementById("product-grid");
const emptyState = document.getElementById("empty-state");
const resultCount = document.getElementById("result-count");
const catNav = document.getElementById("cat-nav");
const tileGrid = document.getElementById("tile-grid");
const searchInput = document.getElementById("search-input");

const WA_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.4 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/></svg>`;

function formatRupiah(n) {
  return "Rp" + Number(n).toLocaleString("id-ID");
}
function priceHTML(p) {
  return p.harga
    ? `<span class="product-price">Mulai dari ${formatRupiah(p.harga)}</span>`
    : `<span class="product-price">Tanya harga</span>`;
}
function waOrderLink(p) {
  const text = `Halo Cetak Online PLG, saya mau pesan ${p.name}. Mohon info harga dan ketentuannya.`;
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
}
function normalize(s) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function matches(p) {
  if (state.cat !== "semua" && p.cat !== state.cat) return false;
  if (!state.query) return true;
  const haystack = normalize(`${p.name} ${catById[p.cat].name} ${p.desc}`);
  return normalize(state.query).split(/\s+/).filter(Boolean).every((w) => haystack.includes(w));
}

function renderProducts() {
  const list = products.filter(matches);
  grid.innerHTML = list.map((p) => `
    <li class="product-card">
      <a class="product-art product-open" href="#produk/${p.slug}" data-open="${p.slug}" aria-label="Lihat detail ${esc(p.name)}">${artSVG(p.art, p.palette, p.labelText)}</a>
      <div class="product-body">
        <p class="product-cat">${esc(catById[p.cat].name)}</p>
        <h3 class="product-name"><a class="product-open" href="#produk/${p.slug}" data-open="${p.slug}">${esc(p.name)}</a></h3>
        <p class="product-desc">${esc(p.desc)}</p>
        <div class="product-foot">
          ${priceHTML(p)}
          <a class="btn-order" href="${waOrderLink(p)}" target="_blank" rel="noopener" aria-label="Pesan ${esc(p.name)} via WhatsApp">${WA_ICON}Pesan</a>
        </div>
      </div>
    </li>`).join("");
  emptyState.hidden = list.length > 0;
  grid.hidden = list.length === 0;
  const catName = state.cat === "semua" ? "semua kategori" : catById[state.cat].name;
  resultCount.textContent = state.query
    ? `${list.length} produk untuk “${state.query}”`
    : `${list.length} produk · ${catName}`;
}

function renderCatNav() {
  const counts = {};
  products.forEach((p) => { counts[p.cat] = (counts[p.cat] || 0) + 1; });
  const pill = (id, name, count) =>
    `<button type="button" class="cat-pill" data-cat="${id}" aria-pressed="${state.cat === id}">${esc(name)}<span class="count">${count}</span></button>`;
  catNav.innerHTML =
    pill("semua", "Semua Produk", products.length) +
    CATEGORIES.map((c) => pill(c.id, c.name, counts[c.id] || 0)).join("");
}

function renderTiles() {
  const counts = {};
  products.forEach((p) => { counts[p.cat] = (counts[p.cat] || 0) + 1; });
  tileGrid.innerHTML = CATEGORIES.map((c) => `
    <button type="button" class="tile" data-cat="${c.id}" aria-label="Lihat kategori ${esc(c.name)}">
      <span class="tile-art">${artSVG(c.art, c.palette, c.name.split(" &")[0].toUpperCase())}</span>
      <span class="tile-label"><strong>${esc(c.name)}</strong><span>${counts[c.id] || 0} produk</span></span>
    </button>`).join("");
}

function renderFooterCats() {
  const el = document.getElementById("footer-cats");
  if (!el) return;
  el.innerHTML = CATEGORIES.map((c) =>
    `<li><button type="button" data-cat="${c.id}">${esc(c.name)}</button></li>`).join("");
}

function setCategory(cat, scroll) {
  state.cat = cat;
  renderCatNav();
  renderProducts();
  if (scroll) document.getElementById("katalog").scrollIntoView({ behavior: "smooth" });
}

catNav.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cat]");
  if (btn) setCategory(btn.dataset.cat, false);
});
tileGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cat]");
  if (btn) setCategory(btn.dataset.cat, true);
});
document.getElementById("footer-cats").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cat]");
  if (btn) setCategory(btn.dataset.cat, true);
});

let searchTimer;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.query = searchInput.value.trim();
    renderProducts();
  }, 120);
});
document.getElementById("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  state.query = searchInput.value.trim();
  renderProducts();
  document.getElementById("katalog").scrollIntoView({ behavior: "smooth" });
});
document.getElementById("reset-filter").addEventListener("click", () => {
  state.query = "";
  searchInput.value = "";
  setCategory("semua", false);
});

// Keadaan awal bisa dari URL: ?q=stiker&cat=stiker-label
const params = new URLSearchParams(location.search);
if (params.get("cat") && catById[params.get("cat")]) state.cat = params.get("cat");
if (params.get("q")) {
  state.query = params.get("q");
  searchInput.value = state.query;
}

renderCatNav();
renderTiles();
renderFooterCats();
renderProducts();

document.getElementById("year").textContent = new Date().getFullYear();

// ---------- detail produk: spesifikasi, jumlah, ringkasan, pesan WA ----------
// Grup spesifikasi disusun per kategori dengan penyesuaian nama produk,
// agar tidak menawarkan bahan yang bertentangan dengan nama produknya.
const G = (label, options) => ({ label, options });

function specGroups(p) {
  const n = p.name.toLowerCase();
  const sisi = G("Sisi cetak", ["1 sisi", "2 sisi"]);
  const laminasi = G("Laminasi", ["Tanpa laminasi", "Glossy (mengkilap)", "Doff (matte)"]);
  const cutting = G("Cutting / potong", ["Tanpa cutting (lembaran)", "Kiss cut (stiker tetap di lembaran)", "Die cut (potong mengikuti bentuk)"]);

  switch (p.cat) {
    case "kartu-undangan":
      if (n.includes("undangan")) return [
        G("Model undangan", ["Softcover", "Hardcover", "Isi + amplop"]),
        G("Bahan kertas", ["Art Carton 260 gr", "Art Carton 310 gr", "Kertas jasmine / fancy"]),
        G("Finishing", ["Laminasi doff", "Laminasi glossy", "Tanpa laminasi", "Aksen foil (tanyakan via WhatsApp)"]),
      ];
      if (n.includes("hotprint")) return [
        G("Warna foil hotprint", ["Emas", "Perak", "Rose gold", "Lainnya (tulis di catatan)"]),
        G("Efek timbul", ["Emboss (timbul ke atas)", "Deboss (timbul ke bawah)"]),
        sisi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];
      if (n.includes("uv spot")) return [
        G("Bahan dasar", ["Art Paper 310 gr + laminasi doff", "Art Paper 260 gr + laminasi doff"]),
        sisi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];
      if (n.includes("plastik")) return [
        G("Jenis plastik", ["Bening transparan", "Opaque (semi transparan)", "White solid (putih pekat)"]),
        sisi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];
      if (n.includes("fancy")) return [
        G("Bahan kertas", ["Kertas tekstur fancy", "Kertas jasmine"]),
        sisi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];
      if (n.includes("pelajar")) return [
        G("Bahan kartu", ["PVC (seperti kartu ATM)", "Art Paper + laminasi"]),
        sisi,
      ];
      if (n.includes("ucapan")) return [
        G("Bahan kertas", ["Art Carton 260 gr", "Art Carton 310 gr", "Kertas jasmine / fancy"]),
        sisi, laminasi,
      ];
      return [ // kartu nama standar
        G("Bahan kertas", ["Art Paper 260 gr", "Art Paper 310 gr"]),
        sisi, laminasi, G("Bentuk sudut", ["Sudut siku", "Sudut rounded"]),
      ];

    case "stiker-label":
      if (n.includes("segel")) return [
        G("Bentuk segel", ["Bulat", "Kotak / persegi panjang", "Custom (tulis di catatan)"]),
        G("Ukuran segel", ["Kecil (tulis ukuran di catatan)", "Sedang", "Besar"]),
      ];
      if (n.includes("kain")) return [
        G("Bahan label", ["Satin", "Taffeta"]),
        G("Cara pasang", ["Jahit", "Setrika (iron on)"]),
      ];
      if (n.includes("cutting")) return [
        G("Bahan stiker", ["Vinyl (tahan air)", "Vinyl reflektif", "Lainnya (tulis di catatan)"]),
        G("Finishing", ["Tanpa laminasi", "Laminasi glossy", "Laminasi doff"]),
      ];
      return [cutting, laminasi];

    case "spanduk-bendera":
      if (n.includes("vinyl")) return [
        G("Bahan vinyl", ["Flexi standar (280 gr)", "Flexi tebal (340 gr)"]),
        G("Finishing tepi", ["Mata ayam di pojok", "Mata ayam tiap ±1 meter", "Lipat + jahit tepi", "Tanpa finishing"]),
      ];
      return [
        G("Bahan kain", ["Kain standar", "Kain tebal / premium"]),
        G("Finishing", ["Jahit tepi + tali", "Mata ayam", "Selongsong tiang", "Tanpa finishing"]),
      ];

    case "display":
      if (n.includes("event desk") || n.includes("polycontour") || n.includes("door frame") || n.includes("backwall"))
        return [
          G("Cetak branding", ["Full branding sesuai desain", "Polos tanpa cetak"]),
          G("Kelengkapan", ["Unit + tas / kemasan bawa", "Unit saja"]),
        ];
      return [
        G("Bahan cetakan", ["Flexi standar", "Albatros / bahan indoor halus", "Bahan tebal premium"]),
        G("Stand / rangka", ["Termasuk stand", "Cetak saja (sudah punya stand)"]),
      ];

    case "kalender":
      if (n.includes("meja")) return [
        G("Ukuran kalender meja", ["A5 landscape", "A6 landscape", "Custom (tulis di catatan)"]),
        G("Jumlah lembar", ["7 lembar (2 bulan per lembar)", "13 lembar (1 bulan per lembar)"]),
        G("Bahan kertas", ["Art Carton 260 gr", "Art Paper 210 gr"]),
        G("Jilid & dudukan", ["Spiral + dudukan hardcover", "Spiral saja"]),
      ];
      if (n.includes("poster")) return [
        G("Ukuran poster", ["A3 (29,7 × 42 cm)", "A2 (42 × 59,4 cm)", "50 × 70 cm", "Custom (tulis di catatan)"]),
        G("Bahan kertas", ["Art Paper 150 gr", "Art Paper 210 gr", "Art Carton 260 gr"]),
        laminasi,
      ];
      if (n.includes("harian")) return [
        G("Ukuran kalender harian", ["Standar", "Besar (tulis ukuran di catatan)"]),
        G("Sampul", ["Softcover", "Hardcover"]),
      ];
      return [ // kalender dinding
        G("Ukuran kalender", ["32 × 48 cm", "38 × 54 cm", "50 × 70 cm", "Custom (tulis di catatan)"]),
        G("Jumlah lembar", ["1 lembar", "4 lembar (3 bulan per lembar)", "6 lembar (2 bulan per lembar)", "12 lembar (1 bulan per lembar)"]),
        G("Bahan kertas", ["Art Paper 150 gr", "Art Paper 210 gr", "Art Carton 260 gr"]),
        G("Laminasi sampul", ["Tanpa laminasi", "Laminasi glossy", "Laminasi doff"]),
        G("Jilid", ["Spiral kawat", "Klip seng (penjepit atas)"]),
      ];

    case "buku":
      if (n.includes("yasin")) return [
        G("Sampul buku Yasin", ["Softcover", "Hardcover", "Bludru busa"]),
        G("Isi buku", ["Yasin & tahlil", "Yasin, tahlil & doa pilihan", "Lainnya (tulis di catatan)"]),
        G("Foto & nama di sampul", ["Pakai foto + nama", "Nama saja, tanpa foto"]),
      ];
      if (n.includes("tamu")) return [
        G("Sampul buku tamu", ["Softcover", "Hardcover"]),
        G("Ukuran buku", ["A4", "A5"]),
        G("Isi halaman", ["Kolom nama & alamat standar", "Custom (tulis di catatan)"]),
      ];
      if (n.includes("yearbook") || n.includes("kenangan")) return [
        G("Ukuran buku", ["A4", "A5", "Custom (tulis di catatan)"]),
        G("Sampul", ["Hardcover", "Softcover"]),
        G("Kertas isi", ["Art Paper 120 gr", "Art Paper 150 gr", "HVS 100 gr"]),
        G("Jilid", ["Lem panas (perfect binding)", "Jahit benang", "Spiral"]),
      ];
      return [ // buku A5/A4/saku: ukuran sudah dari nama produk
        G("Sampul", ["Softcover", "Hardcover"]),
        G("Kertas isi", ["HVS 70 gr", "HVS 80 gr", "Art Paper 120 gr"]),
        G("Cetak isi", ["Hitam putih", "Full color", "Campuran (tulis di catatan)"]),
        G("Jilid", ["Lem panas (perfect binding)", "Spiral", "Jahit / staples tengah"]),
      ];

    case "stationery":
      if (n.includes("stempel")) return [
        G("Jenis stempel", ["Otomatis (tinta di dalam)", "Kayu (pakai bantalan tinta)"]),
        G("Warna tinta", ["Hitam", "Biru", "Merah", "Ungu", "Lainnya (tulis di catatan)"]),
      ];
      if (n.includes("angpao")) return [
        G("Bahan kertas", ["Art Paper 150 gr", "Art Carton 260 gr"]),
        G("Finishing", ["Tanpa laminasi", "Laminasi doff", "Aksen foil (tanyakan via WhatsApp)"]),
      ];
      if (n.includes("amplop")) return [
        G("Ukuran amplop", ["DL (11 × 22 cm)", "C5 (16 × 23 cm)", "C4 / folio", "Custom (tulis di catatan)"]),
        G("Bahan kertas", ["HVS 100 gr", "Art Paper 120 gr"]),
        G("Cetak", ["1 sisi (depan)", "2 sisi"]),
      ];
      if (n.includes("kop surat")) return [
        G("Ukuran kertas", ["A4", "F4 / folio"]),
        G("Bahan kertas", ["HVS 80 gr", "HVS 100 gr", "Concord"]),
      ];
      if (n.includes("map folder")) return [
        G("Bahan map", ["Art Carton 310 gr", "Art Carton 350 gr"]),
        laminasi, G("Kantong dalam", ["Ada kantong + slot kartu nama", "Tanpa kantong"]),
      ];
      if (n.includes("nota")) return [
        G("Ukuran nota", ["A6 (1/4 folio)", "A5 (1/2 folio)", "A4 / folio"]),
        G("Rangkap NCR", ["2 ply (asli + 1 copy)", "3 ply (asli + 2 copy)", "4 ply"]),
        G("Nomor urut", ["Pakai nomor urut", "Tanpa nomor urut"]),
      ];
      if (n.includes("notebook")) return [
        G("Ukuran notebook", ["A5", "A6", "Custom (tulis di catatan)"]),
        G("Jilid", ["Spiral", "Lem panas", "Staples tengah"]),
        G("Sampul", ["Softcover", "Hardcover"]),
      ];
      if (n.includes("sertifikat")) return [
        G("Ukuran sertifikat", ["A4", "A5"]),
        G("Bahan kertas", ["Art Carton 260 gr", "Kertas jasmine / fancy", "Concord"]),
        sisi,
      ];
      return [ // formulir
        G("Ukuran formulir", ["A4 / folio", "A5 (1/2 folio)"]),
        G("Rangkap NCR", ["Tanpa rangkap (HVS)", "2 ply", "3 ply"]),
        G("Nomor urut", ["Pakai nomor urut", "Tanpa nomor urut"]),
      ];

    case "materi-promosi":
      if (n.includes("brosur")) return [
        G("Ukuran brosur", ["A6", "A5", "A4"]),
        G("Lipat", ["Tanpa lipat (flyer)", "Lipat 2", "Lipat 3"]),
        G("Bahan kertas", ["Art Paper 120 gr", "Art Paper 150 gr"]),
        sisi,
      ];
      if (n.includes("poster")) return [
        G("Ukuran poster", ["A3", "A2", "A1", "Custom (tulis di catatan)"]),
        G("Bahan kertas", ["Art Paper 150 gr", "Art Carton 260 gr"]),
        laminasi,
      ];
      if (n.includes("member embos")) return [
        G("Warna dasar kartu", ["Hitam", "Putih", "Warna lain (tulis di catatan)"]),
        G("Data di kartu", ["Nama + nomor member timbul", "Nomor member saja"]),
      ];
      if (n.includes("member")) return [
        G("Bahan kartu", ["PVC (seperti kartu ATM)", "Art Paper + laminasi"]),
        sisi,
      ];
      if (n.includes("kupon") || n.includes("voucher")) return [
        G("Bahan kertas", ["Art Paper 150 gr", "Art Carton 260 gr"]),
        G("Nomor urut", ["Pakai nomor urut", "Tanpa nomor urut"]),
        G("Perforasi (garis sobek)", ["Pakai perforasi", "Tanpa perforasi"]),
      ];
      if (n.includes("tent card")) return [
        G("Bahan kertas", ["Art Carton 260 gr", "Art Carton 310 gr"]),
        laminasi, sisi,
      ];
      return [ // wobbler
        G("Bentuk wobbler", ["Bulat", "Kotak / persegi panjang", "Custom mengikuti desain"]),
        G("Bahan", ["Art Carton 260 gr", "Stiker + alas"]),
        laminasi,
      ];

    case "packaging": {
      const groups = [
        G("Bahan kemasan", ["Duplex", "Kraft cokelat", "Art Carton (ivory)"]),
        G("Laminasi luar", ["Tanpa laminasi", "Laminasi glossy", "Laminasi doff"]),
      ];
      if (n.includes("donat")) groups.push(G("Jendela mika", ["Pakai jendela mika", "Tanpa jendela"]));
      return groups;
    }

    case "merchandise":
      if (n.includes("pin")) return [
        G("Diameter pin", ["44 mm", "58 mm", "75 mm"]),
        G("Finishing permukaan", ["Glossy", "Doff"]),
      ];
      if (n.includes("kipas")) return [
        G("Bahan kipas", ["Art Carton tebal", "PVC / plastik"]),
        sisi,
      ];
      if (n.includes("mug")) return [
        G("Warna mug", ["Putih", "Warna (tulis di catatan)"]),
        G("Area cetak", ["1 sisi", "2 sisi", "Full keliling"]),
      ];
      if (n.includes("tumbler")) return [
        G("Cara cetak logo", ["Print UV full color", "Grafir laser"]),
        G("Warna tumbler", ["Hitam", "Putih", "Silver stainless", "Lainnya (tulis di catatan)"]),
      ];
      return [ // jam dinding
        G("Diameter jam", ["30 cm", "40 cm", "Custom (tulis di catatan)"]),
        G("Warna bingkai", ["Hitam", "Putih", "Lainnya (tulis di catatan)"]),
      ];

    case "print":
      if (n.includes("ecosolvent") || n.includes("sublim")) return [
        G("Finishing", ["Mata ayam di pojok", "Lipat + jahit tepi", "Tanpa finishing"]),
      ];
      return [
        G("Jenis kertas", ["Art Paper 150 gr", "Art Paper 260 gr", "HVS 100 gr", "Kertas foto glossy"]),
        sisi,
      ];

    case "sekolah":
      if (n.includes("stiker")) return [cutting, laminasi];
      if (n.includes("buku tulis")) return [
        G("Ukuran buku", ["Buku tulis standar", "A5", "Custom (tulis di catatan)"]),
        G("Jumlah halaman", ["38 halaman", "58 halaman", "Lainnya (tulis di catatan)"]),
        G("Sampul", ["Sampul identitas sekolah", "Sampul nama anak", "Sampul custom penuh"]),
      ];
      return [ // map rapor / cover ijazah
        G("Bahan map", ["Art Carton 310 gr", "Art Carton 350 gr", "Bahan tebal berlapis (hardcover)"]),
        laminasi,
        G("Tulisan di sampul", ["Nama + logo sekolah", "Logo sekolah saja"]),
      ];

    case "hangtag":
      if (n.includes("sleeve")) return [
        G("Bahan sleeve", ["Art Paper 150 gr", "Art Carton 260 gr", "Kraft cokelat"]),
        laminasi,
      ];
      if (n.includes("door hanger")) return [
        G("Bahan kertas", ["Art Carton 260 gr", "Art Carton 310 gr"]),
        sisi, laminasi,
      ];
      return [
        G("Bahan hangtag", ["Art Carton 260 gr", "Art Carton 310 gr", "Kraft cokelat"]),
        G("Lubang & tali", ["Lubang + tali", "Lubang saja", "Tanpa lubang"]),
        laminasi, sisi,
      ];

    default:
      return [sisi, laminasi];
  }
}

// Produk yang harganya dihitung per luas: ada isian panjang × lebar (meter).
function needsArea(p) {
  return p.cat === "spanduk-bendera" ||
    (p.cat === "print" && /ecosolvent|sublim/i.test(p.name));
}
// Produk dengan isian ukuran bebas (teks).
function needsSizeText(p) {
  return ["stiker-label", "display", "packaging", "hangtag"].includes(p.cat) ||
    /stempel/i.test(p.name);
}
function unitLabel(p) {
  if (needsArea(p)) return "lembar";
  if (p.cat === "merchandise" || p.cat === "display" || p.cat === "packaging" ||
      p.cat === "kalender" || /stempel/i.test(p.name)) return "pcs";
  if (p.cat === "buku" || /buku tulis/i.test(p.name)) return "eksemplar";
  if (p.cat === "stiker-label" || p.cat === "print" || /poster|brosur/i.test(p.name)) return "lembar";
  return "";
}

const overlay = document.getElementById("detail-overlay");
const detailContent = document.getElementById("detail-content");
const detailPanel = document.getElementById("detail-panel");
let detailState = null; // {product, selections:{}, qty, design, link, note, length, width, sizeText}
let lastTrigger = null;

function estimate(p, qty, area) {
  if (!p.harga) return null;
  const mult = needsArea(p) ? Math.max(area || 0, 1) : 1;
  return Math.round(p.harga * mult * qty);
}
function fmtNum(x) {
  return Number(x).toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

function detailWA(p, s) {
  const lines = [
    `Halo Cetak Online PLG, saya mau pesan *${p.name}*.`,
    "",
    "Spesifikasi pilihan saya:",
  ];
  specGroups(p).forEach((grp) => lines.push(`- ${grp.label}: ${s.selections[grp.label]}`));
  if (needsArea(p)) {
    const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
    lines.push(`- Ukuran: ${fmtNum(s.length || 0)} × ${fmtNum(s.width || 0)} m (${fmtNum(area)} m²)`);
  } else if (needsSizeText(p) && s.sizeText.trim()) {
    lines.push(`- Ukuran: ${s.sizeText.trim()}`);
  }
  lines.push(`- Jumlah: ${s.qty}${unitLabel(p) ? " " + unitLabel(p) : ""}`);
  lines.push(`- Desain: ${s.design}`);
  if (s.design.startsWith("Kirim link") && s.link.trim()) lines.push(`- Link file: ${s.link.trim()}`);
  if (s.note.trim()) lines.push(`- Catatan: ${s.note.trim()}`);
  const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
  const est = estimate(p, s.qty, area);
  lines.push("");
  if (est) lines.push(`Estimasi awal dari harga mulai: ${formatRupiah(est)} (harga final mohon dikonfirmasi).`);
  else lines.push("Mohon info harga finalnya.");
  lines.push("Terima kasih.");
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function renderDetail() {
  const p = detailState.product;
  const s = detailState;
  const groups = specGroups(p);
  const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
  const est = estimate(p, s.qty, area);
  const related = products.filter((x) => x.cat === p.cat && x.slug !== p.slug).slice(0, 4);

  detailContent.innerHTML = `
  <nav class="detail-crumb" aria-label="Breadcrumb">
    <a href="#katalog" data-close-detail>Katalog</a> <span aria-hidden="true">›</span>
    <button type="button" class="crumb-cat" data-crumb-cat="${p.cat}">${esc(catById[p.cat].name)}</button>
    <span aria-hidden="true">›</span> <span aria-current="page">${esc(p.name)}</span>
  </nav>
  <div class="detail-grid">
    <div class="detail-art">${artSVG(p.art, p.palette, p.labelText)}
      <p class="detail-art-note">Ilustrasi produk Cetak Online PLG — contoh hasil cetak asli bisa diminta lewat WhatsApp.</p>
    </div>
    <div class="detail-main">
      <p class="product-cat">${esc(catById[p.cat].name)}</p>
      <h2 class="detail-title" id="detail-title">${esc(p.name)}</h2>
      <p class="detail-price">${p.harga ? `Mulai dari <strong>${formatRupiah(p.harga)}</strong>${needsArea(p) ? " <small>/ m²</small>" : ""}` : "<strong>Tanya harga</strong>"}</p>
      <p class="detail-desc">${esc(p.desc)}</p>

      ${groups.map((grp) => `
      <fieldset class="spec-group">
        <legend>${esc(grp.label)}</legend>
        <div class="spec-options">
          ${grp.options.map((opt) => `
          <button type="button" class="spec-opt" data-spec="${esc(grp.label)}" data-value="${esc(opt)}"
            aria-pressed="${s.selections[grp.label] === opt}">
            <span class="spec-check" aria-hidden="true">✓</span>${esc(opt)}
          </button>`).join("")}
        </div>
      </fieldset>`).join("")}

      ${needsArea(p) ? `
      <fieldset class="spec-group">
        <legend>Ukuran (meter)</legend>
        <div class="size-row">
          <label>Panjang <span class="size-input"><input type="number" id="d-length" min="0.1" step="0.1" inputmode="decimal" value="${esc(s.length)}"> m</span></label>
          <span class="size-x" aria-hidden="true">×</span>
          <label>Lebar <span class="size-input"><input type="number" id="d-width" min="0.1" step="0.1" inputmode="decimal" value="${esc(s.width)}"> m</span></label>
          <span class="size-area" id="d-area">= ${fmtNum(area)} m²</span>
        </div>
      </fieldset>` : ""}
      ${needsSizeText(p) ? `
      <div class="spec-group">
        <label class="field-label" for="d-size">Ukuran yang diinginkan</label>
        <input type="text" id="d-size" class="field-input" placeholder="Contoh: 5 × 5 cm, atau A3" value="${esc(s.sizeText)}">
      </div>` : ""}

      <div class="spec-group">
        <span class="field-label" id="qty-label">Jumlah${unitLabel(p) ? ` (${unitLabel(p)})` : ""}</span>
        <div class="qty-row">
          <div class="qty-stepper" role="group" aria-labelledby="qty-label">
            <button type="button" id="qty-minus" aria-label="Kurangi jumlah">−</button>
            <input type="number" id="d-qty" min="1" step="1" inputmode="numeric" value="${s.qty}" aria-label="Jumlah pesanan">
            <button type="button" id="qty-plus" aria-label="Tambah jumlah">+</button>
          </div>
          <p class="qty-note">Pesan jumlah besar biasanya lebih hemat per pcs — tanyakan harga partai lewat WhatsApp.</p>
        </div>
      </div>

      <fieldset class="spec-group">
        <legend>Desain / file cetak</legend>
        <div class="design-options">
          ${["Sudah punya file (kirim via WhatsApp)", "Kirim link file", "Belum punya desain, minta dibantu"].map((opt) => `
          <label class="design-opt">
            <input type="radio" name="d-design" value="${esc(opt)}" ${s.design === opt ? "checked" : ""}>
            <span>${esc(opt)}</span>
          </label>`).join("")}
        </div>
        <div id="link-wrap" ${s.design.startsWith("Kirim link") ? "" : "hidden"}>
          <label class="field-label" for="d-link">Link file desain (Google Drive, dll.)</label>
          <input type="url" id="d-link" class="field-input" placeholder="https://…" value="${esc(s.link)}">
        </div>
        <p class="field-note">File desain dikirim lewat WhatsApp setelah chat dibuka — tidak perlu upload di website ini.</p>
      </fieldset>

      <div class="spec-group">
        <label class="field-label" for="d-note">Keterangan / catatan</label>
        <textarea id="d-note" class="field-input" rows="3" placeholder="Tulis kebutuhan khusus: warna, tulisan, tenggat acara, dll.">${esc(s.note)}</textarea>
      </div>

      <div class="summary" aria-live="polite">
        <h3>Ringkasan</h3>
        <dl>
          <div><dt>Harga mulai dari</dt><dd>${p.harga ? formatRupiah(p.harga) + (needsArea(p) ? " / m²" : "") : "Tanya harga"}</dd></div>
          ${needsArea(p) ? `<div><dt>Luas</dt><dd>${fmtNum(Math.max(area, 1))} m²${area < 1 ? " (minimum hitung 1 m²)" : ""}</dd></div>` : ""}
          <div><dt>Jumlah</dt><dd>${s.qty}${unitLabel(p) ? " " + unitLabel(p) : ""}</dd></div>
          <div class="summary-total"><dt>Estimasi awal</dt><dd>${est ? formatRupiah(est) : "Dihitung via WhatsApp"}</dd></div>
        </dl>
        <p class="summary-note">Estimasi awal dari harga mulai; harga final menyesuaikan spesifikasi dan dikonfirmasi lewat WhatsApp sebelum cetak. Waktu pengerjaan juga dikonfirmasi lewat WhatsApp.</p>
        <a class="btn btn-wa btn-big detail-order" id="d-order" href="${detailWA(p, s)}" target="_blank" rel="noopener">${WA_ICON} Pesan via WhatsApp</a>
      </div>
    </div>
  </div>

  <div class="detail-file-guide">
    <h3>Ketentuan file siap cetak</h3>
    <ul>
      <li>Format yang disarankan: <strong>PDF, JPG, PNG</strong>, atau file desain <strong>CDR</strong> — file lain kirim saja dulu, nanti kami cek.</li>
      <li>Resolusi tinggi, idealnya <strong>300 dpi</strong> untuk cetak kertas, agar hasil tidak pecah.</li>
      <li>Gunakan mode warna <strong>CMYK</strong> untuk hasil yang mendekati warna cetak; warna layar (RGB) bisa sedikit berbeda saat dicetak.</li>
      <li>Beri <strong>margin aman 2–3 mm</strong> dari tepi potong untuk tulisan dan logo penting.</li>
      <li>Periksa ejaan nama, nomor HP, dan tanggal — yang dicetak adalah desain yang sudah kamu setujui.</li>
    </ul>
  </div>

  ${related.length ? `
  <div class="detail-related">
    <h3>Produk terkait</h3>
    <ul class="related-grid">
      ${related.map((r) => `
      <li>
        <a href="#produk/${r.slug}" data-open="${r.slug}" aria-label="Lihat detail ${esc(r.name)}">
          <span class="related-art">${artSVG(r.art, r.palette, r.labelText)}</span>
          <span class="related-name">${esc(r.name)}</span>
          <span class="related-price">${r.harga ? "Mulai dari " + formatRupiah(r.harga) : "Tanya harga"}</span>
        </a>
      </li>`).join("")}
    </ul>
  </div>` : ""}`;

  bindDetailEvents();
}

function refreshSummary() {
  // Render ulang hanya bagian yang berubah agar fokus input tidak hilang:
  // cukup perbarui ringkasan + link WA + luas.
  const p = detailState.product, s = detailState;
  const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
  const est = estimate(p, s.qty, area);
  const areaEl = document.getElementById("d-area");
  if (areaEl) areaEl.textContent = `= ${fmtNum(area)} m²`;
  const summary = detailContent.querySelector(".summary dl");
  if (summary) {
    summary.innerHTML = `
      <div><dt>Harga mulai dari</dt><dd>${p.harga ? formatRupiah(p.harga) + (needsArea(p) ? " / m²" : "") : "Tanya harga"}</dd></div>
      ${needsArea(p) ? `<div><dt>Luas</dt><dd>${fmtNum(Math.max(area, 1))} m²${area < 1 ? " (minimum hitung 1 m²)" : ""}</dd></div>` : ""}
      <div><dt>Jumlah</dt><dd>${s.qty}${unitLabel(p) ? " " + unitLabel(p) : ""}</dd></div>
      <div class="summary-total"><dt>Estimasi awal</dt><dd>${est ? formatRupiah(est) : "Dihitung via WhatsApp"}</dd></div>`;
  }
  const order = document.getElementById("d-order");
  if (order) order.href = detailWA(p, s);
}

function bindDetailEvents() {
  const s = detailState;
  detailContent.querySelectorAll("[data-spec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      s.selections[btn.dataset.spec] = btn.dataset.value;
      detailContent.querySelectorAll(`[data-spec="${CSS.escape(btn.dataset.spec)}"]`).forEach((b) =>
        b.setAttribute("aria-pressed", String(b === btn)));
      refreshSummary();
    });
  });
  const qtyInput = document.getElementById("d-qty");
  const setQty = (v) => {
    s.qty = Math.max(1, Math.floor(Number(v) || 1));
    qtyInput.value = s.qty;
    refreshSummary();
  };
  document.getElementById("qty-minus").addEventListener("click", () => setQty(s.qty - 1));
  document.getElementById("qty-plus").addEventListener("click", () => setQty(s.qty + 1));
  qtyInput.addEventListener("input", () => { s.qty = Math.max(1, Math.floor(Number(qtyInput.value) || 1)); refreshSummary(); });
  qtyInput.addEventListener("change", () => setQty(qtyInput.value));

  const len = document.getElementById("d-length"), wid = document.getElementById("d-width");
  if (len) len.addEventListener("input", () => { s.length = len.value; refreshSummary(); });
  if (wid) wid.addEventListener("input", () => { s.width = wid.value; refreshSummary(); });
  const size = document.getElementById("d-size");
  if (size) size.addEventListener("input", () => { s.sizeText = size.value; refreshSummary(); });

  detailContent.querySelectorAll('input[name="d-design"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      s.design = radio.value;
      document.getElementById("link-wrap").hidden = !s.design.startsWith("Kirim link");
      refreshSummary();
    });
  });
  const link = document.getElementById("d-link");
  if (link) link.addEventListener("input", () => { s.link = link.value; refreshSummary(); });
  const note = document.getElementById("d-note");
  note.addEventListener("input", () => { s.note = note.value; refreshSummary(); });

  const crumbCat = detailContent.querySelector("[data-crumb-cat]");
  if (crumbCat) crumbCat.addEventListener("click", () => {
    closeDetail();
    setCategory(crumbCat.dataset.crumbCat, true);
  });
}

function openDetail(slug, trigger) {
  const p = products.find((x) => x.slug === slug);
  if (!p) return false;
  if (trigger) lastTrigger = trigger;
  const selections = {};
  specGroups(p).forEach((grp) => { selections[grp.label] = grp.options[0]; });
  detailState = {
    product: p, selections, qty: 1,
    design: "Sudah punya file (kirim via WhatsApp)",
    link: "", note: "", length: "3", width: "1", sizeText: "",
  };
  renderDetail();
  overlay.hidden = false;
  document.body.classList.add("detail-open");
  detailContent.scrollTop = 0;
  document.getElementById("detail-close").focus();
  return true;
}
function closeDetail(updateHash = true) {
  if (overlay.hidden) return;
  overlay.hidden = true;
  document.body.classList.remove("detail-open");
  detailState = null;
  if (updateHash && location.hash.startsWith("#produk/")) {
    history.pushState(null, "", location.pathname + location.search);
  }
  if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
  lastTrigger = null;
}

document.addEventListener("click", (e) => {
  const opener = e.target.closest("[data-open]");
  if (opener) {
    e.preventDefault();
    const slug = opener.dataset.open;
    history.pushState(null, "", `#produk/${slug}`);
    openDetail(slug, opener);
    return;
  }
  if (e.target.closest("[data-close-detail]")) {
    e.preventDefault();
    closeDetail();
  }
});
document.getElementById("detail-close").addEventListener("click", () => closeDetail());
document.addEventListener("keydown", (e) => {
  if (overlay.hidden) return;
  if (e.key === "Escape") { closeDetail(); return; }
  if (e.key === "Tab") { // jaga fokus tetap di dalam panel
    const focusables = detailPanel.querySelectorAll(
      'a[href], button:not([disabled]), input, textarea, select, [tabindex]:not([tabindex="-1"])');
    const list = [...focusables].filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
window.addEventListener("hashchange", () => {
  const m = location.hash.match(/^#produk\/(.+)$/);
  if (m) { if (!detailState || detailState.product.slug !== m[1]) openDetail(m[1]); }
  else if (detailState) closeDetail(false);
});
// Buka langsung dari URL #produk/<slug>
(function initFromHash() {
  const m = location.hash.match(/^#produk\/(.+)$/);
  if (m) openDetail(m[1]);
})();
