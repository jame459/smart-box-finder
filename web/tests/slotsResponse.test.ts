import { describe, expect, it } from "vitest";
import { isSlotsResponse } from "@/lib/slotsResponse";

describe("isSlotsResponse", () => {
  it("ຮູບຮ່າງຖືກ + ມີຊ່ອງ → true", () => {
    expect(isSlotsResponse({ slots: [{ slot: 1 }], fetchedAt: "2026-12-13T00:00:00Z" })).toBe(true);
  });
  it("slots ວ່າງ → false (ບໍ່ໃຫ້ສະແດງ 0 ຊ່ອງວ່າປົກກະຕິ)", () => {
    expect(isSlotsResponse({ slots: [], fetchedAt: "2026-12-13T00:00:00Z" })).toBe(false);
  });
  it("ຂາດ field / ຊະນິດຜິດ / null → false", () => {
    expect(isSlotsResponse({ slots: [{}] })).toBe(false);
    expect(isSlotsResponse({ slots: "x", fetchedAt: "t" })).toBe(false);
    expect(isSlotsResponse({ slots: [{}], fetchedAt: 5 })).toBe(false);
    expect(isSlotsResponse(null)).toBe(false);
    expect(isSlotsResponse("x")).toBe(false);
  });
});
