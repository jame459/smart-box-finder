import { FlaskConical } from "lucide-react";
import { TEXT } from "@/lib/text";

// ບັນທັດຂໍ້ຄວາມເຕັມ "ຊ່ອງນີ້ເປັນຂໍ້ມູນຈຳລອງ" (icon + ຂໍ້ຄວາມ) — ວາງໃຕ້ເລກຊ່ອງເມື່ອ slotSource === "mock"
// ຕ່າງຈາກ SimulatedChip (ປ້າຍນ້ອຍ): ກ່ອງທີ່ຫາກໍລົງທະບຽນດ້ວຍລະຫັດ BOX-01..06 ຈະເຫັນ "ຢູ່ຊ່ອງ N" ຕົວໃຫຍ່
// ຈຶ່ງຕ້ອງມີຂໍ້ຄວາມຊັດເຈນວ່າຕຳແໜ່ງນີ້ບໍ່ແມ່ນບອດແທ້ (ຜູ້ທົດສອບແນະນຳ ຮອບ 4)
export function SimulatedSlotNote({ className = "" }: { className?: string }) {
  return (
    <p
      data-simulated-note
      className={`flex items-start gap-2 rounded-button border-2 border-dashed border-st-info-border bg-st-info-bg px-3 py-2 text-base leading-[1.4] font-semibold text-st-info-fg ${className}`}
    >
      <FlaskConical aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <span>{TEXT.scan.simulatedSlot}</span>
    </p>
  );
}
