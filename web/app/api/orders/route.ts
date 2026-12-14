import { errorResponse } from "@/lib/api/boxes";
import { parseOrderBody, parseOrderStatusFilter } from "@/lib/api/orders";
import { parseIdempotencyKey, readJsonObject } from "@/lib/api/stock";
import { sameBoxId } from "@/lib/boxId";
import { getOrderRepository, getStockConfig, getStockRepository } from "@/lib/stock";
import type { Order, OrderItem } from "@/lib/stock/types";
import { getBoxRepository } from "@/lib/storage";
import { TEXT } from "@/lib/text";

export const dynamic = "force-dynamic";

// GET /api/orders[?status=ordered|received|cancelled] — ໃບສັ່ງຊື້ພາຍໃນ (ໃໝ່ສຸດກ່ອນ)
export async function GET(request: Request) {
  const status = parseOrderStatusFilter(new URL(request.url).searchParams.get("status"));
  if (!status.ok) return status.response;
  try {
    const config = getStockConfig();
    const orders = await getOrderRepository().list(status.status);
    return Response.json(
      { orders, dataMode: config.mode, requireRecorder: config.requireRecorder },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("GET /api/orders", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}

// key ເດີມ + ຂໍ້ມູນຕ່າງກັນ = ຜິດ (ບໍ່ແມ່ນການກົດຊ້ຳ)
function sameItems(order: Order, items: { code: string; qty: number }[]): boolean {
  return (
    order.items.length === items.length &&
    items.every((i) => order.items.some((o) => sameBoxId(o.code, i.code) && o.qty === i.qty))
  );
}

// POST /api/orders — ຢືນຢັນຮ່າງ → ສ້າງໃບສັ່ງຊື້ພາຍໃນ (ສະຖານະ ordered) ຕ້ອງມີ header Idempotency-Key
// body: { items: [{ code, qty }], note?, recordedBy? } — ຊື່/ໜ່ວຍ server ຫາເອງຈາກກ່ອງ (ບໍ່ເຊື່ອ client)
// 201 ສ້າງໃໝ່ · 200 key ຊ້ຳ (ສົ່ງໃບເດີມ ບໍ່ສ້າງຊ້ຳ) · 400 field · 404 ບໍ່ມີກ່ອງ · 409 key ຊ້ຳແຕ່ຂໍ້ມູນຕ່າງ · 415
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body.ok) return body.response;
  const key = parseIdempotencyKey(request);
  if (!key.ok) return key.response;
  const parsed = parseOrderBody(body.body);
  if (!parsed.ok) return parsed.response;
  try {
    const config = getStockConfig();
    if (config.requireRecorder && !parsed.recordedBy) {
      return errorResponse(400, TEXT.stock.api.recorderRequired, { field: "recordedBy" });
    }
    const boxes = getBoxRepository();
    const stock = getStockRepository();
    const items: OrderItem[] = [];
    for (const item of parsed.items) {
      const box = await boxes.get(item.code);
      if (!box) return errorResponse(404, TEXT.stock.api.unknownBox, { field: "code" });
      const settings = await stock.getSettings(box.code);
      items.push({ code: box.code, name: box.name, qty: item.qty, unit: settings.unit });
    }
    const result = await getOrderRepository().create(
      { items, ...(parsed.note ? { note: parsed.note } : {}) },
      key.key,
      parsed.recordedBy,
    );
    if (result.created) {
      return Response.json({ order: result.order, dataMode: config.mode }, { status: 201 });
    }
    if (!sameItems(result.order, parsed.items)) {
      return errorResponse(409, TEXT.orders.api.keyConflict, { field: "Idempotency-Key" });
    }
    return Response.json({ order: result.order, replay: true, dataMode: config.mode });
  } catch (e) {
    console.error("POST /api/orders", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
