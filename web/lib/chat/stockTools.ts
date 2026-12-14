import { z } from "zod";
import { normalizeBoxId, sameBoxId } from "@/lib/boxId";
import type { ChatCard } from "@/lib/chat/events";
import { cleanText, defineTool, type StockPort, type ToolContext } from "@/lib/chat/toolkit";
import { roundQty } from "@/lib/stock/balance";
import { isWholeUnit } from "@/lib/stock/units";
import { NOTE_MAX_LENGTH, ORDER_ITEMS_MAX, ORDER_QTY_MAX, QTY_MAX } from "@/lib/stock/limits";
import type {
  ForecastItem,
  MovementDraft,
  OrderDraft,
  StockAlert,
  StockDataMode,
} from "@/lib/stock/types";

// ===== Tools 7–10 (ຫົວຂໍ້ 4.1): ສະຕັອກ — ອ່ານ ຫຼື ສ້າງຮ່າງເທົ່ານັ້ນ (ກົດ 0.3) =====
// ຮ່າງ (draft_*) ບໍ່ຂຽນຫຍັງ: ການບັນທຶກແທ້ເກີດເມື່ອຄົນກົດ "ຢືນຢັນ" ໃນບັດ → REST ເດີມ (/api/stock/movements, /api/orders)
// ໂຕເລກທັງໝົດມາຈາກ forecast/alerts ຂອງ server — LLM ບໍ່ຄິດເລກເອງ (ກົດ 0.7)

const NAME_MAX = 100;
const CODE_QUERY_MAX = 200;
// ລາຍການສູງສຸດຕໍ່ການຖາມສະຕັອກທັງໝົດ (ບັດສັ້ນພໍອ່ານໃນມືຖື)
export const STOCK_LIST_LIMIT = 8;

function port(ctx: ToolContext): StockPort {
  if (!ctx.stock) throw new Error("stock port missing");
  return ctx.stock;
}

const cleanItem = (f: ForecastItem): ForecastItem => ({ ...f, name: cleanText(f.name, NAME_MAX) });

// ຮີບດ່ວນກ່ອນ: ໝົດ → ໃກ້ໝົດ → ສັ່ງແລ້ວ → ພໍໃຊ້
const STATUS_RANK: Record<ForecastItem["status"], number> = { out: 0, low: 1, ordered: 2, ok: 3 };

// ===== 7) get_stock =====
export type GetStockOutput = {
  items: ForecastItem[];
  total: number;
  dataMode: StockDataMode;
  today: string;
  // code ທີ່ຖາມບໍ່ຖືກຮູບແບບ/ບໍ່ມີກ່ອງ
  notFound?: string;
};

export const getStock = defineTool<{ code?: string; onlyLow?: boolean }, GetStockOutput>({
  name: "get_stock",
  description:
    "ເບິ່ງສະຕັອກ: ຄົງເຫຼືອ ສະຖານະ ແລະ ວັນທີ່ຄາດວ່າຈະໝົດ (ຄິດຈາກປະຫວັດເບີກ) — ໃສ່ code ຖ້າຖາມກ່ອງດຽວ, onlyLow=true ສະເພາະທີ່ໝົດ/ໃກ້ໝົດ",
  input: z.object({
    code: z.string().min(1).max(CODE_QUERY_MAX).optional(),
    onlyLow: z.boolean().optional(),
  }),
  async run({ code, onlyLow }, ctx) {
    const { items, dataMode } = await port(ctx).forecast();
    const base = { dataMode, today: ctx.today };
    if (code !== undefined) {
      const checked = normalizeBoxId(code);
      const hit = checked.ok ? items.find((i) => sameBoxId(i.code, checked.code)) : undefined;
      if (!hit) return { items: [], total: 0, notFound: cleanText(code, 64), ...base };
      return { items: [cleanItem(hit)], total: 1, ...base };
    }
    const filtered = items
      .filter((i) => !onlyLow || i.status === "out" || i.status === "low")
      .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.code.localeCompare(b.code));
    return { items: filtered.slice(0, STOCK_LIST_LIMIT).map(cleanItem), total: filtered.length, ...base };
  },
  toCards: (o): ChatCard[] =>
    o.items.length > 0 ? [{ kind: "forecast", items: o.items, dataMode: o.dataMode }] : [],
});

