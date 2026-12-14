import "server-only";
import { ChatProviderError } from "@/lib/chat/errors";
import type { ChatCard, ChatEvent, ChatMessage } from "@/lib/chat/events";
import type { ChatModel } from "@/lib/chat/model";
import { TEXT } from "@/lib/text";
import type { SlotView } from "@/lib/types";

// provider `fake` — script ຄົງທີ່ ໃຊ້ທົດສອບ UI ຂອງໂໝດ AI ແລະ fallback ໂດຍບໍ່ເອີ້ນ AI ແທ້ ($0)
// ຫມາຍເຫດ: ຕອບ mode "ai" ທຳທ່າ (ຂໍ້ຄວາມຕອບບອກຊັດວ່າເປັນຂໍ້ມູນທົດສອບ) ແລະ ບໍ່ອ່ານຂໍ້ມູນຈິງ/ບໍ່ຂຽນຂໍ້ມູນໃດໆ

const NOW = "2026-01-01T00:00:00.000Z";

const SLOT: SlotView = {
  slot: 1,
  status: "ok",
  snapshot: null,
  raw: null,
  box: { code: "BOX-01", name: "ກະດຸມດຳ", createdAt: NOW },
  source: "mock",
  updatedAt: NOW,
};

// ບັດທົດສອບ (ຂໍ້ມູນຄົງທີ່) — ຄົບທຸກ kind ຂອງ ChatCard
export const FAKE_CARDS: Record<string, ChatCard> = {
  box: {
    kind: "box",
    box: SLOT.box!,
    slot: 1,
    slotStatus: "ok",
    slotSource: "mock",
    slotReadable: true,
  },
  slot: { kind: "slot", slot: SLOT },
  rack: {
    kind: "rack",
    summary: { hasBox: 3, empty: 2, problems: 1, other: 0, worst: "wrong" },
    simulatedCount: 6,
  },
  register: { kind: "register_draft", code: "BOX-99", name: "ຕົວຢ່າງ", status: "new" },
  forecast: {
    kind: "forecast",
    dataMode: "demo",
    items: [
      {
        code: "BOX-01",
        name: "ກະດຸມດຳ",
        unit: "ອັນ",
        quantity: 20,
        avgDaily: 3,
        daysLeft: 6.67,
        rop: 15,
        runOutDate: "2026-01-07",
        suggestQty: 60,
        status: "low",
        confidence: "high",
        historyDays: 30,
        outDays: 24,
        leadTimeDays: 3,
      },
    ],
  },
  movement: {
    kind: "movement_draft",
    draft: {
      code: "BOX-01",
      name: "ກະດຸມດຳ",
      kind: "out",
      qty: 20,
      unit: "ອັນ",
      currentQuantity: 50,
    },
  },
  alerts: {
    kind: "alerts",
    dataMode: "demo",
    alerts: [
      {
        code: "BOX-01",
        name: "ກະດຸມດຳ",
        kind: "low",
        quantity: 20,
        unit: "ອັນ",
        daysLeft: 6.67,
        confidence: "high",
        suggestQty: 60,
      },
    ],
  },
  order: {
    kind: "order_draft",
    dataMode: "demo",
    draft: { items: [{ code: "BOX-01", name: "ກະດຸມດຳ", qty: 60, unit: "ອັນ" }] },
  },
};

type Scenario = {
  id: keyof typeof TEXT.chatFake.keywords | "other";
  text: string;
  card?: ChatCard;
  tool?: boolean;
};

// ລຳດັບ = ລຳດັບຄວາມສຳຄັນ (ອັນທຳອິດທີ່ກົງຊະນະ) — ມີ ≥ 6 ສະຖານະການ
const T = TEXT.chatFake;
const SCENARIOS: Scenario[] = [
  { id: "tool", text: T.rack, card: FAKE_CARDS.rack, tool: true },
  { id: "order", text: T.order, card: FAKE_CARDS.order },
  { id: "movement", text: T.movement, card: FAKE_CARDS.movement },
  { id: "alerts", text: T.alerts, card: FAKE_CARDS.alerts },
  { id: "stock", text: T.stock, card: FAKE_CARDS.forecast },
  { id: "register", text: T.register, card: FAKE_CARDS.register },
  { id: "rack", text: T.rack, card: FAKE_CARDS.rack },
  { id: "box", text: T.box, card: FAKE_CARDS.box },
  { id: "greeting", text: T.greeting },
];
const FALLBACK: Scenario = { id: "other", text: T.other };

export const FAKE_SCENARIO_IDS = [...SCENARIOS, FALLBACK].map((s) => s.id);

export function pickFakeScenario(message: string): Scenario {
  const text = message.toLowerCase();
  const found = SCENARIOS.find((s) =>
    (T.keywords[s.id as keyof typeof T.keywords] as readonly string[]).some((k) => text.includes(k)),
  );
  return found ?? FALLBACK;
}

export class FakeChatModel implements ChatModel {
  readonly mode = "ai" as const;
  readonly provider = "fake" as const;

  constructor(private readonly opts: { fail?: boolean } = {}) {}

  async *run(input: { history: ChatMessage[]; signal?: AbortSignal }): AsyncGenerator<ChatEvent> {
    // FAKE_FAIL=1: ລົ້ມກ່ອນສົ່ງ event ໃດ — ຊັ້ນ fallback (C4) ຈັບແລ້ວຕອບດ້ວຍກົດແທນ
    if (this.opts.fail) throw new ChatProviderError(T.failed, "failed");

    yield { type: "meta", mode: "ai", provider: "fake" };
    const last = [...input.history].reverse().find((m) => m.role === "user")?.content ?? "";
    const scenario = pickFakeScenario(last);

    if (scenario.tool) {
      yield { type: "tool", name: "get_rack_overview", status: "start" };
      yield { type: "tool", name: "get_rack_overview", status: "done" };
    }
    // ແບ່ງຂໍ້ຄວາມເປັນຕອນ ເພື່ອທົດສອບ streaming ຂອງ UI
    const mid = Math.ceil(scenario.text.length / 2);
    yield { type: "text", delta: scenario.text.slice(0, mid) };
    yield { type: "text", delta: scenario.text.slice(mid) };
    if (scenario.card) yield { type: "card", card: scenario.card };
    yield {
      type: "chips",
      chips: [
        { label: TEXT.chatRules.chipRack, send: TEXT.chatRules.chipRack },
        { label: TEXT.chatRules.chipFind, href: "/scan" },
      ],
    };
    yield { type: "done" };
  }
}
