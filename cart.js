// Cetak Online PLG — keranjang belanja + checkout + pesanan.
// Keranjang tersimpan di localStorage perangkat pelanggan. Checkout
// mengirim pesanan ke /api/orders (tersimpan untuk admin) lalu pelanggan
// meneruskan rincian pesanan ke WhatsApp toko. Harga adalah estimasi dari
// harga mulai; harga final + ongkir dikonfirmasi lewat WhatsApp.

const CART_KEY = "cop-cart-v1";
const CART_COURIER_KEY = "cop-cart-courier-v1";
const CART_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // keranjang kedaluwarsa 30 hari
const LAST_ORDER_KEY = "cop-last-order-v1";
// File desain checkout: maks 3 file, maks 10 MB per file (dicek lagi server).
const DESIGN_FILE_EXTS = ["pdf","jpg","jpeg","png","webp","svg","tif","tiff","eps","ai","psd","cdr","zip","rar"];
const MAX_DESIGN_FILES = 3;
const MAX_DESIGN_FILE_BYTES = 10 * 1024 * 1024;
function designFileError(file) {
  const ext = (String(file?.name || "").toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || "";
  if (!DESIGN_FILE_EXTS.includes(ext)) {
    return `Format "${file.name}" tidak diterima. Format yang boleh: ${DESIGN_FILE_EXTS.join(", ").toUpperCase()}.`;
  }
  if (!file.size) return `File "${file.name}" kosong.`;
  if (file.size > MAX_DESIGN_FILE_BYTES) {
    return `File "${file.name}" melebihi batas 10 MB. Kecilkan atau kirim lewat WhatsApp/link Drive.`;
  }
  return "";
}
function formatBytes(n) {
  if (!Number.isFinite(n)) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toLocaleString("id-ID", { maximumFractionDigits: 0 })} KB`;
  return `${(n / (1024 * 1024)).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}

// ---------- fungsi murni (diuji harness) ----------
function cartLineTotal(item) {
  return item.unitPrice === null || item.unitPrice === undefined
    ? null : Math.round(item.unitPrice) * Math.max(1, Math.floor(item.qty) || 1);
}
function cartTotals(items) {
  let subtotal = 0, hasAskPrice = false, count = 0;
  for (const it of items || []) {
    if (it.unavailable) continue;
    count += Math.max(1, Math.floor(it.qty) || 1);
    const lt = cartLineTotal(it);
    if (lt === null) hasAskPrice = true; else subtotal += lt;
  }
  return { subtotal, hasAskPrice, count };
}
function normalizePhoneClient(raw) {
  let d = String(raw || "").replace(/[^0-9+]/g, "");
  if (d.startsWith("+62")) d = "0" + d.slice(3);
  else if (d.startsWith("62")) d = "0" + d.slice(2);
  return d;
}
function isValidPhoneClient(raw) {
  return /^08\d{7,12}$/.test(normalizePhoneClient(raw));
}
const CATEGORY_WEIGHT_GRAM = { "kartu-undangan": 200, "stiker-label": 100,
  "spanduk-bendera": 500, display: 1000, kalender: 300, buku: 300,
  stationery: 200, "materi-promosi": 200, packaging: 500, merchandise: 300,
  print: 200, sekolah: 300, hangtag: 100 };
function productWeightGram(p) {
  const w = Math.round(Number(p?.weightGram));
  if (Number.isFinite(w) && w >= 1 && w <= 100000) return w;
  return CATEGORY_WEIGHT_GRAM[p?.cat] || 500;
}
function cartWeightGram(items) {
  let total = 0;
  for (const it of items || []) {
    if (it.unavailable) continue;
    const w = Math.round(Number(it.weightGram));
    const per = Number.isFinite(w) && w >= 1 ? w : 500;
    total += per * Math.max(1, Math.floor(it.qty) || 1);
  }
  return Math.max(1, Math.min(500000, total));
}
function formatWeight(gram) {
  return gram >= 1000 ? `${(gram / 1000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} kg`
    : `${gram} gram`;
}
function cartItemKey(item) {
  return [item.slug, item.variantName || "", JSON.stringify(item.specs || []), item.sizeText || "",
    item.design || "", item.designLink || "", item.note || ""].join("|");
}

if (typeof document !== "undefined" && document.getElementById("cart-btn")) {
  // ---------- state keranjang ----------
  let cartNotice = "";
  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || "null");
      // Format lama: array langsung. Format baru: {savedAt, items}.
      const items = Array.isArray(raw) ? raw : raw?.items;
      const savedAt = Array.isArray(raw) ? null : Number(raw?.savedAt);
      if (!Array.isArray(items)) return [];
      if (savedAt && Date.now() - savedAt > CART_MAX_AGE_MS && items.length) {
        cartNotice = "Keranjang lama (lebih dari 30 hari) sudah dikosongkan agar harga dan produknya tetap akurat.";
        try { localStorage.removeItem(CART_KEY); } catch { /* abaikan */ }
        return [];
      }
      return items.filter((i) => i && i.name && i.qty >= 1);
    } catch { return []; }
  }
  let cart = loadCart();
  let preferredCourier = (() => {
    try { return localStorage.getItem(CART_COURIER_KEY) || ""; } catch { return ""; }
  })();
  function setPreferredCourier(name) {
    preferredCourier = name || "";
    try {
      if (preferredCourier) localStorage.setItem(CART_COURIER_KEY, preferredCourier);
      else localStorage.removeItem(CART_COURIER_KEY);
    } catch { /* abaikan */ }
  }
  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify({ savedAt: Date.now(), items: cart }));
    } catch { /* penuh: abaikan */ }
    renderCartBadge();
  }
  // Validasi ulang keranjang ke katalog terkini: harga/nama/berat
  // diperbarui, produk hilang/tersembunyi ditandai tidak tersedia.
  // Mengembalikan true bila ada perubahan.
  function revalidateCart() {
    if (!cart.length || typeof products === "undefined") return false;
    let changed = false;
    const notes = [];
    for (const it of cart) {
      const prod = products.find((x) => x.slug === it.slug);
      if (!prod && it.source === "shopee" && typeof shopeeLoaded !== "undefined" && !shopeeLoaded) {
        continue; // katalog Shopee belum termuat: jangan tandai hilang
      }
      if (!prod) {
        if (!it.unavailable) { it.unavailable = true; changed = true; }
        notes.push(`"${it.name}" sudah tidak tersedia — hapus dari keranjang untuk lanjut checkout.`);
        continue;
      }
      if (it.unavailable) { delete it.unavailable; changed = true; }
      if (typeof isShopee === "function" && isShopee(prod)) {
        // Cocokkan nama varian persis: varian yang dihapus/diganti nama
        // di admin tidak boleh diam-diam diganti varian lain.
        const v = prod.variants.find((x) => x.name === it.variantName);
        if (!v || v.stock <= 0) {
          it.unavailable = true; changed = true;
          notes.push(v
            ? `Varian "${it.variantName || ""}" untuk "${prod.name}" stoknya habis — hapus dari keranjang untuk lanjut checkout.`
            : `Varian "${it.variantName || ""}" untuk "${prod.name}" sudah tidak tersedia — hapus dari keranjang untuk lanjut checkout.`);
          continue;
        }
        const min = Math.max(1, Math.floor(v.min || prod.minOrder || 1));
        if (it.qty < min) { it.qty = min; changed = true; notes.push(`Jumlah "${prod.name}" disesuaikan ke minimal pembelian ${min}.`); }
        if (it.unitPrice !== v.price) {
          notes.push(`Harga "${prod.name}" (${v.name}) diperbarui menjadi ${formatRupiah(v.price)} mengikuti katalog terbaru.`);
          it.unitPrice = v.price; changed = true;
        }
        if (it.name !== prod.name || it.image !== (prod.image || "") ||
            it.weightGram !== v.weightGram || it.minOrder !== min) {
          it.name = prod.name; it.image = prod.image || "";
          it.weightGram = v.weightGram; it.minOrder = min; changed = true;
        }
        const specLabel = prod.varGroup || "Varian";
        if (!Array.isArray(it.specs) || it.specs[0]?.label !== specLabel ||
            it.specs[0]?.value !== v.name) {
          it.specs = [{ label: specLabel, value: v.name }]; changed = true;
        }
        continue;
      }
      const area = (parseFloat(it.length) || 0) * (parseFloat(it.width) || 0);
      const est = estimate(prod, 1, area);
      const newUnitPrice = est === null ? null : est;
      if (it.unitPrice !== newUnitPrice) {
        notes.push(`Harga "${prod.name}" diperbarui menjadi ${newUnitPrice === null ? "Tanya harga" : formatRupiah(newUnitPrice)} mengikuti katalog terbaru.`);
        it.unitPrice = newUnitPrice;
        changed = true;
      }
      const newWeight = Math.round(productWeightGram(prod) *
        (needsArea(prod) ? Math.max(area, 1) : 1));
      if (it.name !== prod.name || it.image !== (prod.image || "") ||
          it.unit !== unitLabel(prod) || it.weightGram !== newWeight) {
        it.name = prod.name; it.image = prod.image || "";
        it.unit = unitLabel(prod); it.weightGram = newWeight;
        changed = true;
      }
    }
    if (notes.length) cartNotice = [...new Set(notes)].join(" ");
    if (changed) saveCart();
    return changed;
  }
  function cartHasUnavailable() { return cart.some((i) => i.unavailable); }
  function renderCartBadge() {
    const badge = document.getElementById("cart-badge");
    const { count } = cartTotals(cart);
    badge.textContent = count;
    badge.hidden = count === 0;
  }
  function bumpCartBadge() {
    const badge = document.getElementById("cart-badge");
    const btn = document.getElementById("cart-btn");
    for (const el of [badge, btn]) {
      if (!el) continue;
      el.classList.remove("cart-bump");
      void el.offsetWidth; // restart animasi walau klik beruntun
      el.classList.add("cart-bump");
    }
    setTimeout(() => {
      badge?.classList.remove("cart-bump");
      btn?.classList.remove("cart-bump");
    }, 650);
  }
  // Umpan balik tombol yang diklik: berubah hijau "✓ Masuk Keranjang" sesaat.
  function flashAddedButton(btn) {
    if (!btn || btn.dataset.addedFlash) return;
    const original = btn.innerHTML;
    btn.dataset.addedFlash = "1";
    btn.classList.add("is-added");
    btn.innerHTML = "✓ Masuk Keranjang";
    btn.setAttribute("aria-live", "polite");
    setTimeout(() => {
      if (!btn.isConnected) return;
      btn.innerHTML = original;
      btn.classList.remove("is-added");
      delete btn.dataset.addedFlash;
    }, 1800);
  }
  // Toast di lapisan teratas (di atas overlay detail & drawer).
  let toastTimer = null;
  function showCartToast(item) {
    const toast = document.getElementById("cart-toast");
    const text = document.getElementById("cart-toast-text");
    if (!toast || !text) return;
    const { count } = cartTotals(cart);
    text.innerHTML = `<strong>${esc(item.name)}</strong> masuk keranjang (${count} item)`;
    toast.hidden = false;
    toast.classList.remove("cart-toast-show");
    void toast.offsetWidth;
    toast.classList.add("cart-toast-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideCartToast, 5000);
  }
  function hideCartToast() {
    const toast = document.getElementById("cart-toast");
    if (toast) { toast.hidden = true; toast.classList.remove("cart-toast-show"); }
    clearTimeout(toastTimer);
  }

  let editingCartIndex = null;
  function addToCart(item, triggerBtn) {
    if (item.courier) setPreferredCourier(item.courier);
    if (editingCartIndex !== null && cart[editingCartIndex]) {
      cart[editingCartIndex] = item;
      editingCartIndex = null;
      saveCart();
      flashAddedButton(triggerBtn);
      bumpCartBadge();
      showCartToast(item);
      closeDetail();
      location.hash = "#keranjang";
      renderCartPage();
      return;
    }
    const key = cartItemKey(item);
    const existing = cart.find((i) => cartItemKey(i) === key && !i.unavailable);
    if (existing) existing.qty += item.qty;
    else cart.push(item);
    saveCart();
    // Penanda jelas tanpa menutup detail: tombol berubah, badge berdenyut,
    // toast tampil di atas overlay. Drawer dibuka lewat toast/ikon keranjang.
    flashAddedButton(triggerBtn);
    bumpCartBadge();
    showCartToast(item);
  }

  // Item dari detail produk (spesifikasi pilihan pelanggan).
  function itemFromDetail() {
    const p = detailState.product, s = detailState;
    const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
    const variant = typeof selectedVariant === "function" ? selectedVariant(p, s) : null;
    const est = estimate(p, s.qty, area, variant?.price);
    const specs = variant
      ? [{ label: p.varGroup || "Varian", value: variant.name }]
      : specGroups(p).map((grp) => ({ label: grp.label, value: s.selections[grp.label] }));
    let sizeText = "";
    if (needsArea(p)) sizeText = `${fmtNum(s.length || 0)} × ${fmtNum(s.width || 0)} m (${fmtNum(Math.max(area, 1))} m²)`;
    else if (needsSizeText(p) && s.sizeText.trim()) sizeText = s.sizeText.trim();
    return {
      slug: p.slug, name: p.name, image: p.image || "",
      specs, sizeText, qty: s.qty, unit: unitLabel(p),
      ...(needsArea(p) ? { length: parseFloat(s.length) || 0, width: parseFloat(s.width) || 0 } : {}),
      unitPrice: est === null ? null : Math.round(est / s.qty),
      ...(variant ? { source: "shopee", variantName: variant.name,
        variantIndex: s.variantIndex, minOrder: minQtyFor(p, s) } : {}),
      weightGram: variant ? variant.weightGram
        : Math.round(productWeightGram(p) * (needsArea(p) ? Math.max(area, 1) : 1)),
      design: s.design, designLink: s.design.startsWith("Kirim link") ? s.link.trim() : "",
      note: s.note.trim(), courier: s.courier || "",
    };
  }
  // Item cepat dari kartu katalog (spesifikasi bawaan tampil di keranjang,
  // jumlah 1). Produk yang butuh ukuran tidak lewat sini: tombolnya
  // "Atur ukuran" membuka detail (lihat renderProducts di script.js).
  function itemFromCard(p) {
    const variant = (typeof isShopee === "function" && isShopee(p)) ? p.variants[0] : null;
    const specs = variant
      ? [{ label: p.varGroup || "Varian", value: variant.name }]
      : specGroups(p).map((grp) => ({ label: grp.label, value: grp.options[0] }));
    const qty = variant ? Math.max(1, Math.floor(variant.min || p.minOrder || 1)) : 1;
    const est = estimate(p, 1, 0, variant?.price);
    return {
      slug: p.slug, name: p.name, image: p.image || "",
      specs, sizeText: "",
      qty, unit: unitLabel(p),
      unitPrice: est === null ? null : est,
      ...(variant ? { source: "shopee", variantName: variant.name,
        variantIndex: 0, minOrder: qty } : {}),
      weightGram: variant ? variant.weightGram : productWeightGram(p),
      design: "Sudah punya file (upload saat checkout / kirim via WhatsApp)", designLink: "", note: "",
      courier: "",
    };
  }

  document.addEventListener("click", (e) => {
    const detailBtn = e.target.closest("#d-add-cart");
    if (detailBtn && detailState) { addToCart(itemFromDetail(), detailBtn); return; }
    const quick = e.target.closest("[data-add-cart]");
    if (quick) {
      const p = products.find((x) => x.slug === quick.dataset.addCart);
      if (p) addToCart(itemFromCard(p), quick);
    }
  });

  // ---------- drawer mini-cart ----------
  const drawerWrap = document.getElementById("cart-drawer-wrap");
  const drawerContent = document.getElementById("cart-drawer-content");
  function specsText(item) {
    const parts = (item.specs || []).map((sp) => `${sp.label}: ${sp.value}`);
    if (item.sizeText) parts.push(`Ukuran: ${item.sizeText}`);
    return parts.join(" · ");
  }
  function itemThumb(item) {
    return item.image
      ? `<img class="cart-thumb" src="${esc(item.image)}" alt="" loading="lazy">`
      : `<span class="cart-thumb cart-thumb-empty" aria-hidden="true">🖨️</span>`;
  }
  function openCartDrawer(justAdded) {
    revalidateCart();
    const { subtotal, hasAskPrice, count } = cartTotals(cart);
    drawerContent.innerHTML = `
      <h2 id="cart-drawer-title">${justAdded ? "✓ Masuk keranjang" : "Keranjang belanja"}</h2>
      ${justAdded ? `<p class="cart-added"><strong>${esc(justAdded.name)}</strong> × ${justAdded.qty} ditambahkan.</p>` : ""}
      ${cartNotice ? `<p class="msg co-msg" role="status">ℹ️ ${esc(cartNotice)}</p>` : ""}
      ${cart.length ? `
      <ul class="mini-cart-list">
        ${cart.map((it) => `<li>${itemThumb(it)}
          <span class="mini-cart-info"><strong>${esc(it.name)}</strong>
          <small>${esc(specsText(it))}</small>
          <small>${it.qty}${it.unit ? " " + esc(it.unit) : ""} × ${it.unitPrice === null ? "Tanya harga" : formatRupiah(it.unitPrice)}</small></span>
          <strong>${it.unavailable ? "Tidak tersedia" : cartLineTotal(it) === null ? "Tanya harga" : formatRupiah(cartLineTotal(it))}</strong></li>`).join("")}
      </ul>
      <p class="cart-subtotal">Subtotal estimasi <strong>${formatRupiah(subtotal)}</strong>${hasAskPrice ? " <small>(belum termasuk item tanya harga)</small>" : ""}</p>
      <p class="field-note">Harga final + ongkir dikonfirmasi lewat WhatsApp.</p>
      <div class="cart-drawer-actions">
        <button type="button" class="btn" data-close-cart>Lanjut belanja</button>
        <a class="btn btn-navy" href="#keranjang" id="drawer-to-cart">Lihat keranjang (${count})</a>
        <a class="btn btn-wa" href="#checkout" id="drawer-to-checkout">Checkout</a>
      </div>` : `
      <p class="cart-empty">Keranjangmu masih kosong.</p>
      <div class="cart-drawer-actions"><button type="button" class="btn btn-navy" data-close-cart>Lihat katalog</button></div>`}`;
    drawerWrap.hidden = false;
    document.body.classList.add("detail-open");
  }
  function closeCartDrawer() {
    drawerWrap.hidden = true;
    if (document.getElementById("shop-overlay").hidden &&
        document.getElementById("detail-overlay").hidden) {
      document.body.classList.remove("detail-open");
    }
  }
  document.getElementById("cart-btn").addEventListener("click", () => openCartDrawer(null));
  drawerWrap.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-cart]")) closeCartDrawer();
    if (e.target.closest("#drawer-to-cart, #drawer-to-checkout")) closeCartDrawer();
  });
  document.getElementById("cart-toast-view")?.addEventListener("click", () => {
    hideCartToast();
    openCartDrawer(null);
  });
  document.getElementById("cart-toast-close")?.addEventListener("click", hideCartToast);

  // ---------- halaman keranjang / checkout / sukses (overlay) ----------
  const shopOverlay = document.getElementById("shop-overlay");
  const shopContent = document.getElementById("shop-content");
  let lastOrder = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_ORDER_KEY) || "null");
      return saved && saved.orderNumber && saved.payload ? saved : null;
    } catch { return null; }
  })(); // {orderNumber, notaNumber, payload, waUrl, files, failedFiles}
  // Kunci idempoten satu percobaan checkout: retry/klik dobel dengan
  // kunci yang sama mengembalikan pesanan + nota yang sama dari server.
  let checkoutAttemptId = "";
  function newCheckoutAttemptId() {
    try { return crypto.randomUUID(); } catch { /* fallback di bawah */ }
    return "co-" + Date.now().toString(36) + "-" +
      Math.random().toString(36).slice(2, 14);
  }
  function saveLastOrder() {
    try { localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(lastOrder)); } catch { /* abaikan */ }
  }

  function openShop(html) {
    shopContent.innerHTML = html;
    shopOverlay.hidden = false;
    document.body.classList.add("detail-open");
    shopContent.scrollTop = 0;
  }
  function closeShop(updateHash = true) {
    if (shopOverlay.hidden) return;
    shopOverlay.hidden = true;
    if (document.getElementById("detail-overlay").hidden) document.body.classList.remove("detail-open");
    if (updateHash && /^#(keranjang|checkout|pesanan-sukses|lacak-pesanan)/.test(location.hash)) {
      history.pushState(null, "", location.pathname + location.search);
    }
  }
  document.getElementById("shop-close").addEventListener("click", () => closeShop());
  shopOverlay.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-shop]")) closeShop();
  });

  function renderCartPage() {
    revalidateCart();
    const { subtotal, hasAskPrice } = cartTotals(cart);
    if (!cart.length) {
      openShop(`
        <h2 id="shop-title">Keranjang</h2>
        <div class="cart-empty-state">
          <p aria-hidden="true" class="cart-empty-icon">🛒</p>
          <h3>Keranjangmu masih kosong</h3>
          ${cartNotice ? `<p class="msg co-msg" role="status">${esc(cartNotice)}</p>` : ""}
          <p>Pilih produk di katalog, atur spesifikasinya, lalu tambahkan ke keranjang.</p>
          <button type="button" class="btn btn-navy btn-big" data-close-shop>Kembali ke katalog</button>
        </div>`);
      return;
    }
    openShop(`
      <h2 id="shop-title">Keranjang belanja</h2>
      ${cartNotice ? `<p class="msg co-msg" role="status">ℹ️ ${esc(cartNotice)}</p>` : ""}
      ${preferredCourier ? `<p class="field-note">Ekspedisi pilihan dari detail produk: <strong>${esc(preferredCourier)}</strong> (bisa diganti di checkout).</p>` : ""}
      <ul class="cart-list">
        ${cart.map((it, i) => `
        <li class="cart-item${it.unavailable ? " cart-item-unavailable" : ""}">
          ${itemThumb(it)}
          <div class="cart-item-info">
            <strong>${esc(it.name)}</strong>${it.unavailable ? ` <span class="cart-unavailable-badge">Tidak tersedia</span>` : ""}
            <small>${esc(specsText(it))}</small>
            <small>Desain: ${esc(it.design)}${it.designLink ? ` — ${esc(it.designLink)}` : ""}</small>
            <label class="cart-note-label">Catatan item
              <textarea class="field-input cart-note-input" rows="2" data-cart-note="${i}"
                placeholder="Warna, tulisan, tenggat, dll.">${esc(it.note || "")}</textarea></label>
            <small class="cart-unit-price">${it.unitPrice === null ? "Tanya harga" : formatRupiah(it.unitPrice) + (it.unit ? " / " + esc(it.unit) : "")}</small>
          </div>
          <div class="cart-item-side">
            <div class="qty-stepper" role="group" aria-label="Jumlah ${esc(it.name)}">
              <button type="button" data-cart-minus="${i}" aria-label="Kurangi">−</button>
              <input type="number" min="${it.minOrder || 1}" value="${it.qty}" data-cart-qty="${i}" aria-label="Jumlah">
              <button type="button" data-cart-plus="${i}" aria-label="Tambah">+</button>
            </div>
            <strong>${it.unavailable ? "—" : cartLineTotal(it) === null ? "Tanya harga" : formatRupiah(cartLineTotal(it))}</strong>
            ${it.unavailable ? "" : `<button type="button" class="cart-remove" data-cart-edit="${i}">Ubah spek</button>`}
            <button type="button" class="cart-remove" data-cart-remove="${i}">Hapus</button>
          </div>
        </li>`).join("")}
      </ul>
      <div class="summary">
        <dl>
          <div><dt>Subtotal estimasi</dt><dd>${formatRupiah(subtotal)}${hasAskPrice ? " + item tanya harga" : ""}</dd></div>
          <div><dt>Berat perkiraan</dt><dd>${formatWeight(cartWeightGram(cart))}</dd></div>
          <div><dt>Ongkir</dt><dd>Dihitung otomatis di checkout (isi kecamatan tujuan)</dd></div>
          <div class="summary-total"><dt>Total sementara</dt><dd>${formatRupiah(subtotal)}${hasAskPrice ? " +" : ""}</dd></div>
        </dl>
        <p class="summary-note">Harga di keranjang adalah estimasi dari harga mulai. Harga final menyesuaikan spesifikasi dan dikonfirmasi lewat WhatsApp sebelum cetak. Ongkir dihitung otomatis dari berat perkiraan; bila berat packing berbeda, ongkir final dikonfirmasi lewat WhatsApp.</p>
        ${cartHasUnavailable()
          ? `<p class="msg co-msg" role="alert">Ada produk yang sudah tidak tersedia di keranjang. Hapus dulu produk itu untuk lanjut checkout.</p>
             <button type="button" class="btn btn-wa btn-big detail-order" disabled>Lanjut ke pembayaran →</button>`
          : `<a class="btn btn-wa btn-big detail-order" href="#checkout">Lanjut ke pembayaran →</a>`}
        <button type="button" class="btn detail-order" data-close-shop>Lanjut belanja</button>
      </div>`);
    shopContent.querySelectorAll("[data-cart-minus]").forEach((b) =>
      b.addEventListener("click", () => { const i = +b.dataset.cartMinus; cart[i].qty = Math.max(cart[i].minOrder || 1, cart[i].qty - 1); saveCart(); renderCartPage(); }));
    shopContent.querySelectorAll("[data-cart-plus]").forEach((b) =>
      b.addEventListener("click", () => { cart[+b.dataset.cartPlus].qty += 1; saveCart(); renderCartPage(); }));
    shopContent.querySelectorAll("[data-cart-qty]").forEach((inp) =>
      inp.addEventListener("change", () => { (()=>{const it=cart[+inp.dataset.cartQty];it.qty=Math.max(it.minOrder||1,Math.floor(Number(inp.value)||it.minOrder||1));})(); saveCart(); renderCartPage(); }));
    shopContent.querySelectorAll("[data-cart-remove]").forEach((b) =>
      b.addEventListener("click", () => { cart.splice(+b.dataset.cartRemove, 1); saveCart(); renderCartPage(); }));
    shopContent.querySelectorAll("[data-cart-note]").forEach((ta) =>
      ta.addEventListener("change", () => {
        cart[+ta.dataset.cartNote].note = ta.value.trim();
        saveCart();
      }));
    shopContent.querySelectorAll("[data-cart-edit]").forEach((b) =>
      b.addEventListener("click", () => {
        const i = +b.dataset.cartEdit;
        const it = cart[i];
        if (!it || !openDetail(it.slug, b)) return;
        // Isi ulang detail dari item keranjang; Tambah ke Keranjang
        // berikutnya mengganti item ini (bukan menambah baru).
        editingCartIndex = i;
        const st = detailState;
        for (const sp of it.specs || []) {
          if (sp.label in st.selections) st.selections[sp.label] = sp.value;
        }
        if (it.variantName && typeof isShopee === "function" && isShopee(st.product)) {
          const vi = st.product.variants.findIndex((v) => v.name === it.variantName);
          if (vi >= 0) st.variantIndex = vi;
        }
        st.qty = Math.max(it.qty || 1, typeof minQtyFor === "function" ? minQtyFor(st.product, st) : 1);
        st.design = it.design || st.design;
        st.link = it.designLink || "";
        st.note = it.note || "";
        if (it.length) st.length = String(it.length);
        if (it.width) st.width = String(it.width);
        if (it.sizeText && needsSizeText(st.product)) st.sizeText = it.sizeText;
        if (it.courier) st.courier = it.courier;
        renderDetail();
        const addBtn = document.getElementById("d-add-cart");
        if (addBtn) addBtn.textContent = "🛒 Simpan perubahan item";
      }));
  }

  // State ongkir otomatis (RajaOngkir lewat /api/ongkir/*). Bila API belum
  // aktif/gagal, checkout kembali ke pilihan ekspedisi manual + konfirmasi WA.
  let coShip = null;
  // Label destinasi RajaOngkir berakhiran kode pos, mis. "MENTENG, ..., 10310".
  function postalFromLabel(label) {
    const m = String(label || "").match(/(\d{5})\s*$/);
    return m ? m[1] : "";
  }
  function manualCourierOptions() {
    return [...activeCouriers().map((c) => c.name + (c.type ? ` (${c.type})` : "")),
      "Ambil sendiri", "Belum tahu / tanya dulu"];
  }
  function renderShipOptions() {
    const wrap = document.getElementById("co-ship-options");
    const note = document.getElementById("co-ship-note");
    if (!wrap) return;
    if (coShip.services && coShip.services.length) {
      wrap.innerHTML = coShip.services.map((sv, i) => `
        <label class="design-opt"><input type="radio" name="co-service" value="${i}" ${i === coShip.selected ? "checked" : ""}>
        <span><strong>${esc(sv.label)}</strong>${sv.desc ? ` — ${esc(sv.desc)}` : ""}${sv.etd ? `<br><small>Estimasi ${esc(sv.etd)} hari</small>` : ""}</span>
        <strong class="co-service-cost">${formatRupiah(sv.cost)}</strong></label>`).join("") + `
        <label class="design-opt"><input type="radio" name="co-service" value="manual" ${coShip.selected === "manual" ? "checked" : ""}>
        <span>Ambil sendiri / tanya dulu <small>(ongkir dikonfirmasi via WhatsApp)</small></span></label>`;
      note.textContent = `Ongkir otomatis dari ${SHIPPING.originCity} ke ${coShip.destination.label}, berat perkiraan ${formatWeight(coShip.weightGram)}. Bila berat packing berbeda, ongkir final dikonfirmasi lewat WhatsApp.`;
      wrap.querySelectorAll('input[name="co-service"]').forEach((r) =>
        r.addEventListener("change", () => {
          coShip.selected = r.value === "manual" ? "manual" : Number(r.value);
          renderCoSummary();
        }));
    } else {
      const opts = manualCourierOptions();
      const prefIdx = preferredCourier
        ? opts.findIndex((name) => name === preferredCourier || name.startsWith(preferredCourier + " ("))
        : -1;
      wrap.innerHTML = opts.map((name, i) => `
        <label class="design-opt"><input type="radio" name="co-courier" value="${esc(name)}" ${i === (prefIdx >= 0 ? prefIdx : 0) ? "checked" : ""}><span>${esc(name)}${i === prefIdx ? " <small>(pilihan dari detail produk)</small>" : ""}</span></label>`).join("");
      note.textContent = coShip.status === "loading"
        ? "Menghitung ongkir otomatis…"
        : coShip.status === "unavailable"
          ? "Ongkir otomatis belum tersedia untuk tujuan ini — pilih ekspedisi, ongkir final kami konfirmasi lewat WhatsApp."
          : "Ketik kecamatan/kota tujuan di atas lalu pilih dari daftar untuk melihat ongkir otomatis J&T/JNE/Sentral Cargo. Atau langsung pilih ekspedisi, ongkir dikonfirmasi lewat WhatsApp.";
    }
    renderCoSummary();
  }
  function selectedOngkir() {
    if (coShip && coShip.services && typeof coShip.selected === "number") {
      return coShip.services[coShip.selected] || null;
    }
    return null;
  }
  function renderCoSummary() {
    const el = document.getElementById("co-summary-lines");
    if (!el) return;
    const { subtotal, hasAskPrice } = cartTotals(cart);
    const sv = selectedOngkir();
    const ongkir = sv ? sv.cost : null;
    el.innerHTML = `
      <div><dt>Subtotal estimasi</dt><dd>${formatRupiah(subtotal)}${hasAskPrice ? " + item tanya harga" : ""}</dd></div>
      <div><dt>Berat perkiraan</dt><dd>${formatWeight(cartWeightGram(cart))}</dd></div>
      <div><dt>Ongkir${sv ? ` (${esc(sv.label)})` : ""}</dt><dd>${ongkir === null ? "Dikonfirmasi via WhatsApp" : formatRupiah(ongkir)}</dd></div>
      <div class="summary-total"><dt>Total sementara</dt><dd>${formatRupiah(subtotal + (ongkir || 0))}${hasAskPrice ? " +" : ""}</dd></div>`;
  }
  async function fetchOngkirCost() {
    if (!coShip.destination) return;
    coShip.status = "loading"; coShip.services = null;
    renderShipOptions();
    try {
      const res = await fetch("/api/ongkir/cost", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ destinationId: coShip.destination.id, weightGram: coShip.weightGram }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(body?.services) || !body.services.length) throw new Error(body?.error || "kosong");
      coShip.services = body.services;
      const pref = preferredCourier.toLowerCase();
      const prefService = pref ? body.services.findIndex((sv) =>
        String(sv.label || "").toLowerCase().includes(pref.split(" ")[0]) ||
        (pref.includes("j&t") && /j&t|jnt/.test(String(sv.label || "").toLowerCase())) ||
        (pref.includes("jne") && String(sv.label || "").toLowerCase().includes("jne"))) : -1;
      coShip.selected = prefService >= 0 ? prefService : 0;
      coShip.status = "ok";
    } catch {
      coShip.services = null;
      coShip.status = "unavailable";
    }
    renderShipOptions();
  }
  function wireDestinationAutocomplete() {
    const input = document.getElementById("co-city");
    const list = document.getElementById("co-dest-list");
    let timer = null, seq = 0;
    input.addEventListener("input", () => {
      coShip.destination = null; coShip.services = null; coShip.status = "idle";
      renderShipOptions();
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 3) { list.hidden = true; list.innerHTML = ""; return; }
      timer = setTimeout(async () => {
        const my = ++seq;
        try {
          const res = await fetch(`/api/ongkir/destination?search=${encodeURIComponent(q)}`,
            { headers: { Accept: "application/json" } });
          const body = await res.json().catch(() => null);
          if (my !== seq) return;
          const dests = res.ok && Array.isArray(body?.destinations) ? body.destinations : [];
          if (!dests.length) { list.hidden = true; list.innerHTML = ""; return; }
          list.innerHTML = dests.map((d, i) =>
            `<button type="button" class="co-dest-item" data-dest="${i}">${esc(d.label)}</button>`).join("");
          list.hidden = false;
          list.querySelectorAll("[data-dest]").forEach((b) =>
            b.addEventListener("click", () => {
              const d = dests[Number(b.dataset.dest)];
              coShip.destination = d;
              input.value = d.label;
              const pc = postalFromLabel(d.label);
              const postalInput = document.getElementById("co-postal");
              if (pc && postalInput) postalInput.value = pc;
              list.hidden = true; list.innerHTML = "";
              fetchOngkirCost();
            }));
        } catch { list.hidden = true; }
      }, 350);
    });
    input.addEventListener("blur", () => setTimeout(() => { list.hidden = true; }, 200));
  }

  let coFiles = []; // File desain terpilih di checkout
  function renderCoFiles() {
    const list = document.getElementById("co-file-list");
    if (!list) return;
    list.innerHTML = coFiles.map((f, i) => `
      <li><span class="co-file-info"><strong>${esc(f.name)}</strong><small>${formatBytes(f.size)}</small></span>
      <button type="button" class="cart-remove" data-co-file-remove="${i}" aria-label="Hapus file ${esc(f.name)}">Hapus</button></li>`).join("");
    list.querySelectorAll("[data-co-file-remove]").forEach((b) =>
      b.addEventListener("click", () => { coFiles.splice(Number(b.dataset.coFileRemove), 1); renderCoFiles(); }));
  }
  function wireDesignUpload() {
    const input = document.getElementById("co-files");
    const msg = document.getElementById("co-file-msg");
    input.addEventListener("change", () => {
      msg.textContent = "";
      for (const file of input.files) {
        if (coFiles.length >= MAX_DESIGN_FILES) {
          msg.textContent = `Maksimal ${MAX_DESIGN_FILES} file per pesanan. File tambahan kirim lewat WhatsApp.`;
          break;
        }
        const err = designFileError(file);
        if (err) { msg.textContent = err; continue; }
        if (coFiles.some((f) => f.name === file.name && f.size === file.size)) continue;
        coFiles.push(file);
      }
      input.value = "";
      renderCoFiles();
    });
  }

  function renderCheckout() {
    revalidateCart();
    if (!cart.length || cartHasUnavailable()) { location.hash = "#keranjang"; renderCartPage(); return; }
    coFiles = [];
    const { subtotal, hasAskPrice } = cartTotals(cart);
    coShip = { destination: null, services: null, selected: 0, status: "idle",
      weightGram: cartWeightGram(cart) };
    openShop(`
      <h2 id="shop-title">Checkout</h2>
      ${cartNotice ? `<p class="msg co-msg" role="status">ℹ️ ${esc(cartNotice)}</p>` : ""}
      ${preferredCourier ? `<p class="field-note">Ekspedisi pilihan dari detail produk: <strong>${esc(preferredCourier)}</strong> — sudah dipilihkan di bawah bila tersedia, tetap bisa diganti.</p>` : ""}
      <form id="checkout-form" novalidate>
        <fieldset class="spec-group">
          <legend>Data pemesan &amp; pengiriman</legend>
          <label class="field-label" for="co-name">Nama lengkap *</label>
          <input class="field-input" id="co-name" autocomplete="name" required>
          <label class="field-label" for="co-address">Alamat lengkap *</label>
          <textarea class="field-input" id="co-address" rows="2" autocomplete="street-address" placeholder="Jalan, nomor rumah, RT/RW, kelurahan" required></textarea>
          <div class="co-grid">
            <div class="co-dest-wrap"><label class="field-label" for="co-city">Kecamatan / Kota tujuan *</label>
            <input class="field-input" id="co-city" placeholder="Ketik kecamatan, mis. Ilir Barat" autocomplete="off" required>
            <div class="co-dest-list" id="co-dest-list" hidden></div>
            <small class="field-note">Pilih dari daftar agar ongkir otomatis muncul.</small></div>
            <div><label class="field-label" for="co-postal">Kode pos *</label>
            <input class="field-input" id="co-postal" inputmode="numeric" autocomplete="postal-code" placeholder="5 digit, mis. 30961" maxlength="5" pattern="[0-9]{5}" required>
            <small class="field-note">Terisi otomatis saat kecamatan dipilih; bisa diubah.</small></div>
          </div>
          <label class="field-label" for="co-phone">No HP / WhatsApp *</label>
          <input class="field-input" id="co-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0812xxxxxxx" required>
        </fieldset>

        <fieldset class="spec-group">
          <legend>Ekspedisi &amp; ongkir (dikirim dari ${esc(SHIPPING.originCity)})</legend>
          <div class="design-options" id="co-ship-options"></div>
          <p class="field-note" id="co-ship-note"></p>
        </fieldset>

        <fieldset class="spec-group">
          <legend>Metode pembayaran</legend>
          <div class="design-options">
            <label class="design-opt"><input type="radio" name="co-pay" value="qr" checked><span>Scan QR ${esc(PAYMENT.qrLabel)}</span></label>
            <label class="design-opt"><input type="radio" name="co-pay" value="bank"><span>Transfer bank ${esc(PAYMENT.bankName)}</span></label>
          </div>
          <p class="field-note">Instruksi pembayaran (gambar QR / nomor rekening) tampil setelah pesanan dibuat. Bayar setelah harga final dikonfirmasi lewat WhatsApp.</p>
        </fieldset>

        <fieldset class="spec-group">
          <legend>File desain (opsional)</legend>
          <label class="field-label" for="co-files">Upload file desain kamu</label>
          <input class="field-input" id="co-files" type="file" multiple
            accept=".pdf,.jpg,.jpeg,.png,.webp,.svg,.tif,.tiff,.eps,.ai,.psd,.cdr,.zip,.rar">
          <p class="field-note">Maksimal ${MAX_DESIGN_FILES} file, 10 MB per file. Format: PDF, JPG, PNG, WEBP, SVG, TIFF, EPS, AI, PSD, CDR, ZIP, RAR. Belum punya file? Kosongkan saja — bisa dikirim lewat WhatsApp atau kami bantu desain.</p>
          <ul class="co-file-list" id="co-file-list"></ul>
          <p class="msg co-msg" id="co-file-msg" role="alert"></p>
        </fieldset>

        <div class="spec-group">
          <label class="field-label" for="co-note">Catatan pesanan</label>
          <textarea class="field-input" id="co-note" rows="2" placeholder="Tenggat acara, permintaan khusus, dll."></textarea>
        </div>
        <input type="text" id="co-website" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">

        <div class="summary">
          <h3>Pesanan kamu</h3>
          <ul class="checkout-items">
            ${cart.map((it) => `<li><span><strong>${esc(it.name)}</strong> × ${it.qty}${it.unit ? " " + esc(it.unit) : ""}<br><small>${esc(specsText(it))}</small></span>
              <strong>${it.unavailable ? "Tidak tersedia" : cartLineTotal(it) === null ? "Tanya harga" : formatRupiah(cartLineTotal(it))}</strong></li>`).join("")}
          </ul>
          <dl id="co-summary-lines"></dl>
          <p class="msg co-msg" id="co-msg" role="alert"></p>
          <button type="submit" class="btn btn-wa btn-big detail-order" id="co-submit">Buat pesanan</button>
          <a class="btn detail-order" href="#keranjang">← Kembali ke keranjang</a>
        </div>
      </form>`);
    renderShipOptions();
    wireDestinationAutocomplete();
    wireDesignUpload();
    renderCoFiles();
    document.getElementById("co-postal").addEventListener("input", (ev) => {
      ev.target.value = ev.target.value.replace(/[^0-9]/g, "").slice(0, 5);
    });
    document.getElementById("checkout-form").addEventListener("submit", submitCheckout);
  }

  function orderWaText(orderNumber, payload) {
    const lines = [
      `Halo Cetak Online PLG, saya baru membuat pesanan di website.`,
      `*Nomor pesanan: ${orderNumber}*`,
      ...(payload.notaNumber ? [`*Nomor nota: ${payload.notaNumber}*`] : []),
      "",
      "*Item pesanan:*",
    ];
    payload.items.forEach((it, i) => {
      lines.push(`${i + 1}. *${it.name}* × ${it.qty}${it.unit ? " " + it.unit : ""} — ${it.unitPrice === null ? "Tanya harga" : formatRupiah(it.unitPrice * it.qty)}`);
      (it.specs || []).forEach((sp) => lines.push(`   - ${sp.label}: ${sp.value}`));
      if (it.sizeText) lines.push(`   - Ukuran: ${it.sizeText}`);
      lines.push(`   - Desain: ${it.design}`);
      if (it.designLink) lines.push(`   - Link file: ${it.designLink}`);
      if (it.note) lines.push(`   - Catatan item: ${it.note}`);
    });
    const { subtotal, hasAskPrice } = cartTotals(payload.items);
    lines.push("");
    lines.push(`Subtotal estimasi: ${formatRupiah(subtotal)}${hasAskPrice ? " (belum termasuk item tanya harga)" : ""}`);
    if (payload.shipping?.automatic) {
      lines.push(`Tujuan: ${payload.shipping.destinationLabel}`);
      lines.push(`Pengiriman: ${payload.courier}${payload.shipping.etd ? ` (estimasi ${payload.shipping.etd} hari)` : ""}`);
      lines.push(`Berat perkiraan: ${formatWeight(payload.shipping.weightGram)}`);
      lines.push(`Ongkir (otomatis): ${formatRupiah(payload.shipping.ongkir)}`);
      lines.push(`Total sementara: ${formatRupiah(subtotal + payload.shipping.ongkir)}${hasAskPrice ? " (belum termasuk item tanya harga)" : ""}`);
    } else {
      lines.push(`Pengiriman: ${payload.courier} (ongkir mohon dikonfirmasi)`);
    }
    lines.push(`Pembayaran: ${payload.paymentLabel}`);
    if (payload.files?.length) {
      lines.push(`File desain terupload di website: ${payload.files.map((f) => f.name).join(", ")}`);
    }
    if (payload.failedFiles?.length) {
      lines.push(`File yang GAGAL terupload (akan saya kirim di chat ini): ${payload.failedFiles.join(", ")}`);
    }
    lines.push("");
    lines.push("*Data pemesan:*");
    lines.push(`Nama: ${payload.customer.name}`);
    lines.push(`Alamat: ${payload.customer.address}, ${payload.customer.city}`);
    if (payload.customer.postalCode) lines.push(`Kode pos: ${payload.customer.postalCode}`);
    lines.push(`No HP/WA: ${payload.customer.phone}`);
    if (payload.note) lines.push(`Catatan: ${payload.note}`);
    lines.push("");
    lines.push("Mohon konfirmasi harga final + ongkirnya. Terima kasih.");
    return lines.join("\n");
  }

  async function submitCheckout(e) {
    e.preventDefault();
    revalidateCart();
    if (cartHasUnavailable()) {
      location.hash = "#keranjang";
      renderCartPage();
      return;
    }
    const msg = document.getElementById("co-msg");
    const btn = document.getElementById("co-submit");
    const val = (id) => document.getElementById(id).value.trim();
    const customer = {
      name: val("co-name"), address: val("co-address"), city: val("co-city"),
      postalCode: val("co-postal").replace(/[^0-9]/g, ""), phone: val("co-phone"),
    };
    const fail = (text, id) => { msg.textContent = text; if (id) document.getElementById(id).focus(); };
    if (customer.name.length < 3) return fail("Nama lengkap wajib diisi.", "co-name");
    if (customer.address.length < 10) return fail("Alamat lengkap wajib diisi (jalan, RT/RW, kelurahan).", "co-address");
    if (customer.city.length < 3) return fail("Kota/kecamatan wajib diisi.", "co-city");
    if (!/^\d{5}$/.test(customer.postalCode)) return fail("Kode pos wajib 5 digit angka. Pilih kecamatan dari daftar agar terisi otomatis, atau ketik manual.", "co-postal");
    if (!isValidPhoneClient(customer.phone)) return fail("Nomor HP/WhatsApp tidak valid. Contoh: 0812xxxxxxx.", "co-phone");
    const sv = selectedOngkir();
    const courier = sv ? sv.label
      : document.querySelector('input[name="co-courier"]:checked')?.value || "Ambil sendiri / tanya dulu";
    const shipping = {
      automatic: Boolean(sv),
      destinationId: coShip?.destination?.id || "",
      destinationLabel: coShip?.destination?.label || customer.city,
      weightGram: cartWeightGram(cart),
      courierCode: sv?.courier || "",
      service: sv?.service || "",
      etd: sv?.etd || "",
      ongkir: sv ? sv.cost : null,
    };
    const pay = document.querySelector('input[name="co-pay"]:checked')?.value || "qr";
    const payload = {
      customer: { ...customer, phone: normalizePhoneClient(customer.phone) },
      items: cart,
      courier,
      shipping,
      paymentMethod: pay,
      paymentLabel: pay === "qr" ? `Scan QR ${PAYMENT.qrLabel}` : `Transfer bank ${PAYMENT.bankName}`,
      note: val("co-note"),
      website: val("co-website"),
      checkoutId: checkoutAttemptId || (checkoutAttemptId = newCheckoutAttemptId()),
    };
    btn.disabled = true;
    btn.textContent = "Membuat pesanan…";
    msg.textContent = "";
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.orderNumber) {
        throw new Error(body?.error || "Pesanan gagal dibuat. Coba lagi, atau pesan langsung lewat WhatsApp.");
      }
      // Harga server adalah yang sah: pakai item/ongkir koreksi server
      // untuk halaman sukses + pesan WhatsApp.
      if (Array.isArray(body.items) && body.items.length) payload.items = body.items;
      if (body.shipping) payload.shipping = body.shipping;
      if (body.courier) payload.courier = body.courier;
      payload.priceCorrected = body.priceCorrected === true;
      // Nota/SPK diterbitkan otomatis server saat pesanan masuk.
      payload.notaNumber = body.notaNumber || "";
      // Upload file desain satu per satu; kegagalan file TIDAK membatalkan
      // pesanan — pembeli diberi tahu di halaman sukses + pesan WhatsApp.
      const uploadedFiles = [], failedFiles = [];
      for (const file of coFiles) {
        btn.textContent = `Mengupload file ${uploadedFiles.length + failedFiles.length + 1}/${coFiles.length}…`;
        try {
          const form = new FormData();
          form.append("orderNumber", body.orderNumber);
          form.append("phone", payload.customer.phone);
          form.append("file", file);
          const up = await fetch("/api/order-files", { method: "POST", body: form });
          const upBody = await up.json().catch(() => null);
          if (!up.ok || !upBody?.file) throw new Error(upBody?.error || "upload gagal");
          uploadedFiles.push(upBody.file);
        } catch { failedFiles.push(file.name); }
      }
      payload.files = uploadedFiles;
      payload.failedFiles = failedFiles;
      const waUrl = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(orderWaText(body.orderNumber, payload))}`;
      lastOrder = { orderNumber: body.orderNumber,
        notaNumber: payload.notaNumber, payload, waUrl,
        files: uploadedFiles, failedFiles };
      saveLastOrder();
      checkoutAttemptId = ""; // pesanan berikutnya kunci baru
      cart = [];
      setPreferredCourier("");
      cartNotice = "";
      saveCart();
      location.hash = "#pesanan-sukses";
      renderSuccess();
      // Coba buka WhatsApp otomatis; tombol manual tetap tersedia bila diblokir.
      window.open(waUrl, "_blank", "noopener");
    } catch (err) {
      msg.textContent = err.message || "Pesanan gagal dibuat. Periksa koneksi, lalu coba lagi.";
      btn.disabled = false;
      btn.textContent = "Buat pesanan";
    }
  }

  function renderSuccess() {
    if (!lastOrder) { location.hash = "#keranjang"; return; }
    const { orderNumber, payload, waUrl } = lastOrder;
    const { subtotal, hasAskPrice } = cartTotals(payload.items);
    const payInstructions = payload.paymentMethod === "qr" ? `
        <div class="pay-card pay-qr-card">
          <h3>Scan QR ${esc(PAYMENT.qrLabel)}</h3>
          <img class="pay-qr" src="${esc(PAYMENT.qrImage)}" alt="Kode QR pembayaran ${esc(PAYMENT.qrLabel)}">
          <p class="pay-hint">Scan setelah harga final + ongkir dikonfirmasi lewat WhatsApp.</p>
          <a class="btn btn-navy" href="${esc(PAYMENT.qrImage)}" download="qr-pembayaran-cetak-online-plg.png">Unduh gambar QR</a>
        </div>` : `
        <div class="pay-card pay-bank-card">
          <h3>Transfer bank ${esc(PAYMENT.bankName)}</h3>
          <p class="pay-account-label">Nomor rekening</p>
          <p class="pay-account"><span id="success-account">${esc(formatAccount(PAYMENT.accountNumber))}</span>
            <button class="btn btn-small btn-navy" type="button" id="success-copy">Salin nomor</button></p>
          <p class="pay-holder">a.n. <strong>${esc(PAYMENT.accountHolder)}</strong></p>
          <p class="pay-msg" id="success-copy-msg" role="status" aria-live="polite"></p>
          <p class="pay-hint">Transfer setelah harga final + ongkir dikonfirmasi lewat WhatsApp, lalu kirim buktinya ke chat kami.</p>
        </div>`;
    openShop(`
      <div class="order-success">
        <p class="order-success-icon" aria-hidden="true">✅</p>
        <h2 id="shop-title">Pesanan diterima!</h2>
        <p>Nomor pesanan kamu:</p>
        <p class="order-number">${esc(orderNumber)}</p>
        ${payload.notaNumber ? `<p>Nomor nota kamu: <strong>${esc(payload.notaNumber)}</strong></p>` : ""}
        <p>Subtotal estimasi <strong>${formatRupiah(subtotal)}</strong>${hasAskPrice ? " (belum termasuk item tanya harga)" : ""} · Pengiriman: <strong>${esc(payload.courier)}</strong>${payload.shipping?.automatic ? `<br>Ongkir otomatis <strong>${formatRupiah(payload.shipping.ongkir)}</strong> ke ${esc(payload.shipping.destinationLabel)} · Total sementara <strong>${formatRupiah(subtotal + payload.shipping.ongkir)}</strong>` : ""}</p>
        ${payload.priceCorrected ? `<p class="msg co-msg" role="status">ℹ️ Harga pesanan disesuaikan mengikuti katalog terbaru di server — angka di atas dan di pesan WhatsApp adalah angka yang benar.</p>` : ""}
        <p class="summary-note">Langkah berikutnya: kirim rincian pesanan ini ke WhatsApp kami agar harga final + ongkir dikonfirmasi. Produksi dimulai setelah pembayaran terkonfirmasi.</p>
        <a class="btn btn-wa btn-big detail-order" href="${waUrl}" target="_blank" rel="noopener">${WA_ICON} Kirim pesanan ke WhatsApp</a>
        ${lastOrder.files?.length ? `<p class="summary-note">📎 File desain terupload: <strong>${lastOrder.files.map((f) => esc(f.name)).join(", ")}</strong></p>` : ""}
        ${lastOrder.failedFiles?.length ? `<p class="msg co-msg" role="alert">⚠️ File ${lastOrder.failedFiles.map(esc).join(", ")} gagal terupload. Pesananmu tetap tercatat — kirim file itu lewat chat WhatsApp ya.</p>` : ""}
        ${payInstructions}
        <a class="btn btn-navy detail-order" href="#lacak-pesanan">Lacak status pesanan</a>
        <button type="button" class="btn detail-order" data-close-shop>Kembali ke katalog</button>
      </div>`);
    const copyBtn = document.getElementById("success-copy");
    if (copyBtn) copyBtn.addEventListener("click", async () => {
      const m = document.getElementById("success-copy-msg");
      try {
        await navigator.clipboard.writeText(PAYMENT.accountNumber);
        m.textContent = `Nomor rekening ${PAYMENT.bankName} tersalin: ${formatAccount(PAYMENT.accountNumber)}`;
      } catch { m.textContent = "Salin manual nomor rekening di atas ya."; }
    });
  }

  // ---------- lacak pesanan ----------
  const TRACK_STATUS_LABELS = { baru: "Baru", dikonfirmasi: "Dikonfirmasi", dibayar: "Dibayar",
    produksi: "Produksi", dikirim: "Dikirim", selesai: "Selesai", batal: "Batal" };
  function renderTrack() {
    const saved = lastOrder || {};
    openShop(`
      <h2 id="shop-title">Lacak pesanan</h2>
      <p class="field-note">Masukkan nomor pesanan atau nomor resi dari kami, dan nomor WhatsApp yang kamu pakai saat checkout.</p>
      <form id="track-form" novalidate>
        <label class="field-label" for="track-order">Nomor pesanan / No. Resi *</label>
        <input class="field-input" id="track-order" placeholder="COP-20261227-XXXX atau COP261227XXXXXX" autocomplete="off"
          value="${esc(saved.orderNumber || "")}" required>
        <label class="field-label" for="track-phone">No HP / WhatsApp *</label>
        <input class="field-input" id="track-phone" type="tel" inputmode="tel" autocomplete="tel"
          placeholder="0812xxxxxxx" value="${esc(saved.payload?.customer?.phone || "")}" required>
        <p class="msg co-msg" id="track-msg" role="alert"></p>
        <button type="submit" class="btn btn-navy btn-big detail-order" id="track-submit">Cek status pesanan</button>
      </form>
      <div id="track-result" aria-live="polite"></div>`);
    document.getElementById("track-form").addEventListener("submit", submitTrack);
  }
  async function submitTrack(e) {
    e.preventDefault();
    const msg = document.getElementById("track-msg");
    const btn = document.getElementById("track-submit");
    const result = document.getElementById("track-result");
    const orderNumber = document.getElementById("track-order").value.trim().toUpperCase();
    const phone = document.getElementById("track-phone").value.trim();
    if (!orderNumber || !phone) { msg.textContent = "Nomor pesanan / nomor resi dan nomor WhatsApp wajib diisi."; return; }
    btn.disabled = true; btn.textContent = "Mengecek…"; msg.textContent = ""; result.innerHTML = "";
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ orderNumber, phone }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.order) throw new Error(body?.error || "Pesanan tidak ditemukan. Periksa nomor pesanan / nomor resi dan nomor WhatsApp.");
      renderTrackResult(body.order);
    } catch (err) {
      msg.textContent = err.message || "Gagal mengecek pesanan. Coba lagi sebentar.";
    } finally {
      btn.disabled = false; btn.textContent = "Cek status pesanan";
    }
  }
  function renderTrackResult(o) {
    const when = (iso) => iso ? new Date(iso).toLocaleString("id-ID",
      { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";
    document.getElementById("track-result").innerHTML = `
      <div class="track-card">
        <p class="track-order-no">${esc(o.orderNumber)}</p>
        <p>Status saat ini: <span class="track-status track-status-${esc(o.status)}">${esc(o.statusLabel || TRACK_STATUS_LABELS[o.status] || o.status)}</span></p>
        <ol class="track-timeline">
          ${(o.history || []).map((h) => `<li><span class="track-dot" aria-hidden="true"></span>
            <span><strong>${esc(h.label)}</strong><br><small>${when(h.at)}</small></span></li>`).join("")}
        </ol>
        <h3>Ringkasan pesanan</h3>
        <ul class="checkout-items">
          ${(o.items || []).map((it) => `<li><span><strong>${esc(it.name)}</strong> × ${it.qty}${it.unit ? " " + esc(it.unit) : ""}
            ${it.specs?.length ? `<br><small>${it.specs.map((sp) => `${esc(sp.label)}: ${esc(sp.value)}`).join(" · ")}</small>` : ""}
            ${it.sizeText ? `<br><small>Ukuran: ${esc(it.sizeText)}</small>` : ""}</span>
            <strong>${it.lineTotal === null || it.lineTotal === undefined ? "Tanya harga" : formatRupiah(it.lineTotal)}</strong></li>`).join("")}
        </ul>
        <dl class="track-dl">
          <div><dt>Subtotal estimasi</dt><dd>${o.subtotal === null ? "-" : formatRupiah(o.subtotal)}${o.hasAskPrice ? " + item tanya harga" : ""}</dd></div>
          <div><dt>Ongkir</dt><dd>${o.ongkir === null || o.ongkir === undefined ? "Dikonfirmasi via WhatsApp" : formatRupiah(o.ongkir)}</dd></div>
          <div><dt>${o.totalIsFinal ? "Total final" : "Total sementara"}</dt><dd>${o.total === null || o.total === undefined ? "Dikonfirmasi via WhatsApp" : formatRupiah(o.total)}</dd></div>
          <div><dt>Pembayaran</dt><dd>${esc(o.paymentLabel || "-")}</dd></div>
          ${o.notaNumber ? `<div><dt>Nomor nota</dt><dd><strong>${esc(o.notaNumber)}</strong></dd></div>` : ""}
          <div><dt>Pengiriman</dt><dd>${esc(o.courier || "-")}${o.internalResi ? `<br>No. Resi: <strong>${esc(o.internalResi)}</strong>` : ""}${o.resi ? `<br>Resi ekspedisi: <strong>${esc(o.resi)}</strong>` : ""}</dd></div>
          ${o.files?.length ? `<div><dt>File desain</dt><dd>${o.files.map((f) => `${esc(f.name)} (${formatBytes(f.size)})`).join("<br>")}</dd></div>` : ""}
          <div><dt>Terakhir diperbarui</dt><dd>${when(o.updatedAt)}</dd></div>
        </dl>
        <p class="summary-note">Ada pertanyaan soal pesanan ini? <a href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Halo Cetak Online PLG, saya mau tanya pesanan ${o.orderNumber}.`)}" target="_blank" rel="noopener">Chat WhatsApp kami</a>.</p>
      </div>`;
  }

  // ---------- routing hash ----------
  function routeShop() {
    if (location.hash === "#keranjang") { closeCartDrawer(); renderCartPage(); }
    else if (location.hash === "#checkout") { closeCartDrawer(); renderCheckout(); }
    else if (location.hash === "#pesanan-sukses") { if (lastOrder) renderSuccess(); else renderTrack(); }
    else if (location.hash === "#lacak-pesanan") { closeCartDrawer(); renderTrack(); }
    else if (!shopOverlay.hidden) closeShop(false);
  }
  window.addEventListener("hashchange", routeShop);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const toast = document.getElementById("cart-toast");
    if (toast && !toast.hidden) hideCartToast();
    else if (!drawerWrap.hidden) closeCartDrawer();
    else if (!shopOverlay.hidden) closeShop();
  });
  document.addEventListener("cop-catalog-updated", () => {
    const changed = revalidateCart();
    renderCartBadge();
    if (!changed) return;
    if (location.hash === "#keranjang") renderCartPage();
    else if (location.hash === "#checkout") {
      if (cartHasUnavailable()) { location.hash = "#keranjang"; renderCartPage(); }
      else renderCoSummary();
    }
  });
  revalidateCart();
  renderCartBadge();
  routeShop();

  window.__cartTest = { cartTotals, cartLineTotal, cartWeightGram, productWeightGram, formatWeight, isValidPhoneClient, normalizePhoneClient, cartItemKey, orderWaText, designFileError, formatBytes, getCart: () => cart };
}
