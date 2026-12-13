// ຕົວຊ່ວຍກວດຂໍ້ມູນ ແລະ ສ້າງ response ຂອງ API ກ່ອງ (ໃຊ້ຮ່ວມກັນທຸກ Route Handler)
import { normalizeBoxId } from "@/lib/boxId";
import { TEXT } from "@/lib/text";

export const NAME_MAX_LENGTH = 100;
const MAX_BODY_CHARS = 10_000;

export function errorResponse(
  status: number,
  error: string,
  extra: Record<string, unknown> = {},
): Response {
  return Response.json({ error, ...extra }, { status });
}

// ຂໍ້ຄວາມ error ຂອງລະຫັດກ່ອງ (ໃຊ້ຝັ່ງ client ໄດ້ນຳ)
export function boxIdErrorText(reason: "empty" | "too_long" | "bad_chars"): string {
  if (reason === "empty") return TEXT.api.codeEmpty;
  if (reason === "too_long") return TEXT.api.codeTooLong;
  return TEXT.api.codeBadChars;
}

// ມີຕົວອັກສອນທີ່ເຫັນໄດ້ຢ່າງໜ້ອຍ 1 ຕົວບໍ (ຊ່ອງວ່າງ / ຕົວຄວບຄຸມ / ຕົວຈັດຮູບແບບທີ່ເບິ່ງບໍ່ເຫັນ ເຊັ່ນ zero-width space ບໍ່ນັບ)
// ໝາຍເຫດ: ພາສາລາວໃຊ້ ZWSP ຄັ່ນຄຳໄດ້ ຈຶ່ງບໍ່ຕັດມັນອອກຈາກຊື່ — ປະຕິເສດສະເພາະຊື່ທີ່ບໍ່ມີຕົວອັກສອນທີ່ເຫັນເລີຍ
export function hasVisibleChar(text: string): boolean {
  return /[^\s\p{Cf}\p{Cc}]/u.test(text);
}

// Content-Type ເປັນ application/json ບໍ (ຍອມຮັບ charset ແລະ +json)
export function isJsonContentType(header: string | null): boolean {
  if (!header) return false;
  const type = header.split(";")[0].trim().toLowerCase();
  return type === "application/json" || type.endsWith("+json");
}

export type ParsedCreate =
  | { ok: true; code: string; name: string }
  | { ok: false; response: Response };

// ອ່ານ + ກວດ body ຂອງ POST /api/boxes — ຜິດທຸກແບບ → 400 (ບໍ່ແມ່ນ 500)
export async function parseCreateBody(request: Request): Promise<ParsedCreate> {
  // ບໍ່ແມ່ນ JSON → 415 (ກັນເວັບອື່ນໃນວົງ LAN ສົ່ງຟອມ text/plain ມາເພີ່ມກ່ອງ)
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
  const { code: rawCode, name: rawName } = body as Record<string, unknown>;

  const code = normalizeBoxId(rawCode);
  if (!code.ok) {
    return {
      ok: false,
      response: errorResponse(400, boxIdErrorText(code.reason), { field: "code" }),
    };
  }
  const name = typeof rawName === "string" ? rawName.trim() : "";
  if (name.length === 0) {
    return {
      ok: false,
      response: errorResponse(400, TEXT.api.nameEmpty, { field: "name" }),
    };
  }
  if (!hasVisibleChar(name)) {
    return {
      ok: false,
      response: errorResponse(400, TEXT.api.nameInvisible, { field: "name" }),
    };
  }
  // ນັບເປັນ code point
  if ([...name].length > NAME_MAX_LENGTH) {
    return {
      ok: false,
      response: errorResponse(400, TEXT.api.nameTooLong, { field: "name" }),
    };
  }
  return { ok: true, code: code.code, name };
}
