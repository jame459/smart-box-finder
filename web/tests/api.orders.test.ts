import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getAlerts } from "@/app/api/alerts/route";
import { GET as getOrders, POST as postOrder } from "@/app/api/orders/route";
import { GET as getOrder, PATCH as patchOrder } from "@/app/api/orders/[id]/route";
import { POST as postReceive } from "@/app/api/orders/[id]/receive/route";
import { GET as getStock } from "@/app/api/stock/route";
import { GET as getMovements, POST as postMovement } from "@/app/api/stock/movements/route";
import { getStockRepository } from "@/lib/stock";
import { getBoxRepository } from "@/lib/storage";

vi.mock("server-only", () => ({}));

let dir = "";
beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "sbf-apiorders-"));
  mkdirSync(path.join(dir, "data"), { recursive: true });
  // process.cwd() ຊີ້ໄປໂຟນເດີຊົ່ວຄາວ → data/ ຈິງຂອງໂປຣເຈັກບໍ່ຖືກແຕະ
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("BOX_JSON_FILE", path.join(dir, "data", "boxes.json"));
  vi.stubEnv("STOCK_DATA_MODE", "");
  vi.stubEnv("STOCK_REQUIRE_RECORDER", "");
  await getBoxRepository().create({ code: "BOX-01", name: "ກະດຸມດຳ" });
  await getBoxRepository().create({ code: "BOX-02", name: "ສາຍໄຟ" });
  await getBoxRepository().create({ code: "BOX-03", name: "ນັອດ" });
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

let keySeq = 0;
const newKey = () => `test-order-key-${String(++keySeq).padStart(6, "0")}`;
const json = (r: Response) => r.json() as Promise<Record<string, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any

function postJson(
  fn: (r: Request) => Promise<Response>,
  url: string,
  body: unknown,
  opts: { key?: string | null; type?: string | null } = {},
) {
  const headers = new Headers();
  if (opts.type !== null) headers.set("content-type", opts.type ?? "application/json");
  if (opts.key !== undefined && opts.key !== null) headers.set("idempotency-key", opts.key);
  return fn(new Request(url, { method: "POST", headers, body: JSON.stringify(body) }));
}
const createOrder = (body: unknown, key: string | null = newKey()) =>
  postJson(postOrder, "http://localhost/api/orders", body, { key });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;
