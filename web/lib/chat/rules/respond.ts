// ສ້າງຄຳຕອບຂອງໂໝດກົດ (ຂັ້ນຕອນ 5 ຂອງ 4.2): ເອີ້ນ tool ຈາກ registry ດຽວ ແລ້ວສ້າງ event
// ໂຕເລກ/ສະຖານະມາຈາກ tool result ເທົ່ານັ້ນ; ປະໂຫຍກທັງໝົດມາຈາກ TEXT.chatRules
import type {
  DraftRegisterOutput,
  FindBoxOutput,
  GetSlotOutput,
  ListBoxesOutput,
  ListProblemsOutput,
  RackOverviewOutput,
} from "@/lib/chat/boxTools";
import type { DraftMovementOutput, DraftReorderOutput, GetStockOutput, ListAlertsOutput } from "@/lib/chat/stockTools";
import type { ChatCard, ChatChip, ChatEvent } from "@/lib/chat/events";
import { normalizeMatch } from "@/lib/chat/rules/normalize";
import type { Entities } from "@/lib/chat/rules/extract";
import type { Route } from "@/lib/chat/rules/router";
import type { ToolContext } from "@/lib/chat/toolkit";
import { runTool } from "@/lib/chat/tools";
import { SLOT_COUNT } from "@/lib/slots/types";
import { runOutText } from "@/lib/stock/display";
import { ORDER_ITEMS_MAX, QTY_MAX } from "@/lib/stock/limits";
import type { ForecastItem } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

const R = TEXT.chatRules;
const S = TEXT.stock.ui;

type Reply = { text: string; cards?: ChatCard[]; chips: ChatChip[] };

// chips ພື້ນຖານ (ທຸກຄຳຕອບມີ ≥ 2)
const baseChips = (): ChatChip[] => [
  { label: R.chipRack, send: R.chipRack },
  { label: R.chipProblems, send: R.chipProblems },
  { label: R.chipRegister, send: R.chipRegister },
  { label: R.chipFind, href: "/scan" },
];

const registerHref = (code: string, name?: string): string =>
  `/register?code=${encodeURIComponent(code)}${name ? `&name=${encodeURIComponent(name)}` : ""}`;

function pickChips(e: Entities): ChatChip[] {
  return e.candidates.map((b) => ({
    label: R.chipPick(b.code, b.name),
    send: R.chipFindCode(b.code),
  }));
}

const readFailed = (): Reply => ({
  text: R.readFailed,
  chips: [{ label: TEXT.common.retry, send: R.chipRack }, ...baseChips().slice(1, 3)],
});

async function replyFind(e: Entities, ctx: ToolContext): Promise<Reply> {
  if (e.candidates.length > 1) {
    return { text: R.ambiguous(e.candidates.length), chips: pickChips(e) };
  }
  // ລະຫັດທີ່ບໍ່ໄດ້ລົງທະບຽນ (ເຊັ່ນ BOX-1): ບໍ່ເດົາ — ຖາມກັບກ່ອງທີ່ໃກ້ຄຽງ (BOX-01) ຫຼື ບອກວ່າບໍ່ພົບ
  if (!e.box && e.unregisteredCode) {
    if (e.near.length > 0) {
      return {
        text: R.didYouMean(e.unregisteredCode),
        chips: [
          ...e.near.map((b) => ({
            label: R.chipPick(b.code, b.name),
            send: R.chipFindCode(b.code),
          })),
          baseChips()[0],
        ],
      };
    }
    return {
      text: R.notFound(e.unregisteredCode),
      chips: [
        { label: R.chipRegisterCode(e.unregisteredCode), send: R.chipRegisterCode(e.unregisteredCode) },
        { label: R.chipFind, href: "/scan" },
        { label: R.chipRack, send: R.chipRack },
      ],
    };
  }
  const query = e.box?.code;
  if (!query) {
    return {
      text: R.needBox,
      chips: [{ label: R.chipFind, href: "/scan" }, ...baseChips().slice(0, 2)],
    };
  }
  const r = await runTool("find_box", { query }, ctx);
  if (!r.ok) return readFailed();
  const out = r.output as FindBoxOutput;
  const m = out.matches[0];
  if (!m) {
    return {
      text: R.notFound(query),
      chips: [
        { label: R.chipRegisterCode(query), send: R.chipRegisterCode(query) },
        { label: R.chipFind, href: "/scan" },
        { label: R.chipRack, send: R.chipRack },
      ],
    };
  }
  let text: string;
  if (m.slot !== null) {
    text = R.found(m.name, m.code, m.slot) + (m.slotSource === "mock" ? R.foundSimulated : "");
  } else if (m.slotReadable) {
    text = R.notOnRack(m.name, m.code);
  } else {
    text = R.rackUnreadable(m.name, m.code);
  }
  return {
    text,
    cards: r.cards.slice(0, 1),
    chips: [
      ...(m.slot !== null ? [{ label: R.chipSlot(m.slot), send: R.chipSlot(m.slot) }] : []),
      { label: R.chipRack, send: R.chipRack },
      { label: R.chipProblems, send: R.chipProblems },
      { label: R.chipStock, href: "/stock" },
    ],
  };
}

