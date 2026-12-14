import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getForecast } from "@/app/api/stock/forecast/route";
import { POST as postMovement } from "@/app/api/stock/movements/route";
import { getBoxRepository } from "@/lib/storage";

vi.mock("server-only", () => ({}));

let dir = "";
beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "sbf-apifc-"));
  mkdirSync(path.join(dir, "data"), { recursive: true });
  // cwd ຊີ້ໄປໂຟນເດີຊົ່ວຄາວ → data/ ຈິງຂອງໂປຣເຈັກບໍ່ຖືກແຕະ
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("BOX_JSON_FILE", path.join(dir, "data", "boxes.json"));
  vi.stubEnv("STOCK_DATA_MODE", "");
  await getBoxRepository().create({ code: "BOX-01", name: "ກະດຸມດຳ" });
  await getBoxRepository().create({ code: "BOX-02", name: "ສາຍໄຟ" });
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

let seq = 0;
async function record(body: Record<string, unknown>) {
  const res = await postMovement(
    new Request("http://localhost/api/stock/movements", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": `fc-test-key-${String(++seq).padStart(6, "0")}`,
      },
      body: JSON.stringify(body),
    }),
  );
  expect(res.status).toBe(201);
}
const get = (q = "") => getForecast(new Request(`http://localhost/api/stock/forecast${q}`));

describe("GET /api/stock/forecast", () => {
  it("ກ່ອງທີ່ບໍ່ມີປະຫວັດ → out (ຍອດ 0) ແລະ ບໍ່ພໍທຳນາຍ; ມີ dataMode + today", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.dataMode).toBe("real");
    expect(body.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const f = body.items.find((i: { code: string }) => i.code === "BOX-01");
    expect(f).toMatchObject({ status: "out", confidence: "none", quantity: 0, historyDays: 0 });
    expect(f.rop).toBeNull();
    expect(f.runOutDate).toBeNull();
  });

  it("ປັບຍອດ + ເບີກມື້ນີ້ → ຍັງທຳນາຍບໍ່ໄດ້ (ຂໍ້ມູນ 1 ມື້) ແຕ່ຄົງເຫຼືອຖືກ ແລະ ກັ່ນຕາມ ?code (ບໍ່ສົນຕົວພິມ)", async () => {
    await record({ code: "BOX-01", kind: "adjust", qty: 50 });
    await record({ code: "box-01", kind: "out", qty: 20 });
    const body = await (await get("?code=box-01")).json();
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      code: "BOX-01",
      quantity: 30,
      status: "ok",
      confidence: "none",
      historyDays: 1,
      outDays: 1,
    });
  });

  it("ລະຫັດຜິດຮູບແບບ → 400 field code; ບໍ່ມີກ່ອງ → 404", async () => {
    const bad = await get("?code=BOX%2001");
    expect(bad.status).toBe(400);
    expect((await bad.json()).field).toBe("code");
    expect((await get("?code=NOPE-9")).status).toBe(404);
  });
});
