import { errorResponse } from "@/lib/api/boxes";
import { parseSettingsBody, parseStrictCode, readJsonObject } from "@/lib/api/stock";
import { getStockConfig, getStockRepository } from "@/lib/stock";
import { getBoxRepository } from "@/lib/storage";
import { TEXT } from "@/lib/text";

export const dynamic = "force-dynamic";

// ຖອດ %XX (ລະຫັດມີ : ໄດ້) — ຖອດບໍ່ໄດ້ ໃຊ້ຄ່າເດີມ (ຈະຖືກປະຕິເສດເປັນ 400)
function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

// GET /api/stock/settings/[code] — ຄ່າຕັ້ງຂອງລາຍການ (ບໍ່ເຄີຍຕັ້ງ → ຄ່າເລີ່ມຕົ້ນຈາກ env)
export async function GET(_request: Request, ctx: RouteContext<"/api/stock/settings/[code]">) {
  const code = parseStrictCode(safeDecode((await ctx.params).code));
  if (!code.ok) return code.response;
  try {
    const box = await getBoxRepository().get(code.code);
    if (!box) return errorResponse(404, TEXT.stock.api.unknownBox);
    const settings = await getStockRepository().getSettings(box.code);
    return Response.json(
      { settings: { ...settings, code: box.code }, dataMode: getStockConfig().mode },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("GET /api/stock/settings", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}

// PUT /api/stock/settings/[code] — ແກ້ຄ່າຕັ້ງ { unit, leadTimeDays, safetyDays, reviewDays, packSize }
export async function PUT(request: Request, ctx: RouteContext<"/api/stock/settings/[code]">) {
  const code = parseStrictCode(safeDecode((await ctx.params).code));
  if (!code.ok) return code.response;
  const body = await readJsonObject(request);
  if (!body.ok) return body.response;
  try {
    const box = await getBoxRepository().get(code.code);
    if (!box) return errorResponse(404, TEXT.stock.api.unknownBox);
    const parsed = parseSettingsBody(box.code, body.body);
    if (!parsed.ok) return parsed.response;
    const settings = await getStockRepository().saveSettings(parsed.settings);
    return Response.json({ settings, dataMode: getStockConfig().mode });
  } catch (e) {
    console.error("PUT /api/stock/settings", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
