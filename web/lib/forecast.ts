// ການທຳນາຍສະຕັອກ (ຫົວຂໍ້ 5.4 ຂອງ CHATBOT_PLAN) — ຟັງຊັນລ້ວນ (pure) ບໍ່ມີ I/O ບໍ່ໃຊ້ LLM ບໍ່ແມ່ນ machine learning
// ຄິດຈາກຄ່າສະເລ່ຍການເບີກຕໍ່ມື້ + ຈຸດສັ່ງຊື້ (ROP) ແລ້ວບອກລະດັບຄວາມໝັ້ນໃຈຕາມຈຳນວນມື້ຂອງຂໍ້ມູນ
import { roundQty, movementsOf } from "@/lib/stock/balance";
import type {
  ForecastItem,
  StockItem,
  StockMovement,
} from "@/lib/stock/types";

// ເກນທັງໝົດຢູ່ບ່ອນດຽວ (ແກ້ບ່ອນນີ້ບ່ອນດຽວ)
export const FORECAST_RULES = {
  windowMaxDays: 28, // ຄິດຄ່າສະເລ່ຍຈາກ 28 ມື້ຫຼ້າສຸດ (ຫຼື ເທົ່າທີ່ມີ)
  minHistoryDays: 7, // ຂໍ້ມູນ < 7 ມື້ → ຍັງທຳນາຍບໍ່ໄດ້
  minOutDays: 3, // ມື້ທີ່ມີການເບີກ < 3 ມື້ → ຍັງທຳນາຍບໍ່ໄດ້
  lowBelowDays: 14, // < 14 ມື້ = ຕ່ຳ
  mediumBelowDays: 28, // < 28 ມື້ = ກາງ; ນອກນັ້ນ = ສູງ
} as const;

// ເຂດເວລາຂອງໂຮງງານ (ວຽງຈັນ UTC+7 ບໍ່ມີ DST) — "ມື້" ນັບຕາມເຂດນີ້ ບໍ່ຂຶ້ນກັບເຂດເວລາຂອງ server
const TZ_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// ເລກມື້ (ນັບຈາກ 1970-01-01 ຕາມເວລາວຽງຈັນ)
export function dayNumber(value: Date | string | number): number {
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((ms + TZ_OFFSET_MS) / DAY_MS);
}

