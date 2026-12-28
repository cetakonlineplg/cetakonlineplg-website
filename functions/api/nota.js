// /api/nota — Nota / SPK cetak thermal, semua aksi hanya sesi admin.
//   GET                        daftar nota (website + manual)
//   POST                       buat nota manual (datang langsung/WA)
//   POST ?action=from-order&id=COP-...  buat/ambil nota pesanan website
//   GET  ?action=print&id=COP-MFO-...&width=80|58  nota siap cetak (HTML)
//   GET  ?action=download&id=COP-MFO-...&width=80|58  unduh PDF nota
//   PATCH ?id=COP-MFO-...      ubah status bayar/DP/metode/catatan
//   DELETE ?id=COP-MFO-...     batalkan nota
//   GET  ?action=settings      tulisan bawah nota (footer)
//   PUT  ?action=settings      simpan tulisan bawah nota {footerText}
import { handleNota } from "../_lib/nota.js";

export function onRequest(context) {
  return handleNota(context);
}
