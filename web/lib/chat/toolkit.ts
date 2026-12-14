import type { z } from "zod";
import type { ChatCard, ToolName } from "@/lib/chat/events";
import type { BoxRepository } from "@/lib/storage/types";
import type { ForecastItem, StockAlert, StockDataMode } from "@/lib/stock/types";
import type { SlotsResponse } from "@/lib/types";

// ປະຕູອ່ານສະຕັອກ (ອ່ານຢ່າງດຽວ) — tool 7–10 ໃຊ້; ຂອງຈິງມາຈາກ lib/stock/service, test ໃສ່ຕົວປອມ
export type StockPort = {
  forecast(): Promise<{ items: ForecastItem[]; dataMode: StockDataMode }>;
  alerts(): Promise<{ alerts: StockAlert[]; dataMode: StockDataMode }>;
};

// ===== ໂຄງຂອງ tool (ຫົວຂໍ້ 3.2 / 4.1) — ບໍ່ມີ I/O ໃນໄຟລ໌ນີ້ =====
// ກົດ: tool ອ່ານຢ່າງດຽວ ຫຼື ສ້າງຮ່າງ; ຫ້າມຂຽນຂໍ້ມູນໂດຍກົງ; ຜ່ານ repository ທີ່ໄດ້ຮັບທາງ ToolContext ເທົ່ານັ້ນ

// ສິ່ງທີ່ tool ໄດ້ຮັບ (ຟັງຊັນ pure ຮັບ repo ເປັນ argument → test ໃສ່ຕົວປອມໄດ້ ບໍ່ຕ້ອງອ່ານໄຟລ໌)
export type ToolContext = {
  // ວັນທີປັດຈຸບັນ YYYY-MM-DD (ເວລາວຽງຈັນ) — ບອກ LLM/ແມ່ແບບ ບໍ່ໃສ່ໃນ system instruction
  today: string;
  boxes: Pick<BoxRepository, "get" | "list">;
  // ອ່ານສະຖານະ 6 ຊ່ອງ (ອາດ throw ຖ້າອ່ານບໍ່ໄດ້)
  readSlots: () => Promise<SlotsResponse>;
  // ບໍ່ມີ = tool ສະຕັອກໃຊ້ບໍ່ໄດ້ (ເຊັ່ນ test ຂອງ tool 1–6)
  stock?: StockPort;
};

export type ToolDef<I = unknown, O = unknown> = {
  name: ToolName;
  description: string;
  // zod schema ກວດ input; gemini/anthropic ແປງເປັນ JSON schema ໃນ adapter ຂອງຕົນ
  input: z.ZodType<I>;
  run(input: I, ctx: ToolContext): Promise<O>;
  // ແປງຜົນເປັນບັດ (ບໍ່ມີ = ບໍ່ມີບັດ) — ບັດມາຈາກຜົນຂອງ server ສະເໝີ (ກົດ 0.7)
  toCards?(output: O): ChatCard[];
};

// ຕົວຊ່ວຍກຳນົດ tool ໃຫ້ type ຖືກ
export function defineTool<I, O>(def: ToolDef<I, O>): ToolDef<I, O> {
  return def;
}

// ອັກສອນຄວບຄຸມ + ຕົວຄວບຄຸມທິດທາງຂໍ້ຄວາມ — ລຶບອອກ
// ໝາຍເຫດ: ບໍ່ລຶບ ZWSP (U+200B) ເພາະພາສາລາວໃຊ້ຄັ່ນຄຳ
const STRIP = /[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069\u2028\u2029\ufeff]/gu;

// ລ້າງຂໍ້ຄວາມທີ່ມາຈາກຜູ້ໃຊ້/ຂໍ້ມູນ (ຊື່ກ່ອງ ໝາຍເຫດ) ກ່ອນສົ່ງໃຫ້ LLM ຫຼື ບັດ: ລຶບ control char,
// ຍຸບຊ່ອງຫວ່າງ, ຈຳກັດຄວາມຍາວ (ນັບຕາມຕົວອັກສອນ ບໍ່ຕັດກາງ surrogate) — ກັນ prompt injection ແບບຕົວຄວບຄຸມ/ຍາວເກີນ
export function cleanText(value: string, maxLength = 100): string {
  const cleaned = value
    .replace(/[\t\n\r\f\v]+/g, " ")
    .replace(STRIP, "")
    .replace(/ {2,}/g, " ")
    .trim();
  return [...cleaned].slice(0, maxLength).join("");
}
