import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { forecastAll } from "@/lib/forecast";
import { JsonOrderRepository } from "@/lib/orders/json";
import { JsonStockRepository } from "@/lib/stock/json";
import { buildStockItems } from "@/lib/stock/items";
import { ordersFileSchema, stockFileSchema } from "@/lib/stock/schema";
import type { StockMovement, StockSettings } from "@/lib/stock/types";
import { JsonBoxRepository } from "@/lib/storage/json";
import { assertDemoDir, buildDemoData, DEMO_FILES, DEMO_ITEMS, seedDemo } from "../scripts/seed-demo-stock.mjs";
import { memoryBoxes } from "./stock.contract";

vi.mock("server-only", () => ({}));

const SCRIPT = path.join(__dirname, "..", "scripts", "seed-demo-stock.mjs");
const TODAY = new Date(2026, 11, 14, 10, 0, 0); // 14 ທ.ວ. 2026 (ເວລາທ້ອງຖິ່ນ)

const dirs: string[] = [];
function tmpCwd(): string {
  const d = mkdtempSync(path.join(tmpdir(), "sbf-seed-"));
  dirs.push(d);
  return d;
}
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

type Mv = { code: string; kind: string; qty: number; at: string };

describe("buildDemoData", () => {
  const data = buildDemoData(TODAY);

  it("ຄືເກົ່າທຸກ byte ເມື່ອວັນທີດຽວກັນ (seed ຄົງທີ່)", () => {
    expect(JSON.stringify(buildDemoData(new Date(2026, 11, 14, 23, 59)))).toBe(JSON.stringify(data));
  });

  it("ມີ 11 ກ່ອງ: BOX-01…06 ກົງກັບຊ່ອງ mock + ກ່ອງນອກຊັ້ນ; ຊື່ເປັນລາວ; ໃບສັ່ງ ordered 1 ໃບ", () => {
    const codes = data.boxes.boxes.map((b: { code: string }) => b.code);
    expect(codes).toEqual(DEMO_ITEMS.map((i) => i.code));
    for (let i = 1; i <= 6; i++) expect(codes).toContain(`BOX-0${i}`);
    expect(codes.length).toBeGreaterThanOrEqual(10);
    for (const b of data.boxes.boxes) expect(b.name).toMatch(/[຀-໿]/);
    expect(data.orders.orders).toHaveLength(1);
    expect(data.orders.orders[0].status).toBe("ordered");
  });

  it("ໄຟລ໌ມີປ້າຍ meta ຈຳລອງ + ຜ່ານ schema ຂອງ adapter", () => {
    expect(data.stock.meta).toMatchObject({ dataMode: "demo", simulated: true, generatedFor: "2026-12-14" });
    expect(stockFileSchema.safeParse(data.stock).success).toBe(true);
    expect(ordersFileSchema.safeParse(data.orders).success).toBe(true);
  });

  it("ຄົງເຫຼືອບໍ່ຕິດລົບຕະຫຼອດ 30 ມື້ ແລະ ລຽງຕາມເວລາ", () => {
    const by = new Map<string, Mv[]>();
    for (const m of data.stock.movements as Mv[]) by.set(m.code, [...(by.get(m.code) ?? []), m]);
    for (const [code, list] of by) {
      let b = 0;
      for (const m of list) {
        b = m.kind === "adjust" ? m.qty : m.kind === "in" ? b + m.qty : b - m.qty;
        expect(b, code).toBeGreaterThanOrEqual(0);
      }
    }
    const ats = (data.stock.movements as Mv[]).map((m) => m.at);
    expect([...ats].sort()).toEqual(ats);
    expect(new Set((data.stock.movements as { id: string }[]).map((m) => m.id)).size).toBe(data.stock.movements.length);
  });

  it("ກະຈາຍສະຖານະ (ດ້ວຍ forecast ຈິງ lib/forecast.ts): ok ຫຼາຍສຸດ, low 2, out 1, ordered 1, confidence none 1", () => {
    const items = buildStockItems(
      data.boxes.boxes,
      data.stock.movements as StockMovement[],
      data.stock.settings as StockSettings[],
    );
    const orderedCodes = new Set<string>(
      (data.orders.orders as { status: string; items: { code: string }[] }[])
        .filter((o) => o.status === "ordered")
        .flatMap((o) => o.items.map((i) => i.code)),
    );
    const result = forecastAll(items, data.stock.movements as StockMovement[], orderedCodes, TODAY);
    const byCode = new Map(result.map((f) => [f.code, f]));
    const counts: Record<string, number> = { ok: 0, low: 0, out: 0, ordered: 0 };
    for (const f of result) counts[f.status]++;
    expect(counts.low).toBe(2);
    expect(counts.out).toBe(1);
    expect(counts.ordered).toBe(1);
    expect(counts.ok).toBeGreaterThan(counts.low + counts.out + counts.ordered);
    // low = BOX-02 ສາຍໄຟ + BOX-07 ເຂັມຈັກ; out = BOX-04 ເທບກາວ; ordered = BOX-05 ຊິບ
    expect(["BOX-02", "BOX-07"].map((c) => byCode.get(c)?.status)).toEqual(["low", "low"]);
    expect(byCode.get("BOX-04")?.status).toBe("out");
    expect(byCode.get("BOX-05")?.status).toBe("ordered");
    // confidence none ມີ 1 ລາຍການ = ສິນຄ້າໃໝ່ BOX-11 (ປະຫວັດ 3 ມື້)
    const none = result.filter((f) => f.confidence === "none");
    expect(none.map((f) => f.code)).toEqual(["BOX-11"]);
    expect(byCode.get("BOX-11")?.historyDays).toBe(3);
    expect(byCode.get("BOX-11")?.runOutDate).toBeNull();
    // ລາຍການອື່ນທັງໝົດມີຂໍ້ມູນ ≥ 28 ມື້ → ຄວາມໝັ້ນໃຈສູງ ແລະ ມີວັນໝົດ (ຍົກເວັ້ນ out)
    for (const f of result.filter((x) => x.code !== "BOX-11")) {
      expect(f.confidence, f.code).toBe("high");
      if (f.status !== "out") expect(f.runOutDate, f.code).not.toBeNull();
    }
  });

  it("ປະຫວັດ 30 ມື້ ມີການເບີກ; ວັນອາທິດພັກ", () => {
    const first = new Date((data.stock.movements as Mv[])[0].at);
    const days = Math.round((TODAY.getTime() - first.getTime()) / 86400000);
    expect(days).toBeGreaterThanOrEqual(30);
    const sundayOuts = (data.stock.movements as Mv[]).filter(
      (m) => m.kind === "out" && new Date(m.at).getDay() === 0,
    );
    expect(sundayOuts).toHaveLength(0);
  });

  it("adapter ອ່ານໄຟລ໌ເດໂມໄດ້ (ໂໝດ demo)", async () => {
    const cwd = tmpCwd();
    const { target } = seedDemo({ dir: path.join(cwd, "data", "demo"), today: TODAY });
    const stock = new JsonStockRepository({
      file: path.join(target, "stock.json"),
      mode: "demo",
      boxes: memoryBoxes(DEMO_ITEMS.map((i) => i.code)),
      defaults: { leadTimeDays: 3, safetyDays: 2 },
    });
    expect((await stock.listMovements()).length).toBe(data.stock.movements.length);
    expect((await stock.getSettings("BOX-02")).unit).toBe("ແມັດ");
    const orders = new JsonOrderRepository({ file: path.join(target, "orders.json"), mode: "demo" });
    expect(await orders.list("ordered")).toHaveLength(1);
    const boxes = new JsonBoxRepository(path.join(target, "boxes.json"));
    expect((await boxes.list()).length).toBe(DEMO_ITEMS.length);
    expect((await boxes.get("box-01"))?.name).toContain("ກະດຸມ");
    // ຂຽນໄດ້ຕໍ່ ແລະ ຄົງເຫຼືອຖືກ (BOX-04 = ໝົດ → ເບີກບໍ່ໄດ້)
    const r = await stock.addMovement({ code: "BOX-04", kind: "out", qty: 1, via: "form" }, "key-out-0001");
    expect(r).toMatchObject({ ok: false, reason: "insufficient", available: 0 });
  });
});

