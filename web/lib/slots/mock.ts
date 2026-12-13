import "server-only";
import { deriveSlotStatus } from "@/lib/slotStatus";
import { SLOT_COUNT, type SlotSource } from "@/lib/slots/types";
import type { SlotSnapshot, SlotView } from "@/lib/types";

// ຂໍ້ມູນຈຳລອງ ຄ່າຄົງທີ່ (ບໍ່ສຸ່ມ) ເພື່ອໃຫ້ກວດໄດ້ — ຮູບແບບຄືກັບ snapshot ຂອງ fw 0.7.1
// ຈັດໃຫ້ 6 ຊ່ອງມີສະຖານະຫຼາກຫຼາຍ: ຜິດຊ່ອງ, ກຳລັງຊອກ, ມີກ່ອງ ×2, ຫວ່າງ, ກ່ອງຫາຍ
function base(slot: number, over: Partial<SlotSnapshot>): SlotSnapshot {
  return {
    kind: "slot",
    slot,
    occupied: true,
    distance_cm: 5.7,
    sensor_valid: true,
    state: "IDLE",
    inventory: "registered",
    pickup_pending: false,
    available: false,
    simulation: false,
    firmware: "0.7.1-find-lifecycle",
    dropped_events: 0,
    ...over,
  };
}

const MOCK_SNAPSHOTS: Record<number, SlotSnapshot> = {
  1: base(1, { state: "WRONG", box_id: "BOX-01", distance_cm: 6.2 }),
  2: base(2, { state: "FIND", box_id: "BOX-02", operation_id: "find-02" }),
  3: base(3, { box_id: "BOX-03" }),
  4: base(4, { box_id: "BOX-04" }),
  5: base(5, {
    occupied: false,
    distance_cm: 35,
    inventory: "empty",
    available: true,
  }),
  6: base(6, {
    occupied: false,
    distance_cm: 35,
    inventory: "missing",
    box_id: "BOX-06",
  }),
};

// ສ້າງ SlotView ຈຳລອງຂອງຊ່ອງໜຶ່ງ — updatedAt = ເວລາທີ່ອ່ານ (ຈຳລອງບໍ່ເກົ່າ)
export function mockSlotView(slot: number, reason: string, now: Date): SlotView {
  const snapshot = MOCK_SNAPSHOTS[slot];
  const updatedAt = now.toISOString();
  return {
    slot,
    status: deriveSlotStatus(snapshot, { now: now.getTime(), updatedAt }),
    snapshot,
    raw: snapshot,
    box: null,
    source: "mock",
    reason,
    updatedAt,
  };
}

// ແຫຼ່ງ mock: ໃຫ້ຄົບທຸກຊ່ອງ ດ້ວຍເຫດຜົນດຽວກັນ
export class MockSlotSource implements SlotSource {
  constructor(
    private readonly reason: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async readSlots() {
    const now = this.now();
    const slots = Array.from({ length: SLOT_COUNT }, (_, i) =>
      mockSlotView(i + 1, this.reason, now),
    );
    return { slots, stale: false };
  }
}
