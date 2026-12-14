import { Mascot } from "@/components/Mascot";
import { SimulatedChip } from "@/components/SimulatedChip";
import type { ChatCard } from "@/lib/chat/events";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";

type RackCard = Extract<ChatCard, { kind: "rack" }>;

// ສະຫຼຸບຊັ້ນວາງ (ຈາກ tool get_rack_overview): ມີກ່ອງ / ຫວ່າງ / ມີບັນຫາ + ຈຳນວນຊ່ອງຈຳລອງ
export function RackMiniCard({ card }: { card: RackCard }) {
  const s = card.summary;
  const tiles = [
    { key: "hasBox", label: TEXT.rack.hasBox, value: s.hasBox, bad: false },
    { key: "empty", label: TEXT.rack.empty, value: s.empty, bad: false },
    { key: "problems", label: TEXT.rack.problems, value: s.problems, bad: s.problems > 0 },
  ];
  return (
    <section
      data-card="rack"
      aria-label={TEXT.chat.ui.card.rackTitle}
      className="flex flex-col gap-2 rounded-card border-2 border-border bg-card p-3"
    >
      <div className="sb-grid3">
        {tiles.map((t) => (
          <div
            key={t.key}
            className={`rounded-card border-2 p-2 text-center ${
              t.bad ? GROUP_CLASSES.danger : "border-border bg-card"
            }`}
          >
            <b className="block text-[28px] leading-[1.2] font-bold">{t.value}</b>
            <span className={`text-sm leading-[1.4] ${t.bad ? "" : "text-muted-fg"}`}>{t.label}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <Mascot eye={s.worst ?? "happy"} size="sm" />
        <p className="min-w-0 text-base leading-[1.4] font-semibold">
          {s.worst
            ? `${TEXT.rack.problemSummary} ${s.problems} ${TEXT.rack.unit} · ${TEXT.status[s.worst]}`
            : TEXT.rack.allOk}
        </p>
      </div>
      {card.simulatedCount > 0 ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-fg">
          <SimulatedChip />
          <span>{TEXT.chat.ui.card.simulatedCount(card.simulatedCount)}</span>
        </p>
      ) : null}
    </section>
  );
}
