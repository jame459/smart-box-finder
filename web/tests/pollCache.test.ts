import { describe, expect, it } from "vitest";
import { loadPollCache, savePollCache, type CacheStorage } from "@/lib/hooks/pollCache";

function fakeStorage(): CacheStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
  };
}

type Shape = { slots: number[] };
const isShape = (j: unknown): j is Shape =>
  typeof j === "object" && j !== null && Array.isArray((j as Shape).slots);

describe("pollCache", () => {
  it("ບັນທຶກແລ້ວອ່ານກັບມາໄດ້ ພ້ອມເວລາ", () => {
    const st = fakeStorage();
    savePollCache("k", { slots: [1, 2] }, 12345, st);
    expect(loadPollCache("k", isShape, st)).toEqual({ data: { slots: [1, 2] }, receivedAt: 12345 });
  });

  it("ບໍ່ມີ cache → null", () => {
    expect(loadPollCache("k", isShape, fakeStorage())).toBeNull();
  });

  it("cache ເສຍ / ຮູບຮ່າງບໍ່ກົງ / ເວລາບໍ່ແມ່ນຕົວເລກ → null (ບໍ່ throw)", () => {
    const st = fakeStorage();
    st.map.set("a", "{ບໍ່ແມ່ນ json");
    st.map.set("b", JSON.stringify({ data: { nope: 1 }, receivedAt: 1 }));
    st.map.set("c", JSON.stringify({ data: { slots: [] }, receivedAt: "x" }));
    st.map.set("d", "null");
    for (const k of ["a", "b", "c", "d"]) expect(loadPollCache(k, isShape, st)).toBeNull();
  });

  it("storage ໃຊ້ບໍ່ໄດ້ (null) ຫຼື setItem ໂຍນ error (ເຕັມ) → ບໍ່ພັງ", () => {
    expect(() => savePollCache("k", { slots: [] }, 1, null)).not.toThrow();
    expect(loadPollCache("k", isShape, null)).toBeNull();
    const full: CacheStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => savePollCache("k", { slots: [] }, 1, full)).not.toThrow();
  });
});
