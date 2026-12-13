// ແປງ snapshot ຂອງ fw 0.7.1 → ສະຖານະຊ່ອງ (ຕາຕະລາງ 2.3 ຂອງແຜນ) — ຟັງຊັນລ້ວນ ບໍ່ throw
import {
  slotSnapshotSchema,
  type SlotSnapshot,
  type SlotStatus,
} from "@/lib/types";

// ບອດສົ່ງຢ່າງໜ້ອຍທຸກ 30 ວິ → ເກົ່າກວ່າ 90 ວິ ຖືວ່າ offline
export const STALE_AFTER_MS = 90_000;

export type ParseSnapshotResult =
  | { ok: true; snapshot: SlotSnapshot }
  | { ok: false; reason: "not_slot" | "invalid" };

// ກວດວ່າຂໍ້ມູນດິບເປັນ snapshot ຊ່ອງບໍ — event / diagnostic ຖືກປະຕິເສດ (not_slot)
export function parseSnapshot(raw: unknown): ParseSnapshotResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: "invalid" };
  }
  if ((raw as { kind?: unknown }).kind !== "slot") {
    return { ok: false, reason: "not_slot" };
  }
  const parsed = slotSnapshotSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  return { ok: true, snapshot: parsed.data };
}

export type DeriveOptions = {
  now?: number; // ms (ຄ່າເລີ່ມຕົ້ນ Date.now()) — ໃສ່ເພື່ອທົດສອບ
  updatedAt?: string | null; // ເວລາຮັບ snapshot (ISO 8601)
  deviceOnline?: boolean; // false = Sensorclouds ບອກວ່າບອດ offline
};

// ອາຍຸ snapshot ເກີນກຳນົດບໍ (ບໍ່ຮູ້ເວລາ → ບໍ່ຕັດສິນວ່າເກົ່າ)
export function isStale(
  updatedAt: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!updatedAt) return false;
  const t = Date.parse(updatedAt);
  if (Number.isNaN(t)) return false;
  return now - t > STALE_AFTER_MS;
}

// ກວດຈາກເທິງລົງລຸ່ມ ແຖວທຳອິດທີ່ກົງຊະນະ (ລຳດັບຕາມເລກ # ໃນຕາຕະລາງ 2.3)
export function deriveSlotStatus(
  snapshot: SlotSnapshot | null,
  options: DeriveOptions = {},
): SlotStatus {
  const { now = Date.now(), updatedAt = null, deviceOnline } = options;

  // 1 offline: ບໍ່ມີ snapshot, ບອດ offline ຫຼື snapshot ເກົ່າ
  if (snapshot === null || deviceOnline === false || isStale(updatedAt, now)) {
    return "offline";
  }
  const { state, inventory } = snapshot;

  if (state === "STARTING") return "starting"; // 2
  if (!snapshot.sensor_valid || snapshot.occupied === null) {
    return "sensor_unknown"; // 3
  }
  if (state === "WRONG") return "wrong"; // 4
  if (inventory === "missing") return "missing"; // 5
  if (state === "FIND") return "finding"; // 6
  if (state === "STORE") return "storing"; // 7
  if (
    state === "AWAIT_PICKUP_CONFIRMATION" ||
    inventory === "pickup_pending" ||
    snapshot.pickup_pending
  ) {
    return "await_pickup"; // 8
  }
  if (state === "OK") return "ok"; // 9
  if (inventory === "unavailable") return "unavailable"; // 10
  if (state === "IDLE" && inventory === "registered") return "occupied"; // 11
  if (state === "IDLE" && inventory === "empty") return "empty"; // 12
  // 13: ບອດຢູ່ໂໝດຈຳລອງ (ຕໍ່າກວ່າສະຖານະສຳຄັນທັງໝົດຂ້າງເທິງ ແຕ່ຊະນະ unknown)
  if (inventory === "simulation" || snapshot.simulation) return "simulation";
  return "unknown"; // 14: ຄ່າ/ການປະສົມທີ່ບໍ່ກົງແຖວໃດ
}

export type SnapshotFlags = {
  deviceSimulation: boolean; // ປ້າຍ "ບອດຢູ່ໂໝດຈຳລອງ" (ຄົນລະອັນກັບປ້າຍ "ຈຳລອງ" ຂອງເວັບ)
  droppedEvents: number; // > 0 ສະແດງໃນລາຍລະອຽດຊ່ອງ
};

export function snapshotFlags(snapshot: SlotSnapshot | null): SnapshotFlags {
  if (snapshot === null) return { deviceSimulation: false, droppedEvents: 0 };
  return {
    deviceSimulation: snapshot.simulation || snapshot.inventory === "simulation",
    droppedEvents: snapshot.dropped_events > 0 ? snapshot.dropped_events : 0,
  };
}
