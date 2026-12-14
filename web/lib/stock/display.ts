// ຕົວຊ່ວຍສະແດງຜົນສະຕັອກ (pure) — ໃຊ້ຮ່ວມກັນລະຫວ່າງໜ້າ /stock ແລະ ບັດໃນ Chat
import { formatIsoDay } from "@/lib/forecast";
import type { ForecastItem } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

// ໃຊ້ໄດ້ເກີນ 1 ປີ → ບໍ່ສະແດງວັນທີ (ຕົວເລກໄກຫຼາຍບໍ່ມີຄວາມໝາຍ ແລະ ອາດເປັນປີແປກໆ)
export const RUN_OUT_MAX_DAYS = 365;

// ສະຖານະທີ່ສະແດງ: ພໍໃຊ້ + ຂໍ້ມູນບໍ່ພໍທຳນາຍ → "unknown" (ກຸ່ມ neutral) ເພື່ອບໍ່ໃຫ້ປ້າຍເຂົ້າຢ່າງວ່າປອດໄພ
export type StockStatusView = ForecastItem["status"] | "unknown";

export function stockStatusView(
  f: Pick<ForecastItem, "status" | "confidence">,
): StockStatusView {
  return f.status === "ok" && f.confidence === "none" ? "unknown" : f.status;
}

// ວັນໝົດເປັນຂໍ້ຄວາມ: "DD/MM/YYYY" ຫຼື "> 1 ປີ"; null = ບໍ່ມີຂໍ້ມູນ/ບໍ່ຄວນສະແດງ
export function runOutText(
  f: Pick<ForecastItem, "runOutDate" | "daysLeft" | "status">,
): string | null {
  if (!f.runOutDate || f.status === "out") return null;
  if (f.daysLeft !== null && f.daysLeft > RUN_OUT_MAX_DAYS) return TEXT.stock.ui.runOutOverYear;
  return formatIsoDay(f.runOutDate);
}
