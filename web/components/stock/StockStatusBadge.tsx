import {
  CircleCheck,
  CircleHelp,
  OctagonAlert,
  Truck,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { GROUP_CLASSES, type StatusGroup } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";
import { stockStatusView, type StockStatusView } from "@/lib/stock/display";
import type { ForecastItem } from "@/lib/stock/types";

type Status = StockStatusView;

// ສະຖານະສະຕັອກ → ກຸ່ມສີເດີມຂອງລະບົບ (token st-*) + icon + ຂໍ້ຄວາມ (ຫ້າມສີຢ່າງດຽວ)
const META: Record<Status, { group: StatusGroup; icon: LucideIcon; dashed?: boolean }> = {
  ok: { group: "ok", icon: CircleCheck },
  // ຂໍ້ມູນບໍ່ພໍທຳນາຍ → neutral ເສັ້ນປະ (ຄືກັບ ConfidenceBadge none)
  unknown: { group: "neutral", icon: CircleHelp, dashed: true },
  low: { group: "warn", icon: TriangleAlert },
  out: { group: "danger", icon: OctagonAlert },
  ordered: { group: "info", icon: Truck },
};

// ຖ້າໃສ່ confidence ແລະ ເປັນ "none" ຕອນສະຖານະ ok → ສະແດງ "ຍັງທຳນາຍບໍ່ໄດ້" ແທນ "ພໍໃຊ້"
export function StockStatusBadge({
  status,
  confidence,
  className = "",
}: {
  status: ForecastItem["status"];
  confidence?: ForecastItem["confidence"];
  className?: string;
}) {
  const view: Status = confidence ? stockStatusView({ status, confidence }) : status;
  const { group, icon: Icon, dashed } = META[view];
  return (
    <span
      data-stock-status={view}
      className={`inline-flex min-h-8 items-center gap-2 rounded-full border-2 px-3 text-base leading-[1.4] font-semibold ${dashed ? "border-dashed" : "border-solid"} ${GROUP_CLASSES[group]} ${className}`}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <span>{TEXT.stock.ui.status[view]}</span>
    </span>
  );
}
