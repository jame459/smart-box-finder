import { FlaskConical } from "lucide-react";
import { TEXT } from "@/lib/text";

// ປ້າຍ "ຈຳລອງ" (icon + ຂໍ້ຄວາມ) — ເປັນຂໍ້ມູນຈຳລອງຂອງເວັບ ບໍ່ແມ່ນຈາກບອດແທ້
// ໝາຍເຫດ: icon flask-conical ສະຫງວນໃຫ້ປ້າຍນີ້ເທົ່ານັ້ນ
export function SimulatedChip({ className = "" }: { className?: string }) {
  return (
    <span
      data-simulated-chip
      className={`inline-flex items-center gap-1 text-sm leading-[1.4] font-semibold ${className}`}
    >
      <FlaskConical aria-hidden="true" className="size-4 shrink-0" />
      {TEXT.common.simulated}
    </span>
  );
}
