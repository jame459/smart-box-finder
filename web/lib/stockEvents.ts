// ເຫດການ "ສະຕັອກ/ໃບສັ່ງປ່ຽນ" ຂ້າມ component (ບັດຮ່າງໃນແຊັດ → panel ຂວາຂອງຄອມ) — ບໍ່ມີຂໍ້ມູນໃໝ່ ພຽງບອກໃຫ້ໂຫຼດ API ເດີມຄືນ
export const STOCK_CHANGED_EVENT = "sbf:stock-changed";

export function notifyStockChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(STOCK_CHANGED_EVENT));
}

// ຄືນຟັງຊັນຖອດ listener
export function onStockChanged(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(STOCK_CHANGED_EVENT, cb);
  return () => window.removeEventListener(STOCK_CHANGED_EVENT, cb);
}
