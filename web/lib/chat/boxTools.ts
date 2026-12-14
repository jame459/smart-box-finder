import { z } from "zod";
import { isValidBoxId, normalizeBoxId, sameBoxId } from "@/lib/boxId";
import { cleanText, defineTool, type ToolContext } from "@/lib/chat/toolkit";
import type { ChatCard } from "@/lib/chat/events";
import { findSlotForBox } from "@/lib/slotLookup";
import {
  countSimulated,
  PROBLEM_STATUSES,
  summarizeSlots,
  type RackSummaryData,
} from "@/lib/slotSummary";
import { SLOT_COUNT } from "@/lib/slots/types";
import { TEXT } from "@/lib/text";
import type { Box, SlotSnapshot, SlotStatus, SlotView } from "@/lib/types";

// ===== Tools 1–6 (ຫົວຂໍ້ 4.1): ກ່ອງ + ຊັ້ນວາງ — ອ່ານ ຫຼື ສ້າງຮ່າງເທົ່ານັ້ນ =====
// ຜົນ (output) ສັ້ນ ບໍ່ສົ່ງ raw; ຊື່ກ່ອງຖືກລ້າງ control char ແລະ ຈຳກັດຄວາມຍາວ (ກັນ prompt injection)

const NAME_MAX = 100;
const FIND_LIMIT = 5;

type NoInput = Record<string, never>;
const noInput = z.object({}).strict() as unknown as z.ZodType<NoInput>;

function cleanBox(box: Box): Box {
  return { code: box.code, name: cleanText(box.name, NAME_MAX), createdAt: box.createdAt };
}

// ===== 1) get_rack_overview =====
export type RackOverviewSlot = {
  slot: number;
  status: SlotStatus;
  statusText: string;
  source: SlotView["source"];
  boxCode?: string;
  boxName?: string;
  updatedAt: string | null;
};
export type RackOverviewOutput = {
  summary: RackSummaryData;
  simulatedCount: number;
  slots: RackOverviewSlot[];
  stale: boolean;
};

export const getRackOverview = defineTool<NoInput, RackOverviewOutput>({
  name: "get_rack_overview",
  description: "ສະຫຼຸບສະຖານະຊັ້ນວາງທັງ 6 ຊ່ອງ (ມີກ່ອງ / ຫວ່າງ / ມີບັນຫາ) ແລະ ກ່ອງທີ່ຢູ່ແຕ່ລະຊ່ອງ",
  input: noInput,
  async run(_input, ctx) {
    const { slots, stale } = await ctx.readSlots();
    return {
      summary: summarizeSlots(slots),
      simulatedCount: countSimulated(slots),
      slots: slots.map((s) => ({
        slot: s.slot,
        status: s.status,
        statusText: TEXT.status[s.status],
        source: s.source,
        ...(s.box ? { boxCode: s.box.code, boxName: cleanText(s.box.name, NAME_MAX) } : {}),
        updatedAt: s.updatedAt,
      })),
      stale,
    };
  },
  toCards: (o): ChatCard[] => [{ kind: "rack", summary: o.summary, simulatedCount: o.simulatedCount }],
});

// ===== 2) find_box =====
export type FoundBox = {
  code: string;
  name: string;
  createdAt: string;
  slot: number | null;
  slotStatus: SlotStatus | null;
  slotSource: SlotView["source"] | null;
  // false = ອ່ານຊັ້ນວາງບໍ່ໄດ້ (ບໍ່ຮູ້ວ່າກ່ອງຢູ່ໃສ) — ຕ່າງຈາກ true + slot null (ອ່ານໄດ້ ແຕ່ກ່ອງບໍ່ຢູ່ຊັ້ນ)
  slotReadable: boolean;
  // ຈຳນວນ/ໜ່ວຍ ເພີ່ມໃນ C13 (tool ສະຕັອກ)
};
export type FindBoxOutput = { matches: FoundBox[]; queryWasCode: boolean };

async function readSlotsSafe(ctx: ToolContext): Promise<SlotView[] | null> {
  try {
    return (await ctx.readSlots()).slots;
  } catch {
    return null; // ອ່ານຊັ້ນວາງບໍ່ໄດ້ ບໍ່ເຮັດໃຫ້ຜົນຊອກກ່ອງພັງ
  }
}

