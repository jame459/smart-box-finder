import { errorResponse } from "@/lib/api/boxes";
import { parseCode } from "@/lib/api/stock";
import { dayNumber, dayToIso } from "@/lib/forecast";
import { sameBoxId } from "@/lib/boxId";
import { listForecast } from "@/lib/stock/service";
import { TEXT } from "@/lib/text";

// ຜົນທຳນາຍປ່ຽນຕາມປະຫວັດ ແລະ ວັນທີ — ບໍ່ cache
export const dynamic = "force-dynamic";

// GET /api/stock/forecast[?code=] — ຜົນທຳນາຍ (ຄົງເຫຼືອ + ສະຖານະ + ຄວາມໝັ້ນໃຈ + ວັນໝົດ) ຄິດຈາກສູດ lib/forecast.ts
// ໂຕເລກທັງໝົດຄິດຝັ່ງ server (ບໍ່ແມ່ນ LLM) · today = ມື້ທີ່ໃຊ້ຄິດ (YYYY-MM-DD ເວລາວຽງຈັນ)
export async function GET(request: Request) {
  const rawCode = new URL(request.url).searchParams.get("code");
  let only: string | null = null;
  if (rawCode !== null) {
    const code = parseCode(rawCode);
    if (!code.ok) return code.response;
    only = code.code;
  }
  try {
    const { items, dataMode, today } = await listForecast();
    const todayIso = dayToIso(dayNumber(today));
    const headers = { "Cache-Control": "no-store" };
    if (only === null) return Response.json({ items, dataMode, today: todayIso }, { headers });
    const item = items.find((i) => sameBoxId(i.code, only));
    if (!item) return errorResponse(404, TEXT.stock.api.unknownBox);
    return Response.json({ items: [item], dataMode, today: todayIso }, { headers });
  } catch (e) {
    console.error("GET /api/stock/forecast", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
