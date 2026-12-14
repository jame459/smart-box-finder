// ຟັງຊັນລ້ວນສຳລັບແຖບສະຫຼຸບ (ແທັບເລັດ) ແລະ panel ຂວາ (ຄອມ) — ຄິດຈາກຂໍ້ມູນ API ເດີມ (alerts / forecast / slots) ເທົ່ານັ້ນ
import { STATUS_ORDER } from "@/lib/forecast";
import { EMPTY_STATUSES } from "@/lib/slotSummary";
import type { ForecastItem, StockAlert } from "@/lib/stock/types";
import type { SlotView } from "@/lib/types";

export type GlanceCounts = { out: number; reorder: number; freeSlots: number | null };

// ໝົດ = alert kind out; ຄວນສັ່ງ = kind low (ordered_overdue ບໍ່ນັບ — ມີໃບສັ່ງແລ້ວ); ຊ່ອງຫວ່າງ = ຈາກຊັ້ນວາງ (null = ຍັງບໍ່ຮູ້)
export function glanceCounts(
  alerts: readonly StockAlert[] | null,
  slots: readonly Pick<SlotView, "status">[] | null,
): GlanceCounts {
  return {
    out: alerts ? alerts.filter((a) => a.kind === "out").length : 0,
    reorder: alerts ? alerts.filter((a) => a.kind === "low").length : 0,
    freeSlots: slots ? slots.filter((s) => EMPTY_STATUSES.includes(s.status)).length : null,
  };
}

// ລາຍການ "ໃກ້ໝົດ" ສຳລັບ panel: ໝົດ → ໃກ້ໝົດ → ສັ່ງແລ້ວ → (ພໍໃຊ້ ທີ່ຮູ້ວັນໝົດ ຕາມ daysLeft ນ້ອຍສຸດ); ບໍ່ເອົາ "ພໍໃຊ້" ທີ່ບໍ່ຮູ້ວັນໝົດ
export function nearOutItems(items: readonly ForecastItem[], limit: number): ForecastItem[] {
  return items
    .filter((i) => i.status !== "ok" || i.daysLeft !== null)
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        (a.daysLeft ?? Number.POSITIVE_INFINITY) - (b.daysLeft ?? Number.POSITIVE_INFINITY) ||
        a.code.localeCompare(b.code),
    )
    .slice(0, limit);
}
