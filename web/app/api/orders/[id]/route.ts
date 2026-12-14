import { errorResponse } from "@/lib/api/boxes";
import { parseOrderId } from "@/lib/api/orders";
import { readJsonObject } from "@/lib/api/stock";
import { getOrderRepository, getStockConfig } from "@/lib/stock";
import { TEXT } from "@/lib/text";

export const dynamic = "force-dynamic";

// GET /api/orders/[id] — 1 ໃບສັ່ງ (ໃຊ້ໃນຟອມຮັບຂອງ)
export async function GET(_request: Request, ctx: RouteContext<"/api/orders/[id]">) {
  const id = parseOrderId((await ctx.params).id);
  if (!id.ok) return id.response;
  try {
    const config = getStockConfig();
    const order = (await getOrderRepository().list()).find((o) => o.id === id.id);
    if (!order) return errorResponse(404, TEXT.orders.api.notFound);
    return Response.json(
      { order, dataMode: config.mode, requireRecorder: config.requireRecorder },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("GET /api/orders/[id]", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}

// PATCH /api/orders/[id] { status: "cancelled" } — ຍົກເລີກໃບສັ່ງທີ່ລໍຮັບ
// (ການ "ຮັບຂອງແລ້ວ" ໃຊ້ POST /receive ເພື່ອບັນທຶກຍອດພ້ອມກັນ)
export async function PATCH(request: Request, ctx: RouteContext<"/api/orders/[id]">) {
  const id = parseOrderId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await readJsonObject(request);
  if (!body.ok) return body.response;
  if (body.body.status !== "cancelled") {
    return errorResponse(400, TEXT.orders.api.statusInvalid, { field: "status" });
  }
  try {
    const result = await getOrderRepository().setStatus(id.id, "cancelled");
    if (result.ok) {
      return Response.json({ order: result.order, dataMode: getStockConfig().mode });
    }
    return result.reason === "not_found"
      ? errorResponse(404, TEXT.orders.api.notFound)
      : errorResponse(409, TEXT.orders.api.badTransition);
  } catch (e) {
    console.error("PATCH /api/orders/[id]", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
