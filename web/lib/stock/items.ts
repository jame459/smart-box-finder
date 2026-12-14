// ສ້າງລາຍການສະຕັອກ (ຟັງຊັນລ້ວນ): ກ່ອງ + ປະຫວັດ + ຄ່າຕັ້ງ → ຄົງເຫຼືອຕໍ່ລາຍການ
import { sameBoxId } from "@/lib/boxId";
import { computeBalance, movementsOf } from "@/lib/stock/balance";
import type { Box } from "@/lib/types";
import type { StockItem, StockMovement, StockSettings } from "@/lib/stock/types";

export function buildStockItems(
  boxes: readonly Box[],
  movements: readonly StockMovement[],
  settings: readonly StockSettings[],
): StockItem[] {
  return boxes.map((box) => {
    const own = movementsOf(movements, box.code);
    const cfg = settings.find((s) => sameBoxId(s.code, box.code));
    if (!cfg) throw new Error(`ບໍ່ມີຄ່າຕັ້ງຂອງ ${box.code}`);
    return {
      code: box.code,
      name: box.name,
      unit: cfg.unit,
      quantity: computeBalance(own),
      lastMovementAt: own.length > 0 ? own[own.length - 1].at : null,
      movementCount: own.length,
      settings: cfg,
    };
  });
}
