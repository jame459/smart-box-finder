import { boxIdErrorText, errorResponse } from "@/lib/api/boxes";
import { isValidBoxId, normalizeBoxId } from "@/lib/boxId";
import { lookupSlotForBox } from "@/lib/slots";
import { getBoxRepository } from "@/lib/storage";
import { TEXT } from "@/lib/text";

// ຖອດ %XX (ລະຫັດມີ : ໄດ້) — ຖອດບໍ່ໄດ້ ໃຊ້ຄ່າເດີມ (ຈະຖືກປະຕິເສດເປັນ 400)
function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

// ບໍ່ cache ຢູ່ຊັ້ນ HTTP — ສະຖານະຊ່ອງປ່ຽນໄດ້
export const dynamic = "force-dynamic";

// GET /api/boxes/[code] — ກ່ອງດຽວ
// slot: ເລກຊ່ອງທີ່ກ່ອງຢູ່ (ຈັບຄູ່ box_id ຂອງ snapshot ຈາກ SlotSource) — null = ບໍ່ພົບໃນຊັ້ນວາງ
// slotStatus / slotSource: ສະຖານະ ແລະ ແຫຼ່ງຂໍ້ມູນຂອງຊ່ອງນັ້ນ (slotSource "mock" = ຈຳລອງ)
// slotReadable: false = ອ່ານສະຖານະຊັ້ນວາງບໍ່ໄດ້ (ບໍ່ຮູ້ວ່າກ່ອງຢູ່ໃສ) — ຕ່າງຈາກ true + slot null (ອ່ານໄດ້ ແຕ່ກ່ອງບໍ່ຢູ່ຊັ້ນ)
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/boxes/[code]">,
) {
  const { code: rawParam } = await ctx.params;
  const code = safeDecode(rawParam);
  // ກວດແບບເຄັ່ງ (ບໍ່ trim) — URL ຜິດຮູບແບບໄດ້ 400
  if (!isValidBoxId(code)) {
    const checked = normalizeBoxId(code);
    const message = checked.ok ? TEXT.api.codeBadChars : boxIdErrorText(checked.reason);
    return errorResponse(400, message, { field: "code" });
  }
  try {
    const box = await getBoxRepository().get(code);
    if (!box) return errorResponse(404, TEXT.api.notFound);
    const lookup = await lookupSlotForBox(code);
    const info = lookup.readable ? lookup.info : null;
    return Response.json(
      {
        box,
        slot: info?.slot ?? null,
        slotStatus: info?.status ?? null,
        slotSource: info?.source ?? null,
        slotReadable: lookup.readable,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("GET /api/boxes/[code]", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
