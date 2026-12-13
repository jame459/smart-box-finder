// ສະຫຼຸບຊັ້ນວາງ ສຳລັບແຖບນັບ "ມີກ່ອງ / ຫວ່າງ / ມີບັນຫາ" (ຫົວຂໍ້ 4.1 ຂອງແຜນ) — ຟັງຊັນລ້ວນ
import type { SlotStatus, SlotView } from "@/lib/types";

// ບັນຫາ (ຮ້າຍແຮງສຸດກ່ອນ): ຜິດຊ່ອງ → ກ່ອງຫາຍ → ເຊັນເຊີອ່ານບໍ່ໄດ້ → ບໍ່ມີສັນຍານ
export const PROBLEM_STATUSES: readonly SlotStatus[] = [
  "wrong",
  "missing",
  "sensor_unknown",
  "offline",
];
// ມີກ່ອງ: ມີກ່ອງຢູ່ຊ່ອງ (ລວມກຳລັງຊອກ)
export const HAS_BOX_STATUSES: readonly SlotStatus[] = ["occupied", "ok", "finding"];
// ຫວ່າງ: ບໍ່ມີກ່ອງ (ລວມລໍວາງກ່ອງ)
export const EMPTY_STATUSES: readonly SlotStatus[] = ["empty", "storing"];

export type RackSummaryData = {
  hasBox: number;
  empty: number;
  problems: number;
  // ສະຖານະອື່ນທີ່ບໍ່ຢູ່ 3 ກຸ່ມ (starting, await_pickup, unavailable, simulation, unknown, not_installed)
  other: number;
  worst: SlotStatus | null; // ບັນຫາທີ່ຮ້າຍແຮງສຸດ (ໃຊ້ກຳນົດສີຕາ mascot)
};

export function summarizeSlots(slots: readonly Pick<SlotView, "status">[]): RackSummaryData {
  let hasBox = 0;
  let empty = 0;
  let problems = 0;
  let other = 0;
  for (const { status } of slots) {
    if (PROBLEM_STATUSES.includes(status)) problems++;
    else if (HAS_BOX_STATUSES.includes(status)) hasBox++;
    else if (EMPTY_STATUSES.includes(status)) empty++;
    else other++;
  }
  const worst =
    PROBLEM_STATUSES.find((p) => slots.some((s) => s.status === p)) ?? null;
  return { hasBox, empty, problems, other, worst };
}

// ຈຳນວນຊ່ອງທີ່ເປັນຂໍ້ມູນຈຳລອງຂອງເວັບ (source = mock)
export function countSimulated(slots: readonly Pick<SlotView, "source">[]): number {
  return slots.filter((s) => s.source === "mock").length;
}
