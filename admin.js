// Dashboard admin katalog Cetak Online PLG.
// Draft di localStorage; terbit = commit products-data.js ke GitHub via API
// memakai token milik Erik (sessionStorage saja, tidak pernah ditulis ke file).
"use strict";

const DRAFT_KEY = "cop-catalog-draft-v1";
const TOKEN_KEY = "cop-github-token";
const REPO = "cetakonlineplg/cetakonlineplg-website";
const DATA_PATH = "products-data.js";
const PALETTE_BG = ["#eaf4ff", "#fdeef6", "#fff6d6", "#e9eefb", "#e7f4ec"];
const ART_OPTIONS = ["card","invite","idcard","stickerRound","stickerRect","stickerCut","label","banner","xbanner","rollbanner","flag","billboard","backdrop","calendar","calendarDesk","book","menu","envelope","letterhead","nota","folder","brochure","flyer","poster","voucher","box","paperbag","hangtag","sleeve","mug","shirt","tote","tumbler","keychain","doc","spiral","photo","certificate","stamp","stampWood","polaroid","canvas","doorframe","desk","tentcard","wobbler","pin","fan","clock"];

const published = JSON.parse(JSON.stringify(window.CATALOG_DATA || { categories: [], products: [] }));
let data = loadDraft() || JSON.parse(JSON.stringify(published));
let editingIndex = -1; // -1 = produk baru
let editingImage = "";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slugify = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const rupiah = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const catName = (id) => (data.categories.find((c) => c.id === id) || {}).name || id;

function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    return validate(d) ? d : null;
  } catch { return null; }
}
function validate(d) {
  if (!d || !Array.isArray(d.categories) || !Array.isArray(d.products)) return false;
  const catIds = new Set();
  for (const c of d.categories) {
    if (!c || !c.id || !c.name || catIds.has(c.id)) return false;
    catIds.add(c.id);
  }
  const slugs = new Set();
  for (const p of d.products) {
    if (!p || !p.name || !p.slug || slugs.has(p.slug) || !catIds.has(p.cat)) return false;
    if (p.price !== null && p.price !== undefined && !(Number.isFinite(Number(p.price)) && Number(p.price) >= 0)) return false;
    slugs.add(p.slug);
  }
  return true;
}
function normalize(d) {
  return {
    categories: d.categories.map((c) => ({ id: c.id, name: c.name, art: c.art || "card", palette: Number(c.palette) || 0 })),
    products: d.products.map((p) => ({
      slug: p.slug, name: p.name, cat: p.cat, desc: p.desc || "", art: p.art || "card",
      label: p.label || p.name.toUpperCase(), palette: Number(p.palette) || 0,
      price: (p.price === null || p.price === undefined || p.price === "") ? null : Number(p.price),
      image: p.image || "", active: p.active !== false,
    })),
  };
}
function isDirty() { return JSON.stringify(normalize(data)) !== JSON.stringify(normalize(published)); }
function saveDraft() {
  data = normalize(data);
  localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
  renderStatus();
}
function renderStatus() {
  $("draft-status").textContent = isDirty()
    ? "Ada perubahan draft yang belum terbit. Cek pratinjau, lalu Terbitkan ke website."
    : "Draft sama dengan website yang terbit. Belum ada perubahan.";
}
function setMsg(text, kind = "") { const m = $("msg"); m.textContent = text; m.className = "msg " + kind; }

// ---------- daftar produk ----------
function renderFilter() {
  const cur = $("filter-cat").value || "semua";
  $("filter-cat").innerHTML = `<option value="semua">Semua kategori</option>` +
    data.categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
  $("filter-cat").value = [...$("filter-cat").options].some((o) => o.value === cur) ? cur : "semua";
}
function renderList() {
  renderFilter();
  const q = $("search").value.trim().toLowerCase();
  const cat = $("filter-cat").value;
  const rows = data.products.map((p, i) => ({ p, i })).filter(({ p }) =>
    (cat === "semua" || p.cat === cat) &&
    (!q || `${p.name} ${catName(p.cat)} ${p.desc}`.toLowerCase().includes(q)));
  $("count").textContent = `(${rows.length} dari ${data.products.length})`;
  $("empty").hidden = rows.length > 0;
  $("product-list").innerHTML = rows.map(({ p, i }) => `
    <li class="product-row ${p.active ? "" : "inactive"}">
      <span class="thumb" style="background:${PALETTE_BG[p.palette % 5]}">${p.image ? `<img src="${esc(p.image)}" alt="">` : esc(p.label || p.name)}</span>
      <span class="row-main"><strong>${esc(p.name)}</strong>
        <small>${esc(catName(p.cat))} · #produk/${esc(p.slug)}${p.active ? "" : " · disembunyikan"}</small></span>
      <span class="row-price">${p.price === null ? "Tanya harga" : rupiah(p.price)}</span>
      <span class="row-actions">
        <button class="btn icon-btn" data-move="-1" data-i="${i}" aria-label="Geser naik ${esc(p.name)}">↑</button>
        <button class="btn icon-btn" data-move="1" data-i="${i}" aria-label="Geser turun ${esc(p.name)}">↓</button>
        <button class="btn" data-edit="${i}">Edit</button>
        <button class="btn btn-danger-ghost" data-del="${i}">Hapus</button>
      </span>
    </li>`).join("");
}
function renderCats() {
  $("cat-list").innerHTML = data.categories.map((c, i) => {
    const n = data.products.filter((p) => p.cat === c.id).length;
    return `<li class="cat-row">
      <input value="${esc(c.name)}" data-cat-name="${i}" aria-label="Nama kategori ${esc(c.name)}">
      <small>${n} produk</small>
      <button class="btn icon-btn" data-cat-move="-1" data-i="${i}" aria-label="Geser kategori naik">↑</button>
      <button class="btn icon-btn" data-cat-move="1" data-i="${i}" aria-label="Geser kategori turun">↓</button>
      <button class="btn btn-danger-ghost" data-cat-del="${i}">Hapus</button>
    </li>`;
  }).join("");
}
function renderAll() { renderList(); renderCats(); renderStatus(); }

