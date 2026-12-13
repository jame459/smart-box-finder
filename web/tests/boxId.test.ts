import { describe, expect, it } from "vitest";
import { isValidBoxId, normalizeBoxId } from "@/lib/boxId";

describe("isValidBoxId", () => {
  it.each(["BOX-01", "a:b.c_d-1", "x", "A".repeat(64)])("ຖືກ: %s", (v) => {
    expect(isValidBoxId(v)).toBe(true);
  });

  it.each([
    "",
    "A".repeat(65),
    "ກ່ອງ1",
    "BOX 01",
    "BOX/01",
    "SIM:BOX 1",
    " BOX-01", // ບໍ່ trim ໃນການກວດແບບເຄັ່ງ
    "BOX-01\n",
  ])("ຜິດ: %j", (v) => {
    expect(isValidBoxId(v)).toBe(false);
  });

  it("ບໍ່ແມ່ນ string → ຜິດ", () => {
    expect(isValidBoxId(null)).toBe(false);
    expect(isValidBoxId(123)).toBe(false);
    expect(isValidBoxId(undefined)).toBe(false);
  });
});

describe("normalizeBoxId (trim ໜ້າ-ທ້າຍ ກ່ອນກວດ)", () => {
  it("trim ແລ້ວຖືກ", () => {
    expect(normalizeBoxId("  BOX-01\r\n")).toEqual({ ok: true, code: "BOX-01" });
  });
  it("ວ່າງ / ມີແຕ່ຊ່ອງວ່າງ → empty", () => {
    expect(normalizeBoxId("")).toEqual({ ok: false, reason: "empty" });
    expect(normalizeBoxId("   ")).toEqual({ ok: false, reason: "empty" });
  });
  it("65 ຕົວ → too_long", () => {
    expect(normalizeBoxId("A".repeat(65))).toEqual({ ok: false, reason: "too_long" });
    expect(normalizeBoxId("A".repeat(64)).ok).toBe(true);
  });
  it("ຕົວອັກສອນຜິດ / ຊ່ອງວ່າງກາງ → bad_chars", () => {
    expect(normalizeBoxId("ກ່ອງ1")).toEqual({ ok: false, reason: "bad_chars" });
    expect(normalizeBoxId("BOX 01")).toEqual({ ok: false, reason: "bad_chars" });
    expect(normalizeBoxId("SIM:BOX 1")).toEqual({ ok: false, reason: "bad_chars" });
    expect(normalizeBoxId(42)).toEqual({ ok: false, reason: "bad_chars" });
  });
});
