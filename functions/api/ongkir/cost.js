// POST /api/ongkir/cost {destinationId, weightGram} — proxy RajaOngkir.
import { handleCost } from "../../_lib/rajaongkir.js";
export const onRequestPost = (ctx) => handleCost(ctx);