// ---------- form produk ----------
function fillFormCats() {
  $("f-cat").innerHTML = data.categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
}
function showImagePreview(src, info = "") {
  editingImage = src || "";
  $("img-preview").hidden = !editingImage;
  if (editingImage) { $("img-preview-img").src = editingImage; $("img-info").textContent = info; }
}
function openEdit(index) {
  editingIndex = index;
  fillFormCats();
  const p = index >= 0 ? data.products[index] : null;
  $("edit-title").textContent = p ? "Edit produk" : "Tambah produk";
  $("f-name").value = p?.name || "";
  $("f-slug").value = p?.slug || "";
  $("f-slug").dataset.touched = p ? "1" : "";
  $("f-cat").value = p?.cat || data.categories[0]?.id || "";
  $("f-price").value = p && p.price !== null ? p.price : "";
  $("f-desc").value = p?.desc || "";
  $("f-label").value = p?.label || "";
  $("f-art").value = p?.art || "card";
  $("f-palette").value = String(p?.palette ?? 0);
  $("f-image-url").value = p && p.image && !p.image.startsWith("data:") ? p.image : "";
  $("f-image-file").value = "";
  $("f-active").checked = p ? p.active : true;
  $("edit-msg").textContent = "";
  showImagePreview(p?.image || "", p?.image?.startsWith("data:") ? `Gambar upload tersimpan (${Math.round(p.image.length * 0.75 / 1024)} KB).` : "");
  $("edit-overlay").hidden = false;
  $("f-name").focus();
}
function closeEdit() { $("edit-overlay").hidden = true; }

$("f-art").innerHTML = ART_OPTIONS.map((a) => `<option value="${a}">${a}</option>`).join("");
$("f-name").addEventListener("input", () => {
  if (!$("f-slug").dataset.touched) $("f-slug").value = slugify($("f-name").value);
  if (!$("f-label").value) $("f-label").placeholder = $("f-name").value.toUpperCase();
});
$("f-slug").addEventListener("input", () => { $("f-slug").dataset.touched = "1"; });
$("f-image-url").addEventListener("input", () => showImagePreview($("f-image-url").value.trim()));
$("btn-clear-image").addEventListener("click", () => { $("f-image-url").value = ""; $("f-image-file").value = ""; showImagePreview(""); });

$("f-image-file").addEventListener("change", () => {
  const file = $("f-image-file").files[0];
  if (!file) return;
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    URL.revokeObjectURL(url);
    const scale = Math.min(1, 800 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    let out = canvas.toDataURL("image/webp", 0.82);
    if (!out.startsWith("data:image/webp")) out = canvas.toDataURL("image/jpeg", 0.82);
    const kb = Math.round(out.length * 0.75 / 1024);
    $("f-image-url").value = "";
    showImagePreview(out, `Gambar diperkecil ke ${canvas.width}×${canvas.height}px, ±${kb} KB.` +
      (kb > 300 ? " Peringatan: gambar masih besar (>300 KB), website bisa lebih lambat. Coba foto yang lebih sederhana." : ""));
  };
  img.onerror = () => { $("edit-msg").textContent = "File itu tidak bisa dibaca sebagai gambar."; $("edit-msg").className = "msg error"; };
  img.src = url;
});

