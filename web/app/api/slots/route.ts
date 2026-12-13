import { errorResponse } from "@/lib/api/boxes";
import { getSlots } from "@/lib/slots";
import { TEXT } from "@/lib/text";

// ບໍ່ cache ຢູ່ຊັ້ນ HTTP — cache 5 ວິ ເຮັດຢູ່ lib/slots
export const dynamic = "force-dynamic";

// GET /api/slots — ສະຖານະ 6 ຊ່ອງ; 200 ສະເໝີ ເຖິງ Sensorclouds ພັງ (ຕົກໄປໃຊ້ຂໍ້ມູນຈຳລອງ)
export async function GET() {
  try {
    const result = await getSlots();
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    // ເກີດໄດ້ສະເພາະ env ຜິດຮູບແບບ (server ບໍ່ຄວນເລີ່ມໄດ້ແຕ່ທຳອິດ)
    console.error("GET /api/slots", e);
    return errorResponse(500, TEXT.api.serverError);
  }
}
