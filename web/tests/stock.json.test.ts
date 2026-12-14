import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { readStockConfig } from "@/lib/env";
import { JsonOrderRepository } from "@/lib/orders/json";
import { createStockRepositories } from "@/lib/stock";
import { JsonStockRepository } from "@/lib/stock/json";
import { runOrderRepositoryContract } from "./orders.contract";
import { DEFAULTS, memoryBoxes, runStockRepositoryContract } from "./stock.contract";

// server-only ໂຍນ error ເມື່ອ import ນອກ server — ໃນ test ປ່ຽນເປັນຫວ່າງ
vi.mock("server-only", () => ({}));

const dirs: string[] = [];
function tmpDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "sbf-stock-"));
  dirs.push(dir);
  return dir;
}
function tmpFile(name: string): string {
  return path.join(tmpDir(), "nested", name);
}
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const stockRepo = (file: string, mode: "real" | "demo" = "real") =>
  new JsonStockRepository({
    file,
    mode,
    boxes: memoryBoxes(["BOX-01"]),
    defaults: DEFAULTS,
  });

runStockRepositoryContract(
  "json",
  (boxes) =>
    new JsonStockRepository({ file: tmpFile("stock.json"), mode: "real", boxes, defaults: DEFAULTS }),
);
runOrderRepositoryContract(
  "json",
  () => new JsonOrderRepository({ file: tmpFile("orders.json"), mode: "real" }),
);

describe("JsonStockRepository ສະເພາະ adapter", () => {
  it("ໄຟລ໌ເສຍ → throw ແລະ ບໍ່ຂຽນທັບ", async () => {
    const file = tmpFile("stock.json");
    const repo = stockRepo(file);
    await repo.addMovement({ code: "BOX-01", kind: "in", qty: 1, via: "form" }, "key-in-00001");
    writeFileSync(file, "{ບໍ່ແມ່ນ json");
    await expect(repo.listMovements()).rejects.toThrow();
    await expect(
      repo.addMovement({ code: "BOX-01", kind: "in", qty: 1, via: "form" }, "key-in-00002"),
    ).rejects.toThrow();
    expect(readFileSync(file, "utf8")).toBe("{ບໍ່ແມ່ນ json");
  });

  it("ຮູບແບບໄຟລ໌ບໍ່ຖືກ (ຂາດ movements) → throw", async () => {
    const file = tmpFile("stock.json");
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ hello: 1 }));
    await expect(stockRepo(file).listMovements()).rejects.toThrow(/ຮູບແບບບໍ່ຖືກ/);
  });

  it("ຂຽນພ້ອມກັນ 10 ຄັ້ງ → ໄຟລ໌ເປັນ JSON ຖືກ ແລະ ບໍ່ມີ .tmp ຄ້າງ", async () => {
    const file = tmpFile("stock.json");
    const repo = stockRepo(file);
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        repo.addMovement({ code: "BOX-01", kind: "in", qty: 1, via: "form" }, `key-par-${i}000`),
      ),
    );
    expect(JSON.parse(readFileSync(file, "utf8")).movements).toHaveLength(10);
    expect(existsSync(`${file}.${process.pid}.tmp`)).toBe(false);
  });

  it("ໂໝດຈິງ: ໄຟລ໌ເດໂມ (ມີ meta) → ປະຕິເສດ; ໂໝດເດໂມ: ໄຟລ໌ຈິງ (ບໍ່ມີ meta) → ປະຕິເສດ", async () => {
    const demoFile = tmpFile("stock.json");
    await stockRepo(demoFile, "demo").addMovement(
      { code: "BOX-01", kind: "in", qty: 1, via: "form" },
      "key-in-00001",
    );
    expect(JSON.parse(readFileSync(demoFile, "utf8")).meta).toMatchObject({
      dataMode: "demo",
      simulated: true,
    });
    await expect(stockRepo(demoFile, "real").listMovements()).rejects.toThrow(/ເດໂມ/);

    const realFile = tmpFile("stock.json");
    await stockRepo(realFile, "real").addMovement(
      { code: "BOX-01", kind: "in", qty: 1, via: "form" },
      "key-in-00001",
    );
    expect(JSON.parse(readFileSync(realFile, "utf8")).meta).toBeUndefined();
    await expect(stockRepo(realFile, "demo").listMovements()).rejects.toThrow(/ບໍ່ແມ່ນໄຟລ໌ເດໂມ/);
  });
});

