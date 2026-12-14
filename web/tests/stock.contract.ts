// ຊຸດ contract test ຂອງ StockRepository — adapter ທຸກອັນຕ້ອງຜ່ານຊຸດດຽວກັນນີ້
import { describe, expect, it } from "vitest";
import { sameBoxId } from "@/lib/boxId";
import { computeBalance } from "@/lib/stock/balance";
import type { BoxRepository } from "@/lib/storage/types";
import type { StockRepository } from "@/lib/stock/types";

export type BoxLookup = Pick<BoxRepository, "get">;

// ກ່ອງຈຳລອງໃນໜ່ວຍຄວາມຈຳ — ຈັບຄູ່ລະຫັດບໍ່ສົນຕົວພິມໃຫຍ່-ນ້ອຍ ແລະ ຄືນລະຫັດຕາມທີ່ລົງທະບຽນ
export function memoryBoxes(codes: string[]): BoxLookup {
  return {
    async get(code: string) {
      const found = codes.find((c) => sameBoxId(c, code));
      return found
        ? { code: found, name: `ສິນຄ້າ ${found}`, createdAt: "2026-01-01T00:00:00.000Z" }
        : null;
    },
  };
}

export const DEFAULTS = { leadTimeDays: 3, safetyDays: 2 };

export function runStockRepositoryContract(
  name: string,
  makeRepo: (boxes: BoxLookup) => StockRepository | Promise<StockRepository>,
) {
  const boxes = () => memoryBoxes(["BOX-01", "Box-02"]);

  describe(`StockRepository contract: ${name}`, () => {
    it("ເລີ່ມຕົ້ນວ່າງ", async () => {
      const repo = await makeRepo(boxes());
      expect(await repo.listMovements()).toEqual([]);
      expect(await repo.listMovements("BOX-01")).toEqual([]);
    });

    it("adjust 50 → out 20 → in 10 = ຄົງເຫຼືອ 40", async () => {
      const repo = await makeRepo(boxes());
      const a = await repo.addMovement({ code: "BOX-01", kind: "adjust", qty: 50, via: "form" }, "key-adjust-1");
      expect(a.ok && a.balance).toBe(50);
      const o = await repo.addMovement({ code: "BOX-01", kind: "out", qty: 20, via: "form" }, "key-out-0001");
      expect(o.ok && o.balance).toBe(30);
      const i = await repo.addMovement({ code: "BOX-01", kind: "in", qty: 10, via: "chat" }, "key-in-00001");
      expect(i.ok && i.balance).toBe(40);
      const list = await repo.listMovements("BOX-01");
      expect(list.map((m) => m.kind)).toEqual(["adjust", "out", "in"]);
      expect(computeBalance(list)).toBe(40);
      expect(list[2].via).toBe("chat");
      expect(Number.isNaN(Date.parse(list[0].at))).toBe(false);
      expect(new Set(list.map((m) => m.id)).size).toBe(3);
    });

    it("adjust ຫຼັງສຸດແທນຍອດເກົ່າ (ຍອດທີ່ນັບໄດ້)", async () => {
      const repo = await makeRepo(boxes());
      await repo.addMovement({ code: "BOX-01", kind: "adjust", qty: 50, via: "form" }, "key-adjust-1");
      await repo.addMovement({ code: "BOX-01", kind: "in", qty: 5, via: "form" }, "key-in-00001");
      const r = await repo.addMovement({ code: "BOX-01", kind: "adjust", qty: 0, via: "form" }, "key-adjust-2");
      expect(r.ok && r.balance).toBe(0);
    });

    it("ເບີກເກີນຄົງເຫຼືອ → insufficient ພ້ອມຄົງເຫຼືອ ແລະ ບໍ່ບັນທຶກ", async () => {
      const repo = await makeRepo(boxes());
      await repo.addMovement({ code: "BOX-01", kind: "adjust", qty: 10, via: "form" }, "key-adjust-1");
      const r = await repo.addMovement({ code: "BOX-01", kind: "out", qty: 11, via: "form" }, "key-out-0001");
      expect(r).toMatchObject({ ok: false, reason: "insufficient", available: 10 });
      expect(await repo.listMovements("BOX-01")).toHaveLength(1);
      // ເບີກພໍດີຄົງເຫຼືອ ໄດ້ (ເຖິງ 0)
      const exact = await repo.addMovement({ code: "BOX-01", kind: "out", qty: 10, via: "form" }, "key-out-0002");
      expect(exact.ok && exact.balance).toBe(0);
    });

    it("ເບີກກ່ອນມີຍອດ (ຍັງບໍ່ເຄີຍຮັບ) → insufficient ມີ 0", async () => {
      const repo = await makeRepo(boxes());
      const r = await repo.addMovement({ code: "BOX-01", kind: "out", qty: 1, via: "form" }, "key-out-0001");
      expect(r).toMatchObject({ ok: false, reason: "insufficient", available: 0 });
    });

    it("ລະຫັດບໍ່ລົງທະບຽນ → unknown_box", async () => {
      const repo = await makeRepo(boxes());
      const r = await repo.addMovement({ code: "NOPE-1", kind: "in", qty: 1, via: "form" }, "key-in-00001");
      expect(r).toEqual({ ok: false, reason: "unknown_box" });
      expect(await repo.listMovements()).toEqual([]);
    });

    it("ຕົວພິມນ້ອຍ → ເຂົ້າກ່ອງເດີມ (ເກັບລະຫັດຕາມທີ່ລົງທະບຽນ)", async () => {
      const repo = await makeRepo(boxes());
      const r = await repo.addMovement({ code: "box-02", kind: "in", qty: 7, via: "form" }, "key-in-00001");
      expect(r.ok && r.movement.code).toBe("Box-02");
      expect(await repo.listMovements("BOX-02")).toHaveLength(1);
      expect(await repo.listMovements("box-02")).toHaveLength(1);
      expect(await repo.listMovements("BOX-01")).toHaveLength(0);
    });

    it("Idempotency-Key ຊ້ຳ → duplicate_key ພ້ອມລາຍການເດີມ ບໍ່ສ້າງຊ້ຳ ຄົງເຫຼືອບໍ່ປ່ຽນ", async () => {
      const repo = await makeRepo(boxes());
      const first = await repo.addMovement({ code: "BOX-01", kind: "in", qty: 5, via: "form" }, "key-same-0001");
      const again = await repo.addMovement({ code: "BOX-01", kind: "in", qty: 5, via: "form" }, "key-same-0001");
      expect(again.ok).toBe(false);
      if (again.ok || !first.ok) return;
      expect(again.reason).toBe("duplicate_key");
      if (again.reason !== "duplicate_key") return;
      expect(again.existing).toEqual(first.movement);
      expect(computeBalance(await repo.listMovements("BOX-01"))).toBe(5);
    });

    it("ໜ່ວຍ: ບໍ່ໃສ່ → ໜ່ວຍຕາມຄ່າຕັ້ງ (ເລີ່ມຕົ້ນ ອັນ); ໃສ່ເອງ → ໃຊ້ຕາມທີ່ໃສ່", async () => {
      const repo = await makeRepo(boxes());
      const a = await repo.addMovement({ code: "BOX-01", kind: "in", qty: 1, via: "form" }, "key-in-00001");
      expect(a.ok && a.movement.unit).toBe("ອັນ");
      await repo.saveSettings({ ...(await repo.getSettings("BOX-01")), unit: "ມ້ວນ" });
      const b = await repo.addMovement({ code: "BOX-01", kind: "in", qty: 1, via: "form" }, "key-in-00002");
      expect(b.ok && b.movement.unit).toBe("ມ້ວນ");
      const c = await repo.addMovement({ code: "BOX-01", kind: "in", qty: 1, unit: "ກ່ອງ", via: "form" }, "key-in-00003");
      expect(c.ok && c.movement.unit).toBe("ກ່ອງ");
    });

    it("ຈຳນວນທົດສະນິຍົມ ບໍ່ຄາດເຄື່ອນ (0.1 + 0.2 = 0.3)", async () => {
      const repo = await makeRepo(boxes());
      await repo.addMovement({ code: "BOX-01", kind: "in", qty: 0.1, via: "form" }, "key-in-00001");
      const r = await repo.addMovement({ code: "BOX-01", kind: "in", qty: 0.2, via: "form" }, "key-in-00002");
      expect(r.ok && r.balance).toBe(0.3);
    });

    it("note / recordedBy / orderId ເກັບ ແລະ ອ່ານກັບມາຄືເກົ່າ (ລາວ)", async () => {
      const repo = await makeRepo(boxes());
      const r = await repo.addMovement(
        { code: "BOX-01", kind: "in", qty: 3, note: "ຮັບຈາກຜູ້ສະໜອງ", recordedBy: "ບຸນມີ", via: "order_receive", orderId: "ord-1" },
        "key-in-00001",
      );
      expect(r.ok).toBe(true);
      const [m] = await repo.listMovements("BOX-01");
      expect(m).toMatchObject({ note: "ຮັບຈາກຜູ້ສະໜອງ", recordedBy: "ບຸນມີ", via: "order_receive", orderId: "ord-1" });
    });

    it("ຄ່າຕັ້ງ: ບໍ່ເຄີຍຕັ້ງ → ຄ່າເລີ່ມຕົ້ນ; ບັນທຶກແລ້ວອ່ານໄດ້ (ບໍ່ສົນຕົວພິມ)", async () => {
      const repo = await makeRepo(boxes());
      expect(await repo.getSettings("BOX-01")).toEqual({
        code: "BOX-01",
        unit: "ອັນ",
        leadTimeDays: DEFAULTS.leadTimeDays,
        safetyDays: DEFAULTS.safetyDays,
        reviewDays: 7,
        packSize: 1,
      });
      const saved = await repo.saveSettings({
        code: "BOX-01", unit: "ແມັດ", leadTimeDays: 5, safetyDays: 1, reviewDays: 10, packSize: 50,
      });
      expect(await repo.getSettings("box-01")).toEqual(saved);
      // ບັນທຶກຊ້ຳ = ແທນທີ່ ບໍ່ເພີ່ມ
      await repo.saveSettings({ ...saved, leadTimeDays: 9 });
      expect((await repo.getSettings("BOX-01")).leadTimeDays).toBe(9);
      const list = await repo.listSettings(["BOX-01", "Box-02"]);
      expect(list.map((s) => s.leadTimeDays)).toEqual([9, DEFAULTS.leadTimeDays]);
    });

    it("ບັນທຶກພ້ອມກັນ 10 ຄັ້ງ (in) → ໄດ້ຄົບ ຄົງເຫຼືອຖືກ", async () => {
      const repo = await makeRepo(boxes());
      const rs = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          repo.addMovement({ code: "BOX-01", kind: "in", qty: 3, via: "form" }, `key-par-${i}000`),
        ),
      );
      expect(rs.every((r) => r.ok)).toBe(true);
      const list = await repo.listMovements("BOX-01");
      expect(list).toHaveLength(10);
      expect(computeBalance(list)).toBe(30);
    });

    it("ເບີກພ້ອມກັນ 10 ຄັ້ງ × 15 ຈາກຄົງເຫຼືອ 100 → ສຳເລັດ 6 ປະຕິເສດ 4 (ບໍ່ຕິດລົບ)", async () => {
      const repo = await makeRepo(boxes());
      await repo.addMovement({ code: "BOX-01", kind: "adjust", qty: 100, via: "form" }, "key-adjust-1");
      const rs = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          repo.addMovement({ code: "BOX-01", kind: "out", qty: 15, via: "form" }, `key-out-${i}000`),
        ),
      );
      expect(rs.filter((r) => r.ok)).toHaveLength(6);
      expect(rs.filter((r) => !r.ok && r.reason === "insufficient")).toHaveLength(4);
      expect(computeBalance(await repo.listMovements("BOX-01"))).toBe(10);
    });
  });
}
