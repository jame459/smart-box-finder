// ແຈ້ງເຕືອນສະຕັອກ (ຫົວຂໍ້ 5.6 ຂອງ CHATBOT_PLAN) — ຟັງຊັນລ້ວນ (pure) ຄິດໄລ່ຕອນອ່ານ ບໍ່ມີ push ບໍ່ມີ I/O
// ລຳດັບ: ໝົດ (out) > ໃກ້ໝົດ (low) > ສັ່ງແລ້ວເກີນກຳນົດ (ordered_overdue)
//   - ລາຍການທີ່ມີໃບສັ່ງ ordered ຢູ່ ຖືວ່າ "ສັ່ງແລ້ວ ລໍຮັບ" → ບໍ່ເຕືອນ low ຊ້ຳ
//   - ສັ່ງແລ້ວເກີນເວລາລໍຖ້າ (leadTimeDays) ຍັງບໍ່ຮັບ → ordered_overdue
//   - ຍອດເປັນ 0 (out) ເຕືອນສະເໝີ ເຖິງມີໃບສັ່ງ (ຂອງໝົດຈິງ) ແລະ ບໍ່ເຕືອນ overdue ຊ້ຳ
import { dayNumber } from "@/lib/forecast";
import { sameBoxId } from "@/lib/boxId";
import type { ForecastItem, Order, StockAlert } from "@/lib/stock/types";

const KIND_ORDER: Record<StockAlert["kind"], number> = { out: 0, low: 1, ordered_overdue: 2 };

// ໃບສັ່ງ ordered ທີ່ເກົ່າສຸດຂອງລະຫັດນີ້ (ໃຊ້ວັດວ່າເກີນກຳນົດບໍ)
function oldestOpenOrder(code: string, open: readonly Order[]): Order | undefined {
  let found: Order | undefined;
  for (const o of open) {
    if (o.status !== "ordered") continue;
    if (!o.items.some((i) => sameBoxId(i.code, code))) continue;
    if (!found || o.createdAt < found.createdAt) found = o;
  }
  return found;
}

export function buildAlerts(
  forecast: readonly ForecastItem[],
  openOrders: readonly Order[],
  now: Date,
): StockAlert[] {
  const today = dayNumber(now);
  const alerts: StockAlert[] = [];
  for (const f of forecast) {
    const order = oldestOpenOrder(f.code, openOrders);
    const base = {
      code: f.code,
      name: f.name,
      quantity: f.quantity,
      unit: f.unit,
      daysLeft: f.daysLeft,
      confidence: f.confidence,
      suggestQty: f.suggestQty,
      ...(order ? { orderId: order.id } : {}),
    };
    if (f.status === "out") {
      alerts.push({ ...base, kind: "out" });
    } else if (f.status === "low") {
      alerts.push({ ...base, kind: "low" });
    } else if (order) {
      // ມີໃບສັ່ງຄ້າງ: ເກີນເວລາລໍຖ້າ (ນັບມື້ຕາມເວລາວຽງຈັນ) ຍັງບໍ່ຮັບ → ເຕືອນ
      const waited = today - dayNumber(order.createdAt);
      if (waited > f.leadTimeDays) alerts.push({ ...base, kind: "ordered_overdue" });
    }
  }
  return alerts.sort(
    (a, b) =>
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      // ໃນກຸ່ມດຽວກັນ: ໃກ້ໝົດກ່ອນ (daysLeft ນ້ອຍ; ບໍ່ຮູ້ = ທ້າຍ) ແລ້ວຕາມລະຫັດ
      (a.daysLeft ?? Number.POSITIVE_INFINITY) - (b.daysLeft ?? Number.POSITIVE_INFINITY) ||
      a.code.localeCompare(b.code),
  );
}
