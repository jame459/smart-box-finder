// ຈັບ intent (ຂັ້ນຕອນ 3 ຂອງ 4.2) — pure function: ຮັບ entities ທີ່ດຶງແລ້ວ ຄືນ intent ຕາມລຳດັບໃນ lexicon.ts
import type { Entities } from "@/lib/chat/rules/extract";
import {
  ACTION_INTENTS,
  CANCEL,
  hasKeyword,
  INTENT_ORDER,
  LEXICON,
  NEGATION,
  STOCK_ALL,
  STOCK_IN_BLOCK,
  WEAK,
  type Intent,
} from "@/lib/chat/rules/lexicon";

export type Route = { intent: Intent; negated?: boolean };

const hasBox = (e: Entities): boolean =>
  e.box !== null || e.candidates.length > 0 || e.unregisteredCode !== null;

function matches(intent: Intent, e: Entities): boolean {
  switch (intent) {
    case "slot":
      return e.slotNumber !== null;
    case "find_box":
      // ມີຄຳຖາມ ຫຼື ມີແຕ່ລະຫັດ/ຊື່ກ່ອງ
      return (
        hasKeyword(e.masked, LEXICON.find_box) ||
        e.box !== null ||
        e.candidates.length > 0 ||
        e.unregisteredCode !== null
      );
    case "unknown":
      return true;
    case "orders":
      // "ໃບສັ່ງຊື້ຄ້າງຢູ່ບໍ" / "ເບິ່ງໃບສັ່ງຊື້" — ຖ້າມີກ່ອງ/ຈຳນວນ ("ສັ່ງຊື້ BOX-01 50") ປ່ອຍໃຫ້ intent reorder
      return hasKeyword(e.masked, LEXICON.orders) && !hasBox(e) && e.qty === null;
    case "stock_in":
      return (
        hasKeyword(e.masked, LEXICON.stock_in) ||
        // "ຮັບ BOX-02 10" (ມີກ່ອງ + ຈຳນວນ) / "ເພີ່ມ BOX-09 ເຂົ້າສາງ 30" (ມີກ່ອງ) — ບໍ່ຊົນ "ຮັບຊາບ"
        (!hasKeyword(e.masked, STOCK_IN_BLOCK) &&
          // "ຮັບ 20 ອັນ" (ຈຳນວນກ່ອນກ່ອງ — ຖາມກ່ອງຕໍ່) ຫຼື "ຮັບ BOX-02 10"; "ເຂົ້າສາງ" ຕ້ອງມີກ່ອງ
          ((hasKeyword(e.masked, { lao: ["ຮັບ"] }) && e.qty !== null) ||
            (hasBox(e) && hasKeyword(e.masked, { lao: ["ເຂົ້າສາງ"] }))))
      );
    case "stock_out":
      return (
        hasKeyword(e.masked, LEXICON.stock_out) ||
        // "ເອົາເຂັມອອກ 5" — ຕ້ອງມີ ເອົາ + ອອກ + ກ່ອງ
        (hasBox(e) && hasKeyword(e.masked, WEAK.stock_out) && hasKeyword(e.masked, { lao: ["ອອກ"] }))
      );
    case "reorder":
      // "ສັ່ງ BOX-04 ຈຳນວນ 100" — ສັ່ງ + ກ່ອງ
      return hasKeyword(e.masked, LEXICON.reorder) || (hasBox(e) && hasKeyword(e.masked, WEAK.reorder));
    case "alerts":
      return (
        hasKeyword(e.masked, LEXICON.alerts) &&
        // "ສະຕັອກທັງໝົດ" → ລາຍການສະຕັອກ (stock_query) ບໍ່ແມ່ນແຈ້ງເຕືອນ
        !(hasKeyword(e.masked, STOCK_ALL) && hasKeyword(e.masked, LEXICON.stock_query))
      );
    default:
      return hasKeyword(e.masked, LEXICON[intent]);
  }
}

export function routeMessage(e: Entities): Route {
  // ຍົກເລີກທັງໝົດ → ຮັບຊາບ (ບໍ່ສ້າງຮ່າງ ບໍ່ເຮັດຫຍັງ)
  if (hasKeyword(e.masked, CANCEL)) return { intent: "unknown", negated: true };
  // ຄຳປະຕິເສດ + ຄຳສັ່ງ → unknown (ບໍ່ສ້າງຮ່າງ/ບໍ່ເຮັດຫຍັງ) — ກວດກ່ອນ ເພາະ "ບໍ່ຕ້ອງສັ່ງ" ມີຄຳ "ຕ້ອງສັ່ງ" ຂອງ alerts
  if (hasKeyword(e.masked, NEGATION) && ACTION_INTENTS.some((i) => matches(i, e))) {
    return { intent: "unknown", negated: true };
  }
  for (const intent of INTENT_ORDER) {
    if (matches(intent, e)) return { intent };
  }
  return { intent: "unknown" };
}
