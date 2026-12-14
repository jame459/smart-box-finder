// ຕົວຊ່ວຍກວດຂໍ້ມູນ API ໃບສັ່ງຊື້ພາຍໃນ (ໃຊ້ຮ່ວມກັນທຸກ Route Handler ຂອງ /api/orders)
import { errorResponse, hasVisibleChar } from "@/lib/api/boxes";
import { parseCode } from "@/lib/api/stock";
import { cleanText } from "@/lib/chat/toolkit";
import { roundQty } from "@/lib/stock/balance";
import {
  NOTE_MAX_LENGTH,
  ORDER_ITEMS_MAX,
  ORDER_QTY_MAX,
  RECORDER_MAX_LENGTH,
} from "@/lib/stock/limits";
import type { OrderStatus } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

const T = TEXT.orders.api;

// ລະຫັດໃບສັ່ງ (UUID) — ໃຊ້ຮູບແບບດຽວກັບລະຫັດກ່ອງ
export const ORDER_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;

type Fail = { ok: false; response: Response };
function fail(message: string, field: string): Fail {
  return { ok: false, response: errorResponse(400, message, { field }) };
}

const STATUSES: readonly OrderStatus[] = ["ordered", "received", "cancelled"];

export function parseOrderStatusFilter(
  raw: string | null,
): { ok: true; status?: OrderStatus } | Fail {
  if (raw === null) return { ok: true };
  if ((STATUSES as readonly string[]).includes(raw)) return { ok: true, status: raw as OrderStatus };
  return fail(T.statusFilterInvalid, "status");
}

export function parseOrderId(raw: string): { ok: true; id: string } | Fail {
  return ORDER_ID_PATTERN.test(raw) ? { ok: true, id: raw } : fail(T.idInvalid, "id");
}

// ຂໍ້ຄວາມທາງເລືອກ (ໝາຍເຫດ/ຊື່ຜູ້ບັນທຶກ): ຜິດຮູບແບບ/ຍາວເກີນ → 400; ເຫຼືອວ່າງຫຼັງລ້າງ → ບໍ່ໃສ່
function optionalClean(
  raw: unknown,
  field: string,
  max: number,
  tooLong: string,
): { ok: true; value?: string } | Fail {
  if (raw === undefined || raw === null) return { ok: true };
  if (typeof raw !== "string") return fail(tooLong, field);
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: true };
  if ([...trimmed].length > max) return fail(tooLong, field);
  const cleaned = cleanText(trimmed, max);
  return cleaned && hasVisibleChar(cleaned) ? { ok: true, value: cleaned } : { ok: true };
}

type ParsedItems = { ok: true; items: { code: string; qty: number }[] } | Fail;

// items: [{ code, qty }] — min = 1 (ສ້າງໃບ) ຫຼື 0 (ຮັບຂອງ ໃສ່ 0 ໄດ້ = ຍັງບໍ່ໄດ້ຮັບ)
function parseItems(raw: unknown, minQty: 0 | 1, qtyError: string): ParsedItems {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > ORDER_ITEMS_MAX) {
    return fail(T.itemsInvalid, "items");
  }
  const items: { code: string; qty: number }[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      return fail(T.itemsInvalid, "items");
    }
    const { code: rawCode, qty: rawQty } = entry as Record<string, unknown>;
    const code = parseCode(rawCode);
    if (!code.ok) return code;
    if (typeof rawQty !== "number" || !Number.isFinite(rawQty)) return fail(qtyError, "qty");
    const qty = roundQty(rawQty);
    if (qty < minQty || qty > ORDER_QTY_MAX || (minQty === 1 && qty <= 0)) {
      return fail(qtyError, "qty");
    }
    const key = code.code.toLowerCase();
    if (seen.has(key)) return fail(T.itemsDuplicate, "items");
    seen.add(key);
    items.push({ code: code.code, qty });
  }
  return { ok: true, items };
}

export type ParsedOrderBody =
  | {
      ok: true;
      items: { code: string; qty: number }[];
      note?: string;
      recordedBy?: string;
    }
  | Fail;

// ກວດ body ຂອງ POST /api/orders (ຊື່/ໜ່ວຍ ຂອງລາຍການ server ຫາເອງຈາກກ່ອງ — ບໍ່ເຊື່ອ client)
export function parseOrderBody(body: Record<string, unknown>): ParsedOrderBody {
  const items = parseItems(body.items, 1, T.qtyInvalid);
  if (!items.ok) return items;
  const note = optionalClean(body.note, "note", NOTE_MAX_LENGTH, T.noteTooLong);
  if (!note.ok) return note;
  const recorder = optionalClean(body.recordedBy, "recordedBy", RECORDER_MAX_LENGTH, T.recorderTooLong);
  if (!recorder.ok) return recorder;
  return {
    ok: true,
    items: items.items,
    ...(note.value ? { note: note.value } : {}),
    ...(recorder.value ? { recordedBy: recorder.value } : {}),
  };
}

// ກວດ body ຂອງ POST /api/orders/[id]/receive — ໃສ່ qty 0 ໄດ້ (ຍັງບໍ່ໄດ້ຮັບ) ແຕ່ຕ້ອງມີ ≥ 1 ລາຍການທີ່ > 0
export function parseReceiveBody(body: Record<string, unknown>): ParsedOrderBody {
  const items = parseItems(body.items, 0, T.receiveQtyInvalid);
  if (!items.ok) return items;
  if (!items.items.some((i) => i.qty > 0)) return fail(T.receiveEmpty, "items");
  const note = optionalClean(body.note, "note", NOTE_MAX_LENGTH, T.noteTooLong);
  if (!note.ok) return note;
  const recorder = optionalClean(body.recordedBy, "recordedBy", RECORDER_MAX_LENGTH, T.recorderTooLong);
  if (!recorder.ok) return recorder;
  return {
    ok: true,
    items: items.items,
    ...(note.value ? { note: note.value } : {}),
    ...(recorder.value ? { recordedBy: recorder.value } : {}),
  };
}