const receive = (id: string, body: unknown) =>
  postReceive(
    new Request(`http://localhost/api/orders/${id}/receive`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    ctx(id),
  );
const patch = (id: string, body: unknown) =>
  patchOrder(
    new Request(`http://localhost/api/orders/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    ctx(id),
  );
const adjust = (code: string, qty: number) =>
  postJson(postMovement, "http://localhost/api/stock/movements", { code, kind: "adjust", qty }, { key: newKey() });
const quantityOf = async (code: string) => {
  const body = await json(await getStock(new Request("http://localhost/api/stock") as never));
  return body.items.find((i: { code: string }) => i.code === code)?.quantity;
};

describe("GET /api/alerts", () => {
  it("ຍອດ 0 → ເຕືອນ out; ລະຫັດ/ຊື່/ໜ່ວຍຈາກ server; count ກົງ; ບໍ່ມີ push", async () => {
    await adjust("BOX-01", 0);
    await adjust("BOX-02", 40);
    const r = await getAlerts();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const body = await json(r);
    expect(body.dataMode).toBe("real");
    expect(body.count).toBe(body.alerts.length);
    const out = body.alerts.find((a: { code: string }) => a.code === "BOX-01");
    expect(out).toMatchObject({ kind: "out", name: "ກະດຸມດຳ", quantity: 0, unit: "ອັນ" });
    // ຂໍ້ມູນບໍ່ພໍທຳນາຍ + ຍອດ 40 → ບໍ່ເຕືອນ (ບໍ່ເດົາ)
    expect(body.alerts.some((a: { code: string }) => a.code === "BOX-02")).toBe(false);
  });
});

describe("POST /api/orders", () => {
  it("201: ສ້າງໃບ ordered ພ້ອມຊື່/ໜ່ວຍຈາກກ່ອງ (ບໍ່ເຊື່ອ client) + ລະຫັດຕົວນ້ອຍເຂົ້າກ່ອງເດີມ", async () => {
    const r = await createOrder({
      items: [{ code: "box-01", qty: 50, name: "ແກ້ຊື່ໂດຍ client", unit: "ກິໂລ" }],
      note: "ດ່ວນ",
      recordedBy: "ບຸນມີ",
    });
    expect(r.status).toBe(201);
    const { order, dataMode } = await json(r);
    expect(dataMode).toBe("real");
    expect(order).toMatchObject({
      status: "ordered",
      note: "ດ່ວນ",
      recordedBy: "ບຸນມີ",
      items: [{ code: "BOX-01", name: "ກະດຸມດຳ", qty: 50, unit: "ອັນ" }],
    });
  });

  it("key ຊ້ຳ + ຂໍ້ມູນເທົ່າເດີມ → 200 replay ບໍ່ສ້າງຊ້ຳ; ຂໍ້ມູນຕ່າງ → 409", async () => {
    const key = newKey();
    const before = (await json(await getOrders(new Request("http://localhost/api/orders")))).orders.length;
    const a = await createOrder({ items: [{ code: "BOX-02", qty: 10 }] }, key);
    expect(a.status).toBe(201);
    const b = await createOrder({ items: [{ code: "BOX-02", qty: 10 }] }, key);
    expect(b.status).toBe(200);
    expect((await json(b)).replay).toBe(true);
    const c = await createOrder({ items: [{ code: "BOX-02", qty: 11 }] }, key);
    expect(c.status).toBe(409);
    const after = (await json(await getOrders(new Request("http://localhost/api/orders")))).orders.length;
    expect(after).toBe(before + 1);
  });

  it("400: ບໍ່ມີ Idempotency-Key, qty 0 / ລົບ / > 9999 / ບໍ່ແມ່ນເລກ, ລະຫັດຜິດ, ລາຍການວ່າງ/ເກີນ 10/ຊ້ຳ, note ຍາວ", async () => {
    const ok = { items: [{ code: "BOX-01", qty: 5 }] };
    expect((await createOrder(ok, null)).status).toBe(400);
    for (const qty of [0, -3, 10000, "5", null]) {
      const r = await createOrder({ items: [{ code: "BOX-01", qty }] });
      expect(r.status).toBe(400);
      expect((await json(r)).field).toBe("qty");
    }
    expect((await createOrder({ items: [{ code: "bad code!", qty: 5 }] })).status).toBe(400);
    expect((await createOrder({ items: [] })).status).toBe(400);
    expect((await createOrder({})).status).toBe(400);
    const eleven = Array.from({ length: 11 }, (_, i) => ({ code: `BOX-${i}`, qty: 1 }));
    expect((await createOrder({ items: eleven })).status).toBe(400);
    expect(
      (await createOrder({ items: [{ code: "BOX-01", qty: 1 }, { code: "box-01", qty: 2 }] })).status,
    ).toBe(400);
    const longNote = await createOrder({ ...ok, note: "x".repeat(201) });
    expect(longNote.status).toBe(400);
    expect((await json(longNote)).field).toBe("note");
    // 9999 ພໍດີ ຜ່ານ
    expect((await createOrder({ items: [{ code: "BOX-03", qty: 9999 }] })).status).toBe(201);
  });

  it("404 ລະຫັດກ່ອງທີ່ບໍ່ມີ; 415 ບໍ່ແມ່ນ JSON; ບໍ່ມີໃບເກີດຂຶ້ນ", async () => {
    const before = (await json(await getOrders(new Request("http://localhost/api/orders")))).orders.length;
    expect((await createOrder({ items: [{ code: "NOPE-1", qty: 5 }] })).status).toBe(404);
    const r = await postJson(postOrder, "http://localhost/api/orders", { items: [] }, { key: newKey(), type: "text/plain" });
    expect(r.status).toBe(415);
    const after = (await json(await getOrders(new Request("http://localhost/api/orders")))).orders.length;
    expect(after).toBe(before);
  });

  it("STOCK_REQUIRE_RECORDER=true ບໍ່ໃສ່ recordedBy → 400 field recordedBy", async () => {
    vi.stubEnv("STOCK_REQUIRE_RECORDER", "true");
    try {
      const r = await createOrder({ items: [{ code: "BOX-01", qty: 5 }] });
      expect(r.status).toBe(400);
      expect((await json(r)).field).toBe("recordedBy");
    } finally {
      vi.stubEnv("STOCK_REQUIRE_RECORDER", "");
    }
  });

  it("ໃບສັ່ງ ordered ຄ້າງຢູ່ → ຍອດໝົດຍັງເຕືອນ out ພ້ອມ orderId", async () => {
    const body = await json(await getAlerts());
    const a = body.alerts.find((x: { code: string }) => x.code === "BOX-01");
    expect(a).toMatchObject({ kind: "out" });
    expect(typeof a.orderId).toBe("string");
  });
});

describe("GET /api/orders ແລະ PATCH ຍົກເລີກ", () => {
  it("ກອງ status ໄດ້; status ຜິດ → 400; GET 1 ໃບ; id ບໍ່ມີ → 404", async () => {
    const created = await json(await createOrder({ items: [{ code: "BOX-03", qty: 7 }] }));
    const id = created.order.id as string;
    const open = await json(await getOrders(new Request("http://localhost/api/orders?status=ordered")));
    expect(open.orders.every((o: { status: string }) => o.status === "ordered")).toBe(true);
    expect((await getOrders(new Request("http://localhost/api/orders?status=zzz"))).status).toBe(400);
    const one = await getOrder(new Request("http://localhost/x"), ctx(id));
    expect(one.status).toBe(200);
    expect((await json(one)).order.id).toBe(id);
    expect((await getOrder(new Request("http://localhost/x"), ctx("missing-id"))).status).toBe(404);
  });

  it("ຍົກເລີກ: cancelled → 200, ຍົກເລີກຊ້ຳ → 409, ບໍ່ມີ → 404, status ອື່ນ → 400", async () => {
    const created = await json(await createOrder({ items: [{ code: "BOX-03", qty: 3 }] }));
    const id = created.order.id as string;
    expect((await patch(id, { status: "received" })).status).toBe(400);
    const ok = await patch(id, { status: "cancelled" });
    expect(ok.status).toBe(200);
    expect((await json(ok)).order.status).toBe("cancelled");
    expect((await patch(id, { status: "cancelled" })).status).toBe(409);
    expect((await patch("nope", { status: "cancelled" })).status).toBe(404);
    // ຍົກເລີກແລ້ວ ຮັບຂອງບໍ່ໄດ້
    expect((await receive(id, { items: [{ code: "BOX-03", qty: 3 }] })).status).toBe(409);
  });
});

describe("POST /api/orders/[id]/receive (ຮັບຂອງແລ້ວ)", () => {
  it("ບັນທຶກ 'ຮັບເຂົ້າ' via order_receive + ໃບເປັນ received + ຄົງເຫຼືອເພີ່ມ; ຮັບຊ້ຳ → 409 ຍອດບໍ່ເພີ່ມ", async () => {
    await adjust("BOX-02", 5);
    const before = await quantityOf("BOX-02");
    const created = await json(await createOrder({ items: [{ code: "BOX-02", qty: 30 }] }));
    const id = created.order.id as string;
    const r = await receive(id, { items: [{ code: "box-02", qty: 25 }], note: "ຮັບບາງສ່ວນ", recordedBy: "ສົມສີ" });
    expect(r.status).toBe(200);
    const body = await json(r);
    expect(body.order).toMatchObject({ status: "received" });
    expect(typeof body.order.receivedAt).toBe("string");
    expect(body.balances).toEqual([{ code: "BOX-02", name: "ສາຍໄຟ", unit: "ອັນ", balance: before + 25 }]);
    expect(await quantityOf("BOX-02")).toBe(before + 25);

    const moves = await json(
      await getMovements(new Request("http://localhost/api/stock/movements?code=BOX-02&limit=1") as never),
    );
    expect(moves.movements[0]).toMatchObject({
      kind: "in",
      qty: 25,
      via: "order_receive",
      orderId: id,
      note: "ຮັບບາງສ່ວນ",
      recordedBy: "ສົມສີ",
    });

    expect((await receive(id, { items: [{ code: "BOX-02", qty: 25 }] })).status).toBe(409);
    expect(await quantityOf("BOX-02")).toBe(before + 25);
  });

  it("ເກັບ receivedQty ຕໍ່ລາຍການ + response ມີ short/over (ຮັບຂາດ/ເກີນ ບໍ່ບລັອກ); ໃບ received ອ່ານຄືນໄດ້", async () => {
    await adjust("BOX-01", 1);
    await adjust("BOX-02", 1);
    const created = await json(
      await createOrder({ items: [{ code: "BOX-01", qty: 60 }, { code: "BOX-02", qty: 200 }] }),
    );
    const id = created.order.id as string;
    const r = await json(await receive(id, { items: [{ code: "BOX-01", qty: 100 }, { code: "BOX-02", qty: 0 }] }));
    expect(r.order.items.map((i: { receivedQty: number }) => i.receivedQty)).toEqual([100, 0]);
    expect(r.over).toEqual([{ code: "BOX-01", name: "ກະດຸມດຳ", unit: "ອັນ", ordered: 60, received: 100 }]);
    expect(r.short).toEqual([{ code: "BOX-02", name: "ສາຍໄຟ", unit: "ອັນ", ordered: 200, received: 0 }]);
    const again = await json(await getOrder(new Request("http://localhost/x"), ctx(id)));
    expect(again.order.status).toBe("received");
    expect(again.order.items[0].receivedQty).toBe(100);
  });

  it("ສົ່ງຄືນໃໝ່ຫຼັງ error ກາງທາງ (movement ບັນທຶກແລ້ວ ແຕ່ໃບຍັງ ordered) → ບໍ່ນັບຍອດຊ້ຳ", async () => {
    await adjust("BOX-03", 10);
    const created = await json(await createOrder({ items: [{ code: "BOX-03", qty: 40 }] }));
    const id = created.order.id as string;
    // ຈຳລອງຮອບທຳອິດທີ່ບັນທຶກ movement ແລ້ວ ແຕ່ setStatus ບໍ່ທັນໄດ້ເຮັດ (key ຕາມທີ່ route ໃຊ້)
    await getStockRepository().addMovement(
      { code: "BOX-03", kind: "in", qty: 40, via: "order_receive", orderId: id, unit: "ອັນ" },
      `order-recv-${id}-0`,
    );
    const mid = await quantityOf("BOX-03");
    expect(mid).toBe(50);
    const r = await receive(id, { items: [{ code: "BOX-03", qty: 40 }] });
    expect(r.status).toBe(200);
    expect(await quantityOf("BOX-03")).toBe(50);
    expect((await json(r)).order.status).toBe("received");
  });

  it("400: ທຸກລາຍການ 0 / ລະຫັດບໍ່ຢູ່ໃນໃບ / qty ຜິດ; ບໍ່ມີ side effect; 404 ໃບບໍ່ມີ", async () => {
    const created = await json(await createOrder({ items: [{ code: "BOX-01", qty: 5 }] }));
    const id = created.order.id as string;
    const before = await quantityOf("BOX-01");
    expect((await receive(id, { items: [{ code: "BOX-01", qty: 0 }] })).status).toBe(400);
    expect((await receive(id, { items: [{ code: "BOX-03", qty: 5 }] })).status).toBe(400);
    expect((await receive(id, { items: [{ code: "BOX-01", qty: -1 }] })).status).toBe(400);
    expect((await receive(id, { items: [{ code: "BOX-01", qty: 10000 }] })).status).toBe(400);
    expect((await receive(id, {})).status).toBe(400);
    expect(await quantityOf("BOX-01")).toBe(before);
    expect((await json(await getOrder(new Request("http://localhost/x"), ctx(id)))).order.status).toBe("ordered");
    expect((await receive("missing", { items: [{ code: "BOX-01", qty: 1 }] })).status).toBe(404);
  });

  it("ຮັບຄົບແລ້ວ ຍອດ > ROP → ແຈ້ງເຕືອນ out ຂອງລາຍການນັ້ນຫາຍ", async () => {
    const created = await json(await createOrder({ items: [{ code: "BOX-01", qty: 100 }] }));
    const id = created.order.id as string;
    expect((await receive(id, { items: [{ code: "BOX-01", qty: 100 }] })).status).toBe(200);
    const body = await json(await getAlerts());
    expect(body.alerts.some((a: { code: string; kind: string }) => a.code === "BOX-01" && a.kind === "out")).toBe(false);
  });
});
