// ຊຸດ contract test ຂອງ OrderRepository — adapter ທຸກອັນຕ້ອງຜ່ານຊຸດດຽວກັນນີ້
import { describe, expect, it } from "vitest";
import type { OrderDraft, OrderRepository } from "@/lib/stock/types";

const draft = (code = "BOX-01", qty = 60): OrderDraft => ({
  items: [{ code, name: "ກະດຸມດຳ", qty, unit: "ອັນ" }],
});

export function runOrderRepositoryContract(
  name: string,
  makeRepo: () => OrderRepository | Promise<OrderRepository>,
) {
  describe(`OrderRepository contract: ${name}`, () => {
    it("ເລີ່ມຕົ້ນວ່າງ", async () => {
      expect(await (await makeRepo()).list()).toEqual([]);
    });

    it("create → ສະຖານະ ordered ມີ id ແລະ ເວລາ; list ເຫັນ", async () => {
      const repo = await makeRepo();
      const r = await repo.create({ ...draft(), note: "ດ່ວນ" }, "key-order-0001", "ບຸນມີ");
      expect(r.created).toBe(true);
      expect(r.order).toMatchObject({ status: "ordered", note: "ດ່ວນ", recordedBy: "ບຸນມີ" });
      expect(r.order.id).toBeTruthy();
      expect(Number.isNaN(Date.parse(r.order.createdAt))).toBe(false);
      expect(r.order.items).toEqual(draft().items);
      expect(await repo.list()).toEqual([r.order]);
    });

    it("Idempotency-Key ຊ້ຳ → ບໍ່ສ້າງຊ້ຳ ສົ່ງໃບເດີມກັບ (created=false)", async () => {
      const repo = await makeRepo();
      const a = await repo.create(draft(), "key-order-0001");
      const b = await repo.create(draft(), "key-order-0001");
      expect(b.created).toBe(false);
      expect(b.order).toEqual(a.order);
      expect(await repo.list()).toHaveLength(1);
    });

    it("list ໃໝ່ສຸດກ່ອນ ແລະ ກອງຕາມສະຖານະ", async () => {
      const repo = await makeRepo();
      const a = await repo.create(draft("A-1"), "key-order-0001");
      const b = await repo.create(draft("A-2"), "key-order-0002");
      const c = await repo.create(draft("A-3"), "key-order-0003");
      expect((await repo.list()).map((o) => o.id)).toEqual([c.order.id, b.order.id, a.order.id]);
      await repo.setStatus(b.order.id, "cancelled");
      expect((await repo.list("ordered")).map((o) => o.id)).toEqual([c.order.id, a.order.id]);
      expect((await repo.list("cancelled")).map((o) => o.id)).toEqual([b.order.id]);
    });

    it("setStatus: received ມີ receivedAt; ປ່ຽນຊ້ຳ → bad_transition; ບໍ່ມີ → not_found", async () => {
      const repo = await makeRepo();
      const { order } = await repo.create(draft(), "key-order-0001");
      const r = await repo.setStatus(order.id, "received");
      expect(r.ok && r.order.status).toBe("received");
      expect(r.ok && Number.isNaN(Date.parse(r.order.receivedAt ?? ""))).toBe(false);
      expect(await repo.setStatus(order.id, "cancelled")).toEqual({ ok: false, reason: "bad_transition" });
      expect(await repo.setStatus("nope", "received")).toEqual({ ok: false, reason: "not_found" });
      const c = await repo.create(draft(), "key-order-0002");
      const cancelled = await repo.setStatus(c.order.id, "cancelled");
      expect(cancelled.ok && cancelled.order.receivedAt).toBeUndefined();
    });

    it("setStatus received + receivedQty: ເກັບຈຳນວນທີ່ຮັບຈິງຕໍ່ລາຍການ (ບໍ່ມີໃນ map = 0)", async () => {
      const repo = await makeRepo();
      const d = draft("R-1");
      const { order } = await repo.create(
        { items: [d.items[0], { ...d.items[0], code: "R-2", name: "ຂອງສອງ" }] },
        "key-order-0009",
      );
      const r = await repo.setStatus(order.id, "received", { receivedQty: { "r-1": 3 } });
      expect(r.ok && r.order.items.map((i) => i.receivedQty)).toEqual([3, 0]);
      // cancelled ບໍ່ມີ receivedQty
      const c = await repo.create(draft("R-3"), "key-order-0010");
      const x = await repo.setStatus(c.order.id, "cancelled", { receivedQty: { "r-3": 9 } });
      expect(x.ok && x.order.items[0].receivedQty).toBeUndefined();
    });

    it("create ພ້ອມກັນ 10 ຄັ້ງ → ໄດ້ຄົບ 10 ບໍ່ຫາຍ", async () => {
      const repo = await makeRepo();
      await Promise.all(
        Array.from({ length: 10 }, (_, i) => repo.create(draft(`P-${i}`), `key-order-${i}000`)),
      );
      expect(await repo.list()).toHaveLength(10);
    });
  });
}
