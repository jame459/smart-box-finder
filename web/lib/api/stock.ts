// ຕົວຊ່ວຍກວດຂໍ້ມູນ API ສະຕັອກ (ໃຊ້ຮ່ວມກັນທຸກ Route Handler ຂອງສະຕັອກ)
import {
  boxIdErrorText,
  errorResponse,
  hasVisibleChar,
  isJsonContentType,
} from "@/lib/api/boxes";
import { isValidBoxId, normalizeBoxId } from "@/lib/boxId";
import {
  DAYS_MAX,
  IDEMPOTENCY_KEY_PATTERN,
  NOTE_MAX_LENGTH,
  PACK_SIZE_MAX,
  QTY_MAX,
  RECORDER_MAX_LENGTH,
  UNIT_MAX_LENGTH,
} from "@/lib/stock/limits";
import { cleanText } from "@/lib/chat/toolkit";
import { roundQty } from "@/lib/stock/balance";
import type { MovementKind, MovementVia, NewMovement, StockSettings } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

const MAX_BODY_CHARS = 10_000;
const T = TEXT.stock.api;

type Fail = { ok: false; response: Response };

// ອ່ານ body JSON (object) — ຜິດທຸກແບບ → 4xx ບໍ່ແມ່ນ 500
export async function readJsonObject(
  request: Request,
): Promise<{ ok: true; body: Record<string, unknown> } | Fail> {
  if (!isJsonContentType(request.headers.get("content-type"))) {
    return { ok: false, response: errorResponse(415, TEXT.api.unsupportedMedia) };
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, response: errorResponse(400, TEXT.api.invalidJson) };
  }
  if (text.length > MAX_BODY_CHARS) {
    return { ok: false, response: errorResponse(400, TEXT.api.bodyTooLarge) };
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { ok: false, response: errorResponse(400, TEXT.api.invalidJson) };
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, response: errorResponse(400, TEXT.api.invalidJson) };
  }
  return { ok: true, body: body as Record<string, unknown> };
}

function fail(message: string, field: string): Fail {
  return { ok: false, response: errorResponse(400, message, { field }) };
}

// ລະຫັດກ່ອງຈາກ body/query — ໃຊ້ normalizeBoxId (trim ແລ້ວກວດ ^[A-Za-z0-9_.:-]{1,64}$)
export function parseCode(raw: unknown): { ok: true; code: string } | Fail {
  const code = normalizeBoxId(raw);
  if (!code.ok) return fail(boxIdErrorText(code.reason), "code");
  return { ok: true, code: code.code };
}

// ລະຫັດຈາກ URL (ບໍ່ trim — ເຄັ່ງຄືກັບ /api/boxes/[code])
export function parseStrictCode(code: string): { ok: true; code: string } | Fail {
  if (isValidBoxId(code)) return { ok: true, code };
  const checked = normalizeBoxId(code);
  return fail(checked.ok ? TEXT.api.codeBadChars : boxIdErrorText(checked.reason), "code");
}

export function parseIdempotencyKey(request: Request): { ok: true; key: string } | Fail {
  const key = request.headers.get("idempotency-key")?.trim() ?? "";
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) {
    return fail(T.idempotencyMissing, "Idempotency-Key");
  }
  return { ok: true, key };
}

function optionalText(
  raw: unknown,
  field: string,
  max: number,
  tooLong: string,
): { ok: true; value?: string } | Fail {
  if (raw === undefined || raw === null) return { ok: true };
  if (typeof raw !== "string") return fail(tooLong, field);
  const value = raw.trim();
  if (value === "") return { ok: true };
  if ([...value].length > max) return fail(tooLong, field);
  return { ok: true, value };
}

export type ParsedMovement = { ok: true; input: NewMovement } | Fail;

const KINDS: readonly MovementKind[] = ["in", "out", "adjust"];
const VIAS: readonly MovementVia[] = ["form", "chat", "order_receive"];