// ===== 8) draft_stock_movement (ຮ່າງ — ບໍ່ບັນທຶກ) =====
export type DraftMovementOutput =
  | { status: "ok"; draft: MovementDraft; dataMode: StockDataMode }
  | { status: "invalid_code" | "unknown_box"; code: string }
  // ໜ່ວຍນັບເປັນອັນ/ຊິ້ນ ... ແຕ່ຈຳນວນເປັນທົດສະນິຍົມ — ປະຕິເສດ (ບໍ່ຮ່າງ)
  | { status: "not_whole"; code: string; unit: string };

export const draftStockMovement = defineTool<
  { code: string; kind: "in" | "out"; qty: number; note?: string },
  DraftMovementOutput
>({
  name: "draft_stock_movement",
  description:
    "ສ້າງຮ່າງບັນທຶກຮັບເຂົ້າ (in) ຫຼື ເບີກອອກ (out) ຂອງ 1 ກ່ອງ (ຍັງບໍ່ບັນທຶກ — ຄົນຕ້ອງກົດຢືນຢັນໃນບັດ); ເບີກເກີນຄົງເຫຼືອຈະມີຄຳເຕືອນ",
  input: z.object({
    code: z.string().min(1).max(CODE_QUERY_MAX),
    kind: z.enum(["in", "out"]),
    qty: z.number().positive().max(QTY_MAX),
    note: z.string().max(NOTE_MAX_LENGTH).optional(),
  }),
  async run({ code, kind, qty, note }, ctx) {
    const checked = normalizeBoxId(code);
    if (!checked.ok) return { status: "invalid_code", code: cleanText(code, 64) };
    const { items, dataMode } = await port(ctx).forecast();
    const hit = items.find((i) => sameBoxId(i.code, checked.code));
    if (!hit) return { status: "unknown_box", code: checked.code };
    const q = roundQty(qty);
    if (!Number.isInteger(q) && isWholeUnit(hit.unit)) return { status: "not_whole", code: hit.code, unit: hit.unit };
    const cleanNote = note ? cleanText(note, NOTE_MAX_LENGTH) : "";
    const draft: MovementDraft = {
      code: hit.code,
      name: cleanText(hit.name, NAME_MAX),
      kind,
      qty: q,
      unit: hit.unit,
      ...(cleanNote ? { note: cleanNote } : {}),
      currentQuantity: hit.quantity,
      ...(kind === "out" && q > hit.quantity ? { warning: "insufficient" as const } : {}),
    };
    return { status: "ok", draft, dataMode };
  },
  toCards: (o): ChatCard[] =>
    o.status === "ok" ? [{ kind: "movement_draft", draft: o.draft, dataMode: o.dataMode }] : [],
});

// ===== 9) list_alerts =====
export type ListAlertsOutput = { alerts: StockAlert[]; dataMode: StockDataMode; today: string };

export const listAlertsTool = defineTool<Record<string, never>, ListAlertsOutput>({
  name: "list_alerts",
  description: "ລາຍການແຈ້ງເຕືອນສະຕັອກ: ໝົດ / ໃກ້ໝົດ / ສັ່ງແລ້ວແຕ່ຍັງບໍ່ໄດ້ຮັບເກີນກຳນົດ (ຄິດຈາກປະຫວັດຕອນຖາມ)",
  input: z.object({}).strict() as unknown as z.ZodType<Record<string, never>>,
  async run(_input, ctx) {
    const { alerts, dataMode } = await port(ctx).alerts();
    return {
      alerts: alerts.map((a) => ({ ...a, name: cleanText(a.name, NAME_MAX) })),
      dataMode,
      today: ctx.today,
    };
  },
  toCards: (o): ChatCard[] => [{ kind: "alerts", alerts: o.alerts, dataMode: o.dataMode }],
});

