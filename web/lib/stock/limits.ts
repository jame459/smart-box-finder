// ຂີດຈຳກັດຂອງຂໍ້ມູນສະຕັອກ — ໃຊ້ຮ່ວມ server (ກວດ) ແລະ client (ບອກຜິດທັນທີ)
export const NOTE_MAX_LENGTH = 200;
export const RECORDER_MAX_LENGTH = 50;
export const UNIT_MAX_LENGTH = 20;
export const QTY_MAX = 1_000_000_000;
export const DAYS_MAX = 365;
export const PACK_SIZE_MAX = 100_000;
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_.:-]{8,128}$/;
export const DEFAULT_REVIEW_DAYS = 7;
export const DEFAULT_PACK_SIZE = 1;
// ໃບສັ່ງຊື້ພາຍໃນ (C12): ຈຳນວນສູງສຸດຕໍ່ລາຍການ ແລະ ຈຳນວນລາຍການຕໍ່ໃບ (ຕາມແຜນ: qty > 9999 → 400; draft_reorder ≤ 10 ລາຍການ)
export const ORDER_QTY_MAX = 9999;
export const ORDER_ITEMS_MAX = 10;
