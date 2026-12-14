import { errorResponse } from "@/lib/api/boxes";
import { parseCode } from "@/lib/api/stock";
import { listStockItems } from "@/lib/stock/service";
import { sameBoxId } from "@/lib/boxId";
import { TEXT } from "@/lib/text";

// ສະຕັອກປ່ຽນໄດ້ທຸກເວລາ — ບໍ່ cache
export const dynamic = "force-dynamic";

// GET /api/stock[?code=] — ລາຍການສະຕັອກ (ຄົງເຫຼືອຄິດຈາກປະຫວັດ) + dataMode (real | demo)
export async function GET(request: Request) {
  const rawCode = new URL(request.url).searchParams.get("code");
  let only: string | null = null;
  if (rawCode !== null) {
    const code = parseCode(rawCode);
    if (!code.ok) return code.response;
    only = code.code;
  }
  try {
    const { items, dataMode } = await listStockItems();
    if (only === null) {
      return Response.json({ items, dataMode }, { headers: { "Cache-Control": "no-store" } });
    }
    const item = items.find((i) => sameBoxId(i.code, only));
    if (!item) return errorResponse(404, TEXT.stock.api.unknownBox);
    return Response.json({ items: [item], dataMode }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("GET /api/stock", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
