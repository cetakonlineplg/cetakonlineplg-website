// GET /api/ongkir/destination?search=<kecamatan/kota> — proxy RajaOngkir.
import { handleDestination } from "../../_lib/rajaongkir.js";
export const onRequestGet = (ctx) => handleDestination(ctx);
