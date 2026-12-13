// ຫາຊ່ອງທີ່ມີກ່ອງ box_id ນີ້ຢູ່ (ຟັງຊັນລ້ວນ ໃຊ້ໄດ້ທັງ server ແລະ test)
import { sameBoxId } from "@/lib/boxId";
import type { SlotStatus, SlotView } from "@/lib/types";

export type BoxSlotInfo = {
  slot: number; // ເລກຊ່ອງ
  status: SlotStatus;
  source: SlotView["source"]; // mock = ຈຳລອງ
};

// ຜົນຊອກຊ່ອງຂອງກ່ອງ: ແຍກ "ອ່ານຊັ້ນວາງບໍ່ໄດ້" ອອກຈາກ "ອ່ານໄດ້ ແຕ່ກ່ອງບໍ່ຢູ່ຊັ້ນ" (info = null)
export type BoxSlotLookup =
  | { readable: true; info: BoxSlotInfo | null }
  | { readable: false };

// ຈັບຄູ່ snapshot.box_id ກັບລະຫັດກ່ອງ ແບບບໍ່ສົນຕົວພິມໃຫຍ່-ນ້ອຍ (ຜູ້ໃຊ້ຕົກລົງ 13 ທ.ວ.)
// ຕົງຕົວພິມມາກ່ອນ; ຫຼາຍຊ່ອງກົງກັນ → ເລືອກເລກຊ່ອງນ້ອຍສຸດ; ບໍ່ພົບ → null
export function findSlotForBox(
  slots: readonly SlotView[],
  code: string,
): BoxSlotInfo | null {
  const sorted = [...slots].sort((a, b) => a.slot - b.slot);
  const hit =
    sorted.find((s) => s.snapshot?.box_id === code) ??
    sorted.find((s) => {
      const id = s.snapshot?.box_id;
      return typeof id === "string" && sameBoxId(id, code);
    });
  return hit ? { slot: hit.slot, status: hit.status, source: hit.source } : null;
}