// ===== 10) draft_reorder (ຮ່າງ — ບໍ່ສ້າງໃບສັ່ງ) =====
export type SkippedReorder = {
  code: string;
  name?: string;
  unit?: string;
  reason: "unknown_box" | "no_qty" | "too_big" | "not_whole";
};
export type DraftReorderOutput = {
  draft: OrderDraft;
  skipped: SkippedReorder[];
  // ລະຫັດທີ່ມີໃບສັ່ງ ordered ລໍຮັບຢູ່ແລ້ວ (ເຕືອນຜູ້ໃຊ້ກັນສັ່ງຊ້ຳ)
  alreadyOrdered: string[];
  dataMode: StockDataMode;
};

export const draftReorder = defineTool<
  { items: { code: string; qty?: number }[]; note?: string },
  DraftReorderOutput
>({
  name: "draft_reorder",
  description:
    "ສ້າງຮ່າງໃບສັ່ງຊື້ພາຍໃນ 1–10 ລາຍການ (ຍັງບໍ່ສ້າງໃບ — ຄົນຕ້ອງກົດຢືນຢັນ); ບໍ່ໃສ່ qty = ໃຊ້ຈຳນວນແນະນຳຂອງລະບົບ",
  input: z.object({
    items: z
      .array(
        z.object({
          code: z.string().min(1).max(CODE_QUERY_MAX),
          qty: z.number().positive().max(ORDER_QTY_MAX).optional(),
        }),
      )
      .min(1)
      .max(ORDER_ITEMS_MAX),
    note: z.string().max(NOTE_MAX_LENGTH).optional(),
  }),
  async run({ items: wanted, note }, ctx) {
    const { items, dataMode } = await port(ctx).forecast();
    const out: OrderDraft["items"] = [];
    const skipped: SkippedReorder[] = [];
    const alreadyOrdered: string[] = [];
    for (const w of wanted) {
      const checked = normalizeBoxId(w.code);
      const hit = checked.ok ? items.find((i) => sameBoxId(i.code, checked.code)) : undefined;
      if (!hit) {
        skipped.push({ code: checked.ok ? checked.code : cleanText(w.code, 64), reason: "unknown_box" });
        continue;
      }
      if (out.some((o) => sameBoxId(o.code, hit.code))) continue; // ຊ້ຳ → ຂ້າມ
      const name = cleanText(hit.name, NAME_MAX);
      const qty = w.qty ?? hit.suggestQty ?? 0;
      if (!(qty > 0)) {
        skipped.push({ code: hit.code, name, reason: "no_qty" });
        continue;
      }
      if (!Number.isInteger(qty) && isWholeUnit(hit.unit)) {
        skipped.push({ code: hit.code, name, unit: hit.unit, reason: "not_whole" });
        continue;
      }
      if (qty > ORDER_QTY_MAX) {
        skipped.push({ code: hit.code, name, reason: "too_big" });
        continue;
      }
      if (hit.status === "ordered") alreadyOrdered.push(hit.code);
      out.push({ code: hit.code, name, qty: roundQty(qty), unit: hit.unit });
    }
    const cleanNote = note ? cleanText(note, NOTE_MAX_LENGTH) : "";
    return {
      draft: { items: out, ...(cleanNote ? { note: cleanNote } : {}) },
      skipped,
      alreadyOrdered,
      dataMode,
    };
  },
  toCards: (o): ChatCard[] =>
    o.draft.items.length > 0 ? [{ kind: "order_draft", draft: o.draft, dataMode: o.dataMode }] : [],
});

export const STOCK_TOOLS = [getStock, draftStockMovement, listAlertsTool, draftReorder] as const;