describe("seedDemo / demo:reset", () => {
  it("assertDemoDir ຍອມສະເພາະ .../data/demo", () => {
    expect(() => assertDemoDir("/x/data/demo")).not.toThrow();
    for (const bad of ["/x/data", "/x/demo", "/x/data/demo2", "/x/data/real/demo", "/", "/x/data/demo/../.."]) {
      expect(() => assertDemoDir(bad), bad).toThrow(/data\/demo/);
    }
  });

  it("ຂຽນ 3 ໄຟລ໌ໃນ data/demo ເທົ່ານັ້ນ — data/boxes.json ແລະ data/stock.json ບໍ່ປ່ຽນ (ເນື້ອຫາ + mtime); reset 2 ຄັ້ງຄືກັນທຸກ byte", () => {
    const cwd = tmpCwd();
    mkdirSync(path.join(cwd, "data"), { recursive: true });
    const realBoxes = path.join(cwd, "data", "boxes.json");
    const realStock = path.join(cwd, "data", "stock.json");
    writeFileSync(realBoxes, JSON.stringify({ boxes: [{ code: "G123", name: "ກະດຸມ", createdAt: "x" }] }));
    writeFileSync(realStock, JSON.stringify({ movements: [], settings: [], keys: {} }));
    const snap = (f: string) => ({ t: readFileSync(f, "utf8"), m: statSync(f).mtimeMs });
    const before = { b: snap(realBoxes), s: snap(realStock) };

    const dir = path.join(cwd, "data", "demo");
    seedDemo({ dir, reset: true, today: TODAY });
    const first = DEMO_FILES.map((f) => readFileSync(path.join(dir, f), "utf8"));
    seedDemo({ dir, reset: true, today: TODAY });
    const second = DEMO_FILES.map((f) => readFileSync(path.join(dir, f), "utf8"));
    expect(second).toEqual(first);

    expect(snap(realBoxes)).toEqual(before.b);
    expect(snap(realStock)).toEqual(before.s);
    expect(existsSync(path.join(cwd, "data", "orders.json"))).toBe(false);
  });

  it("reset ລຶບໄຟລ໌ເດໂມເກົ່າ (ເຊັ່ນ ປະຫວັດທີ່ທົດລອງບັນທຶກ) ແລ້ວສ້າງໃໝ່", () => {
    const cwd = tmpCwd();
    const dir = path.join(cwd, "data", "demo");
    seedDemo({ dir, today: TODAY });
    const f = path.join(dir, "stock.json");
    const data = JSON.parse(readFileSync(f, "utf8"));
    data.movements.push({ ...data.movements[0], id: "extra" });
    writeFileSync(f, JSON.stringify(data));
    seedDemo({ dir, reset: true, today: TODAY });
    expect(JSON.parse(readFileSync(f, "utf8")).movements.some((m: { id: string }) => m.id === "extra")).toBe(false);
  });

  it("ສະຄຣິບ CLI: ແລ່ນໃນ cwd ຊົ່ວຄາວ → ສ້າງ data/demo; --dir ./data → ປະຕິເສດ (exit 1) ແລະ ບໍ່ສ້າງຫຍັງ", () => {
    const cwd = tmpCwd();
    const run = (...args: string[]) =>
      execFileSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: "utf8", stdio: "pipe" });
    run("--reset");
    const a = readFileSync(path.join(cwd, "data", "demo", "stock.json"), "utf8");
    run("--reset");
    expect(readFileSync(path.join(cwd, "data", "demo", "stock.json"), "utf8")).toBe(a);

    const bad = mkdtempSync(path.join(tmpdir(), "sbf-seedbad-"));
    dirs.push(bad);
    expect(() =>
      execFileSync(process.execPath, [SCRIPT, "--dir", "./data"], { cwd: bad, stdio: "pipe" }),
    ).toThrow();
    expect(existsSync(path.join(bad, "data"))).toBe(false);
  });
});
