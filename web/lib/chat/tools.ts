import "server-only";
import { BOX_TOOLS } from "@/lib/chat/boxTools";
import { STOCK_TOOLS } from "@/lib/chat/stockTools";
import { listAlerts, listForecast } from "@/lib/stock/service";
import type { ChatCard, ToolName } from "@/lib/chat/events";
import type { ToolContext, ToolDef } from "@/lib/chat/toolkit";
import { dayNumber, dayToIso } from "@/lib/forecast";
import { getSlots } from "@/lib/slots";
import { getBoxRepository } from "@/lib/storage";
import { TEXT } from "@/lib/text";

export { cleanText, defineTool } from "@/lib/chat/toolkit";
export type { ToolContext, ToolDef } from "@/lib/chat/toolkit";

// ===== ທະບຽນ tool ດຽວ (ຫົວຂໍ້ 3.2 / 4.1) — rules ແລະ gemini ໃຊ້ຮ່ວມກັນ =====
// tool 1–6 (C2) ຢູ່ lib/chat/boxTools.ts; tool 7–10 (ສະຕັອກ) ເພີ່ມໃນ C13
// ກົດ: ທຸກ tool ອ່ານຢ່າງດຽວ ຫຼື ສ້າງຮ່າງ — ບໍ່ມີ tool ທີ່ຂຽນຂໍ້ມູນ ແລະ ບໍ່ມີ find/store (ສັ່ງໄຟ)
const TOOLS: ToolDef<never, unknown>[] = [...BOX_TOOLS, ...STOCK_TOOLS].map(
  (t) => t as unknown as ToolDef<never, unknown>,
);

const byName = new Map<ToolName, ToolDef<never, unknown>>(TOOLS.map((t) => [t.name, t]));

export function listTools(): ToolDef<never, unknown>[] {
  return [...TOOLS];
}

export function getTool(name: ToolName): ToolDef<never, unknown> | undefined {
  return byName.get(name);
}

// ຜົນການເອີ້ນ tool: ຜິດ input / ຜິດພາດ → ບໍ່ throw (ຄືນ error ສັ້ນໆ ເປັນລາວ ໃຫ້ rules/LLM ຈັດການ)
export type ToolRunResult =
  | { ok: true; name: ToolName; output: unknown; cards: ChatCard[] }
  | { ok: false; name: string; code: "unknown_tool" | "invalid_input" | "failed"; error: string };

// ກວດ input ດ້ວຍ zod ແລ້ວຈຶ່ງ run — ໃຊ້ໂດຍທຸກ provider (rules ເອີ້ນໂດຍກົງ, gemini ຜ່ານ function call)
export async function runTool(
  name: string,
  rawInput: unknown,
  ctx: ToolContext,
): Promise<ToolRunResult> {
  const tool = byName.get(name as ToolName);
  if (!tool) return { ok: false, name, code: "unknown_tool", error: TEXT.chatTools.unknownTool };
  const parsed = tool.input.safeParse(rawInput ?? {});
  if (!parsed.success) {
    return { ok: false, name, code: "invalid_input", error: TEXT.chatTools.invalidInput };
  }
  try {
    const output = await tool.run(parsed.data as never, ctx);
    const cards = tool.toCards ? (tool.toCards as (o: unknown) => ChatCard[])(output) : [];
    return { ok: true, name: tool.name, output, cards };
  } catch (e) {
    console.error(`tool ${name}`, e);
    return { ok: false, name, code: "failed", error: TEXT.chatTools.failed };
  }
}

// context ຈິງຂອງ server: BoxRepository + ຊ່ອງ (cache 5 ວິ) + ວັນທີວຽງຈັນ
export function createToolContext(now: Date = new Date()): ToolContext {
  return {
    today: dayToIso(dayNumber(now)),
    boxes: getBoxRepository(),
    readSlots: getSlots,
    stock: {
      forecast: async () => {
        const { items, dataMode } = await listForecast(now);
        return { items, dataMode };
      },
      alerts: async () => {
        const { alerts, dataMode } = await listAlerts(now);
        return { alerts, dataMode };
      },
    },
  };
}
