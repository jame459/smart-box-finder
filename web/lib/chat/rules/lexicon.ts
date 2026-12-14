// ລາຍການຄຳສຳຄັນ + ລຳດັບ intent ຂອງໂໝດກົດ (ຫົວຂໍ້ 4.2 ຂອງ CHATBOT_PLAN)
// ໄຟລ໌ນີ້ເປັນຂໍ້ມູນລ້ວນ: ຄົນລາວໃນທີມເພີ່ມ/ແກ້ຄຳໄດ້ໂດຍບໍ່ແຕະ logic (router.ts)
// - lao: ຈັບແບບ substring (ພາສາລາວບໍ່ມີຍະຫວ່າງລະຫວ່າງຄຳ)
// - latin: ຈັບທັງຄຳ (token) ເພື່ອບໍ່ໃຫ້ "hi" ໄປຕົກໃນຄຳອື່ນ
// ຄຳທຸກຄຳຖືກປັບຮູບດ້ວຍ normalizeMatch ກ່ອນໃຊ້ (ໝ/ໜ/ຫຼ ພິມໄດ້ທັງ 2 ແບບ)
import { normalizeMatch } from "@/lib/chat/rules/normalize";

export const INTENTS = [
  "lights",
  "orders",
  "stock_out",
  "stock_in",
  "reorder",
  "alerts",
  "stock_query",
  "register",
  "problems",
  "slot",
  "free_slots",
  "list_boxes",
  "find_box",
  "rack",
  "help",
  "unknown",
] as const;
export type Intent = (typeof INTENTS)[number];

export type KeywordSet = { lao: readonly string[]; latin?: readonly string[] };

// ລຳດັບຄວາມສຳຄັນຈາກເທິງລົງລຸ່ມ — ແຖວທຳອິດທີ່ກົງຊະນະ (ຕາມຕາຕະລາງ 4.2)
// slot ຕ້ອງມີ "ຊ່ອງ" + ເລກ (ກວດໃນ router); find_box ຍັງຖືກເລືອກເມື່ອມີແຕ່ລະຫັດ/ຊື່ກ່ອງ
export const LEXICON: Record<Exclude<Intent, "slot" | "unknown">, KeywordSet> = {
  // "ໄຟ" ດ່ຽວບໍ່ພໍ (ເປັນສ່ວນຂອງຊື່ກ່ອງ ເຊັ່ນ "ສາຍໄຟ") — ຕ້ອງມີຄຳກິລິຍາ ຫຼື "ກະພິບ"
  // ເບິ່ງ/ຖາມເລື່ອງໃບສັ່ງຊື້ (ບໍ່ມີກ່ອງ/ຈຳນວນ) → ພາໄປໜ້າ /orders (ກວດໃນ router)
  orders: { lao: ["ໃບສັ່ງຊື້", "ໃບສັ່ງ"] },
  lights: { lao: ["ເປີດໄຟ", "ຕິດໄຟ", "ໄຟກະພິບ", "ກະພິບ", "ເປີດled"], latin: ["led"] },
  stock_out: { lao: ["ເບີກ", "ເອົາອອກ", "ໃຊ້ໄປ"] },
  stock_in: { lao: ["ຮັບເຂົ້າ", "ຮັບຂອງ", "ເຕີມ", "ເພີ່ມສະຕັອກ"] },
  reorder: { lao: ["ສັ່ງຊື້", "ສັ່ງຂອງ", "ສັ່ງເພີ່ມ"] },
  alerts: { lao: ["ໃກ້ໝົດ", "ໝົດ", "ແຈ້ງເຕືອນ", "ຕ້ອງສັ່ງ"] },
  stock_query: { lao: ["ຄົງເຫຼືອ", "ເຫຼືອ", "ຈັກ", "ເທົ່າໃດ", "ສະຕັອກ"] },
  register: { lao: ["ລົງທະບຽນ", "ເພີ່ມກ່ອງ", "ກ່ອງໃໝ່"], latin: ["register"] },
  problems: { lao: ["ບັນຫາ", "ຜິດປົກກະຕິ", "ຜິດ", "ຫາຍ", "ເຊັນເຊີ", "ເສຍ"] },
  free_slots: { lao: ["ຊ່ອງຫວ່າງ", "ຊ່ອງໃດຫວ່າງ", "ຫວ່າງ", "ຊ່ອງວ່າງ", "ຊ່ອງໃດວ່າງ"] },
  list_boxes: { lao: ["ລາຍການກ່ອງ", "ກ່ອງຫຍັງ", "ມີກ່ອງຫຍັງ"] },
  find_box: { lao: ["ຢູ່ໃສ", "ຊ່ອງໃດ", "ຊອກ", "ຫາ"] },
  rack: { lao: ["ຊັ້ນວາງ", "ພາບລວມ", "ສະຖານະ", "ສະຫຼຸບ"] },
  help: { lao: ["ສະບາຍດີ", "ຫວັດດີ", "ຊ່ວຍ", "ເຮັດຫຍັງໄດ້"], latin: ["hello", "hi", "help"] },
};

// ລຳດັບ intent ທີ່ກວດດ້ວຍຄຳສຳຄັນ (slot ແຈກກ່ອນ find_box ຕາມຕາຕະລາງ)
export const INTENT_ORDER: readonly Intent[] = [
  "lights",
  "orders",
  "stock_out",
  "stock_in",
  "reorder",
  "alerts",
  "stock_query",
  "register",
  "problems",
  "slot",
  "free_slots",
  "list_boxes",
  "find_box",
  "rack",
  "help",
];

