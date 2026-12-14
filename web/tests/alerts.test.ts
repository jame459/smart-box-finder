import { describe, expect, it } from "vitest";
import { buildAlerts } from "@/lib/alerts";
import type { ForecastItem, Order } from "@/lib/stock/types";

// ວັນທີອ້າງອີງຄົງທີ່ (ເວລາວຽງຈັນ UTC+7): 2026-12-14 12:00
const NOW = new Date("2026-12-14T05:00:00Z");

function item(over: Partial<ForecastItem> & { code: string }): ForecastItem {
  return {
    name: `ສິນຄ້າ ${over.code}`,
    unit: "ອັນ",
    quantity: 100,
    avgDaily: 10,
    daysLeft: 10,
    rop: 50,
    runOutDate: "2026-12-24",
    suggestQty: 0,
    status: "ok",
    confidence: "high",
    historyDays: 30,
    outDays: 20,
    leadTimeDays: 3,
    ...over,
  };
}

function order(code: string, createdAt: string, status: Order["status"] = "ordered"): Order {
  return {
    id: `ord-${code}-${createdAt}`,
    status,
    createdAt,
    items: [{ code, name: "x", qty: 10, unit: "ອັນ" }],
  };
}

describe("buildAlerts (ແຈ້ງເຕືອນໃນແອັບ)", () => {
  it("ໝົດ (out) ມາກ່ອນ ໃກ້ໝົດ (low) ແລະ ລາຍການ ok ບໍ່ເຕືອນ", () => {
    const alerts = buildAlerts(
      [
        item({ code: "A-LOW", status: "low", quantity: 10, daysLeft: 1 }),
        item({ code: "B-OK" }),
        item({ code: "C-OUT", status: "out", quantity: 0, daysLeft: 0 }),
      ],
      [],
      NOW,
    );
    expect(alerts.map((a) => [a.code, a.kind])).toEqual([
      ["C-OUT", "out"],
      ["A-LOW", "low"],
    ]);
  });

  it("ໃນກຸ່ມດຽວກັນ ໃກ້ໝົດກ່ອນ (daysLeft ນ້ອຍກ່ອນ; ບໍ່ຮູ້ = ທ້າຍ)", () => {
    const alerts = buildAlerts(
      [
        item({ code: "L3", status: "low", daysLeft: 3 }),
        item({ code: "LX", status: "low", daysLeft: null }),
        item({ code: "L1", status: "low", daysLeft: 1 }),
      ],
      [],
      NOW,
    );
    expect(alerts.map((a) => a.code)).toEqual(["L1", "L3", "LX"]);
  });

  it("ລາຍການ ordered (ມີໃບສັ່ງ ຍັງບໍ່ເກີນກຳນົດ) ບໍ່ເຕືອນ low ຊ້ຳ", () => {
    // ສັ່ງມື້ວານ (lead 3 ມື້) → ຍັງບໍ່ເກີນ
    const alerts = buildAlerts(
      [item({ code: "BOX-01", status: "ordered" })],
      [order("BOX-01", "2026-12-13T05:00:00Z")],
      NOW,
    );
    expect(alerts).toEqual([]);
  });

  it("ສັ່ງແລ້ວເກີນເວລາລໍຖ້າ (> leadTimeDays) ຍັງບໍ່ຮັບ → ordered_overdue + orderId", () => {
    const o = order("BOX-01", "2026-12-09T05:00:00Z"); // 5 ມື້ກ່ອນ > lead 3
    const alerts = buildAlerts([item({ code: "BOX-01", status: "ordered" })], [o], NOW);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ code: "BOX-01", kind: "ordered_overdue", orderId: o.id });
  });

  it("ພໍດີ lead time ຍັງບໍ່ເກີນ; ເກີນ 1 ມື້ ເຕືອນ", () => {
    const f = [item({ code: "BOX-01", status: "ordered", leadTimeDays: 3 })];
    expect(buildAlerts(f, [order("BOX-01", "2026-12-11T05:00:00Z")], NOW)).toEqual([]);
    expect(buildAlerts(f, [order("BOX-01", "2026-12-10T05:00:00Z")], NOW)).toHaveLength(1);
  });

  it("ຂອງໝົດ ເຕືອນ out ສະເໝີ ເຖິງມີໃບສັ່ງ (ແລະ ບໍ່ເຕືອນ overdue ຊ້ຳ) ພ້ອມ orderId", () => {
    const o = order("BOX-04", "2026-12-01T05:00:00Z");
    const alerts = buildAlerts([item({ code: "BOX-04", status: "out", quantity: 0 })], [o], NOW);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ kind: "out", orderId: o.id });
  });

  it("ໃບສັ່ງທີ່ຮັບ/ຍົກເລີກແລ້ວ ບໍ່ນັບ; ລະຫັດບໍ່ສົນຕົວພິມ", () => {
    const f = [item({ code: "BOX-01", status: "ordered" })];
    expect(buildAlerts(f, [order("BOX-01", "2026-12-01T05:00:00Z", "received")], NOW)).toEqual([]);
    expect(buildAlerts(f, [order("box-01", "2026-12-01T05:00:00Z")], NOW)).toHaveLength(1);
  });

  it("ໃຊ້ຕົວເລກຈາກ forecast ໂດຍກົງ (ບໍ່ຄິດໃໝ່)", () => {
    const [a] = buildAlerts(
      [item({ code: "X", status: "low", quantity: 7, daysLeft: 1.4, suggestQty: 90, confidence: "medium" })],
      [],
      NOW,
    );
    expect(a).toMatchObject({ quantity: 7, daysLeft: 1.4, suggestQty: 90, confidence: "medium", unit: "ອັນ" });
  });
});
