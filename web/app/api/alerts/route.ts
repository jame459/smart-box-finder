import { errorResponse } from "@/lib/api/boxes";
import { listAlerts } from "@/lib/stock/service";
import { TEXT } from "@/lib/text";

// ແຈ້ງເຕືອນຄິດຕອນອ່ານ (ບໍ່ມີ push) — ບໍ່ cache
export const dynamic = "force-dynamic";

// GET /api/alerts — ໝົດ > ໃກ້ໝົດ > ສັ່ງແລ້ວເກີນກຳນົດ + count + dataMode (real | demo)
// ໂຕເລກຄິດຝັ່ງ server ຈາກສູດ lib/forecast.ts ເທົ່ານັ້ນ
export async function GET() {
  try {
    const { alerts, dataMode } = await listAlerts();
    return Response.json(
      { alerts, count: alerts.length, dataMode },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("GET /api/alerts", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
