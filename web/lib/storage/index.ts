import "server-only";
import { readStorageConfig } from "@/lib/env";
import { JsonBoxRepository } from "./json";
import type { BoxRepository } from "./types";

let cached: BoxRepository | null = null;

// ຈຸດດຽວທີ່ໜ້າເວັບ/API ໃຊ້ເອົາ repository — ເລືອກ adapter ຈາກ BOX_STORAGE
// ເພີ່ມ adapter ໃໝ່: ຂຽນ class implement BoxRepository ແລ້ວເພີ່ມ case ລຸ່ມນີ້ (ແລະໃນ lib/env.ts)
export function getBoxRepository(): BoxRepository {
  if (cached) return cached;
  const config = readStorageConfig();
  switch (config.kind) {
    case "json":
      cached = new JsonBoxRepository(config.jsonFile);
      return cached;
  }
}

// ກວດ env ຕອນເລີ່ມ server (instrumentation.ts) — ຜິດ → server ບໍ່ເລີ່ມ
export function assertStorageConfig(): void {
  readStorageConfig();
}
