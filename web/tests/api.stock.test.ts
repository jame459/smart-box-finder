import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getStock } from "@/app/api/stock/route";
import { GET as getMovements, POST as postMovement } from "@/app/api/stock/movements/route";
import { GET as getSettings, PUT as putSettings } from "@/app/api/stock/settings/[code]/route";
import { getBoxRepository } from "@/lib/storage";

vi.mock("server-only", () => ({}));

let dir = "";
beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "sbf-apistock-"));
  mkdirSync(path.join(dir, "data"), { recursive: true });
  // process.cwd() ຊີ້ໄປໂຟນເດີຊົ່ວຄາວ → data/ ຈິງຂອງໂປຣເຈັກບໍ່ຖືກແຕະ
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("BOX_JSON_FILE", path.join(dir, "data", "boxes.json"));
  vi.stubEnv("STOCK_DATA_MODE", "");
  await getBoxRepository().create({ code: "BOX-01", name: "ກະດຸມດຳ" });
  await getBoxRepository().create({ code: "Box-02", name: "ສາຍໄຟ" });
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

let keySeq = 0;
const newKey = () => `test-key-${String(++keySeq).padStart(6, "0")}`;

function post(body: unknown, opts: { key?: string | null; type?: string | null; raw?: string } = {}) {
  const headers = new Headers();
  if (opts.type !== null) headers.set("content-type", opts.type ?? "application/json");
  if (opts.key !== null) headers.set("idempotency-key", opts.key ?? newKey());
  return postMovement(
    new Request("http://localhost/api/stock/movements", {
      method: "POST",
      headers,
      body: opts.raw ?? JSON.stringify(body),
    }),
  );
}
const ctx = (code: string) => ({ params: Promise.resolve({ code }) }) as never;
const put = (code: string, body: unknown) =>
  putSettings(
    new Request("http://localhost/x", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    ctx(code),
  );
const settingsBody = { unit: "ມ້ວນ", leadTimeDays: 4, safetyDays: 1, reviewDays: 7, packSize: 10 };
const stockOf = async (code: string) => {
  const body = await (await getStock(new Request("http://localhost/api/stock") as never)).json();
  return body.items.find((i: { code: string }) => i.code === code);
};
const getUrl = (url: string) => new Request(url) as never;

describe("POST /api/stock/movements", () => {
  it("adjust 50 → out 20 → in 10 = 40; GET /api/stock ເຫັນຄົງເຫຼືອ + dataMode real", async () => {
    let r = await post({ code: "BOX-01", kind: "adjust", qty: 50, note: "ນັບສະຕັອກເລີ່ມຕົ້ນ" });
    expect(r.status).toBe(201);
    expect((await r.json()).balance).toBe(50);
    r = await post({ code: "BOX-01", kind: "out", qty: 20, recordedBy: "ບຸນມີ" });
    expect(r.status).toBe(201);
    r = await post({ code: "BOX-01", kind: "in", qty: 10, via: "chat" });
    const body = await r.json();
    expect(r.status).toBe(201);
    expect(body.balance).toBe(40);
    expect(body.movement).toMatchObject({ kind: "in", via: "chat", unit: "ອັນ" });
    expect(body.dataMode).toBe("real");

    const list = await (await getStock(getUrl("http://localhost/api/stock"))).json();
    expect(list.dataMode).toBe("real");
    expect(list.items.find((i: { code: string }) => i.code === "BOX-01")).toMatchObject({
      quantity: 40,
      unit: "ອັນ",
      movementCount: 3,
    });
    // ກ່ອງທີ່ບໍ່ມີປະຫວັດ ຍັງຂຶ້ນ (ຄົງເຫຼືອ 0)
    expect(list.items.find((i: { code: string }) => i.code === "Box-02")).toMatchObject({ quantity: 0 });
  });

  it("ເບີກເກີນ → 409 ຂໍ້ຄວາມລາວ + ຄົງເຫຼືອ + field qty; ຄົງເຫຼືອບໍ່ປ່ຽນ", async () => {
    const r = await post({ code: "BOX-01", kind: "out", qty: 999 });
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({
      error: "ຄົງເຫຼືອບໍ່ພໍ (ມີ 40 ອັນ)",
      field: "qty",
      available: 40,
    });
    expect((await stockOf("BOX-01")).quantity).toBe(40);
  });

  it("ລະຫັດບໍ່ລົງທະບຽນ → 404; ຕົວພິມນ້ອຍ → ເຂົ້າກ່ອງເດີມ", async () => {
    expect((await post({ code: "NOPE-1", kind: "in", qty: 1 })).status).toBe(404);
    const r = await post({ code: "box-02", kind: "in", qty: 4 });
    expect(r.status).toBe(201);
    expect((await r.json()).movement.code).toBe("Box-02");
  });

  it("ຂໍ້ມູນຜິດ → 400 ພ້ອມ field", async () => {
    const cases: [unknown, string][] = [
      [{ code: "BOX-01", kind: "in", qty: 0 }, "qty"],
      [{ code: "BOX-01", kind: "out", qty: -3 }, "qty"],
      [{ code: "BOX-01", kind: "in", qty: "5" }, "qty"],
      [{ code: "BOX-01", kind: "in", qty: null }, "qty"],
      [{ code: "BOX-01", kind: "in", qty: 1e12 }, "qty"],
      [{ code: "BOX-01", kind: "adjust", qty: -1 }, "qty"],
      [{ code: "BOX-01", kind: "in", qty: 1, note: "ກ".repeat(201) }, "note"],
      [{ code: "BOX-01", kind: "in", qty: 1, recordedBy: "x".repeat(51) }, "recordedBy"],
      [{ code: "BOX-01", kind: "in", qty: 1, unit: "x".repeat(21) }, "unit"],
      [{ code: "BOX-01", kind: "move", qty: 1 }, "kind"],
      [{ code: "BOX-01", kind: "in", qty: 1, via: "web" }, "via"],
      [{ code: "BOX 01", kind: "in", qty: 1 }, "code"],
      [{ code: "", kind: "in", qty: 1 }, "code"],
      [{ kind: "in", qty: 1 }, "code"],
    ];
    for (const [body, field] of cases) {
      const r = await post(body);
      expect(r.status, JSON.stringify(body)).toBe(400);
      expect((await r.json()).field, JSON.stringify(body)).toBe(field);
    }
    // note ຍາວພໍດີ 200 ໄດ້
    expect((await post({ code: "BOX-01", kind: "in", qty: 1, note: "ກ".repeat(200) })).status).toBe(201);
  });

  it("STOCK_REQUIRE_RECORDER=true + ບໍ່ມີ recordedBy → 400 field recordedBy; ມີ → 201", async () => {
    vi.stubEnv("STOCK_REQUIRE_RECORDER", "true");
    try {
      const r = await post({ code: "BOX-01", kind: "in", qty: 1 });
      expect(r.status).toBe(400);
      expect((await r.json()).field).toBe("recordedBy");
      expect((await post({ code: "BOX-01", kind: "in", qty: 1, recordedBy: "   " })).status).toBe(400);
      expect((await post({ code: "BOX-01", kind: "in", qty: 1, recordedBy: "ບຸນມີ" })).status).toBe(201);
    } finally {
      vi.stubEnv("STOCK_REQUIRE_RECORDER", "");
    }
    // ເດໂມ (false) ບໍ່ບັງຄັບ
    expect((await post({ code: "BOX-01", kind: "in", qty: 1 })).status).toBe(201);
  });

  it("Idempotency-Key: ບໍ່ມີ/ຜິດ → 400; ຊ້ຳ (ຂໍ້ມູນດຽວກັນ) → 200 replay ບໍ່ສ້າງຊ້ຳ; ຊ້ຳແຕ່ຂໍ້ມູນຕ່າງ → 409", async () => {
    const before = (await stockOf("Box-02")).quantity;
    const noKey = await post({ code: "Box-02", kind: "in", qty: 3 }, { key: null });
    expect(noKey.status).toBe(400);
    expect((await noKey.json()).field).toBe("Idempotency-Key");
    expect((await post({ code: "Box-02", kind: "in", qty: 3 }, { key: "short" })).status).toBe(400);

    const key = newKey();
    const first = await post({ code: "Box-02", kind: "in", qty: 3 }, { key });
    expect(first.status).toBe(201);
    const second = await post({ code: "Box-02", kind: "in", qty: 3 }, { key });
    expect(second.status).toBe(200);
    const replay = await second.json();
    expect(replay.replay).toBe(true);
    expect(replay.movement.id).toBe((await first.json()).movement.id);
    expect((await stockOf("Box-02")).quantity).toBe(before + 3);

    const other = await post({ code: "Box-02", kind: "in", qty: 99 }, { key });
    expect(other.status).toBe(409);
    expect((await stockOf("Box-02")).quantity).toBe(before + 3);
  });

  it("Content-Type ບໍ່ແມ່ນ JSON → 415; JSON ເສຍ / ບໍ່ແມ່ນ object → 400", async () => {
    expect((await post(null, { type: "text/plain", raw: '{"code":"BOX-01","kind":"in","qty":1}' })).status).toBe(415);
    expect((await post(null, { raw: "{ບໍ່ແມ່ນ json" })).status).toBe(400);
    expect((await post([1, 2])).status).toBe(400);
  });

  it("POST ພ້ອມກັນ 10 ຄັ້ງ → ໄຟລ໌ JSON ຖືກ ແລະ ຄົງເຫຼືອຖືກ", async () => {
    const before = (await stockOf("BOX-01")).quantity;
    const rs = await Promise.all(
      Array.from({ length: 10 }, () => post({ code: "BOX-01", kind: "in", qty: 2 })),
    );
    expect(rs.every((r) => r.status === 201)).toBe(true);
    expect((await stockOf("BOX-01")).quantity).toBe(before + 20);
    const file = JSON.parse(readFileSync(path.join(dir, "data", "stock.json"), "utf8"));
    expect(Array.isArray(file.movements)).toBe(true);
    expect(readdirSync(path.join(dir, "data")).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });
});

describe("GET /api/stock/movements ແລະ GET /api/stock?code=", () => {
  it("ປະຫວັດໃໝ່ສຸດກ່ອນ ກອງຕາມລະຫັດ (ບໍ່ສົນຕົວພິມ) ແລະ limit", async () => {
    const all = await (await getMovements(getUrl("http://localhost/api/stock/movements?code=box-01"))).json();
    expect(all.movements.length).toBe(all.total);
    expect(all.movements.every((m: { code: string }) => m.code === "BOX-01")).toBe(true);
    const times = all.movements.map((m: { at: string }) => m.at);
    expect([...times].sort().reverse()).toEqual(times);
    const lim = await (await getMovements(getUrl("http://localhost/api/stock/movements?limit=2"))).json();
    expect(lim.movements).toHaveLength(2);
    expect(lim.dataMode).toBe("real");
    expect((await getMovements(getUrl("http://localhost/api/stock/movements?limit=0"))).status).toBe(400);
    expect((await getMovements(getUrl("http://localhost/api/stock/movements?code=a%20b"))).status).toBe(400);
  });

  it("?code= ລາຍການດຽວ; ບໍ່ລົງທະບຽນ → 404; ລະຫັດຜິດ → 400", async () => {
    const one = await (await getStock(getUrl("http://localhost/api/stock?code=box-01"))).json();
    expect(one.items).toHaveLength(1);
    expect(one.items[0].code).toBe("BOX-01");
    expect((await getStock(getUrl("http://localhost/api/stock?code=NOPE"))).status).toBe(404);
    expect((await getStock(getUrl("http://localhost/api/stock?code=a%20b"))).status).toBe(400);
  });
});

describe("/api/stock/settings/[code]", () => {
  it("ບໍ່ເຄີຍຕັ້ງ → ຄ່າຈາກ env (lead/safety); ປ່ຽນ env → ຄ່າໃໝ່", async () => {
    let body = await (await getSettings(getUrl("http://localhost/x"), ctx("BOX-01"))).json();
    expect(body.settings).toMatchObject({ unit: "ອັນ", leadTimeDays: 3, safetyDays: 2, reviewDays: 7, packSize: 1 });
    vi.stubEnv("STOCK_DEFAULT_LEAD_DAYS", "5");
    body = await (await getSettings(getUrl("http://localhost/x"), ctx("BOX-01"))).json();
    expect(body.settings.leadTimeDays).toBe(5);
    vi.stubEnv("STOCK_DEFAULT_LEAD_DAYS", "");
  });

  it("PUT: lead 0 ຫຼື > 365 / ບໍ່ແມ່ນເລກເຕັມ → 400 field; ຖືກ → 200 ແລ້ວ GET ເຫັນ + ໜ່ວຍໃໝ່ໃຊ້ກັບການບັນທຶກຕໍ່ໄປ", async () => {
    for (const lead of [0, 366, 1.5, "3", null]) {
      const r = await put("BOX-01", { ...settingsBody, leadTimeDays: lead });
      expect(r.status, String(lead)).toBe(400);
      expect((await r.json()).field).toBe("leadTimeDays");
    }
    expect((await put("BOX-01", { ...settingsBody, safetyDays: -1 })).status).toBe(400);
    expect((await put("BOX-01", { ...settingsBody, reviewDays: 0 })).status).toBe(400);
    expect((await put("BOX-01", { ...settingsBody, packSize: 0 })).status).toBe(400);
    expect((await put("BOX-01", { ...settingsBody, unit: "  " })).status).toBe(400);
    expect((await put("BOX-01", { ...settingsBody, leadTimeDays: 365 })).status).toBe(200);

    const ok = await put("box-01", settingsBody);
    expect(ok.status).toBe(200);
    expect((await ok.json()).settings).toMatchObject({ code: "BOX-01", unit: "ມ້ວນ", leadTimeDays: 4 });
    const got = await (await getSettings(getUrl("http://localhost/x"), ctx("BOX-01"))).json();
    expect(got.settings).toMatchObject({ unit: "ມ້ວນ", leadTimeDays: 4, packSize: 10 });
    const m = await (await post({ code: "BOX-01", kind: "in", qty: 1 })).json();
    expect(m.movement.unit).toBe("ມ້ວນ");
  });

  it("ກ່ອງບໍ່ມີ → 404; ລະຫັດຜິດ → 400; PUT ບໍ່ແມ່ນ JSON → 415", async () => {
    expect((await getSettings(getUrl("http://localhost/x"), ctx("NOPE-9"))).status).toBe(404);
    expect((await put("NOPE-9", settingsBody)).status).toBe(404);
    expect((await getSettings(getUrl("http://localhost/x"), ctx("a b"))).status).toBe(400);
    const r = await putSettings(
      new Request("http://localhost/x", { method: "PUT", headers: { "content-type": "text/plain" }, body: "{}" }),
      ctx("BOX-01"),
    );
    expect(r.status).toBe(415);
  });
});

describe("ໂໝດເດໂມ ແລະ env ຜິດ", () => {
  it("STOCK_DATA_MODE=demo → ຂຽນ data/demo/ ເທົ່ານັ້ນ, data/stock.json ບໍ່ປ່ຽນ, dataMode demo", async () => {
    const realFile = path.join(dir, "data", "stock.json");
    const before = { text: readFileSync(realFile, "utf8"), mtime: statSync(realFile).mtimeMs };
    vi.stubEnv("STOCK_DATA_MODE", "demo");
    try {
      const r = await post({ code: "BOX-01", kind: "in", qty: 5 });
      expect(r.status).toBe(201);
      expect((await r.json()).dataMode).toBe("demo");
      // ໂໝດເດໂມເລີ່ມວ່າງ — ບໍ່ເຫັນປະຫວັດຂອງຂໍ້ມູນຈິງ
      const list = await (await getStock(getUrl("http://localhost/api/stock"))).json();
      expect(list.dataMode).toBe("demo");
      expect(list.items.find((i: { code: string }) => i.code === "BOX-01").quantity).toBe(5);
    } finally {
      vi.stubEnv("STOCK_DATA_MODE", "");
    }
    expect(existsSync(path.join(dir, "data", "demo", "stock.json"))).toBe(true);
    expect(readFileSync(realFile, "utf8")).toBe(before.text);
    expect(statSync(realFile).mtimeMs).toBe(before.mtime);
  });

  it("STOCK_DATA_MODE=abc → API ຕອບ 500 ລາວ (ບໍ່ crash) ແລະ ບໍ່ຂຽນຫຍັງ", async () => {
    vi.stubEnv("STOCK_DATA_MODE", "abc");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect((await getStock(getUrl("http://localhost/api/stock"))).status).toBe(500);
      expect((await post({ code: "BOX-01", kind: "in", qty: 1 })).status).toBe(500);
    } finally {
      spy.mockRestore();
      vi.stubEnv("STOCK_DATA_MODE", "");
    }
  });

  it("app/ ບໍ່ອ່ານໄຟລ໌ກົງ (ບໍ່ມີ fs)", () => {
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && /node:fs|from "fs/.test(readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    walk(path.join(__dirname, "..", "app"));
    expect(hits).toEqual([]);
  });
});

