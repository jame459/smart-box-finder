import type { SlotView } from "@/lib/types";

// ສັນຍາຂອງແຫຼ່ງຂໍ້ມູນຊ່ອງ — adapter ທຸກອັນຕ້ອງເຮັດຕາມ (ຫົວຂໍ້ 5.4 ຂອງແຜນ)
// readSlots ສົ່ງ SlotView ສະເພາະຊ່ອງທີ່ແຫຼ່ງນັ້ນຮັບຜິດຊອບ (box ຍັງເປັນ null — ຈັບຄູ່ກ່ອງຢູ່ lib/slots/index.ts)
export interface SlotSource {
  readSlots(): Promise<{ slots: SlotView[]; stale: boolean }>;
}

// ຈຳນວນຊ່ອງທັງໝົດຂອງຊັ້ນວາງ
export const SLOT_COUNT = 6;
