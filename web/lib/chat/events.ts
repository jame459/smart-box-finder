// ຮູບແບບ request / event ຂອງ Chat (ຫົວຂໍ້ 3.3 ຂອງ CHATBOT_PLAN) — ປະເພດລ້ວນ ໃຊ້ໄດ້ທັງ client ແລະ server
import type { RackSummaryData } from "@/lib/slotSummary";
import type {
  ForecastItem,
  MovementDraft,
  OrderDraft,
  StockAlert,
  StockDataMode,
} from "@/lib/stock/types";
import type { Box, SlotStatus, SlotView } from "@/lib/types";

// tools ທັງໝົດ (ຫົວຂໍ້ 4.1) — ບໍ່ມີ find/store ແລະ ບໍ່ມີ tool ທີ່ຂຽນຂໍ້ມູນໂດຍກົງ
export const TOOL_NAMES = [
  "get_rack_overview",
  "find_box",
  "get_slot",
  "list_problems",
  "list_boxes",
  "draft_register_box",
  "get_stock",
  "draft_stock_movement",
  "list_alerts",
  "draft_reorder",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

export type ChatRole = "user" | "assistant";
export type ChatMessage = { role: ChatRole; content: string };
export type ChatRequest = { messages: ChatMessage[] };

export type ChatMode = "rules" | "ai";
export type ChatProviderName = "rules" | "gemini" | "anthropic" | "fake";

// ບັດຜົນຮັບ — ສ້າງຈາກ tool result ຂອງ server ເທົ່ານັ້ນ (ໂຕເລກບໍ່ມາຈາກຂໍ້ຄວາມທີ່ LLM ພິມ)
export type ChatCard =
  | { kind: "slot"; slot: SlotView }
  | {
      kind: "box";
      box: Box;
      slot: number | null;
      slotStatus: SlotStatus | null;
      slotSource: string | null;
      slotReadable: boolean;
    }
  | { kind: "rack"; summary: RackSummaryData; simulatedCount: number }
  | { kind: "register_draft"; code: string; name?: string; status: "new" | "exists" | "invalid" }
  | { kind: "movement_draft"; draft: MovementDraft; dataMode?: StockDataMode; typedUnit?: string }
  | { kind: "forecast"; items: ForecastItem[]; dataMode: StockDataMode }
  | { kind: "order_draft"; draft: OrderDraft; dataMode: StockDataMode }
  | { kind: "alerts"; alerts: StockAlert[]; dataMode: StockDataMode };

export type ChatChip = { label: string; send?: string; href?: string };

export type ChatErrorCode =
  | "ai_off"
  | "rate_limited"
  | "daily_limit"
  | "bad_request"
  | "server_error";

// NDJSON 1 ແຖວ = 1 event; event ທຳອິດເປັນ meta ສະເໝີ ແລະ ຈົບດ້ວຍ done (ຫຼື error)
export type ChatEvent =
  | { type: "meta"; mode: ChatMode; provider: ChatProviderName }
  | { type: "text"; delta: string }
  | { type: "tool"; name: ToolName; status: "start" | "done" }
  | { type: "card"; card: ChatCard }
  | { type: "chips"; chips: ChatChip[] }
  | { type: "notice"; code: "ai_fallback"; message: string }
  | { type: "done" }
  | { type: "error"; code: ChatErrorCode; message: string };