export const findBox = defineTool<{ query: string }, FindBoxOutput>({
  name: "find_box",
  description: "ຊອກກ່ອງຈາກລະຫັດ ຫຼື ຊື່ (ບໍ່ສົນຕົວພິມໃຫຍ່-ນ້ອຍ) ແລ້ວບອກວ່າຢູ່ຊ່ອງໃດ",
  input: z.object({ query: z.string().min(1).max(100) }),
  async run({ query }, ctx) {
    const q = cleanText(query, 100);
    const queryWasCode = isValidBoxId(q);
    const found: Box[] = [];
    if (q !== "") {
      if (queryWasCode) {
        const exact = await ctx.boxes.get(q);
        if (exact) found.push(exact);
      }
      for (const b of await ctx.boxes.list(q)) {
        if (!found.some((f) => sameBoxId(f.code, b.code))) found.push(b);
      }
    }
    const slots = found.length > 0 ? await readSlotsSafe(ctx) : null;
    const matches = found.slice(0, FIND_LIMIT).map((b): FoundBox => {
      const info = slots ? findSlotForBox(slots, b.code) : null;
      return {
        ...cleanBox(b),
        slot: info?.slot ?? null,
        slotStatus: info?.status ?? null,
        slotSource: info?.source ?? null,
        slotReadable: slots !== null,
      };
    });
    return { matches, queryWasCode };
  },
  toCards: (o): ChatCard[] =>
    o.matches.map((m) => ({
      kind: "box",
      box: { code: m.code, name: m.name, createdAt: m.createdAt },
      slot: m.slot,
      slotStatus: m.slotStatus,
      slotSource: m.slotSource,
      slotReadable: m.slotReadable,
    })),
});

// ===== 3) get_slot =====
export type SlotBrief = {
  slot: number;
  status: SlotStatus;
  statusText: string;
  source: SlotView["source"];
  reason?: string;
  box?: Box;
  updatedAt: string | null;
};
export type GetSlotOutput = SlotBrief & {
  state: string | null;
  inventory: string | null;
  distance_cm: number | null;
  sensor_valid: boolean | null;
  pickup_pending: boolean | null;
  // snapshot (ບໍ່ມີ raw) — ໃຊ້ສ້າງບັດ
  snapshot: SlotSnapshot | null;
};

function brief(s: SlotView): SlotBrief {
  return {
    slot: s.slot,
    status: s.status,
    statusText: TEXT.status[s.status],
    source: s.source,
    ...(s.reason ? { reason: cleanText(s.reason, 200) } : {}),
    ...(s.box ? { box: cleanBox(s.box) } : {}),
    updatedAt: s.updatedAt,
  };
}

// ສ້າງ SlotView ສຳລັບບັດ (raw ບໍ່ສົ່ງ)
function toView(o: SlotBrief & { snapshot?: SlotSnapshot | null }): SlotView {
  return {
    slot: o.slot,
    status: o.status,
    snapshot: o.snapshot ?? null,
    raw: null,
    box: o.box ?? null,
    source: o.source,
    ...(o.reason ? { reason: o.reason } : {}),
    updatedAt: o.updatedAt,
  };
}

export const getSlot = defineTool<{ slot: number }, GetSlotOutput>({
  name: "get_slot",
  description: "ເບິ່ງລາຍລະອຽດຂອງ 1 ຊ່ອງ (1–6): ສະຖານະ ກ່ອງທີ່ຢູ່ ເຊັນເຊີ",
  input: z.object({ slot: z.number().int().min(1).max(SLOT_COUNT) }),
  async run({ slot }, ctx) {
    const { slots } = await ctx.readSlots();
    const view = slots.find((s) => s.slot === slot);
    if (!view) throw new Error(`ບໍ່ພົບຊ່ອງ ${slot}`);
    const snap = view.snapshot;
    return {
      ...brief(view),
      state: snap?.state ?? null,
      inventory: snap?.inventory ?? null,
      distance_cm: snap?.distance_cm ?? null,
      sensor_valid: snap?.sensor_valid ?? null,
      pickup_pending: snap?.pickup_pending ?? null,
      snapshot: snap,
    };
  },
  toCards: (o): ChatCard[] => [{ kind: "slot", slot: toView(o) }],
});