$("edit-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const slug = slugify($("f-slug").value);
  const dup = data.products.some((p, i) => p.slug === slug && i !== editingIndex);
  if (!slug || dup) {
    $("edit-msg").textContent = dup ? `Slug "${slug}" sudah dipakai produk lain. Ganti sedikit.` : "Slug tidak boleh kosong.";
    $("edit-msg").className = "msg error";
    return;
  }
  const priceRaw = $("f-price").value.trim();
  const product = {
    slug, name: $("f-name").value.trim(), cat: $("f-cat").value,
    desc: $("f-desc").value.trim(), art: $("f-art").value,
    label: $("f-label").value.trim() || $("f-name").value.trim().toUpperCase(),
    palette: Number($("f-palette").value),
    price: priceRaw === "" ? null : Number(priceRaw),
    image: editingImage, active: $("f-active").checked,
  };
  if (editingIndex >= 0) data.products[editingIndex] = product; else data.products.push(product);
  saveDraft(); renderAll(); closeEdit();
  setMsg(`Draft tersimpan: ${product.name}.`, "ok");
});

// ---------- aksi daftar & kategori ----------
$("product-list").addEventListener("click", (e) => {
  const edit = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]"), move = e.target.closest("[data-move]");
  if (edit) openEdit(Number(edit.dataset.edit));
  if (del) {
    const i = Number(del.dataset.del);
    if (confirm(`Hapus produk "${data.products[i].name}" dari draft?`)) {
      data.products.splice(i, 1); saveDraft(); renderAll(); setMsg("Produk dihapus dari draft.", "ok");
    }
  }
  if (move) {
    const i = Number(move.dataset.i), j = i + Number(move.dataset.move);
    if (j < 0 || j >= data.products.length) return;
    [data.products[i], data.products[j]] = [data.products[j], data.products[i]];
    saveDraft(); renderAll();
  }
});
$("cat-list").addEventListener("click", (e) => {
  const move = e.target.closest("[data-cat-move]"), del = e.target.closest("[data-cat-del]");
  if (move) {
    const i = Number(move.dataset.i), j = i + Number(move.dataset.catMove);
    if (j < 0 || j >= data.categories.length) return;
    [data.categories[i], data.categories[j]] = [data.categories[j], data.categories[i]];
    saveDraft(); renderAll();
  }
  if (del) {
    const i = Number(del.dataset.catDel), c = data.categories[i];
    const n = data.products.filter((p) => p.cat === c.id).length;
    if (n > 0) {
      const others = data.categories.filter((x) => x.id !== c.id);
      if (!others.length) { setMsg("Kategori terakhir tidak bisa dihapus.", "error"); return; }
      const target = prompt(`Kategori "${c.name}" berisi ${n} produk. Ketik nama kategori tujuan untuk memindahkan produknya:\n` +
        others.map((x) => `- ${x.name}`).join("\n"));
      const dest = others.find((x) => x.name.toLowerCase() === String(target || "").trim().toLowerCase());
      if (!dest) { setMsg("Penghapusan dibatalkan: kategori tujuan tidak ditemukan.", "error"); return; }
      data.products.forEach((p) => { if (p.cat === c.id) p.cat = dest.id; });
    } else if (!confirm(`Hapus kategori "${c.name}"?`)) return;
    data.categories.splice(i, 1); saveDraft(); renderAll(); setMsg("Kategori dihapus dari draft.", "ok");
  }
});
$("cat-list").addEventListener("change", (e) => {
  const input = e.target.closest("[data-cat-name]");
  if (!input) return;
  const name = input.value.trim();
  if (name) { data.categories[Number(input.dataset.catName)].name = name; saveDraft(); renderAll(); }
});
$("cat-add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("cat-new-name").value.trim();
  if (!name) return;
  let id = slugify(name) || "kategori";
  let base = id, k = 2;
  while (data.categories.some((c) => c.id === id)) id = `${base}-${k++}`;
  data.categories.push({ id, name, art: "card", palette: data.categories.length % 5 });
  $("cat-new-name").value = "";
  saveDraft(); renderAll(); setMsg(`Kategori "${name}" ditambahkan ke draft.`, "ok");
});

$("search").addEventListener("input", renderList);
$("filter-cat").addEventListener("change", renderList);
$("btn-add").addEventListener("click", () => openEdit(-1));
document.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", closeEdit));
$("btn-preview").addEventListener("click", () => { saveDraft(); window.open("index.html?preview=draft", "_blank"); });
$("btn-discard").addEventListener("click", () => {
  if (!confirm("Buang semua perubahan draft dan kembali ke data website yang terbit?")) return;
  localStorage.removeItem(DRAFT_KEY);
  data = JSON.parse(JSON.stringify(published));
  renderAll(); setMsg("Draft dibuang. Kembali ke data terbit.", "ok");
});

