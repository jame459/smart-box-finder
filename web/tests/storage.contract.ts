// ຊຸດ contract test ຂອງ BoxRepository — adapter ທຸກອັນຕ້ອງຜ່ານຊຸດດຽວກັນນີ້
// ໃຊ້ໃນໄຟລ໌ *.test.ts ຂອງແຕ່ລະ adapter: runBoxRepositoryContract("ຊື່", () => repo)
import { describe, expect, it } from "vitest";
import type { BoxRepository } from "@/lib/storage/types";

export function runBoxRepositoryContract(
  name: string,
  makeRepo: () => BoxRepository | Promise<BoxRepository>,
) {
  describe(`BoxRepository contract: ${name}`, () => {
    it("ເລີ່ມຕົ້ນວ່າງ", async () => {
      const repo = await makeRepo();
      expect(await repo.list()).toEqual([]);
      expect(await repo.get("BOX-01")).toBeNull();
    });

    it("create ແລ້ວ get / list ເຫັນ", async () => {
      const repo = await makeRepo();
      const r = await repo.create({ code: "BOX-01", name: "ກະດຸມດຳ" });
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.box.code).toBe("BOX-01");
      expect(r.box.name).toBe("ກະດຸມດຳ");
      expect(Number.isNaN(Date.parse(r.box.createdAt))).toBe(false);
      expect(await repo.get("BOX-01")).toEqual(r.box);
      expect(await repo.list()).toEqual([r.box]);
    });

    it("ລະຫັດຊ້ຳ → duplicate ພ້ອມກ່ອງເດີມ (ບໍ່ຂຽນທັບ)", async () => {
      const repo = await makeRepo();
      const first = await repo.create({ code: "BOX-01", name: "ອັນທຳອິດ" });
      const again = await repo.create({ code: "BOX-01", name: "ອັນທີສອງ" });
      expect(again.ok).toBe(false);
      if (again.ok || !first.ok) return;
      expect(again.reason).toBe("duplicate");
      expect(again.existing).toEqual(first.box);
      expect((await repo.get("BOX-01"))?.name).toBe("ອັນທຳອິດ");
      expect(await repo.list()).toHaveLength(1);
    });

    it("ລະຫັດຕ່າງກັນແຕ່ຕົວພິມໃຫຍ່-ນ້ອຍ → duplicate ພ້ອມກ່ອງເດີມ (ເກັບຕາມທີ່ພິມ ບໍ່ແປງ)", async () => {
      const repo = await makeRepo();
      const first = await repo.create({ code: "Box-01", name: "ອັນທຳອິດ" });
      expect(first.ok && first.box.code).toBe("Box-01");
      for (const variant of ["BOX-01", "box-01", "bOx-01"]) {
        const again = await repo.create({ code: variant, name: "ອັນໃໝ່" });
        expect(again.ok).toBe(false);
        if (again.ok || !first.ok) return;
        expect(again.existing).toEqual(first.box);
      }
      expect(await repo.list()).toHaveLength(1);
    });

    it("get ບໍ່ສົນຕົວພິມໃຫຍ່-ນ້ອຍ ແຕ່ຄືນກ່ອງທີ່ມີລະຫັດຕາມທີ່ລົງທະບຽນ", async () => {
      const repo = await makeRepo();
      const r = await repo.create({ code: "Box-01", name: "ກະດຸມດຳ" });
      if (!r.ok) throw new Error("create ລົ້ມ");
      expect(await repo.get("BOX-01")).toEqual(r.box);
      expect(await repo.get("box-01")).toEqual(r.box);
      expect((await repo.get("box-01"))?.code).toBe("Box-01");
      expect(await repo.get("BOX-02")).toBeNull();
    });

    it("list ລຽງໃໝ່ສຸດກ່ອນ", async () => {
      const repo = await makeRepo();
      await repo.create({ code: "A-1", name: "ທຳອິດ" });
      await repo.create({ code: "A-2", name: "ທີສອງ" });
      await repo.create({ code: "A-3", name: "ທີສາມ" });
      expect((await repo.list()).map((b) => b.code)).toEqual(["A-3", "A-2", "A-1"]);
    });

    it("ຄົ້ນຫາຈາກລະຫັດ ແລະ ຊື່ລາວ (ບໍ່ແຍກຕົວພິມໃຫຍ່-ນ້ອຍ)", async () => {
      const repo = await makeRepo();
      await repo.create({ code: "BOX-01", name: "ກະດຸມດຳ" });
      await repo.create({ code: "ZIP-77", name: "ຊິບ YKK" });
      expect((await repo.list("ກະດຸມ")).map((b) => b.code)).toEqual(["BOX-01"]);
      expect((await repo.list("zip")).map((b) => b.code)).toEqual(["ZIP-77"]);
      expect((await repo.list("ykk")).map((b) => b.code)).toEqual(["ZIP-77"]);
      expect(await repo.list("ບໍ່ມີແນ່ນອນ")).toEqual([]);
    });

    it("ຊື່ລາວເກັບ-ອ່ານກັບມາຄືເກົ່າທຸກຕົວອັກສອນ", async () => {
      const repo = await makeRepo();
      const name = "ກະດຸມດຳ ຂະໜາດ ໑໒ ມມ";
      await repo.create({ code: "BOX-02", name });
      expect((await repo.get("BOX-02"))?.name).toBe(name);
    });

    it("create ພ້ອມກັນ 10 ຄັ້ງ → ໄດ້ຄົບ 10 ບໍ່ຫາຍ", async () => {
      const repo = await makeRepo();
      const results = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          repo.create({ code: `P-${i}`, name: `ກ່ອງ ${i}` }),
        ),
      );
      expect(results.every((r) => r.ok)).toBe(true);
      expect(await repo.list()).toHaveLength(10);
    });
  });
}
