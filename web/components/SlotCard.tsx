import { STATUS_ICONS } from "@/components/ui/StatusBadge";
import { SimulatedChip } from "@/components/SimulatedChip";
import { formatAge } from "@/lib/format";
import { GROUP_CLASSES, STATUS_META } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";
import type { SlotView } from "@/lib/types";

// ຊື່ + ລະຫັດກ່ອງທີ່ຢູ່ຊ່ອງ
// - ຈັບຄູ່ກັບກ່ອງທີ່ລົງທະບຽນໄດ້ → ຊື່ + ລະຫັດ (ທັງຊ່ອງຈິງ ແລະ ຈຳລອງ)
// - ຊ່ອງຈິງທີ່ຮູ້ box_id ແຕ່ບໍ່ໄດ້ລົງທະບຽນ → "ກ່ອງບໍ່ໄດ້ລົງທະບຽນ" + ລະຫັດ
// - ຊ່ອງຈຳລອງ (mock) ທີ່ບໍ່ໄດ້ລົງທະບຽນ → ບໍ່ສະແດງຫຍັງ (ລະຫັດ BOX-xx ເປັນຂອງປອມ ບໍ່ຄວນຊວນໃຫ້ລົງທະບຽນ)
export function slotBoxLabel(slot: SlotView): { name: string; code: string } | null {
  if (slot.box) return { name: slot.box.name, code: slot.box.code };
  if (slot.source === "mock") return null;
  const code = slot.snapshot?.box_id;
  if (code) return { name: TEXT.rack.unregistered, code };
  return null;
}

type SlotCardProps = {
  slot: SlotView;
  ageMs: number | null; // ອາຍຸຂໍ້ມູນຂອງຊ່ອງ (ms) — null = ບໍ່ຮູ້
  onSelect: (slot: number) => void;
};

// ບັດຊ່ອງ: ເລກ + ປ້າຍສະຖານະ (icon + ຂໍ້ຄວາມ) + ຊື່/ລະຫັດ + ອາຍຸຂໍ້ມູນ; mock = ຂອບເສັ້ນປະ + ປ້າຍ "ຈຳລອງ"
export function SlotCard({ slot, ageMs, onSelect }: SlotCardProps) {
  const meta = STATUS_META[slot.status];
  const Icon = STATUS_ICONS[slot.status];
  const isMock = slot.source === "mock";
  const box = slotBoxLabel(slot);
  return (
    <button
      type="button"
      data-slot={slot.slot}
      data-status={slot.status}
      data-source={slot.source}
      onClick={() => onSelect(slot.slot)}
      className={`sb-press flex min-h-35 min-w-0 flex-col gap-1 rounded-card border-2 p-2 text-left ${GROUP_CLASSES[meta.group]} ${
        isMock || meta.dashed ? "border-dashed" : "border-solid"
      }`}
    >
      <span className="flex flex-wrap items-start justify-between gap-1">
        <span className="text-[28px] leading-[1.2] font-bold">
          <span className="sr-only">{TEXT.rack.slot} </span>
          {slot.slot}
        </span>
        {isMock ? <SimulatedChip /> : null}
      </span>
      <span className="flex items-start gap-1 text-sm leading-[1.4] font-semibold">
        <Icon
          aria-hidden="true"
          className={`mt-0.5 size-4 shrink-0 ${meta.blink ? "sb-blink" : ""}`}
        />
        <span className="min-w-0 wrap-break-word">{TEXT.status[slot.status]}</span>
      </span>
      {box ? (
        <span className="min-w-0 text-sm leading-[1.4]">
          <span className="line-clamp-2 wrap-break-word">{box.name}</span>
          <span className="sb-code block truncate">{box.code}</span>
        </span>
      ) : null}
      <span className="mt-auto text-sm leading-[1.4]">
        {ageMs === null ? TEXT.rack.detail.none : formatAge(ageMs)}
      </span>
    </button>
  );
}