// ---------- ekspor / impor ----------
$("btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(normalize(data), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "katalog-cetak-online-plg.json";
  a.click();
  URL.revokeObjectURL(a.href);
});
$("import-file").addEventListener("change", async () => {
  const file = $("import-file").files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!validate(parsed)) throw new Error("struktur tidak valid");
    data = normalize(parsed);
    saveDraft(); renderAll();
    setMsg(`Impor berhasil: ${data.products.length} produk, ${data.categories.length} kategori masuk draft. Cek pratinjau sebelum terbit.`, "ok");
  } catch {
    setMsg("Impor gagal: file JSON tidak valid untuk katalog ini.", "error");
  }
  $("import-file").value = "";
});

// ---------- terbitkan ke GitHub ----------
function serializeDataFile(d) {
  return `// Data katalog Cetak Online PLG — file ini yang diubah dashboard admin (admin.html).
// Jangan edit manual kecuali perlu; gunakan admin.html lalu "Terbitkan ke website".
// price: angka rupiah harga awal ("Mulai dari Rp…") atau null = "Tanya harga".
// image: URL gambar atau data URL hasil upload admin; kosong = ilustrasi SVG bawaan.
// active: false = produk disembunyikan dari katalog.
window.CATALOG_DATA = ${JSON.stringify(normalize(d), null, 2)};
`;
}
function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}
async function publish(token, fetchFn = fetch) {
  const headers = {
    "Authorization": `Bearer ${token}`,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const url = `https://api.github.com/repos/${REPO}/contents/${DATA_PATH}`;
  const getRes = await fetchFn(`${url}?ref=main`, { headers });
  if (getRes.status === 401 || getRes.status === 403) throw new Error("Token ditolak GitHub. Periksa tokennya, pastikan izin Contents = Read and write untuk repo cetakonlineplg-website.");
  if (!getRes.ok) throw new Error(`GitHub menjawab ${getRes.status} saat membaca data saat ini. Coba lagi sebentar.`);
  const current = await getRes.json();
  const putRes = await fetchFn(url, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "Update katalog via admin: produk, harga, gambar",
      content: toBase64Utf8(serializeDataFile(data)),
      sha: current.sha,
      branch: "main",
    }),
  });
  if (putRes.status === 409 || putRes.status === 422) throw new Error("Data di GitHub berubah sejak halaman ini dibuka (konflik). Muat ulang halaman admin, periksa draft, lalu terbitkan lagi.");
  if (putRes.status === 401 || putRes.status === 403) throw new Error("Token ditolak GitHub saat menerbitkan. Periksa izin Contents = Read and write.");
  if (!putRes.ok) throw new Error(`GitHub menjawab ${putRes.status} saat menerbitkan. Coba lagi sebentar.`);
  const result = await putRes.json();
  return result.commit?.html_url || `https://github.com/${REPO}/commits/main`;
}

$("btn-publish-open").addEventListener("click", () => {
  $("token").value = sessionStorage.getItem(TOKEN_KEY) || "";
  $("publish-msg").textContent = isDirty() ? "" : "Draft sama dengan yang terbit — menerbitkan tidak akan mengubah apa pun, tapi tetap bisa dilakukan.";
  $("publish-msg").className = "msg";
  $("publish-overlay").hidden = false;
  $("token").focus();
});
document.querySelectorAll("[data-close-publish]").forEach((el) =>
  el.addEventListener("click", () => { $("publish-overlay").hidden = true; }));
$("btn-publish").addEventListener("click", async () => {
  const token = $("token").value.trim();
  const msg = $("publish-msg");
  if (!token) { msg.textContent = "Isi token GitHub dulu. Panduan membuatnya ada di bagian Cara pakai."; msg.className = "msg error"; return; }
  sessionStorage.setItem(TOKEN_KEY, token);
  $("btn-publish").disabled = true;
  msg.textContent = "Menerbitkan…"; msg.className = "msg";
  try {
    const commitUrl = await publish(token);
    msg.innerHTML = `Berhasil terbit. <a href="${esc(commitUrl)}" target="_blank" rel="noopener">Lihat commit di GitHub</a>. Website live terupdate otomatis ±1 menit.`;
    msg.className = "msg ok";
    // Draft kini sama dengan terbitan: jadikan baseline baru untuk sesi ini.
    published.categories = JSON.parse(JSON.stringify(data.categories));
    published.products = JSON.parse(JSON.stringify(data.products));
    renderStatus();
    setMsg("Katalog berhasil diterbitkan ke website.", "ok");
  } catch (err) {
    msg.textContent = err.message || "Gagal menerbitkan. Periksa koneksi dan token, lalu coba lagi.";
    msg.className = "msg error";
  } finally {
    $("btn-publish").disabled = false;
  }
});

renderAll();

// Untuk pengujian otomatis (harness) — tanpa token asli.
window.__adminTest = { validate, normalize, serializeDataFile, publish, getData: () => data, DRAFT_KEY };
