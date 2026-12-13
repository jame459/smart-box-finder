import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { readStorageConfig } from "@/lib/env";
import { JsonBoxRepository } from "@/lib/storage/json";
import { runBoxRepositoryContract } from "./storage.contract";

// server-only ໂຍນ error ເມື່ອ import ນອກ server — ໃນ test ປ່ຽນເປັນຫວ່າງ
vi.mock("server-only", () => ({}));

const dirs: string[] = [];
function tmpFile(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "sbf-boxes-"));
  dirs.push(dir);
  return path.join(dir, "nested", "boxes.json");
}
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

runBoxRepositoryContract("json", () => new JsonBoxRepository(tmpFile()));

describe("JsonBoxRepository ສະເພາະ adapter", () => {
  it("ໄຟລ໌ຖືກລຶບກາງທາງ → list ວ່າງ (ບໍ່ error)", async () => {
    const file = tmpFile();
    const repo = new JsonBoxRepository(file);
    await repo.create({ code: "BOX-01", name: "ກະດຸມດຳ" });
    rmSync(file);
    expect(await repo.list()).toEqual([]);
  });

  it("ຂຽນພ້ອມກັນ 10 ຄັ້ງ → ໄຟລ໌ເປັນ JSON ຖືກຕ້ອງ ແລະ ບໍ່ມີ .tmp ຄ້າງ", async () => {
    const file = tmpFile();
    const repo = new JsonBoxRepository(file);
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        repo.create({ code: `C-${i}`, name: `ກ່ອງ ${i}` }),
      ),
    );
    const data = JSON.parse(readFileSync(file, "utf8"));
    expect(data.boxes).toHaveLength(10);
    expect(existsSync(`${file}.${process.pid}.tmp`)).toBe(false);
  });

  it("ໄຟລ໌ເສຍ → throw ແລະ ບໍ່ຂຽນທັບ", async () => {
    const file = tmpFile();
    const repo = new JsonBoxRepository(file);
    await repo.create({ code: "BOX-01", name: "x" });
    writeFileSync(file, "{ບໍ່ແມ່ນ json");
    await expect(repo.list()).rejects.toThrow();
    await expect(repo.create({ code: "BOX-02", name: "y" })).rejects.toThrow();
    expect(readFileSync(file, "utf8")).toBe("{ບໍ່ແມ່ນ json");
  });
});

describe("readStorageConfig", () => {
  it("ຄ່າເລີ່ມຕົ້ນ = json", () => {
    expect(readStorageConfig({})).toEqual({ kind: "json", jsonFile: "./data/boxes.json" });
  });
  it("BOX_STORAGE=abc → error ຊັດເຈນ", () => {
    expect(() => readStorageConfig({ BOX_STORAGE: "abc" })).toThrow(/BOX_STORAGE="abc"/);
  });
  it("VERCEL=1 + json → error", () => {
    expect(() => readStorageConfig({ BOX_STORAGE: "json", VERCEL: "1" })).toThrow(/VERCEL/);
    expect(() => readStorageConfig({ VERCEL: "1" })).toThrow(/VERCEL/);
  });
  it("BOX_JSON_FILE ປ່ຽນໄດ້", () => {
    expect(readStorageConfig({ BOX_JSON_FILE: "./x.json" }).jsonFile).toBe("./x.json");
  });
});
