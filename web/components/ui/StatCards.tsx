// ບັດສະຖິຕິຂອງຄອມ (xl ຂຶ້ນໄປ) — ຕົວເລກຄິດຈາກຂໍ້ມູນທີ່ໜ້ານັ້ນໂຫຼດແລ້ວ ບໍ່ມີ API ໃໝ່
import { GROUP_CLASSES, type StatusGroup } from "@/lib/statusMeta";

export type Stat = { key: string; label: string; value: number | string; tone?: StatusGroup };

export function StatCards({ stats, label }: { stats: Stat[]; label: string }) {
  return (
    <ul aria-label={label} data-stat-cards className="hidden grid-cols-4 gap-3 xl:grid">
      {stats.map((s) => (
        <li
          key={s.key}
          className={`rounded-card border-2 p-3 ${s.tone ? GROUP_CLASSES[s.tone] : "border-border bg-card"}`}
        >
          <b className="block text-[1.75rem] leading-[1.2] font-bold">{s.value}</b>
          <span className="text-sm leading-[1.4] font-semibold">{s.label}</span>
        </li>
      ))}
    </ul>
  );
}

// class ຮ່ວມຂອງຕາຕະລາງ (ຄອມ): ກອບ card + ຫົວຖັນຈາງ
export const TABLE_WRAP = "hidden overflow-x-auto rounded-card border-2 border-border bg-card xl:block";
export const TABLE_CLASS = "w-full border-collapse text-left text-base leading-[1.4]";
export const TH_CLASS = "border-b-2 border-border px-3 py-3 text-sm font-semibold text-muted-fg";
export const TD_CLASS = "border-b-2 border-muted px-3 py-3 align-middle";
