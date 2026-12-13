import { describe, expect, it } from "vitest";
import { formatAge } from "@/lib/format";
import { pollDelay } from "@/lib/hooks/poller";
import { countSimulated, summarizeSlots } from "@/lib/slotSummary";
import { SLOT_STATUSES, type SlotStatus } from "@/lib/types";

const s = (...statuses: SlotStatus[]) => statuses.map((status) => ({ status }));

describe("summarizeSlots", () => {
  it("ນັບ ມີກ່ອງ / ຫວ່າງ / ມີບັນຫາ ຕາມ fixture mock (wrong, finding, occupied×2, empty, missing)", () => {
    const r = summarizeSlots(s("wrong", "finding", "occupied", "occupied", "empty", "missing"));
    expect(r).toEqual({ hasBox: 3, empty: 1, problems: 2, other: 0, worst: "wrong" });
  });
  it("ບັນຫາ = 0 → worst = null", () => {
    const r = summarizeSlots(s("occupied", "ok", "empty", "storing", "occupied", "finding"));
    expect(r.problems).toBe(0);
    expect(r.worst).toBeNull();
    expect(r.hasBox).toBe(4);
    expect(r.empty).toBe(2);
  });
  it("ບັນຫາຮ້າຍແຮງສຸດ: wrong > missing > sensor_unknown > offline", () => {
    expect(summarizeSlots(s("offline", "sensor_unknown", "missing")).worst).toBe("missing");
    expect(summarizeSlots(s("offline", "sensor_unknown")).worst).toBe("sensor_unknown");
    expect(summarizeSlots(s("occupied", "offline")).worst).toBe("offline");
    expect(summarizeSlots(s("missing", "wrong")).worst).toBe("wrong");
  });
  it("ສະຖານະອື່ນນັບເປັນ other; ທຸກສະຖານະຖືກນັບຄົບ (ຜົນລວມ = ຈຳນວນຊ່ອງ)", () => {
    const all = summarizeSlots(s(...SLOT_STATUSES));
    expect(all.hasBox + all.empty + all.problems + all.other).toBe(SLOT_STATUSES.length);
    expect(summarizeSlots(s("simulation", "starting", "await_pickup", "unknown")).other).toBe(4);
  });
});

describe("countSimulated", () => {
  it("ນັບສະເພາະ source=mock", () => {
    expect(
      countSimulated([{ source: "mock" }, { source: "sensorclouds" }, { source: "mock" }, { source: "not_installed" }]),
    ).toBe(2);
  });
});

describe("formatAge", () => {
  it("ວິ / ນາທີ / ຊົ່ວໂມງ", () => {
    expect(formatAge(0)).toBe("0 ວິ");
    expect(formatAge(-5000)).toBe("0 ວິ");
    expect(formatAge(5_900)).toBe("5 ວິ");
    expect(formatAge(60_000)).toBe("1 ນາທີ");
    expect(formatAge(3_600_000)).toBe("1 ຊົ່ວໂມງ");
  });
});

describe("pollDelay (ຫ່າງອອກເມື່ອຜິດພາດ)", () => {
  it("10 → 20 → 40 → 60 ວິ ແລ້ວຄົງທີ່", () => {
    expect([0, 1, 2, 3, 4, 10].map(pollDelay)).toEqual([10_000, 20_000, 40_000, 60_000, 60_000, 60_000]);
  });
});