// ເລກມື້ → "YYYY-MM-DD"
export function dayToIso(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

// "YYYY-MM-DD" → "DD/MM/YYYY" ສຳລັບສະແດງ
export function formatIsoDay(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export type ForecastOptions = {
  today: Date;
  // ມີໃບສັ່ງຊື້ສະຖານະ ordered ຂອງລາຍການນີ້ຢູ່ (ລໍຮັບ)
  hasOpenOrder?: boolean;
};

function round(n: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

// ລະດັບຄວາມໝັ້ນໃຈຕາມຈຳນວນມື້ຂໍ້ມູນ + ຈຳນວນມື້ທີ່ມີການເບີກ
export function confidenceOf(historyDays: number, outDays: number): ForecastItem["confidence"] {
  if (historyDays < FORECAST_RULES.minHistoryDays || outDays < FORECAST_RULES.minOutDays) {
    return "none";
  }
  if (historyDays < FORECAST_RULES.lowBelowDays) return "low";
  if (historyDays < FORECAST_RULES.mediumBelowDays) return "medium";
  return "high";
}

// ຄິດຜົນທຳນາຍຂອງ 1 ລາຍການ — movements ເປັນຂອງລາຍການນີ້ (ຖ້າປົນລະຫັດອື່ນ ຈະກັ່ນໃຫ້)
export function forecastItem(
  item: StockItem,
  movements: readonly StockMovement[],
  opts: ForecastOptions,
): ForecastItem {
  const own = movementsOf(movements, item.code);
  const todayDay = dayNumber(opts.today);
  const { leadTimeDays, safetyDays, reviewDays, packSize } = item.settings;

  // historyDays = ຈາກມື້ຂອງການເຄື່ອນໄຫວທຳອິດ ຫາ ມື້ນີ້ (≥ 1 ເມື່ອມີປະຫວັດ; ບໍ່ມີປະຫວັດ = 0)
  let firstDay = Number.POSITIVE_INFINITY;
  for (const m of own) firstDay = Math.min(firstDay, dayNumber(m.at));
  const historyDays = own.length === 0 ? 0 : Math.max(1, todayDay - firstDay);
  const window = Math.min(historyDays, FORECAST_RULES.windowMaxDays);

  // ການເບີກໃນ window (ອາຍຸ 0..window ມື້; ເວລາໃນອະນາຄົດ ນັບເປັນມື້ນີ້)
  let outTotal = 0;
  const outDaySet = new Set<number>();
  for (const m of own) {
    if (m.kind !== "out") continue;
    const day = dayNumber(m.at);
    const age = Math.max(0, todayDay - day);
    if (age > window) continue;
    outTotal += m.qty;
    outDaySet.add(day);
  }
  const outDays = outDaySet.size;

  const avgDaily = window > 0 ? outTotal / window : 0;
  const confidence = confidenceOf(historyDays, outDays);
  const predictable = confidence !== "none";
  const quantity = item.quantity;

  // ROP / ວັນໝົດ / ຈຳນວນແນະນຳ — ບໍ່ສະແດງເມື່ອຂໍ້ມູນບໍ່ພໍ (confidence none)
  const rop = predictable ? avgDaily * leadTimeDays + avgDaily * safetyDays : null;
  const rawDaysLeft = predictable && avgDaily > 0 ? quantity / avgDaily : null;
  const runOutDate =
    rawDaysLeft === null ? null : dayToIso(todayDay + Math.floor(rawDaysLeft));
  let suggestQty: number | null = null;
  if (predictable) {
    const need = avgDaily * (leadTimeDays + reviewDays + safetyDays) - quantity;
    // ລົບ 1e-9 ກັນເລກທົດສະນິຍົມຄາດເຄື່ອນ (ເຊັ່ນ 3.0000000001 ຖືກປັດຂຶ້ນເປັນ 4)
    suggestQty = need <= 1e-9 ? 0 : Math.ceil(need / packSize - 1e-9) * packSize;
  }

  // ລຳດັບ: ໝົດ (ຮູ້ຈາກຍອດ ສະແດງສະເໝີ) > ສັ່ງແລ້ວ > ໃກ້ໝົດ (ຕ້ອງທຳນາຍໄດ້) > ພໍໃຊ້
  let status: ForecastItem["status"];
  if (quantity <= 0) status = "out";
  else if (opts.hasOpenOrder) status = "ordered";
  else if (rop !== null && quantity <= rop) status = "low";
  else status = "ok";

  return {
    code: item.code,
    name: item.name,
    unit: item.unit,
    quantity,
    avgDaily: roundQty(avgDaily),
    daysLeft: rawDaysLeft === null ? null : round(rawDaysLeft, 2),
    rop: rop === null ? null : roundQty(rop),
    runOutDate,
    suggestQty,
    status,
    confidence,
    historyDays,
    outDays,
    leadTimeDays,
  };
}

// ຄິດທຸກລາຍການພ້ອມກັນ (orderedCodes = ລະຫັດທີ່ມີໃບສັ່ງ ordered ຄ້າງຢູ່)
export function forecastAll(
  items: readonly StockItem[],
  movements: readonly StockMovement[],
  orderedCodes: ReadonlySet<string>,
  today: Date,
): ForecastItem[] {
  const ordered = new Set([...orderedCodes].map((c) => c.toLowerCase()));
  return items.map((item) =>
    forecastItem(item, movements, {
      today,
      hasOpenOrder: ordered.has(item.code.toLowerCase()),
    }),
  );
}

// ຄວາມຮີບດ່ວນ (ນ້ອຍ = ຮີບກວ່າ) ໃຊ້ລຽງລາຍການ: ໝົດ > ໃກ້ໝົດ > ສັ່ງແລ້ວ > ພໍໃຊ້
export const STATUS_ORDER: Record<ForecastItem["status"], number> = {
  out: 0,
  low: 1,
  ordered: 2,
  ok: 3,
};
