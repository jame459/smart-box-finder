import { describe, expect, it } from "vitest";
import {
  confidenceOf,
  dayNumber,
  dayToIso,
  forecastAll,
  forecastItem,
  formatIsoDay,
} from "@/lib/forecast";
import type { StockItem, StockMovement, StockSettings } from "@/lib/stock/types";

// "ມື້ນີ້" ຄົງທີ່: 14 ທ.ວ. 2026 10:00 ເວລາວຽງຈັນ
const TODAY = new Date("2026-12-14T10:00:00+07:00");

function at(daysAgo: number, hour = 9): string {
  const d = dayToIso(dayNumber(TODAY) - daysAgo);
  return new Date(`${d}T${String(hour).padStart(2, "0")}:00:00+07:00`).toISOString();
}

let seq = 0;
function mv(daysAgo: number, kind: StockMovement["kind"], qty: number, code = "BOX-01"): StockMovement {
  return { id: `m${++seq}`, code, kind, qty, unit: "ອັນ", at: at(daysAgo), via: "form" };
}

const SETTINGS: StockSettings = {
  code: "BOX-01",
  unit: "ອັນ",
  leadTimeDays: 4,
  safetyDays: 2,
  reviewDays: 7,
  packSize: 1,
};

function item(quantity: number, settings: Partial<StockSettings> = {}): StockItem {
  const s = { ...SETTINGS, ...settings };
  return {
    code: "BOX-01",
    name: "ກະດຸມດຳ",
    unit: s.unit,
    quantity,
    lastMovementAt: null,
    movementCount: 0,
    settings: s,
  };
}

// ປະຫວັດ N ມື້: ປັບຍອດເລີ່ມຕົ້ນມື້ທຳອິດ ແລ້ວເບີກ perDay ທຸກມື້ (ອາຍຸ N−1 … 1) — ລວມ N−1 ມື້ທີ່ມີການເບີກ ບວກ 1 ມື້ ເພື່ອໃຫ້ window ຄົບ
function history(days: number, perDay: number, outEvery = 1): StockMovement[] {
  const list: StockMovement[] = [mv(days, "adjust", 1000)];
  for (let age = days; age >= 1; age--) {
    if ((days - age) % outEvery === 0) list.push(mv(age, "out", perDay));
  }
  return list;
}

describe("dayNumber / dayToIso (ເຂດເວລາວຽງຈັນ)", () => {
  it("ຂ້າມເຂດເວລາ: 17:30Z ຍັງເປັນມື້ໃໝ່ຂອງວຽງຈັນ (00:30)", () => {
    expect(dayToIso(dayNumber("2026-12-13T17:30:00Z"))).toBe("2026-12-14");
    expect(dayToIso(dayNumber("2026-12-13T16:59:00Z"))).toBe("2026-12-13");
  });
  it("formatIsoDay", () => {
    expect(formatIsoDay("2026-12-20")).toBe("20/12/2026");
  });
});

describe("confidenceOf (ເກນ 7 / 14 / 28 / ມື້ເບີກ 3)", () => {
  it.each([
    [0, 0, "none"],
    [6, 5, "none"],
    [7, 2, "none"], // ມື້ເບີກ < 3
    [7, 3, "low"],
    [13, 10, "low"],
    [14, 10, "medium"],
    [27, 10, "medium"],
    [28, 10, "high"],
    [60, 30, "high"],
  ] as const)("ມື້ຂໍ້ມູນ %i ມື້ເບີກ %i → %s", (h, o, expected) => {
    expect(confidenceOf(h, o)).toBe(expected);
  });
});