// ກວດ body ຂອງ POST /api/stock/movements
export function parseMovementBody(
  body: Record<string, unknown>,
  requireRecorder: boolean,
): ParsedMovement {
  const code = parseCode(body.code);
  if (!code.ok) return code;

  const kind = body.kind;
  if (typeof kind !== "string" || !(KINDS as readonly string[]).includes(kind)) {
    return fail(T.kindInvalid, "kind");
  }

  const rawQty = body.qty;
  if (typeof rawQty !== "number" || !Number.isFinite(rawQty)) return fail(T.qtyInvalid, "qty");
  if (kind === "adjust" ? rawQty < 0 : rawQty <= 0) {
    return fail(kind === "adjust" ? T.qtyNegative : T.qtyPositive, "qty");
  }
  if (rawQty > QTY_MAX) return fail(T.qtyTooBig, "qty");
  const qty = roundQty(rawQty);
  // ປັດແລ້ວກາຍເປັນ 0 (ເຊັ່ນ 0.0001) ສຳລັບ in/out → ຖືວ່າບໍ່ຖືກ
  if (kind !== "adjust" && qty <= 0) return fail(T.qtyPositive, "qty");

  const unit = optionalText(body.unit, "unit", UNIT_MAX_LENGTH, T.unitInvalid);
  if (!unit.ok) return unit;
  if (unit.value !== undefined && !hasVisibleChar(unit.value)) return fail(T.unitInvalid, "unit");

  const note = optionalText(body.note, "note", NOTE_MAX_LENGTH, T.noteTooLong);
  if (!note.ok) return note;

  const recorder = optionalText(
    body.recordedBy,
    "recordedBy",
    RECORDER_MAX_LENGTH,
    T.recorderTooLong,
  );
  if (!recorder.ok) return recorder;
  // ລ້າງ control char ກ່ອນບັນທຶກ (ບໍ່ໃຫ້ຂໍ້ມູນສົກກະປົກ); ເຫຼືອວ່າງ = ຖືວ່າບໍ່ໃສ່
  const cleanNote = cleanText(note.value ?? "", NOTE_MAX_LENGTH);
  const cleanRecorder = cleanText(recorder.value ?? "", RECORDER_MAX_LENGTH);
  if (requireRecorder && !cleanRecorder) return fail(T.recorderRequired, "recordedBy");

  let via: MovementVia = "form";
  if (body.via !== undefined) {
    if (typeof body.via !== "string" || !(VIAS as readonly string[]).includes(body.via)) {
      return fail(T.viaInvalid, "via");
    }
    via = body.via as MovementVia;
  }
  let orderId: string | undefined;
  if (body.orderId !== undefined) {
    if (typeof body.orderId !== "string" || !/^[A-Za-z0-9_.:-]{1,64}$/.test(body.orderId)) {
      return fail(T.orderIdInvalid, "orderId");
    }
    orderId = body.orderId;
  }

  return {
    ok: true,
    input: {
      code: code.code,
      kind: kind as MovementKind,
      qty,
      via,
      ...(unit.value !== undefined ? { unit: unit.value } : {}),
      ...(cleanNote ? { note: cleanNote } : {}),
      ...(cleanRecorder ? { recordedBy: cleanRecorder } : {}),
      ...(orderId ? { orderId } : {}),
    },
  };
}

function intInRange(raw: unknown, min: number, max: number): number | null {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= min && raw <= max
    ? raw
    : null;
}

// ກວດ body ຂອງ PUT /api/stock/settings/[code] (code ມາຈາກ URL)
export function parseSettingsBody(
  code: string,
  body: Record<string, unknown>,
): { ok: true; settings: StockSettings } | Fail {
  const unit = typeof body.unit === "string" ? body.unit.trim() : "";
  if (unit === "" || [...unit].length > UNIT_MAX_LENGTH || !hasVisibleChar(unit)) {
    return fail(T.unitInvalid, "unit");
  }
  const leadTimeDays = intInRange(body.leadTimeDays, 1, DAYS_MAX);
  if (leadTimeDays === null) return fail(T.leadInvalid, "leadTimeDays");
  const safetyDays = intInRange(body.safetyDays, 0, DAYS_MAX);
  if (safetyDays === null) return fail(T.safetyInvalid, "safetyDays");
  const reviewDays = intInRange(body.reviewDays, 1, DAYS_MAX);
  if (reviewDays === null) return fail(T.reviewInvalid, "reviewDays");
  const packSize = intInRange(body.packSize, 1, PACK_SIZE_MAX);
  if (packSize === null) return fail(T.packInvalid, "packSize");
  return {
    ok: true,
    settings: { code, unit, leadTimeDays, safetyDays, reviewDays, packSize },
  };
}
