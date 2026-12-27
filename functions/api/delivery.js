// /api/delivery — resi + label otomatis Komerce Shipping Delivery dan
// label manual cadangan. Semua aksi hanya sesi admin.
//   GET  ?action=status                      status koneksi + pengaturan
//   PUT  ?action=settings                    simpan pengaturan pickup/label
//   GET  ?action=preview&id=COP-...          pratinjau booking satu pesanan
//   POST ?action=book&id=COP-...             booking + pickup (resi keluar)
//   POST ?action=cancel&id=COP-...           batalkan booking Komerce
//   GET  ?action=label&id=COP-...&size=10x10 label PDF Komerce (proxy)
//   GET  ?action=manual-label&id=COP-...     label manual siap cetak (HTML)
import { handleDelivery } from "../_lib/komerce-delivery.js";

export function onRequest(context) {
  return handleDelivery(context);
}
