// ປະເພດຂໍ້ມູນສະຕັອກ (ຫົວຂໍ້ 5.2 / 5.4 / 5.6 ຂອງ CHATBOT_PLAN) — ປະເພດລ້ວນ ໃຊ້ໄດ້ທັງ client ແລະ server
// ໂໝດຂໍ້ມູນ: real = ຂໍ້ມູນຈິງ, demo = ຂໍ້ມູນຈຳລອງ (ແຍກໄຟລ໌ — 5.5)
export type StockDataMode = "real" | "demo";

export type MovementKind = "in" | "out" | "adjust";
export type MovementVia = "form" | "chat" | "order_receive";

// ບັນທຶກແລ້ວແກ້/ລຶບບໍ່ໄດ້ (ຜິດ → ບັນທຶກ "adjust" ເພີ່ມ)
export type StockMovement = {
  id: string;
  code: string; // ລະຫັດກ່ອງຕາມທີ່ລົງທະບຽນ (canonical)
  kind: MovementKind;
  qty: number; // in/out > 0; adjust ≥ 0
  unit: string;
  at: string; // ISO 8601 (ເວລາ server)
  note?: string; // ≤ 200
  recordedBy?: string; // ຊື່ຜູ້ບັນທຶກທີ່ພິມເອງ (ຍັງບໍ່ມີ login)
  via: MovementVia;
  orderId?: string;
};

export type NewMovement = {
  code: string;
  kind: MovementKind;
  qty: number;
  unit?: string; // ບໍ່ໃສ່ → ໃຊ້ໜ່ວຍຕາມຄ່າຕັ້ງຂອງລາຍການ
  note?: string;
  recordedBy?: string;
  via: MovementVia;
  orderId?: string;
};

export type StockSettings = {
  code: string;
  unit: string;
  leadTimeDays: number;
  safetyDays: number;
  reviewDays: number;
  packSize: number;
};

export type AddMovementResult =
  | { ok: true; movement: StockMovement; balance: number }
  // insufficient: ເບີກເກີນຄົງເຫຼືອ (available = ຄົງເຫຼືອປັດຈຸບັນ)
  | { ok: false; reason: "insufficient"; available: number; unit: string }
  | { ok: false; reason: "unknown_box" }
  // duplicate_key: Idempotency-Key ເຄີຍໃຊ້ແລ້ວ — ບໍ່ສ້າງຊ້ຳ ສົ່ງລາຍການເດີມກັບ
  | { ok: false; reason: "duplicate_key"; existing: StockMovement };

export interface StockRepository {
  // ເກົ່າສຸດກ່ອນ (ລຳດັບບັນທຶກ); code ບໍ່ສົນຕົວພິມໃຫຍ່-ນ້ອຍ
  listMovements(code?: string): Promise<StockMovement[]>;
  addMovement(input: NewMovement, idempotencyKey: string): Promise<AddMovementResult>;
  // ບໍ່ເຄີຍຕັ້ງ → ຄ່າເລີ່ມຕົ້ນຈາກ env (ໜ່ວຍ "ອັນ", lead/safety)
  getSettings(code: string): Promise<StockSettings>;
  // ຄ່າຕັ້ງຂອງຫຼາຍລະຫັດພ້ອມກັນ (ຄືນຄ່າເລີ່ມຕົ້ນໃຫ້ອັນທີ່ບໍ່ເຄີຍຕັ້ງ)
  listSettings(codes: string[]): Promise<StockSettings[]>;
  saveSettings(s: StockSettings): Promise<StockSettings>;
}

// ລາຍການໜຶ່ງໃນໜ້າລາຍການສະຕັອກ (ຄົງເຫຼືອຄິດຈາກປະຫວັດສະເໝີ)
export type StockItem = {
  code: string;
  name: string;
  unit: string;
  quantity: number;
  lastMovementAt: string | null;
  movementCount: number;
  settings: StockSettings;
};

// ===== ປະເພດທີ່ວຽກຖັດໄປໃຊ້ (ກຳນົດໄວ້ຕາມແຜນ ເພື່ອໃຫ້ ChatCard ຄົບ) =====

// ຜົນທຳນາຍ (5.4) — ຄິດໃນ lib/forecast.ts (C10)
export type ForecastItem = {
  code: string;
  name: string;
  unit: string;
  quantity: number;
  avgDaily: number | null;
  daysLeft: number | null;
  rop: number | null;
  runOutDate: string | null;
  suggestQty: number | null;
  status: "ok" | "low" | "out" | "ordered";
  confidence: "none" | "low" | "medium" | "high";
  historyDays: number;
  outDays: number;
  leadTimeDays: number;
};

// ຮ່າງການບັນທຶກຮັບ/ເບີກ ຈາກແຊັດ (ຍັງບໍ່ບັນທຶກ — ຄົນກົດຢືນຢັນ)
export type MovementDraft = {
  code: string;
  name: string;
  kind: "in" | "out";
  qty: number;
  unit: string;
  note?: string;
  currentQuantity: number;
  // ເບີກເກີນຄົງເຫຼືອ → ມີຄຳເຕືອນ
  warning?: "insufficient";
};

export type StockAlert = {
  code: string;
  name: string;
  kind: "out" | "low" | "ordered_overdue";
  quantity: number;
  unit: string;
  daysLeft: number | null;
  confidence: ForecastItem["confidence"];
  suggestQty: number | null;
  orderId?: string;
};

// ===== ໃບສັ່ງຊື້ພາຍໃນ (5.6) =====
export type OrderStatus = "ordered" | "received" | "cancelled";
// receivedQty = ຈຳນວນທີ່ຮັບຈິງ (ມີສະເພາະໃບ received — ໃບເກົ່າທີ່ບໍ່ມີ = ບໍ່ຮູ້ ໃຊ້ຈຳນວນທີ່ສັ່ງ)
export type OrderItem = { code: string; name: string; qty: number; unit: string; receivedQty?: number };
export type OrderDraft = { items: OrderItem[]; note?: string };
export type Order = OrderDraft & {
  id: string;
  status: OrderStatus;
  createdAt: string;
  receivedAt?: string;
  recordedBy?: string;
};

export type CreateOrderResult = { order: Order; created: boolean };
export type SetOrderStatusResult =
  | { ok: true; order: Order }
  | { ok: false; reason: "not_found" | "bad_transition" };

export interface OrderRepository {
  // ໃໝ່ສຸດກ່ອນ
  list(status?: OrderStatus): Promise<Order[]>;
  // Idempotency-Key ຊ້ຳ → created:false ແລະ ສົ່ງໃບເດີມກັບ (ບໍ່ສ້າງຊ້ຳ)
  create(draft: OrderDraft, idempotencyKey: string, recordedBy?: string): Promise<CreateOrderResult>;
  // ປ່ຽນໄດ້ສະເພາະ ordered → received | cancelled
  // received: ໃສ່ receivedQty (code ຕົວນ້ອຍ → ຈຳນວນທີ່ຮັບຈິງ) ເພື່ອເກັບຄຽງກັບຈຳນວນທີ່ສັ່ງ; ລາຍການທີ່ບໍ່ມີໃນ map = 0
  setStatus(
    id: string,
    status: Exclude<OrderStatus, "ordered">,
    opts?: { receivedQty?: Record<string, number> },
  ): Promise<SetOrderStatusResult>;
}

