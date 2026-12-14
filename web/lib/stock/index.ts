import "server-only";
import { readStockConfig, type StockConfig } from "@/lib/env";
import { JsonOrderRepository } from "@/lib/orders/json";
import { getBoxRepository } from "@/lib/storage";
import type { BoxRepository } from "@/lib/storage/types";
import { JsonStockRepository } from "./json";
import type { OrderRepository, StockRepository } from "./types";

type Repos = { stock: StockRepository; orders: OrderRepository };

// ສ້າງຄູ່ repository ຕາມ config (real/demo ແຍກໄຟລ໌) — ໃຊ້ໃນ test ໄດ້ໂດຍໃສ່ boxes/now ເອງ
export function createStockRepositories(
  config: StockConfig,
  boxes: Pick<BoxRepository, "get">,
  now?: () => Date,
): Repos {
  return {
    stock: new JsonStockRepository({
      file: config.stockFile,
      mode: config.mode,
      boxes,
      defaults: {
        leadTimeDays: config.defaultLeadDays,
        safetyDays: config.defaultSafetyDays,
      },
      now,
    }),
    orders: new JsonOrderRepository({ file: config.ordersFile, mode: config.mode, now }),
  };
}

// ເກັບເທິງ globalThis — ໃຫ້ທຸກ route ໃຊ້ຄິວດຽວກັນ (ກັນຂຽນທັບກັນເມື່ອ bundle ແຍກໂມດູນ)
const holder = globalThis as typeof globalThis & {
  __sbfStock?: { key: string; repos: Repos };
};

function getRepos(): Repos {
  const config = readStockConfig();
  const key = [
    config.mode,
    config.stockFile,
    config.ordersFile,
    config.defaultLeadDays,
    config.defaultSafetyDays,
  ].join("|");
  if (holder.__sbfStock?.key === key) return holder.__sbfStock.repos;
  const repos = createStockRepositories(config, getBoxRepository());
  holder.__sbfStock = { key, repos };
  return repos;
}

export function getStockRepository(): StockRepository {
  return getRepos().stock;
}

export function getOrderRepository(): OrderRepository {
  return getRepos().orders;
}

// ໂໝດຂໍ້ມູນປັດຈຸບັນ (real/demo) — ໃສ່ໃນທຸກ response ເພື່ອໃຫ້ UI ສະແດງປ້າຍ "ຈຳລອງ"
export function getStockConfig(): StockConfig {
  return readStockConfig();
}

// ກວດ env ຕອນເລີ່ມ server (instrumentation-node.ts) — ຜິດ → throw
export function assertStockConfig(): StockConfig {
  return readStockConfig();
}
