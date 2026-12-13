import "server-only";
import { readSlotConfig, type SlotConfig } from "@/lib/env";
import { MockSlotSource, mockSlotView } from "@/lib/slots/mock";
import { SensorcloudsError, SensorcloudsSlotSource } from "@/lib/slots/sensorclouds";
import { SLOT_COUNT } from "@/lib/slots/types";
import { findByBoxId } from "@/lib/boxId";
import { findSlotForBox, type BoxSlotLookup } from "@/lib/slotLookup";
import { getBoxRepository } from "@/lib/storage";
import { TEXT } from "@/lib/text";
import type { Box, SlotsResponse, SlotView } from "@/lib/types";

// cache ຜົນອ່ານ 5 ວິ (ຫຼາຍ request ພ້ອມກັນໃຊ້ຜົນດຽວກັນ — ບໍ່ຍິງ Sensorclouds ຖີ່ເກີນ)
export const SLOTS_CACHE_MS = 5_000;
let cache: { key: string; at: number; promise: Promise<SlotsResponse> } | null = null;

// ໃຊ້ໃນ test ເທົ່ານັ້ນ
export function resetSlotsCache(): void {
  cache = null;
}

function failureReason(e: unknown): string {
  const kind = e instanceof SensorcloudsError ? e.kind : "unreachable";
  const why =
    kind === "no_slot_record"
      ? TEXT.slots.noSlotRecord
      : kind === "bad_response"
        ? TEXT.slots.badResponse
        : TEXT.slots.unreachable;
  return `${why} — ${TEXT.slots.useMock}`;
}

// ສ້າງ 6 ຊ່ອງສະເໝີ: ຊ່ອງ 1 = sensorclouds (SLOT_SOURCE=auto + ຕັ້ງຄ່າຄົບ + ອ່ານໄດ້) ບໍ່ດັ່ງນັ້ນ mock; ຊ່ອງ 2–6 = mock ສະເໝີ
async function buildSlots(config: SlotConfig): Promise<SlotsResponse> {
  const now = new Date();
  let stale = false;
  let slot1: SlotView;

  if (config.kind === "mock") {
    slot1 = mockSlotView(1, TEXT.slots.mockMode, now);
  } else if (!config.sensorclouds) {
    slot1 = mockSlotView(1, TEXT.slots.notConfigured, now);
  } else {
    try {
      const result = await new SensorcloudsSlotSource(config.sensorclouds).readSlots();
      slot1 = result.slots[0];
    } catch (e) {
      // ບໍ່ throw ອອກໄປ — ໜ້າເວັບຕ້ອງບໍ່ພັງ (ກົດຂໍ້ 7)
      stale = true;
      slot1 = mockSlotView(1, failureReason(e), now);
    }
  }

  const others = new MockSlotSource(TEXT.slots.noHardware, () => now);
  const rest = (await others.readSlots()).slots.filter((s) => s.slot > 1);
  const slots = [slot1, ...rest].slice(0, SLOT_COUNT);
  return { slots, fetchedAt: now.toISOString(), stale };
}

function cachedBuild(config: SlotConfig): Promise<SlotsResponse> {
  const key = JSON.stringify(config);
  const now = Date.now();
  if (cache && cache.key === key && now - cache.at < SLOTS_CACHE_MS) {
    return cache.promise;
  }
  const promise = buildSlots(config);
  cache = { key, at: now, promise };
  return promise;
}

// ຈັບຄູ່ box_id ຂອງ snapshot ກັບກ່ອງທີ່ລົງທະບຽນ (ອ່ານບໍ່ໄດ້ → ບໍ່ຈັບຄູ່ ແຕ່ບໍ່ພັງ)
async function readBoxes(): Promise<Box[]> {
  try {
    return await getBoxRepository().list();
  } catch (e) {
    console.error("slots: ອ່ານລາຍການກ່ອງບໍ່ໄດ້", e);
    return [];
  }
}

// ຈຸດດຽວທີ່ API ໃຊ້ອ່ານຊ່ອງທັງ 6 — ບໍ່ throw ຍົກເວັ້ນ env ຜິດຮູບແບບ
export async function getSlots(): Promise<SlotsResponse> {
  const base = await cachedBuild(readSlotConfig());
  const boxes = await readBoxes();
  const slots = base.slots.map((s) => {
    const code = s.snapshot?.box_id;
    // ຈັບຄູ່ແບບບໍ່ສົນຕົວພິມໃຫຍ່-ນ້ອຍ
    return { ...s, box: code ? (findByBoxId(boxes, code) ?? null) : null };
  });
  return { ...base, slots };
}

// ຊ່ອງທີ່ກ່ອງຢູ່ (ໃຊ້ໃນ /api/boxes/[code] ແລະ ໜ້າ /boxes/[code])
// ອ່ານຊ່ອງບໍ່ໄດ້ ບໍ່ຄວນເຮັດໃຫ້ຂໍ້ມູນກ່ອງພັງ → { readable: false } (ແຍກຈາກ "ກ່ອງບໍ່ຢູ່ຊັ້ນ" = { readable: true, info: null })
export async function lookupSlotForBox(code: string): Promise<BoxSlotLookup> {
  try {
    const { slots } = await getSlots();
    return { readable: true, info: findSlotForBox(slots, code) };
  } catch (e) {
    console.error("lookupSlotForBox: ອ່ານຊ່ອງບໍ່ໄດ້", e);
    return { readable: false };
  }
}