// ຄຳປະຕິເສດ: ປະໂຫຍກສັ່ງການ + ຄຳເຫຼົ່ານີ້ → unknown (ປອດໄພກວ່າ — ຂໍ້ຈຳກັດທີ່ຍອມຮັບ 4.2)
export const NEGATION: KeywordSet = {
  lao: ["ບໍ່ຕ້ອງ", "ບໍ່ເອົາ", "ບໍ່ຢາກ", "ຢ່າ", "ຍົກເລີກ"],
  latin: ["no", "cancel", "dont"],
};
// ຍົກເລີກທັງໝົດ ("ບໍ່ເອົາແລ້ວ") — ຕອບຮັບຊາບ ບໍ່ເຮັດຫຍັງ (ບໍ່ຕ້ອງມີ intent ສັ່ງການ)
export const CANCEL: KeywordSet = {
  lao: ["ບໍ່ເອົາແລ້ວ", "ບໍ່ຕ້ອງແລ້ວ", "ບໍ່ເປັນຫຍັງແລ້ວ", "ຊ່າງມັນ", "ຍົກເລີກ"],
  latin: ["cancel", "nevermind"],
};
// intent ທີ່ເປັນ "ຄຳສັ່ງໃຫ້ເຮັດ" — ຄຳປະຕິເສດມີຜົນສະເພາະກັບກຸ່ມນີ້
export const ACTION_INTENTS: readonly Intent[] = [
  "lights",
  "stock_out",
  "stock_in",
  "reorder",
  "register",
  "alerts",
];

// ຄຳເຕີມ (ຄຳຖາມ/ມາລະຍາດ) ທີ່ຕັດອອກກ່ອນເອົາສ່ວນທີ່ເຫຼືອໄປຄົ້ນຊື່ກ່ອງ / ເປັນຊື່ຮ່າງລົງທະບຽນ
export const FILLER: readonly string[] = [
  "box",
  "where",
  "is",
  "ກະລຸນາ",
  "ຂໍ",
  "ແດ່",
  "ໃຫ້",
  "ຂ້ອຍ",
  "ເຮົາ",
  "ຢາກ",
  "ຕ້ອງການ",
  "ແມ່ນ",
  "ຫຍັງ",
  "ໃສ",
  "ໃດ",
  "ບໍ່",
  "ບໍ",
  "ມີ",
  "ໄດ້",
  "ຢູ່",
  "ຊື່",
  "ກ່ອງ",
  "ຊ່ອງ",
  "ທີ",
  "ນີ້",
  "ນັ້ນ",
  "ຂອງ",
  "ເດີ",
  "ເດ",
  "ນໍ",
  "ແລ້ວ",
  "ຈັກ",
  "ເທົ່າໃດ",
  "ທັງ",
  "ທຸກ",
  "ຈຳນວນ",
  "ເອົາ",
  "ອອກ",
  "ຮັບ",
  "ສັ່ງ",
  "ເຂົ້າສາງ",
  "ເພີ່ມ",
];

type Compiled = { lao: string[]; latin: Set<string> };
const cache = new Map<KeywordSet, Compiled>();

function compile(set: KeywordSet): Compiled {
  let c = cache.get(set);
  if (!c) {
    c = {
      // ຍາວກ່ອນ (ໃຊ້ຕອນຕັດຄຳອອກ)
      lao: set.lao.map(normalizeMatch).sort((a, b) => b.length - a.length),
      latin: new Set((set.latin ?? []).map(normalizeMatch)),
    };
    cache.set(set, c);
  }
  return c;
}

// ຂໍ້ຄວາມ (ປັບຮູບແລ້ວ) ມີຄຳໃນຊຸດນີ້ບໍ
export function hasKeyword(matchText: string, set: KeywordSet): boolean {
  const c = compile(set);
  if (c.lao.some((k) => k !== "" && matchText.includes(k))) return true;
  if (c.latin.size === 0) return false;
  return (matchText.match(/[a-z0-9]+/g) ?? []).some((t) => c.latin.has(t));
}

// ຄຳສຳຄັນ/ຄຳເຕີມທັງໝົດ (ຍາວກ່ອນ) — ໃຊ້ຕັດອອກເພື່ອເອົາ "ສ່ວນທີ່ເຫຼືອ"
let allWords: string[] | null = null;
export function allLaoWords(): string[] {
  if (!allWords) {
    const words = new Set<string>(FILLER.map(normalizeMatch));
    for (const set of [...Object.values(LEXICON), NEGATION]) {
      for (const w of compile(set).lao) words.add(w);
    }
    allWords = [...words].sort((a, b) => b.length - a.length);
  }
  return allWords;
}

// ຄຳ "ອ່ອນ" — ຈັບເປັນ intent ສະຕັອກສະເພາະເມື່ອມີກ່ອງ (ແລະ ຈຳນວນ ສຳລັບ "ຮັບ") ເພື່ອບໍ່ຊົນກັບຄຳອື່ນ
export const WEAK: Record<"stock_in" | "stock_out" | "reorder", KeywordSet> = {
  stock_in: { lao: ["ຮັບ", "ເຂົ້າສາງ"] },
  stock_out: { lao: ["ເອົາ"] },
  reorder: { lao: ["ສັ່ງ"] },
};
// "ຮັບ" ທີ່ບໍ່ແມ່ນການຮັບຂອງ (ຮັບຊາບ ...)
export const STOCK_IN_BLOCK: KeywordSet = { lao: ["ຮັບຊາບ", "ຮັບປະກັນ", "ຮັບຜິດຊອບ"] };
// "ສະຕັອກທັງໝົດ" = ລາຍການສະຕັອກທັງໝົດ ບໍ່ແມ່ນ alerts (ເພາະ "ໝົດ")
export const STOCK_ALL: KeywordSet = { lao: ["ທັງໝົດ", "ທັງຫມົດ", "ທຸກລາຍການ"] };