// ===== 4) list_problems =====
export type ListProblemsOutput = { problems: SlotBrief[] };

export const listProblems = defineTool<NoInput, ListProblemsOutput>({
  name: "list_problems",
  description: "ລາຍການຊ່ອງທີ່ມີບັນຫາ (ຜິດຊ່ອງ / ກ່ອງຫາຍ / ເຊັນເຊີອ່ານບໍ່ໄດ້ / ບໍ່ມີສັນຍານ) ຮ້າຍແຮງສຸດກ່ອນ",
  input: noInput,
  async run(_input, ctx) {
    const { slots } = await ctx.readSlots();
    const problems = slots
      .filter((s) => PROBLEM_STATUSES.includes(s.status))
      .sort(
        (a, b) =>
          PROBLEM_STATUSES.indexOf(a.status) - PROBLEM_STATUSES.indexOf(b.status) ||
          a.slot - b.slot,
      )
      .map(brief);
    return { problems };
  },
  toCards: (o): ChatCard[] => o.problems.map((p) => ({ kind: "slot", slot: toView(p) })),
});

// ===== 5) list_boxes =====
export type ListBoxesOutput = {
  boxes: { code: string; name: string; createdAt: string }[];
  total: number;
};

export const listBoxes = defineTool<{ query?: string; limit?: number }, ListBoxesOutput>({
  name: "list_boxes",
  description: "ລາຍການກ່ອງທີ່ລົງທະບຽນ (ຄົ້ນຫາຕາມລະຫັດ/ຊື່ໄດ້) ໃໝ່ສຸດກ່ອນ",
  input: z.object({
    query: z.string().max(100).optional(),
    limit: z.number().int().min(1).max(20).optional(),
  }),
  async run({ query, limit }, ctx) {
    const q = query ? cleanText(query, 100) : undefined;
    const all = await ctx.boxes.list(q || undefined);
    return { boxes: all.slice(0, limit ?? 10).map(cleanBox), total: all.length };
  },
});

// ===== 6) draft_register_box (ຮ່າງ — ບໍ່ບັນທຶກ) =====
export type DraftRegisterOutput = {
  status: "new" | "exists" | "invalid";
  code: string;
  name?: string;
  // ມີແລ້ວ → ກ່ອງເດີມ
  existing?: { code: string; name: string };
};

export const draftRegisterBox = defineTool<{ code: string; name?: string }, DraftRegisterOutput>({
  name: "draft_register_box",
  description:
    "ສ້າງຮ່າງລົງທະບຽນກ່ອງໃໝ່ (ຍັງບໍ່ບັນທຶກ — ຄົນຕ້ອງກົດຢືນຢັນໃນຟອມ) ກວດວ່າລະຫັດຖືກຮູບແບບ/ຊ້ຳບໍ",
  input: z.object({ code: z.string().min(1).max(200), name: z.string().max(200).optional() }),
  async run({ code, name }, ctx) {
    const cleanName = name ? cleanText(name, NAME_MAX) : "";
    const nameField = cleanName ? { name: cleanName } : {};
    const checked = normalizeBoxId(code);
    if (!checked.ok) {
      // ສະແດງລະຫັດທີ່ຜິດ (ລ້າງ control char) ໃຫ້ຜູ້ໃຊ້ເຫັນວ່າຜິດຢູ່ໃສ
      return { status: "invalid", code: cleanText(code, 64), ...nameField };
    }
    const existing = await ctx.boxes.get(checked.code);
    if (existing) {
      const box = cleanBox(existing);
      return {
        status: "exists",
        code: box.code,
        ...nameField,
        existing: { code: box.code, name: box.name },
      };
    }
    return { status: "new", code: checked.code, ...nameField };
  },
  toCards: (o): ChatCard[] => [
    {
      kind: "register_draft",
      code: o.code,
      ...(o.name ? { name: o.name } : {}),
      status: o.status,
    },
  ],
});

export const BOX_TOOLS = [
  getRackOverview,
  findBox,
  getSlot,
  listProblems,
  listBoxes,
  draftRegisterBox,
] as const;
