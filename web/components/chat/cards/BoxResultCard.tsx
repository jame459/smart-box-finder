import { ChevronRight, Package } from "lucide-react";
import Link from "next/link";
import { SimulatedSlotNote } from "@/components/SimulatedSlotNote";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ChatCard } from "@/lib/chat/events";
import { TEXT } from "@/lib/text";

type BoxCard = Extract<ChatCard, { kind: "box" }>;
const C = TEXT.chat.ui.card;

// ບັດກ່ອງ: ຊື່ + ລະຫັດ + ຢູ່ຊ່ອງໃດ + ສະຖານະຊ່ອງ; ຊ່ອງຈຳລອງມີຂໍ້ຄວາມບອກຊັດ; ກົດ → ໜ້າກ່ອງ
export function BoxResultCard({ card }: { card: BoxCard }) {
  const { box, slot, slotStatus, slotSource, slotReadable } = card;
  return (
    <div
      data-card="box"
      className="flex flex-col gap-2 rounded-card border-2 border-border bg-card p-3"
    >
      <Link
        href={`/boxes/${encodeURIComponent(box.code)}`}
        aria-label={`${C.openBox}: ${box.name} ${box.code}`}
        className="sb-press flex min-h-12 items-center gap-3"
      >
        <Package aria-hidden="true" className="size-6 shrink-0 text-muted-fg" />
        <span className="min-w-0 flex-1 leading-[1.4]">
          <span className="block text-lg font-bold wrap-break-word">{box.name}</span>
          <span className="sb-code block truncate text-sm text-muted-fg">{box.code}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-fg" />
      </Link>
      {slot !== null ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[28px] leading-[1.2] font-bold">{C.onSlot(slot)}</span>
          {slotStatus ? <StatusBadge status={slotStatus} label={TEXT.status[slotStatus]} /> : null}
        </div>
      ) : (
        <p className="text-base leading-[1.4] font-semibold text-muted-fg">
          {slotReadable ? C.notOnRack : C.rackUnreadable}
        </p>
      )}
      {slot !== null && slotSource === "mock" ? <SimulatedSlotNote /> : null}
    </div>
  );
}
