import { describe, expect, it, vi } from "vitest";
import { FEATURES } from "@/lib/features";
import { FEATURE_ICONS } from "@/components/featureIcons";
import { glanceCounts, nearOutItems } from "@/lib/glance";
import { notifyStockChanged, onStockChanged, STOCK_CHANGED_EVENT } from "@/lib/stockEvents";
import type { ForecastItem, StockAlert } from "@/lib/stock/types";

const item = (code: string, p: Partial<ForecastItem> = {}): ForecastItem => ({
  code,
  name: code,
  unit: "ອັນ",
  quantity: 10,
  avgDaily: 1,
  daysLeft: 10,
  rop: 5,
  runOutDate: null,
  suggestQty: 0,
  status: "ok",
  confidence: "high",
  historyDays: 30,
  outDays: 20,
  leadTimeDays: 3,
  ...p,
});
const alert = (kind: StockAlert["kind"]): StockAlert => ({
  code: "X",
  name: "X",
  kind,
  quantity: 0,
  unit: "ອັນ",
  daysLeft: null,
  confidence: "high",
  suggestQty: null,
});

describe("R1: glanceCounts (ແຖບສະຫຼຸບແທັບເລັດ)", () => {
  it("ນັບ ໝົດ / ຄວນສັ່ງ (low) / ຊ່ອງຫວ່າງ; ordered_overdue ບໍ່ນັບເປັນຄວນສັ່ງ", () => {
    const c = glanceCounts(
      [alert("out"), alert("low"), alert("low"), alert("ordered_overdue")],
      [{ status: "empty" }, { status: "storing" }, { status: "ok" }, { status: "wrong" }],
    );
    expect(c).toEqual({ out: 1, reorder: 2, freeSlots: 2 });
  });
  it("ຍັງບໍ່ໂຫຼດ → ໝົດ/ຄວນສັ່ງ = 0 ແລະ ຊ່ອງຫວ່າງ = null (ບໍ່ເດົາ)", () => {
    expect(glanceCounts(null, null)).toEqual({ out: 0, reorder: 0, freeSlots: null });
  });
});

describe("R1: nearOutItems (panel ຂວາ)", () => {
  it("ໝົດ → ໃກ້ໝົດ → ສັ່ງແລ້ວ → ພໍໃຊ້ (daysLeft ນ້ອຍກ່ອນ); ບໍ່ເອົາ ok ທີ່ບໍ່ຮູ້ວັນໝົດ; ຈຳກັດຈຳນວນ", () => {
    const items = [
      item("OK-LONG", { daysLeft: 30 }),
      item("OK-SHORT", { daysLeft: 12 }),
      item("OK-UNKNOWN", { daysLeft: null }),
      item("LOW", { status: "low", daysLeft: 3 }),
      item("OUT", { status: "out", daysLeft: 0 }),
      item("ORD", { status: "ordered", daysLeft: 2 }),
    ];
    expect(nearOutItems(items, 10).map((i) => i.code)).toEqual(["OUT", "LOW", "ORD", "OK-SHORT", "OK-LONG"]);
    expect(nearOutItems(items, 2).map((i) => i.code)).toEqual(["OUT", "LOW"]);
  });
  it("ບໍ່ແກ້ array ເຂົ້າ", () => {
    const items = [item("B", { daysLeft: 5 }), item("A", { daysLeft: 1 })];
    nearOutItems(items, 5);
    expect(items.map((i) => i.code)).toEqual(["B", "A"]);
  });
});

describe("R1: ເຫດການສະຕັອກປ່ຽນ (ບັດຮ່າງ → panel)", () => {
  it("notifyStockChanged ເອີ້ນ listener; ຖອດແລ້ວບໍ່ເອີ້ນ; ບໍ່ມີ window ບໍ່ crash", () => {
    const target = new EventTarget();
    vi.stubGlobal("window", target);
    const cb = vi.fn();
    const off = onStockChanged(cb);
    notifyStockChanged();
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    notifyStockChanged();
    expect(cb).toHaveBeenCalledTimes(1);
    expect(STOCK_CHANGED_EVENT).toBe("sbf:stock-changed");
    vi.unstubAllGlobals();
    expect(() => notifyStockChanged()).not.toThrow();
    expect(() => onStockChanged(cb)()).not.toThrow();
  });
});

describe("R1: sidebar ໃຊ້ລາຍການຟີເຈີແຫຼ່ງດຽວ (lib/features.ts)", () => {
  it("ທຸກຟີເຈີມີ icon; ບໍ່ມີ id ຊ້ຳ; ມີ 8 ລາຍການ", () => {
    expect(FEATURES).toHaveLength(8);
    expect(new Set(FEATURES.map((f) => f.id)).size).toBe(8);
    for (const f of FEATURES) expect(FEATURE_ICONS[f.id]).toBeTruthy();
  });
});