describe("forecastItem (ສູດ 5.4)", () => {
  it("28 ມື້ ເບີກ 3/ມື້, qty 20, lead 4, safety 2 → avg 3, ROP 18, ok, daysLeft ≈ 6.67, high", () => {
    const f = forecastItem(item(20), history(28, 3), { today: TODAY });
    expect(f.historyDays).toBe(28);
    expect(f.avgDaily).toBe(3);
    expect(f.rop).toBe(18);
    expect(f.status).toBe("ok");
    expect(f.daysLeft).toBeCloseTo(6.67, 2);
    expect(f.confidence).toBe("high");
    // ໝົດປະມານ: ມື້ນີ້ + floor(6.67) = +6 ມື້
    expect(f.runOutDate).toBe("2026-12-20");
    expect(f.leadTimeDays).toBe(4);
    expect(f.outDays).toBe(28);
  });

  it("qty 15 (≤ ROP 18) → low", () => {
    expect(forecastItem(item(15), history(28, 3), { today: TODAY }).status).toBe("low");
  });

  it("qty ເທົ່າ ROP ພໍດີ → low; ເກີນໜ້ອຍດຽວ → ok", () => {
    expect(forecastItem(item(18), history(28, 3), { today: TODAY }).status).toBe("low");
    expect(forecastItem(item(19), history(28, 3), { today: TODAY }).status).toBe("ok");
  });

  it("qty 0 → out (ເຖິງ confidence none ກໍ out)", () => {
    expect(forecastItem(item(0), history(28, 3), { today: TODAY }).status).toBe("out");
    const none = forecastItem(item(0), history(5, 3), { today: TODAY });
    expect(none.confidence).toBe("none");
    expect(none.status).toBe("out");
  });

  it("5 ມື້ → none + rop/runOutDate/daysLeft/suggestQty = null (ບໍ່ສະແດງ), ບໍ່ເປັນ low ເຖິງຍອດຕ່ຳ", () => {
    const f = forecastItem(item(1), history(5, 3), { today: TODAY });
    expect(f.confidence).toBe("none");
    expect(f.historyDays).toBe(5);
    expect(f.rop).toBeNull();
    expect(f.runOutDate).toBeNull();
    expect(f.daysLeft).toBeNull();
    expect(f.suggestQty).toBeNull();
    expect(f.status).toBe("ok");
  });

  it("10 ມື້ → low; 20 ມື້ → medium", () => {
    expect(forecastItem(item(50), history(10, 3), { today: TODAY }).confidence).toBe("low");
    expect(forecastItem(item(50), history(20, 3), { today: TODAY }).confidence).toBe("medium");
  });

  it("ມີການເບີກຍັງບໍ່ເຖິງ 3 ມື້ (ເຖິງຂໍ້ມູນ 28 ມື້) → none", () => {
    const list = [mv(28, "adjust", 100), mv(10, "out", 5), mv(5, "out", 5)];
    const f = forecastItem(item(90), list, { today: TODAY });
    expect(f.historyDays).toBe(28);
    expect(f.outDays).toBe(2);
    expect(f.confidence).toBe("none");
    expect(f.rop).toBeNull();
  });

  it("ບໍ່ມີເບີກເລີຍ → avgDaily 0, daysLeft null, runOutDate null", () => {
    const list = [mv(30, "adjust", 100)];
    const f = forecastItem(item(100), list, { today: TODAY });
    expect(f.avgDaily).toBe(0);
    expect(f.daysLeft).toBeNull();
    expect(f.runOutDate).toBeNull();
    expect(f.status).toBe("ok");
  });

  it("ບໍ່ມີປະຫວັດເລີຍ → historyDays 0, out ຍ້ອນ qty 0", () => {
    const f = forecastItem(item(0), [], { today: TODAY });
    expect(f.historyDays).toBe(0);
    expect(f.confidence).toBe("none");
    expect(f.status).toBe("out");
  });

  it("window ສູງສຸດ 28 ມື້: ການເບີກກ່ອນໜ້ານັ້ນບໍ່ນັບ", () => {
    // 60 ມື້ກ່ອນເບີກ 1000 ກ້ອນ (ຢູ່ນອກ window) + 28 ມື້ຫຼ້າສຸດເບີກ 3/ມື້
    const list = [mv(60, "adjust", 5000), mv(59, "out", 1000), ...history(28, 3).slice(1)];
    const f = forecastItem(item(20), list, { today: TODAY });
    expect(f.historyDays).toBe(60);
    expect(f.avgDaily).toBe(3);
    expect(f.confidence).toBe("high");
  });

  it("ບໍ່ນັບ in/adjust ເປັນການເບີກ; ປະຫວັດລະຫັດອື່ນບໍ່ປົນ", () => {
    const list = [...history(28, 3), mv(2, "in", 500), mv(3, "out", 999, "BOX-99")];
    const f = forecastItem(item(20), list, { today: TODAY });
    expect(f.avgDaily).toBe(3);
  });

  it("ການເບີກມື້ນີ້ນັບເຂົ້າ window", () => {
    const list = [...history(28, 3), mv(0, "out", 28)];
    const f = forecastItem(item(20), list, { today: TODAY });
    expect(f.avgDaily).toBe(4); // (84 + 28) ÷ 28
  });

  describe("suggestQty = ceil((avg × (lead + review + safety) − qty) ÷ pack) × pack, ≤ 0 → 0", () => {
    // avg 3 × (4 + 7 + 2) = 39
    it("ບໍ່ຕ້ອງສັ່ງ → 0", () => {
      expect(forecastItem(item(39), history(28, 3), { today: TODAY }).suggestQty).toBe(0);
      expect(forecastItem(item(100), history(28, 3), { today: TODAY }).suggestQty).toBe(0);
    });
    it("pack 1 → ຂາດເທົ່າໃດສັ່ງເທົ່ານັ້ນ", () => {
      expect(forecastItem(item(20), history(28, 3), { today: TODAY }).suggestQty).toBe(19);
    });
    it("ປັດຂຶ້ນຕາມ packSize", () => {
      expect(forecastItem(item(20, { packSize: 10 }), history(28, 3), { today: TODAY }).suggestQty).toBe(20);
      expect(forecastItem(item(29, { packSize: 10 }), history(28, 3), { today: TODAY }).suggestQty).toBe(10);
      expect(forecastItem(item(30, { packSize: 9 }), history(28, 3), { today: TODAY }).suggestQty).toBe(9);
    });
    it("ບໍ່ເປັນເລກລົບ ແລະ ເປັນຈຳນວນເຕັມຂອງ pack ສະເໝີ", () => {
      for (const q of [0, 1, 17, 38.5, 39, 500]) {
        const s = forecastItem(item(q, { packSize: 6 }), history(28, 3), { today: TODAY }).suggestQty;
        expect(s).not.toBeNull();
        expect(s!).toBeGreaterThanOrEqual(0);
        expect(s! % 6).toBe(0);
      }
    });
  });

  it("ມີໃບສັ່ງ ordered → ordered (ແທນ low/ok) ແຕ່ qty 0 ຍັງເປັນ out", () => {
    expect(forecastItem(item(15), history(28, 3), { today: TODAY, hasOpenOrder: true }).status).toBe("ordered");
    expect(forecastItem(item(60), history(28, 3), { today: TODAY, hasOpenOrder: true }).status).toBe("ordered");
    expect(forecastItem(item(0), history(28, 3), { today: TODAY, hasOpenOrder: true }).status).toBe("out");
  });

  it("ຄ່າຕັ້ງຕ່າງກັນມີຜົນ: lead 1 safety 0 → ROP = avg", () => {
    const f = forecastItem(item(20, { leadTimeDays: 1, safetyDays: 0 }), history(28, 3), { today: TODAY });
    expect(f.rop).toBe(3);
  });

  it("ຄ່າທົດສະນິຍົມ: ເບີກ 0.1 × 28 ມື້ → avg 0.1 (ບໍ່ເປັນ 0.09999)", () => {
    const f = forecastItem(item(5), history(28, 0.1), { today: TODAY });
    expect(f.avgDaily).toBe(0.1);
  });
});

describe("forecastAll", () => {
  it("ໃບສັ່ງຄ້າງຂອງລະຫັດ (ບໍ່ສົນຕົວພິມ) ເຮັດໃຫ້ລາຍການນັ້ນເປັນ ordered ເທົ່ານັ້ນ", () => {
    const a = item(15);
    const b = { ...item(15), code: "BOX-02", settings: { ...SETTINGS, code: "BOX-02" } };
    const moves = [...history(28, 3), ...history(28, 3).map((m) => ({ ...m, id: `${m.id}b`, code: "BOX-02" }))];
    const out = forecastAll([a, b], moves, new Set(["box-02"]), TODAY);
    expect(out.map((f) => [f.code, f.status])).toEqual([
      ["BOX-01", "low"],
      ["BOX-02", "ordered"],
    ]);
  });
});
