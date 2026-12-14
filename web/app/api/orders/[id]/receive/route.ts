import { errorResponse } from "@/lib/api/boxes";
import { parseOrderId, parseReceiveBody } from "@/lib/api/orders";
import { readJsonObject } from "@/lib/api/stock";
import { sameBoxId } from "@/lib/boxId";
import { getOrderRepository, getStockConfig, getStockRepository } from "@/lib/stock";
import { listStockItems } from "@/lib/stock/service";
import type { NewMovement } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

export const dynamic = "force-dynamic";

// POST /api/orders/[id]/receive — "ຮັບຂອງແລ້ວ": ບັນທຶກ "ຮັບເຂົ້າ" ຂອງແຕ່ລະລາຍການ (via order_receive)
// ແລ້ວປ່ຽນໃບສັ່ງເປັນ received
// body: { items: [{ code, qty }] (qty 0 = ບໍ່ໄດ້ຮັບລາຍການນີ້ — ໃບຖືກປິດ ຮັບຕໍ່ບໍ່ໄດ້), note?, recordedBy? }
// ໃບຖືກປິດເປັນ received ທັນທີ (ຮັບຄັ້ງດຽວ); ເກັບ receivedQty ຕໍ່ລາຍການ; response ມີ short/over ບອກລາຍການຂາດ/ເກີນ (ຮັບຫຼາຍຮອບ = ຫຼັງ present)
// ກົດຊ້ຳ/ສົ່ງຄືນໃໝ່ຫຼັງ error ປອດໄພ: Idempotency-Key ຂອງແຕ່ລະ movement ຄົງທີ່ຕໍ່ (ໃບສັ່ງ, ລາຍການ) → ບໍ່ບັນທຶກຍອດຊ້ຳ
// 200 ສຳເລັດ · 400 field · 404 ບໍ່ມີໃບສັ່ງ/ກ່ອງ · 409 ໃບບໍ່ໄດ້ລໍຮັບ
export async function POST(request: Request, ctx: RouteContext<"/api/orders/[id]/receive">) {
  const id = parseOrderId((await ctx.params).id);
  if (!id.ok) return id.response;
  const body = await readJsonObject(request);
  if (!body.ok) return body.response;
  const parsed = parseReceiveBody(body.body);
  if (!parsed.ok) return parsed.response;
  try {
    const config = getStockConfig();
    if (config.requireRecorder && !parsed.recordedBy) {
      return errorResponse(400, TEXT.stock.api.recorderRequired, { field: "recordedBy" });
    }
    const orders = getOrderRepository();
    const order = (await orders.list()).find((o) => o.id === id.id);
    if (!order) return errorResponse(404, TEXT.orders.api.notFound);
    if (order.status !== "ordered") {
      return errorResponse(409, TEXT.orders.api.badTransition);
    }
    // ກວດທຸກລາຍການກ່ອນຂຽນ: ຕ້ອງຢູ່ໃນໃບສັ່ງ
    const toRecord: { index: number; input: NewMovement }[] = [];
    // ຈຳນວນທີ່ຮັບຈິງຕໍ່ລາຍການ (ບໍ່ຢູ່ໃນ body = 0) — ເກັບຄຽງກັບຈຳນວນທີ່ສັ່ງ
    const receivedQty: Record<string, number> = {};
    for (const item of parsed.items) {
      const line = order.items.find((o) => sameBoxId(o.code, item.code));
      if (!line) return errorResponse(400, TEXT.orders.api.itemNotInOrder, { field: "items" });
      receivedQty[line.code.toLowerCase()] = item.qty;
      if (item.qty <= 0) continue;
      toRecord.push({
        index: order.items.indexOf(line),
        input: {
          code: line.code,
          kind: "in",
          qty: item.qty,
          unit: line.unit,
          via: "order_receive",
          orderId: order.id,
          ...(parsed.note ? { note: parsed.note } : {}),
          ...(parsed.recordedBy ? { recordedBy: parsed.recordedBy } : {}),
        },
      });
    }
    const stock = getStockRepository();
    for (const { index, input } of toRecord) {
      const r = await stock.addMovement(input, `order-recv-${order.id}-${index}`);
      // duplicate_key = ເຄີຍບັນທຶກແລ້ວ (ສົ່ງຄືນໃໝ່ຫຼັງ error) → ຂ້າມ
      if (!r.ok && r.reason === "unknown_box") {
        return errorResponse(404, TEXT.stock.api.unknownBox, { field: "code" });
      }
    }
    const done = await orders.setStatus(order.id, "received", { receivedQty });
    if (!done.ok) {
      return done.reason === "not_found"
        ? errorResponse(404, TEXT.orders.api.notFound)
        : errorResponse(409, TEXT.orders.api.badTransition);
    }
    // ຄົງເຫຼືອຫຼັງຮັບ (ອ່ານຈາກປະຫວັດ — ໂຕເລກຈາກ server)
    const { items } = await listStockItems();
    const balances = toRecord.map(({ input }) => {
      const item = items.find((i) => sameBoxId(i.code, input.code));
      return {
        code: input.code,
        name: item?.name ?? input.code,
        unit: item?.unit ?? input.unit ?? "",
        balance: item?.quantity ?? 0,
      };
    });
    // flag ສຳລັບ UI: ຮັບຂາດ (ໃບປິດແລ້ວ ສ່ວນທີ່ຂາດບໍ່ຄ້າງລໍ) / ຮັບເກີນທີ່ສັ່ງ — ບໍ່ບລັອກ
    const short = done.order.items
      .filter((i) => (i.receivedQty ?? 0) < i.qty)
      .map((i) => ({ code: i.code, name: i.name, unit: i.unit, ordered: i.qty, received: i.receivedQty ?? 0 }));
    const over = done.order.items
      .filter((i) => (i.receivedQty ?? 0) > i.qty)
      .map((i) => ({ code: i.code, name: i.name, unit: i.unit, ordered: i.qty, received: i.receivedQty ?? 0 }));
    return Response.json({ order: done.order, balances, short, over, dataMode: config.mode });
  } catch (e) {
    console.error("POST /api/orders/[id]/receive", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
