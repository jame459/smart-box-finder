import { CircleHelp, SignalHigh, SignalLow, SignalMedium, type LucideIcon } from "lucide-react";
import { GROUP_CLASSES, type StatusGroup } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";
import type { ForecastItem } from "@/lib/stock/types";

type Confidence = ForecastItem["confidence"];

const META: Record<Confidence, { group: StatusGroup; icon: LucideIcon; dashed: boolean }> = {
  none: { group: "neutral", icon: CircleHelp, dashed: true },
  low: { group: "warn", icon: SignalLow, dashed: false },
  medium: { group: "info", icon: SignalMedium, dashed: false },
  high: { group: "ok", icon: SignalHigh, dashed: false },
};

// ປ້າຍຄວາມໝັ້ນໃຈ "ຂໍ້ມູນ X ມື້ · ຄວາມໝັ້ນໃຈ <ລະດັບ>" — ເປັນຂໍ້ຄວາມ + icon ສະເໝີ
export function ConfidenceBadge({
  confidence,
  historyDays,
  className = "",
}: {
  confidence: Confidence;
  historyDays: number;
  className?: string;
}) {
  const { group, icon: Icon, dashed } = META[confidence];
  const T = TEXT.stock.ui;
  return (
    <span
      data-confidence={confidence}
      className={`inline-flex min-h-8 max-w-full items-center gap-2 rounded-full border-2 px-3 text-sm leading-[1.4] font-semibold ${
        dashed ? "border-dashed" : "border-solid"
      } ${GROUP_CLASSES[group]} ${className}`}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span>{T.confidenceBadge(historyDays, T.confidenceLevel[confidence])}</span>
    </span>
  );
}
