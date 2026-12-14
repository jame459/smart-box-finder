import { describe, expect, it } from "vitest";
import { FEATURES, featureForPath } from "@/lib/features";
import { normalizeQtyText, parseQtyInput } from "@/lib/stock/qtyInput";

describe("ກະເບື້ອງຟີເຈີໃນເມນູ ☰", () => {
  it("ມີ 8 ຟີເຈີ ຕາມແຜນ (ຖາມ AI, ຊັ້ນວາງ, ສະແກນ, ລົງທະບຽນ, ກ່ອງ, ຮັບ/ເບີກ, ແຈ້ງເຕືອນ, ໃບສັ່ງຊື້) href ບໍ່ຊ້ຳ", () => {
    expect(FEATURES.map((f) => f.href)).toEqual([
      "/",
      "/shelf",
      "/scan",
      "/register",
      "/boxes",
      "/stock",
      "/alerts",
      "/orders",
    ]);
    expect(new Set(FEATURES.map((f) => f.label)).size).toBe(8);
  });

  it("aria-current: ໜ້າລູກນັບດ້ວຍ; `/` ກົງສະເພາະ `/` (ບໍ່ກວາດທຸກໜ້າ)", () => {
    expect(featureForPath("/")).toBe("chat");
    expect(featureForPath("/shelf")).toBe("shelf");
    expect(featureForPath("/boxes/BOX-01")).toBe("boxes");
    expect(featureForPath("/stock/new")).toBe("stock");
    expect(featureForPath("/stock/BOX-01")).toBe("stock");
    expect(featureForPath("/orders/abc/receive")).toBe("orders");
    expect(featureForPath("/alerts")).toBe("alerts");
    expect(featureForPath("/nope")).toBeNull();
    expect(featureForPath(null)).toBeNull();
  });
});

describe("parseQtyInput (ຟອມໃບສັ່ງ/ຮັບຂອງ)", () => {
  const order = { min: 1 as const, max: 9999 };
  const receive = { min: 0 as const, max: 9999 };
  it("ເລກລາວ ແລະ ຈຸດ/ຈຸນລະພາກ", () => {
    expect(normalizeQtyText(" ໑໒ , ໕ ")).toBe("12.5");
    expect(parseQtyInput("໒໐", order)).toEqual({ value: 20 });
    expect(parseQtyInput("2,5", order)).toEqual({ value: 2.5 });
  });
  it("ສັ່ງ: 0, ຕິດລົບ, ຕົວອັກສອນ, ວ່າງ, > 9999 ຜິດ; 9999 ຜ່ານ", () => {
    expect(parseQtyInput("", order)).toEqual({ error: "empty" });
    expect(parseQtyInput("0", order)).toEqual({ error: "invalid" });
    expect(parseQtyInput("-5", order)).toEqual({ error: "invalid" });
    expect(parseQtyInput("abc", order)).toEqual({ error: "invalid" });
    expect(parseQtyInput("10000", order)).toEqual({ error: "invalid" });
    expect(parseQtyInput("9999", order)).toEqual({ value: 9999 });
  });
  it("ຮັບຂອງ: 0 ໃຊ້ໄດ້ (ຍັງບໍ່ໄດ້ຮັບ)", () => {
    expect(parseQtyInput("0", receive)).toEqual({ value: 0 });
    expect(parseQtyInput("10000", receive)).toEqual({ error: "invalid" });
  });
});
