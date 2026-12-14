import { SlotCard } from "@/components/SlotCard";
import { TEXT } from "@/lib/text";
import type { SlotView } from "@/lib/types";

// ລຳດັບຕາຕະລາງ 2 × 3: ຊັ້ນເທິງ 4-5-6, ຊັ້ນລຸ່ມ 1-2-3
const ROWS: { label: string; slots: number[] }[] = [
  { label: TEXT.rack.topShelf, slots: [4, 5, 6] },
  { label: TEXT.rack.bottomShelf, slots: [1, 2, 3] },
];

type RackGridProps = {
  slots: SlotView[];
  ageOf: (slot: SlotView) => number | null;
  onSelect: (slot: number) => void;
};

export function RackGrid({ slots, ageOf, onSelect }: RackGridProps) {
  return (
    <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:items-start md:gap-4">
      {ROWS.map((row) => (
        <section key={row.label} className="flex flex-col gap-2">
          <h2 className="text-base leading-[1.4] font-semibold text-muted-fg">{row.label}</h2>
          <div className="sb-grid3">
            {row.slots.map((n) => {
              const slot = slots.find((s) => s.slot === n);
              return slot ? (
                <SlotCard key={n} slot={slot} ageMs={ageOf(slot)} onSelect={onSelect} />
              ) : null;
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