async function replySlot(e: Entities, ctx: ToolContext): Promise<Reply> {
  const n = e.slotNumber ?? 0;
  if (!Number.isInteger(n) || n < 1 || n > SLOT_COUNT) {
    return {
      text: R.slotRange(SLOT_COUNT),
      chips: [1, 2, 3].map((s) => ({ label: R.chipSlot(s), send: R.chipSlot(s) })),
    };
  }
  const r = await runTool("get_slot", { slot: n }, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as GetSlotOutput;
  let text = R.slotResult(o.slot, o.statusText);
  if (o.box) text += R.slotBox(o.box.name, o.box.code);
  if (o.source === "mock") text += R.slotSimulated;
  return { text, cards: r.cards, chips: baseChips().slice(0, 3) };
}

async function replyProblems(ctx: ToolContext): Promise<Reply> {
  const r = await runTool("list_problems", {}, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as ListProblemsOutput;
  const b = baseChips();
  if (o.problems.length === 0) {
    return { text: R.problemsNone, chips: [b[0], b[2], b[3]] };
  }
  const sim = o.problems.some((p) => p.source === "mock") ? R.problemsSimulated : "";
  return {
    text: R.problemsSome(o.problems.length) + sim,
    cards: r.cards,
    chips: [b[0], b[3], { label: R.chipHelp, send: R.chipHelp }],
  };
}

async function replyRack(ctx: ToolContext): Promise<Reply> {
  const r = await runTool("get_rack_overview", {}, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as RackOverviewOutput;
  const text =
    R.rack(o.summary.hasBox, o.summary.empty, o.summary.problems) +
    (o.simulatedCount > 0 ? R.rackSimulated(o.simulatedCount) : "") +
    (o.stale ? R.rackStale : "");
  const b = baseChips();
  return { text, cards: r.cards, chips: [b[1], b[2], b[3]] };
}

async function replyFreeSlots(ctx: ToolContext): Promise<Reply> {
  const r = await runTool("get_rack_overview", {}, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as RackOverviewOutput;
  const free = o.slots.filter((s) => s.status === "empty");
  const sim = free.some((s) => s.source === "mock") ? R.freeSlotsSimulated : "";
  const b = baseChips();
  return {
    text:
      free.length > 0
        ? R.freeSlots(free.map((s) => s.slot).join(", "), free.length) + sim
        : R.noFreeSlots,
    cards: r.cards,
    chips: [b[0], b[1], b[2]],
  };
}

async function replyListBoxes(ctx: ToolContext): Promise<Reply> {
  const r = await runTool("list_boxes", { limit: 10 }, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as ListBoxesOutput;
  if (o.boxes.length === 0) {
    return { text: R.noBoxes, chips: [{ label: R.chipRegister, send: R.chipRegister }, baseChips()[0]] };
  }
  const lines = o.boxes.map((b) => `${b.code} · ${b.name}`).join("\n");
  return {
    text: `${R.boxesList(o.boxes.length, o.total)}\n${lines}`,
    chips: [
      ...o.boxes.slice(0, 2).map((b) => ({ label: R.chipFindCode(b.code), send: R.chipFindCode(b.code) })),
      baseChips()[0],
      baseChips()[2],
    ],
  };
}

async function replyRegister(e: Entities, ctx: ToolContext): Promise<Reply> {
  const code = e.unregisteredCode ?? e.box?.code ?? null;
  const b = baseChips();
  if (!code) {
    return {
      text: R.registerNeedCode,
      chips: [{ label: R.chipOpenForm, href: "/register" }, b[0], b[1]],
    };
  }
  const name = e.box ? undefined : e.residue && [...e.residue].length <= 100 ? e.residue : undefined;
  const r = await runTool("draft_register_box", { code, ...(name ? { name } : {}) }, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as DraftRegisterOutput;
  const chips: ChatChip[] =
    o.status === "new"
      ? [{ label: R.chipOpenForm, href: registerHref(o.code, o.name) }, b[0]]
      : o.status === "exists"
        ? [{ label: R.chipFindCode(o.code), send: R.chipFindCode(o.code) }, b[0]]
        : [{ label: R.chipOpenForm, href: "/register" }, b[0]];
  const text =
    o.status === "new"
      ? R.registerNew(o.code)
      : o.status === "exists"
        ? R.registerExists(o.existing?.code ?? o.code, o.existing?.name ?? "")
        : R.registerInvalid(o.code);
  return { text, cards: r.cards, chips };
}

// ===== intent ສະຕັອກ (C13) =====
// ຂໍ້ຄວາມຖາມ/ຮ່າງ ມາຈາກ tool ຂອງ server; ການບັນທຶກແທ້ = ຄົນກົດ "ຢືນຢັນ" ໃນບັດ (rules ບໍ່ຂຽນຂໍ້ມູນ)
const MOVE_QTY_CHIPS = [10, 20, 50];
const REORDER_QTY_CHIPS = [20, 50, 100];
const demoNote = (mode: "real" | "demo"): string => (mode === "demo" ? R.demoSuffix : "");

const moveFormChip = (kind: "in" | "out", code?: string): ChatChip => ({
  label: R.chipStockForm(kind),
  href: code
    ? `/stock/new?code=${encodeURIComponent(code)}&kind=${kind}`
    : `/stock/new?kind=${kind}`,
});

// ກ່ອງທີ່ບໍ່ໄດ້ລົງທະບຽນ / ຫຼາຍກ່ອງ — ໃຊ້ຮ່ວມກັນ 4 intent ສະຕັອກ (ຄືນ null = ມີກ່ອງແນ່ນອນ 1 ກ່ອງ ຫຼື ບໍ່ມີເລີຍ)
function stockBoxProblem(e: Entities, pickSend: (code: string) => string): Reply | null {
  if (e.candidates.length > 1) {
    return {
      text: R.ambiguous(e.candidates.length),
      chips: e.candidates.map((b) => ({ label: R.chipPick(b.code, b.name), send: pickSend(b.code) })),
    };
  }
  if (!e.box && e.unregisteredCode) {
    return {
      text: R.notFound(e.unregisteredCode),
      chips: [
        { label: R.chipRegisterCode(e.unregisteredCode), send: R.chipRegisterCode(e.unregisteredCode) },
        { label: R.chipStock, href: "/stock" },
        baseChips()[0],
      ],
    };
  }
  return null;
}

async function replyMove(kind: "in" | "out", e: Entities, ctx: ToolContext): Promise<Reply> {
  const problem = stockBoxProblem(e, (code) => R.chipMoveCode(kind, code));
  if (problem) return problem;
  const b = baseChips();
  if (!e.box) {
    return { text: R.moveAskBox(kind), chips: [moveFormChip(kind), { label: R.chipStock, href: "/stock" }, b[0]] };
  }
  const { code, name } = e.box;
  if (e.qty === null) {
    return {
      text: R.moveAskQty(kind, name, code),
      chips: [
        ...MOVE_QTY_CHIPS.map((n) => ({ label: R.chipMoveQty(kind, code, n), send: R.chipMoveQty(kind, code, n) })),
        moveFormChip(kind, code),
      ],
    };
  }
  if (e.qty < 0) return { text: R.moveQtyNegative, chips: [moveFormChip(kind, code), b[0]] };
  if (!(e.qty > 0)) return { text: R.moveQtyInvalid, chips: [moveFormChip(kind, code), b[0]] };
  if (e.qty > QTY_MAX) return { text: R.moveQtyTooBig, chips: [moveFormChip(kind, code), b[0]] };
  const r = await runTool("draft_stock_movement", { code, kind, qty: e.qty }, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as DraftMovementOutput;
  if (o.status === "not_whole") {
    return { text: R.moveQtyWhole(o.unit), chips: [moveFormChip(kind, code), b[0]] };
  }
  if (o.status !== "ok") return { text: R.notFound(o.code), chips: [{ label: R.chipStock, href: "/stock" }, b[0]] };
  const d = o.draft;
  const unitMismatch = e.unit !== null && normalizeMatch(e.unit) !== normalizeMatch(d.unit);
  const text =
    R.movementDraft(kind, d.name, d.code, d.qty, d.unit) +
    (d.warning === "insufficient" ? R.movementOver(d.currentQuantity, d.unit) : "") +
    (unitMismatch ? R.unitMismatch(e.unit!, d.unit) : "") +
    demoNote(o.dataMode);
  return {
    text,
    // ໜ່ວຍທີ່ພິມບໍ່ກົງກັບໜ່ວຍຂອງລາຍການ → ໃສ່ໃນບັດ (ບໍ່ລະເລີຍງຽບໆ)
    cards: r.cards.map((c) =>
      c.kind === "movement_draft" && unitMismatch ? { ...c, typedUnit: e.unit! } : c,
    ),
    chips: [
      { label: R.chipStockLeft(d.code), send: R.chipStockLeft(d.code) },
      moveFormChip(kind, d.code),
      { label: R.chipAlerts, send: R.chipAlerts },
    ],
  };
}

// ປະໂຫຍກສະຖານະຂອງ 1 ລາຍການ (ໂຕເລກຈາກ forecast ຂອງ server)
function stockLine(f: ForecastItem): string {
  let text = R.stockOneQty(f.name, f.code, f.quantity, f.unit);
  if (f.status === "out") return text + R.stockOut;
  if (f.status === "ordered") text += R.stockOrdered;
  if (f.confidence === "none") {
    return `${text} — ${f.historyDays < 7 ? S.noneByDays(f.historyDays) : S.noneByOuts(f.historyDays, f.outDays)}`;
  }
  if (f.daysLeft === null) return text + R.stockNoOuts;
  const out = runOutText(f);
  return (
    `${text} — ${S.detail.daysLeft(Math.max(0, Math.floor(f.daysLeft)))}` +
    (out ? ` (${S.runOutShort(out)})` : "") +
    ` · ${S.confidenceBadge(f.historyDays, S.confidenceLevel[f.confidence])}`
  );
}

async function replyStockQuery(e: Entities, ctx: ToolContext): Promise<Reply> {
  const problem = stockBoxProblem(e, (code) => R.chipStockLeft(code));
  if (problem) return problem;
  const code = e.box?.code;
  const r = await runTool("get_stock", code ? { code } : {}, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as GetStockOutput;
  const b = baseChips();
  if (o.notFound) return { text: R.notFound(o.notFound), chips: [{ label: R.chipStock, href: "/stock" }, b[0]] };
  if (o.items.length === 0) return { text: R.stockNone, chips: [{ label: R.chipRegister, send: R.chipRegister }, b[0]] };
  const chips: ChatChip[] = code
    ? [
        { label: R.chipReorderCode(code), send: R.chipReorderCode(code) },
        { label: R.chipMoveCode("out", code), send: R.chipMoveCode("out", code) },
        { label: R.chipAlerts, send: R.chipAlerts },
      ]
    : [
        { label: R.chipAlerts, send: R.chipAlerts },
        { label: R.chipReorderAll, send: R.chipReorderAll },
        { label: R.chipStock, href: "/stock" },
      ];
  const text = code ? stockLine(o.items[0]) : R.stockAll(o.items.length, o.total);
  return { text: text + demoNote(o.dataMode), cards: r.cards, chips };
}

async function replyAlerts(e: Entities, ctx: ToolContext): Promise<Reply> {
  // "ສາຍໄຟ ໃກ້ໝົດບໍ" (ມີຊື່/ລະຫັດກ່ອງ) → ຕອບສະເພາະກ່ອງນັ້ນ
  if (e.box || e.candidates.length > 1) return replyStockQuery(e, ctx);
  const r = await runTool("list_alerts", {}, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as ListAlertsOutput;
  const b = baseChips();
  if (o.alerts.length === 0) {
    return {
      text: R.alertsNone + demoNote(o.dataMode),
      chips: [{ label: R.chipStockAll, send: R.chipStockAll }, { label: R.chipStock, href: "/stock" }, b[0]],
    };
  }
  return {
    text: R.alertsSome(o.alerts.length) + demoNote(o.dataMode),
    cards: r.cards,
    chips: [
      { label: R.chipReorderAll, send: R.chipReorderAll },
      { label: R.chipOpenAlerts, href: "/alerts" },
      { label: R.chipStockAll, send: R.chipStockAll },
    ],
  };
}

async function replyReorder(e: Entities, ctx: ToolContext): Promise<Reply> {
  const problem = stockBoxProblem(e, (code) => R.chipReorderCode(code));
  if (problem) return problem;
  const b = baseChips();
  // ບອກຊື່ກ່ອງແຕ່ຊອກບໍ່ເຫັນ → ບໍ່ຂໍ້ສະເໜີລາຍການໃກ້ໝົດແທນ (ກັນສັບສົນ)
  if (!e.box && ((e.residue !== "" && [...e.residue].length >= 2) || e.qty !== null)) {
    return {
      text: e.residue !== "" && [...e.residue].length >= 2 ? R.nameNotFound(e.residue) : R.nameNotFoundGeneric,
      chips: [{ label: R.chipReorderAll, send: R.chipReorderAll }, { label: R.chipBoxes, send: R.chipBoxes }, b[0]],
    };
  }
  let wanted: { code: string; qty?: number }[];
  if (e.box) {
    wanted = [{ code: e.box.code, ...(e.qty !== null && e.qty > 0 ? { qty: e.qty } : {}) }];
  } else {
    // ບໍ່ບອກກ່ອງ → ທຸກລາຍການທີ່ໝົດ/ໃກ້ໝົດ (ຢ່າງຫຼາຍ 10 ຕາມແຜນ)
    const a = await runTool("list_alerts", {}, ctx);
    if (!a.ok) return readFailed();
    wanted = (a.output as ListAlertsOutput).alerts
      .filter((x) => x.kind === "out" || x.kind === "low")
      .slice(0, ORDER_ITEMS_MAX)
      .map((x) => ({ code: x.code }));
    if (wanted.length === 0) {
      return { text: R.reorderNone, chips: [{ label: R.chipStockAll, send: R.chipStockAll }, b[0], b[1]] };
    }
  }
  const r = await runTool("draft_reorder", { items: wanted }, ctx);
  if (!r.ok) return readFailed();
  const o = r.output as DraftReorderOutput;
  const lines: string[] = [];
  if (o.draft.items.length > 0) lines.push(R.reorderDraft(o.draft.items.length));
  for (const s of o.skipped) {
    lines.push(
      s.reason === "no_qty"
        ? R.reorderNoQty(s.name ?? s.code, s.code)
        : s.reason === "not_whole"
          ? R.moveQtyWhole(s.unit ?? "")
          : s.reason === "too_big"
          ? R.reorderTooBig(s.name ?? s.code)
          : R.reorderSkipUnknown(s.code),
    );
  }
  if (lines.length === 0) lines.push(R.reorderNone);
  let text = lines.join("\n");
  if (o.alreadyOrdered.length > 0) text += `\n${R.reorderAlready(o.alreadyOrdered.join(", "))}`;
  text += demoNote(o.dataMode);
  const needQty = e.box && o.skipped.some((s) => s.reason === "no_qty");
  const chips: ChatChip[] = needQty
    ? [
        ...REORDER_QTY_CHIPS.map((n) => ({
          label: `${R.chipReorderCode(e.box!.code)} ${n}`,
          send: `${R.chipReorderCode(e.box!.code)} ${n}`,
        })),
        { label: R.chipOpenAlerts, href: "/alerts" },
      ]
    : [{ label: R.chipOpenOrders, href: "/orders" }, { label: R.chipAlerts, send: R.chipAlerts }, b[0]];
  return { text, cards: r.cards, chips };
}

export type RespondDeps = {
  ctx: ToolContext;
  agentName: string;
  // ເອີ້ນເມື່ອ intent = unknown (ເກັບຂໍ້ຄວາມໄປຂະຫຍາຍ lexicon)
  onUnknown?: (text: string) => void | Promise<void>;
};

export async function* respond(
  route: Route,
  entities: Entities,
  rawText: string,
  deps: RespondDeps,
): AsyncGenerator<ChatEvent> {
  yield { type: "meta", mode: "rules", provider: "rules" };
  const { ctx } = deps;
  let reply: Reply;
  try {
    switch (route.intent) {
      case "lights":
        reply = {
          text: R.lights,
          chips: [
            ...(entities.box
              ? [
                  {
                    label: R.chipFindCode(entities.box.code),
                    send: R.chipFindCode(entities.box.code),
                  },
                ]
              : []),
            ...baseChips(),
          ].slice(0, 4),
        };
        break;
      case "orders":
        reply = {
          text: R.ordersInfo,
          chips: [
            { label: R.chipOpenOrders, href: "/orders" },
            { label: R.chipOpenAlerts, href: "/alerts" },
            { label: R.chipReorderAll, send: R.chipReorderAll },
          ],
        };
        break;
      case "stock_out":
        reply = await replyMove("out", entities, ctx);
        break;
      case "stock_in":
        reply = await replyMove("in", entities, ctx);
        break;
      case "reorder":
        reply = await replyReorder(entities, ctx);
        break;
      case "alerts":
        reply = await replyAlerts(entities, ctx);
        break;
      case "stock_query":
        reply = await replyStockQuery(entities, ctx);
        break;
      case "register":
        reply = await replyRegister(entities, ctx);
        break;
      case "problems":
        reply = await replyProblems(ctx);
        break;
      case "slot":
        reply = await replySlot(entities, ctx);
        break;
      case "free_slots":
        reply = await replyFreeSlots(ctx);
        break;
      case "list_boxes":
        reply = await replyListBoxes(ctx);
        break;
      case "find_box":
        reply = await replyFind(entities, ctx);
        break;
      case "rack":
        reply = await replyRack(ctx);
        break;
      case "help":
        reply = { text: R.help(deps.agentName), chips: baseChips() };
        break;
      default:
        reply = { text: route.negated ? R.negated : R.unknown, chips: baseChips() };
        if (!route.negated) {
          try {
            await deps.onUnknown?.(rawText);
          } catch {
            // ເກັບ log ບໍ່ໄດ້ ບໍ່ກະທົບຄຳຕອບ
          }
        }
    }
  } catch (e) {
    console.error("rules respond", e);
    reply = readFailed();
  }
  yield { type: "text", delta: reply.text };
  for (const card of reply.cards ?? []) yield { type: "card", card };
  yield { type: "chips", chips: reply.chips.slice(0, 4) };
  yield { type: "done" };
}
