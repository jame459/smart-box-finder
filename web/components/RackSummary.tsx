import { Mascot } from "@/components/Mascot";
import { summarizeSlots } from "@/lib/slotSummary";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";
import type { SlotView } from "@/lib/types";

// ແຖບສະຫຼຸບ: ນັບ ມີກ່ອງ / ຫວ່າງ / ມີບັນຫາ + mascot (ສີຕາ = ບັນຫາຮ້າຍແຮງສຸດ ຫຼື happy) ພ້ອມຂໍ້ຄວາມຂ້າງໆ
export function RackSummary({ slots }: { slots: SlotView[] }) {
  const s = summarizeSlots(slots);
  const tiles = [
    { key: "hasBox", label: TEXT.rack.hasBox, value: s.hasBox, bad: false },
    { key: "empty", label: TEXT.rack.empty, value: s.empty, bad: false },
    { key: "problems", label: TEXT.rack.problems, value: s.problems, bad: s.problems > 0 },
  ];
  return (
    <section aria-label={TEXT.rack.summaryLabel} className="flex flex-col gap-2">
      <div className="sb-grid3">
        {tiles.map((t) => (
          <div
            key={t.key}
            data-summary={t.key}
            className={`rounded-card border-2 p-2 text-center ${
              t.bad ? GROUP_CLASSES.danger : "border-border bg-card"
            }`}
          >
            <b className="block text-[28px] leading-[1.2] font-bold">{t.value}</b>
            <span className={`text-sm leading-[1.4] ${t.bad ? "" : "text-muted-fg"}`}>
              {t.label}
            </span>
          </div>
        ))}
      </div>
      <div
        data-summary-mascot={s.worst ?? "happy"}
        className="flex items-center gap-3 rounded-card border-2 border-border bg-card p-2"
      >
        <Mascot eye={s.worst ?? "happy"} size="sm" />
        <p className="min-w-0 text-base leading-[1.4] font-semibold">
          {s.worst ? (
            <>
              {TEXT.rack.problemSummary} {s.problems} {TEXT.rack.unit} · {TEXT.status[s.worst]}
            </>
          ) : (
            TEXT.rack.allOk
          )}
          {s.other > 0 ? (
            <span className="block text-sm font-normal text-muted-fg">
              {TEXT.rack.otherSlots}: {s.other}
            </span>
          ) : null}
        </p>
      </div>
    </section>
  );
}
