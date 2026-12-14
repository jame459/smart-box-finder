import "server-only";
import type { FileMeta } from "@/lib/stock/schema";
import type { StockDataMode } from "@/lib/stock/types";

// ກັນໄຟລ໌ເດໂມປົນກັບໂໝດຈິງ (ແລະ ກົງກັນຂ້າມ): ໄຟລ໌ເດໂມມີ meta.dataMode="demo" ສະເໝີ
export function assertFileMode(
  file: string,
  mode: StockDataMode,
  meta: FileMeta | undefined,
): void {
  if (mode === "real" && meta) {
    throw new Error(`ໄຟລ໌ເດໂມຢູ່ໃນໂໝດຂໍ້ມູນຈິງ — ບໍ່ອ່ານ: ${file}`);
  }
  if (mode === "demo" && !meta) {
    throw new Error(`ໄຟລ໌ນີ້ບໍ່ແມ່ນໄຟລ໌ເດໂມ (ບໍ່ມີປ້າຍ meta) — ບໍ່ອ່ານ/ບໍ່ຂຽນທັບ: ${file}`);
  }
}

export function blankMeta(mode: StockDataMode): FileMeta | undefined {
  return mode === "demo"
    ? { dataMode: "demo", simulated: true, note: "ຂໍ້ມູນຈຳລອງສຳລັບເດໂມ — ບໍ່ແມ່ນຂໍ້ມູນຈິງ" }
    : undefined;
}
