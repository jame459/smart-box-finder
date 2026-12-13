// ປະເພດຂໍ້ມູນກາງ (ຫົວຂໍ້ 5.3 ຂອງແຜນ)
import { z } from "zod";

// ສະຖານະຊ່ອງ 15 ແບບ (ຕາມຕາຕະລາງ 2.3 ຂອງແຜນ)
export const SLOT_STATUSES = [
  "offline",
  "starting",
  "sensor_unknown",
  "wrong",
  "missing",
  "finding",
  "storing",
  "await_pickup",
  "ok",
  "unavailable",
  "occupied",
  "empty",
  "simulation",
  "unknown",
  "not_installed",
] as const;

export type SlotStatus = (typeof SLOT_STATUSES)[number];

// ຄ່າ state / inventory ທີ່ຮູ້ຈັກຂອງ fw 0.7.1 (MQTT_CONTRACT.md)
export const KNOWN_STATES = [
  "STARTING",
  "IDLE",
  "STORE",
  "FIND",
  "AWAIT_PICKUP_CONFIRMATION",
  "OK",
  "WRONG",
] as const;
export const KNOWN_INVENTORY = [
  "empty",
  "registered",
  "missing",
  "pickup_pending",
  "unavailable",
  "simulation",
] as const;

// snapshot ຂອງຊ່ອງ ຈາກ fw 0.7.1
// - state / inventory ເປັນ string ທົ່ວໄປ: ຄ່າແປກທີ່ບໍ່ຮູ້ຈັກຈະບໍ່ເຮັດໃຫ້ parse ລົ້ມ (ກາຍເປັນສະຖານະ "unknown")
// - object ແບບ loose: field ໃໝ່ທີ່ບໍ່ຮູ້ຈັກຍັງຢູ່ຄົບ
export const slotSnapshotSchema = z.looseObject({
  kind: z.literal("slot"),
  slot: z.number().int().default(1),
  occupied: z.boolean().nullable(),
  distance_cm: z.number().nullable().default(null),
  sensor_valid: z.boolean(),
  state: z.string(),
  inventory: z.string(),
  box_id: z.string().optional(),
  operation_id: z.string().optional(),
  pickup_pending: z.boolean().default(false),
  available: z.boolean().default(false),
  simulation: z.boolean().default(false),
  firmware: z.string().default(""),
  dropped_events: z.number().default(0),
});

export type SlotSnapshot = z.infer<typeof slotSnapshotSchema>;

// ກ່ອງທີ່ລົງທະບຽນ
export type Box = {
  code: string; // = box_id, ^[A-Za-z0-9_.:-]{1,64}$
  name: string; // 1–100 ຕົວອັກສອນ (trim) ພາສາລາວໄດ້
  createdAt: string; // ISO 8601
};

// ຊ່ອງໜຶ່ງ ທີ່ໜ້າເວັບໃຊ້ສະແດງ
export type SlotView = {
  slot: number;
  status: SlotStatus;
  snapshot: SlotSnapshot | null;
  raw: unknown;
  box: Box | null; // ຈັບຄູ່ snapshot.box_id ກັບ BoxRepository
  source: "sensorclouds" | "mock" | "not_installed";
  reason?: string; // ເຫດຜົນ (ລາວ)
  updatedAt: string | null; // ISO 8601
};

// ຜົນຂອງ GET /api/slots
export type SlotsResponse = {
  slots: SlotView[]; // 6 ຊ່ອງສະເໝີ (ຊ່ອງ 1–6)
  fetchedAt: string; // ISO 8601 — ເວລາ server ອ່ານແຫຼ່ງຂໍ້ມູນ (cache 5 ວິ)
  // true = ຄາດວ່າຊ່ອງ 1 ຕ້ອງເປັນຂໍ້ມູນຈິງ (SLOT_SOURCE=auto + ຕັ້ງຄ່າຄົບ) ແຕ່ອ່ານບໍ່ໄດ້ ຈຶ່ງຕົກໄປໃຊ້ mock
  stale: boolean;
};
