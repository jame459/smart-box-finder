import type { SlotsResponse } from "@/lib/types";

// key ຂອງ cache ຊັ້ນວາງໃນ localStorage (v1 = ຮູບແບບ SlotsResponse ປັດຈຸບັນ) — ໜ້າຊັ້ນວາງ ແລະ ໜ້າທັກທາຍໃຊ້ຮ່ວມກັນ
export const SLOTS_CACHE_KEY = "sbf-slots-cache-v1";

// ກວດຮູບຮ່າງ response ຂອງ /api/slots ແບບຫຍໍ້ (ໃຊ້ກັບທັງ response ແລະ cache ໃນ localStorage)
// slots ຕ້ອງບໍ່ວ່າງ: ຂໍ້ມູນຈິງມີ 6 ຊ່ອງສະເໝີ — ລາຍການວ່າງ = ຂໍ້ມູນເສຍ ບໍ່ຄວນສະແດງ "ທຸກຊ່ອງປົກກະຕິ"
export function isSlotsResponse(json: unknown): json is SlotsResponse {
  if (typeof json !== "object" || json === null) return false;
  const j = json as { slots?: unknown; fetchedAt?: unknown };
  return Array.isArray(j.slots) && j.slots.length > 0 && typeof j.fetchedAt === "string";
}
