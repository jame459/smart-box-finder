import "server-only";
import { sameBoxId } from "@/lib/boxId";
import { buildAlerts } from "@/lib/alerts";
import { forecastAll, forecastItem } from "@/lib/forecast";
import { movementsOf } from "@/lib/stock/balance";
import { getOrderRepository, getStockConfig, getStockRepository } from "@/lib/stock";
import { buildStockItems } from "@/lib/stock/items";
import { getBoxRepository } from "@/lib/storage";
import type {
  ForecastItem,
  StockDataMode,
  StockAlert,
  StockItem,
  StockMovement,
} from "@/lib/stock/types";

// ອ່ານຂໍ້ມູນຄັ້ງດຽວ: ກ່ອງ + ປະຫວັດ + ຄ່າຕັ້ງ → ລາຍການສະຕັອກ (ຄົງເຫຼືອຄິດຈາກປະຫວັດ)
async function loadSnapshot(): Promise<{
  items: StockItem[];
  movements: StockMovement[];
  dataMode: StockDataMode;
}> {
  const boxes = await getBoxRepository().list();
  const stock = getStockRepository();
  const [movements, settings] = await Promise.all([
    stock.listMovements(),
    stock.listSettings(boxes.map((b) => b.code)),
  ]);
  return {
    items: buildStockItems(boxes, movements, settings),
    movements,
    dataMode: getStockConfig().mode,
  };
}

// ລາຍການສະຕັອກທຸກກ່ອງທີ່ລົງທະບຽນ (1 ກ່ອງ = 1 ສິນຄ້າ) — ຄົງເຫຼືອຄິດຈາກປະຫວັດ
export async function listStockItems(): Promise<{ items: StockItem[]; dataMode: StockDataMode }> {
  const { items, dataMode } = await loadSnapshot();
  return { items, dataMode };
}

// ຜົນທຳນາຍທຸກລາຍການ (ສູດ 5.4) — ລະຫັດທີ່ມີໃບສັ່ງ ordered ຄ້າງ ຖືວ່າ "ສັ່ງແລ້ວ ລໍຮັບ"
export async function listForecast(now: Date = new Date()): Promise<{
  items: ForecastItem[];
  dataMode: StockDataMode;
  today: Date;
}> {
  const { items, movements, dataMode } = await loadSnapshot();
  const open = await getOrderRepository().list("ordered");
  const orderedCodes = new Set(open.flatMap((o) => o.items.map((i) => i.code)));
  return { items: forecastAll(items, movements, orderedCodes, now), dataMode, today: now };
}

// ລາຍລະອຽດ 1 ລາຍການ (ໜ້າ /stock/[code]): ລາຍການ + ຄ່າຕັ້ງ + ປະຫວັດ + ຜົນທຳນາຍ — ບໍ່ມີກ່ອງນີ້ → null
export async function getStockDetail(
  code: string,
  now: Date = new Date(),
): Promise<{
  item: StockItem;
  forecast: ForecastItem;
  movements: StockMovement[]; // ໃໝ່ສຸດກ່ອນ
  dataMode: StockDataMode;
  today: Date;
} | null> {
  const { items, movements, dataMode } = await loadSnapshot();
  const item = items.find((i) => sameBoxId(i.code, code));
  if (!item) return null;
  const open = await getOrderRepository().list("ordered");
  const hasOpenOrder = open.some((o) => o.items.some((i) => sameBoxId(i.code, item.code)));
  const forecast = forecastItem(item, movements, { today: now, hasOpenOrder });
  return {
    item,
    forecast,
    movements: movementsOf(movements, item.code).reverse(),
    dataMode,
    today: now,
  };
}

// ແຈ້ງເຕືອນສະຕັອກ (ຄິດຕອນອ່ານ) — ໝົດ > ໃກ້ໝົດ > ສັ່ງແລ້ວເກີນກຳນົດ (lib/alerts.ts)
export async function listAlerts(now: Date = new Date()): Promise<{
  alerts: StockAlert[];
  dataMode: StockDataMode;
  today: Date;
}> {
  const { items, movements, dataMode } = await loadSnapshot();
  const open = await getOrderRepository().list("ordered");
  const orderedCodes = new Set(open.flatMap((o) => o.items.map((i) => i.code)));
  const forecast = forecastAll(items, movements, orderedCodes, now);
  return { alerts: buildAlerts(forecast, open, now), dataMode, today: now };
}
