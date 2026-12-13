import type { NextRequest } from "next/server";
import { errorResponse, parseCreateBody } from "@/lib/api/boxes";
import { getBoxRepository } from "@/lib/storage";
import { TEXT } from "@/lib/text";

// GET /api/boxes?q= — ລາຍການກ່ອງ (ໃໝ່ສຸດກ່ອນ)
export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q") ?? undefined;
    const boxes = await getBoxRepository().list(q);
    return Response.json({ boxes });
  } catch (e) {
    console.error("GET /api/boxes", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}

// POST /api/boxes — ລົງທະບຽນກ່ອງ { code, name }
export async function POST(request: Request) {
  const parsed = await parseCreateBody(request);
  if (!parsed.ok) return parsed.response;
  try {
    const result = await getBoxRepository().create({
      code: parsed.code,
      name: parsed.name,
    });
    if (!result.ok) {
      return errorResponse(409, TEXT.api.duplicate, { box: result.existing });
    }
    return Response.json({ box: result.box }, { status: 201 });
  } catch (e) {
    console.error("POST /api/boxes", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