describe("readStockConfig", () => {
  const cwd = path.resolve("/tmp-sbf-cwd");
  it("ຄ່າເລີ່ມຕົ້ນ: real, data/stock.json, lead 3, safety 2, ບໍ່ບັງຄັບຊື່ຜູ້ບັນທຶກ", () => {
    const c = readStockConfig({}, cwd);
    expect(c).toMatchObject({
      mode: "real",
      storage: "json",
      defaultLeadDays: 3,
      defaultSafetyDays: 2,
      requireRecorder: false,
    });
    expect(c.stockFile).toBe(path.join(cwd, "data", "stock.json"));
    expect(c.ordersFile).toBe(path.join(cwd, "data", "orders.json"));
  });
  it("demo → data/demo/*.json", () => {
    const c = readStockConfig({ STOCK_DATA_MODE: "demo" }, cwd);
    expect(c.stockFile).toBe(path.join(cwd, "data", "demo", "stock.json"));
    expect(c.ordersFile).toBe(path.join(cwd, "data", "demo", "orders.json"));
    expect(c.expectedBoxFile).toBe(path.join(cwd, "data", "demo", "boxes.json"));
  });
  it("mode ບໍ່ຮູ້ຈັກ / storage ບໍ່ຮູ້ຈັກ → error ຊັດເຈນ", () => {
    expect(() => readStockConfig({ STOCK_DATA_MODE: "abc" })).toThrow(/STOCK_DATA_MODE="abc"/);
    expect(() => readStockConfig({ STOCK_STORAGE: "abc" })).toThrow(/STOCK_STORAGE="abc"/);
  });
  it("VERCEL=1 → error", () => {
    expect(() => readStockConfig({ VERCEL: "1" })).toThrow(/VERCEL/);
  });
  it("ຄ່າມື້ + ບັງຄັບຊື່ຜູ້ບັນທຶກ", () => {
    const c = readStockConfig(
      { STOCK_DEFAULT_LEAD_DAYS: "5", STOCK_DEFAULT_SAFETY_DAYS: "0", STOCK_REQUIRE_RECORDER: "true" },
      cwd,
    );
    expect(c).toMatchObject({ defaultLeadDays: 5, defaultSafetyDays: 0, requireRecorder: true });
    expect(() => readStockConfig({ STOCK_DEFAULT_LEAD_DAYS: "0" })).toThrow(/STOCK_DEFAULT_LEAD_DAYS/);
    expect(() => readStockConfig({ STOCK_DEFAULT_LEAD_DAYS: "abc" })).toThrow();
    expect(() => readStockConfig({ STOCK_REQUIRE_RECORDER: "yes" })).toThrow(/STOCK_REQUIRE_RECORDER/);
  });
});

describe("ຂໍ້ມູນຈິງ / ເດໂມ ແຍກກັນ (5.5)", () => {
  function setupCwd() {
    const cwd = tmpDir();
    mkdirSync(path.join(cwd, "data"), { recursive: true });
    const real = path.join(cwd, "data", "stock.json");
    const realOrders = path.join(cwd, "data", "orders.json");
    writeFileSync(real, JSON.stringify({ movements: [], settings: [], keys: {} }));
    writeFileSync(realOrders, JSON.stringify({ orders: [], keys: {} }));
    const snap = (f: string) => ({ text: readFileSync(f, "utf8"), mtime: statSync(f).mtimeMs });
    return { cwd, real, realOrders, snap };
  }
  const boxes = memoryBoxes(["BOX-01"]);

  it("ໂໝດເດໂມ ຂຽນສະເພາະ data/demo/ — data/stock.json ແລະ data/orders.json ບໍ່ປ່ຽນ (ເນື້ອຫາ + mtime)", async () => {
    const { cwd, real, realOrders, snap } = setupCwd();
    const before = { stock: snap(real), orders: snap(realOrders) };
    const repos = createStockRepositories(readStockConfig({ STOCK_DATA_MODE: "demo" }, cwd), boxes);
    await repos.stock.addMovement({ code: "BOX-01", kind: "in", qty: 5, via: "form" }, "key-in-00001");
    await repos.stock.saveSettings({
      code: "BOX-01", unit: "ອັນ", leadTimeDays: 3, safetyDays: 2, reviewDays: 7, packSize: 1,
    });
    await repos.orders.create({ items: [{ code: "BOX-01", name: "x", qty: 1, unit: "ອັນ" }] }, "key-order-0001");
    expect(snap(real)).toEqual(before.stock);
    expect(snap(realOrders)).toEqual(before.orders);
    expect(existsSync(path.join(cwd, "data", "demo", "stock.json"))).toBe(true);
    expect(existsSync(path.join(cwd, "data", "demo", "orders.json"))).toBe(true);
  });

  it("ໂໝດຈິງ ບໍ່ອ່ານ/ບໍ່ຂຽນ data/demo/ — ບໍ່ເຫັນຂໍ້ມູນເດໂມ", async () => {
    const { cwd } = setupCwd();
    const demo = createStockRepositories(readStockConfig({ STOCK_DATA_MODE: "demo" }, cwd), boxes);
    await demo.stock.addMovement({ code: "BOX-01", kind: "in", qty: 5, via: "form" }, "key-in-00001");
    const demoFile = path.join(cwd, "data", "demo", "stock.json");
    const demoBefore = { text: readFileSync(demoFile, "utf8"), mtime: statSync(demoFile).mtimeMs };

    const real = createStockRepositories(readStockConfig({}, cwd), boxes);
    expect(await real.stock.listMovements()).toEqual([]);
    await real.stock.addMovement({ code: "BOX-01", kind: "in", qty: 9, via: "form" }, "key-in-00002");
    expect(readFileSync(demoFile, "utf8")).toBe(demoBefore.text);
    expect(statSync(demoFile).mtimeMs).toBe(demoBefore.mtime);
    expect(JSON.parse(readFileSync(path.join(cwd, "data", "stock.json"), "utf8")).movements).toHaveLength(1);
  });
});
