// Cetak Online PLG — keranjang belanja + checkout + pesanan.
// Keranjang tersimpan di localStorage perangkat pelanggan. Checkout
// mengirim pesanan ke /api/orders (tersimpan untuk admin) lalu pelanggan
// meneruskan rincian pesanan ke WhatsApp toko. Harga adalah estimasi dari
// harga mulai; harga final + ongkir dikonfirmasi lewat WhatsApp.

const CART_KEY = "cop-cart-v1";

// ---------- fungsi murni (diuji harness) ----------
function cartLineTotal(item) {
  return item.unitPrice === null || item.unitPrice === undefined
    ? null : Math.round(item.unitPrice) * Math.max(1, Math.floor(item.qty) || 1);
}
function cartTotals(items) {
  let subtotal = 0, hasAskPrice = false, count = 0;
  for (const it of items || []) {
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
function cartItemKey(item) {
  return [item.slug, JSON.stringify(item.specs || []), item.sizeText || "",
    item.design || "", item.designLink || "", item.note || ""].join("|");
}

if (typeof document !== "undefined" && document.getElementById("cart-btn")) {
  // ---------- state keranjang ----------
  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      return Array.isArray(raw) ? raw.filter((i) => i && i.name && i.qty >= 1) : [];
    } catch { return []; }
  }
  let cart = loadCart();
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* penuh: abaikan */ }
    renderCartBadge();
  }
  function renderCartBadge() {
    const badge = document.getElementById("cart-badge");
    const { count } = cartTotals(cart);
    badge.textContent = count;
    badge.hidden = count === 0;
  }

  function addToCart(item) {
    const key = cartItemKey(item);
    const existing = cart.find((i) => cartItemKey(i) === key);
    if (existing) existing.qty += item.qty;
    else cart.push(item);
    saveCart();
    openCartDrawer(item);
  }

  // Item dari detail produk (spesifikasi pilihan pelanggan).
  function itemFromDetail() {
    const p = detailState.product, s = detailState;
    const area = (parseFloat(s.length) || 0) * (parseFloat(s.width) || 0);
    const est = estimate(p, s.qty, area);
    const specs = specGroups(p).map((grp) => ({ label: grp.label, value: s.selections[grp.label] }));
    let sizeText = "";
    if (needsArea(p)) sizeText = `${fmtNum(s.length || 0)} × ${fmtNum(s.width || 0)} m (${fmtNum(Math.max(area, 1))} m²)`;
    else if (needsSizeText(p) && s.sizeText.trim()) sizeText = s.sizeText.trim();
    return {
      slug: p.slug, name: p.name, image: p.image || "",
      specs, sizeText, qty: s.qty, unit: unitLabel(p),
      unitPrice: est === null ? null : Math.round(est / s.qty),
      design: s.design, designLink: s.design.startsWith("Kirim link") ? s.link.trim() : "",
      note: s.note.trim(),
    };
  }
  // Item cepat dari kartu katalog (spesifikasi bawaan, jumlah 1).
  function itemFromCard(p) {
    const specs = specGroups(p).map((grp) => ({ label: grp.label, value: grp.options[0] }));
    const est = estimate(p, 1, needsArea(p) ? 3 : 0);
    return {
      slug: p.slug, name: p.name, image: p.image || "",
      specs, sizeText: needsArea(p) ? "3 × 1 m (3 m²)" : "",
      qty: 1, unit: unitLabel(p),
      unitPrice: est === null ? null : est,
      design: "Sudah punya file (kirim via WhatsApp)", designLink: "", note: "",
    };
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("#d-add-cart") && detailState) { addToCart(itemFromDetail()); return; }
    const quick = e.target.closest("[data-add-cart]");
    if (quick) {
      const p = products.find((x) => x.slug === quick.dataset.addCart);
      if (p) addToCart(itemFromCard(p));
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
    const { subtotal, hasAskPrice, count } = cartTotals(cart);
    drawerContent.innerHTML = `
      <h2 id="cart-drawer-title">${justAdded ? "✓ Masuk keranjang" : "Keranjang belanja"}</h2>
      ${justAdded ? `<p class="cart-added"><strong>${esc(justAdded.name)}</strong> × ${justAdded.qty} ditambahkan.</p>` : ""}
      ${cart.length ? `
      <ul class="mini-cart-list">
        ${cart.map((it) => `<li>${itemThumb(it)}
          <span class="mini-cart-info"><strong>${esc(it.name)}</strong>
          <small>${esc(specsText(it))}</small>
          <small>${it.qty}${it.unit ? " " + esc(it.unit) : ""} × ${it.unitPrice === null ? "Tanya harga" : formatRupiah(it.unitPrice)}</small></span>
          <strong>${cartLineTotal(it) === null ? "Tanya harga" : formatRupiah(cartLineTotal(it))}</strong></li>`).join("")}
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

  // ---------- halaman keranjang / checkout / sukses (overlay) ----------
  const shopOverlay = document.getElementById("shop-overlay");
  const shopContent = document.getElementById("shop-content");
  let lastOrder = null; // {orderNumber, payload, waUrl}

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
    if (updateHash && /^#(keranjang|checkout|pesanan-sukses)/.test(location.hash)) {
      history.pushState(null, "", location.pathname + location.search);
    }
  }
  document.getElementById("shop-close").addEventListener("click", () => closeShop());
  shopOverlay.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-shop]")) closeShop();
  });

  function renderCartPage() {
    const { subtotal, hasAskPrice } = cartTotals(cart);
    if (!cart.length) {
      openShop(`
        <h2 id="shop-title">Keranjang</h2>
        <div class="cart-empty-state">
          <p aria-hidden="true" class="cart-empty-icon">🛒</p>
          <h3>Keranjangmu masih kosong</h3>
          <p>Pilih produk di katalog, atur spesifikasinya, lalu tambahkan ke keranjang.</p>
          <button type="button" class="btn btn-navy btn-big" data-close-shop>Kembali ke katalog</button>
        </div>`);
      return;
    }
    openShop(`
      <h2 id="shop-title">Keranjang belanja</h2>
      <ul class="cart-list">
        ${cart.map((it, i) => `
        <li class="cart-item">
          ${itemThumb(it)}
          <div class="cart-item-info">
            <strong>${esc(it.name)}</strong>
            <small>${esc(specsText(it))}</small>
            <small>Desain: ${esc(it.design)}${it.designLink ? ` — ${esc(it.designLink)}` : ""}</small>
            ${it.note ? `<small>Catatan: ${esc(it.note)}</small>` : ""}
            <small class="cart-unit-price">${it.unitPrice === null ? "Tanya harga" : formatRupiah(it.unitPrice) + (it.unit ? " / " + esc(it.unit) : "")}</small>
          </div>
          <div class="cart-item-side">
            <div class="qty-stepper" role="group" aria-label="Jumlah ${esc(it.name)}">
              <button type="button" data-cart-minus="${i}" aria-label="Kurangi">−</button>
              <input type="number" min="1" value="${it.qty}" data-cart-qty="${i}" aria-label="Jumlah">
              <button type="button" data-cart-plus="${i}" aria-label="Tambah">+</button>
            </div>
            <strong>${cartLineTotal(it) === null ? "Tanya harga" : formatRupiah(cartLineTotal(it))}</strong>
            <button type="button" class="cart-remove" data-cart-remove="${i}">Hapus</button>
          </div>
        </li>`).join("")}
      </ul>
      <div class="summary">
        <dl>
          <div><dt>Subtotal estimasi</dt><dd>${formatRupiah(subtotal)}${hasAskPrice ? " + item tanya harga" : ""}</dd></div>
          <div><dt>Ongkir</dt><dd>Dikonfirmasi via WhatsApp</dd></div>
          <div class="summary-total"><dt>Total sementara</dt><dd>${formatRupiah(subtotal)}${hasAskPrice ? " +" : ""}</dd></div>
        </dl>
        <p class="summary-note">Harga di keranjang adalah estimasi dari harga mulai. Harga final menyesuaikan spesifikasi dan dikonfirmasi lewat WhatsApp sebelum cetak; ongkir dihitung setelah packing.</p>
        <a class="btn btn-wa btn-big detail-order" href="#checkout">Lanjut ke pembayaran →</a>
        <button type="button" class="btn detail-order" data-close-shop>Lanjut belanja</button>
      </div>`);
    shopContent.querySelectorAll("[data-cart-minus]").forEach((b) =>
      b.addEventListener("click", () => { const i = +b.dataset.cartMinus; cart[i].qty = Math.max(1, cart[i].qty - 1); saveCart(); renderCartPage(); }));
    shopContent.querySelectorAll("[data-cart-plus]").forEach((b) =>
      b.addEventListener("click", () => { cart[+b.dataset.cartPlus].qty += 1; saveCart(); renderCartPage(); }));
    shopContent.querySelectorAll("[data-cart-qty]").forEach((inp) =>
      inp.addEventListener("change", () => { cart[+inp.dataset.cartQty].qty = Math.max(1, Math.floor(Number(inp.value) || 1)); saveCart(); renderCartPage(); }));
    shopContent.querySelectorAll("[data-cart-remove]").forEach((b) =>
      b.addEventListener("click", () => { cart.splice(+b.dataset.cartRemove, 1); saveCart(); renderCartPage(); }));
  }

  function renderCheckout() {
    if (!cart.length) { location.hash = "#keranjang"; return; }
    const { subtotal, hasAskPrice } = cartTotals(cart);
    const couriers = [...activeCouriers().map((c) => c.name + (c.type ? ` (${c.type})` : "")),
      "Ambil sendiri", "Belum tahu / tanya dulu"];
    openShop(`
      <h2 id="shop-title">Checkout</h2>
      <form id="checkout-form" novalidate>
        <fieldset class="spec-group">
          <legend>Data pemesan &amp; pengiriman</legend>
          <label class="field-label" for="co-name">Nama lengkap *</label>
          <input class="field-input" id="co-name" autocomplete="name" required>
          <label class="field-label" for="co-address">Alamat lengkap *</label>
          <textarea class="field-input" id="co-address" rows="2" autocomplete="street-address" placeholder="Jalan, nomor rumah, RT/RW, kelurahan" required></textarea>
          <div class="co-grid">
            <div><label class="field-label" for="co-city">Kota / Kecamatan *</label>
            <input class="field-input" id="co-city" placeholder="Mis. Ilir Barat I, Palembang" required></div>
            <div><label class="field-label" for="co-postal">Kode pos</label>
            <input class="field-input" id="co-postal" inputmode="numeric" autocomplete="postal-code"></div>
          </div>
          <label class="field-label" for="co-phone">No HP / WhatsApp *</label>
          <input class="field-input" id="co-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0812xxxxxxx" required>
        </fieldset>

        <fieldset class="spec-group">
          <legend>Ekspedisi (dikirim dari ${esc(SHIPPING.originCity)})</legend>
          <div class="design-options">
            ${couriers.map((name, i) => `
            <label class="design-opt"><input type="radio" name="co-courier" value="${esc(name)}" ${i === 0 ? "checked" : ""}><span>${esc(name)}</span></label>`).join("")}
          </div>
          <p class="field-note">Ongkir final dihitung dari berat/volume setelah packing dan dikonfirmasi lewat WhatsApp. Perkiraan tarif bisa dicek di bagian Pengiriman.</p>
        </fieldset>

        <fieldset class="spec-group">
          <legend>Metode pembayaran</legend>
          <div class="design-options">
            <label class="design-opt"><input type="radio" name="co-pay" value="qr" checked><span>Scan QR ${esc(PAYMENT.qrLabel)}</span></label>
            <label class="design-opt"><input type="radio" name="co-pay" value="bank"><span>Transfer bank ${esc(PAYMENT.bankName)}</span></label>
          </div>
          <p class="field-note">Instruksi pembayaran (gambar QR / nomor rekening) tampil setelah pesanan dibuat. Bayar setelah harga final dikonfirmasi lewat WhatsApp.</p>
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
              <strong>${cartLineTotal(it) === null ? "Tanya harga" : formatRupiah(cartLineTotal(it))}</strong></li>`).join("")}
          </ul>
          <dl>
            <div><dt>Subtotal estimasi</dt><dd>${formatRupiah(subtotal)}${hasAskPrice ? " + item tanya harga" : ""}</dd></div>
            <div><dt>Ongkir</dt><dd>Dikonfirmasi via WhatsApp</dd></div>
            <div class="summary-total"><dt>Total sementara</dt><dd>${formatRupiah(subtotal)}${hasAskPrice ? " +" : ""}</dd></div>
          </dl>
          <p class="msg co-msg" id="co-msg" role="alert"></p>
          <button type="submit" class="btn btn-wa btn-big detail-order" id="co-submit">Buat pesanan</button>
          <a class="btn detail-order" href="#keranjang">← Kembali ke keranjang</a>
        </div>
      </form>`);
    document.getElementById("checkout-form").addEventListener("submit", submitCheckout);
  }

  function orderWaText(orderNumber, payload) {
    const lines = [
      `Halo Cetak Online PLG, saya baru membuat pesanan di website.`,
      `*Nomor pesanan: ${orderNumber}*`,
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
    lines.push(`Pengiriman: ${payload.courier} (ongkir mohon dikonfirmasi)`);
    lines.push(`Pembayaran: ${payload.paymentLabel}`);
    lines.push("");
    lines.push("*Data pemesan:*");
    lines.push(`Nama: ${payload.customer.name}`);
    lines.push(`Alamat: ${payload.customer.address}, ${payload.customer.city}${payload.customer.postalCode ? " " + payload.customer.postalCode : ""}`);
    lines.push(`No HP/WA: ${payload.customer.phone}`);
    if (payload.note) lines.push(`Catatan: ${payload.note}`);
    lines.push("");
    lines.push("Mohon konfirmasi harga final + ongkirnya. Terima kasih.");
    return lines.join("\n");
  }

  async function submitCheckout(e) {
    e.preventDefault();
    const msg = document.getElementById("co-msg");
    const btn = document.getElementById("co-submit");
    const val = (id) => document.getElementById(id).value.trim();
    const customer = {
      name: val("co-name"), address: val("co-address"), city: val("co-city"),
      postalCode: val("co-postal"), phone: val("co-phone"),
    };
    const fail = (text, id) => { msg.textContent = text; if (id) document.getElementById(id).focus(); };
    if (customer.name.length < 3) return fail("Nama lengkap wajib diisi.", "co-name");
    if (customer.address.length < 10) return fail("Alamat lengkap wajib diisi (jalan, RT/RW, kelurahan).", "co-address");
    if (customer.city.length < 3) return fail("Kota/kecamatan wajib diisi.", "co-city");
    if (!isValidPhoneClient(customer.phone)) return fail("Nomor HP/WhatsApp tidak valid. Contoh: 0812xxxxxxx.", "co-phone");
    const courier = document.querySelector('input[name="co-courier"]:checked')?.value || "";
    const pay = document.querySelector('input[name="co-pay"]:checked')?.value || "qr";
    const payload = {
      customer: { ...customer, phone: normalizePhoneClient(customer.phone) },
      items: cart,
      courier,
      paymentMethod: pay,
      paymentLabel: pay === "qr" ? `Scan QR ${PAYMENT.qrLabel}` : `Transfer bank ${PAYMENT.bankName}`,
      note: val("co-note"),
      website: val("co-website"),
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
      const waUrl = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(orderWaText(body.orderNumber, payload))}`;
      lastOrder = { orderNumber: body.orderNumber, payload, waUrl };
      cart = [];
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
        <p>Subtotal estimasi <strong>${formatRupiah(subtotal)}</strong>${hasAskPrice ? " (belum termasuk item tanya harga)" : ""} · Pengiriman: <strong>${esc(payload.courier)}</strong></p>
        <p class="summary-note">Langkah berikutnya: kirim rincian pesanan ini ke WhatsApp kami agar harga final + ongkir dikonfirmasi. Produksi dimulai setelah pembayaran terkonfirmasi.</p>
        <a class="btn btn-wa btn-big detail-order" href="${waUrl}" target="_blank" rel="noopener">${WA_ICON} Kirim pesanan ke WhatsApp</a>
        ${payInstructions}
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

  // ---------- routing hash ----------
  function routeShop() {
    if (location.hash === "#keranjang") { closeCartDrawer(); renderCartPage(); }
    else if (location.hash === "#checkout") { closeCartDrawer(); renderCheckout(); }
    else if (location.hash === "#pesanan-sukses") { if (lastOrder) renderSuccess(); }
    else if (!shopOverlay.hidden) closeShop(false);
  }
  window.addEventListener("hashchange", routeShop);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!drawerWrap.hidden) closeCartDrawer();
    else if (!shopOverlay.hidden) closeShop();
  });
  renderCartBadge();
  routeShop();

  window.__cartTest = { cartTotals, cartLineTotal, isValidPhoneClient, normalizePhoneClient, cartItemKey, orderWaText, getCart: () => cart };
}
