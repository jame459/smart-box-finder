import { errorResponse } from "@/lib/api/boxes";
import {
  parseCode,
  parseIdempotencyKey,
  parseMovementBody,
  readJsonObject,
} from "@/lib/api/stock";
import { getStockConfig, getStockRepository } from "@/lib/stock";
import { TEXT } from "@/lib/text";
import type { StockMovement } from "@/lib/stock/types";

export const dynamic = "force-dynamic";

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;

// GET /api/stock/movements?code=&limit= — ປະຫວັດຮັບ/ເບີກ (ໃໝ່ສຸດກ່ອນ)
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  let code: string | undefined;
  const rawCode = params.get("code");
  if (rawCode !== null) {
    const parsed = parseCode(rawCode);
    if (!parsed.ok) return parsed.response;
    code = parsed.code;
  }
  const rawLimit = params.get("limit");
  let limit = DEFAULT_LIMIT;
  if (rawLimit !== null) {
    const n = Number(rawLimit);
    if (!Number.isInteger(n) || n < 1 || n > MAX_LIMIT) {
      return errorResponse(400, TEXT.stock.api.limitInvalid(MAX_LIMIT), { field: "limit" });
    }
    limit = n;
  }
  try {
    const all = await getStockRepository().listMovements(code);
    const movements = all.slice(-limit).reverse();
    return Response.json(
      { movements, total: all.length, dataMode: getStockConfig().mode },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("GET /api/stock/movements", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}

// ໃຊ້ Idempotency-Key ຊ້ຳກັບຂໍ້ມູນຕ່າງກັນ = ຜິດ (ບໍ່ແມ່ນການກົດຊ້ຳ)
function sameRequest(existing: StockMovement, input: { code: string; kind: string; qty: number }) {
  return (
    existing.code.toLowerCase() === input.code.toLowerCase() &&
    existing.kind === input.kind &&
    existing.qty === input.qty
  );
}

// POST /api/stock/movements — ບັນທຶກຮັບ/ເບີກ/ປັບຍອດ (ຕ້ອງມີ header Idempotency-Key)
// 201 ສ້າງໃໝ່ · 200 key ຊ້ຳ (ສົ່ງລາຍການເດີມ ບໍ່ສ້າງຊ້ຳ) · 400 field · 404 ບໍ່ມີກ່ອງ · 409 ຄົງເຫຼືອບໍ່ພໍ · 415
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body.ok) return body.response;
  const key = parseIdempotencyKey(request);
  if (!key.ok) return key.response;
  let config;
  try {
    config = getStockConfig();
  } catch (e) {
    console.error("POST /api/stock/movements config", e);
    return errorResponse(500, TEXT.api.serverError);
  }
  const parsed = parseMovementBody(body.body, config.requireRecorder);
  if (!parsed.ok) return parsed.response;
  try {
    const result = await getStockRepository().addMovement(parsed.input, key.key);
    if (result.ok) {
      return Response.json(
        { movement: result.movement, balance: result.balance, dataMode: config.mode },
        { status: 201 },
      );
    }
    switch (result.reason) {
      case "unknown_box":
        return errorResponse(404, TEXT.stock.api.unknownBox, { field: "code" });
      case "insufficient":
        return errorResponse(
          409,
          TEXT.stock.api.insufficient(result.available, result.unit),
          { field: "qty", available: result.available, unit: result.unit },
        );
      case "duplicate_key":
        if (!sameRequest(result.existing, parsed.input)) {
          return errorResponse(409, TEXT.stock.api.keyConflict, { field: "Idempotency-Key" });
        }
        return Response.json({
          movement: result.existing,
          replay: true,
          dataMode: config.mode,
        });
    }
  } catch (e) {
    console.error("POST /api/stock/movements", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
