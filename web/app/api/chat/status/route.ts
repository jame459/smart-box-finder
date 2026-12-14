import { errorResponse } from "@/lib/api/boxes";
import { getChatService } from "@/lib/chat/runtime";
import { TEXT } from "@/lib/text";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// GET /api/chat/status → { provider, mode, available, aiAvailable, reason } (ບໍ່ສົ່ງ key)
export async function GET() {
  try {
    return Response.json(await getChatService().status(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("GET /api/chat/status", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
