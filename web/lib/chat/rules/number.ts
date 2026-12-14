// ເລກເປັນຄຳລາວ (ສິບ, ຊາວ, ສາມສິບຫ້າ, ໜຶ່ງຮ້ອຍ ...) + ໜ່ວຍນັບ — pure ບໍ່ມີ I/O
const DIGITS: Record<string, number> = {
  ສູນ: 0,
  ໜຶ່ງ: 1,
  ສອງ: 2,
  ສາມ: 3,
  ສີ່: 4,
  ຫ້າ: 5,
  ຫົກ: 6,
  ເຈັດ: 7,
  ແປດ: 8,
  ເກົ້າ: 9,
  ເອັດ: 1,
};
const WORDS = [...Object.keys(DIGITS), "ສິບ", "ຊາວ", "ຮ້ອຍ", "ພັນ"];
const TOKEN = new RegExp(WORDS.join("|"), "gu");

// ກຸ່ມຄຳເລກຕິດກັນ — ຕ້ອງບໍ່ຕິດກັບຕົວອັກສອນລາວຕົວອື່ນນຳໜ້າ ແລະ ຕາມຫຼັງດ້ວຍຍະຫວ່າງ/ທ້າຍ/ໜ່ວຍ (ກັນ "ຫ້າມ")
export const NUMBER_WORD_RUN = `(?<![\\p{Script=Lao}])(?:${WORDS.join("|")})+`;

// ເລກຄຳທີ່ຕິດຫຼັງຊື່ກ່ອງ ("ນັອດສິບອັນ") — ບໍ່ກວດຕົວນຳໜ້າ (normalizeText ລຶບຍະຫວ່າງລະຫວ່າງຄຳລາວ) ຈຶ່ງຕ້ອງຕາມດ້ວຍໜ່ວຍ ຫຼື ທ້າຍຂໍ້ຄວາມເທົ່ານັ້ນ
export const NUMBER_WORD_ANY = `(?:${WORDS.join("|")})+`;

// ໜ່ວຍນັບທີ່ພົບຫຼັງຈຳນວນ
export const UNIT_WORDS: readonly string[] = [
  "ອັນ",
  "ແມັດ",
  "ເສັ້ນ",
  "ມ້ວນ",
  "ແຜ່ນ",
  "ກິໂລ",
  "ຖົງ",
  "ຊິ້ນ",
  "ຄູ່",
  "ໜ່ວຍ",
  "ເມັດ",
  "ຕົວ",
  "ແພັກ",
  "ລິດ",
  "ກ່ອງ",
];

// "ສາມສິບຫ້າ" → 35; ບໍ່ແມ່ນເລກຄຳ → null
export function parseLaoNumber(run: string): number | null {
  const tokens = run.match(TOKEN);
  if (!tokens || tokens.join("") !== run) return null;
  let total = 0;
  let digit: number | null = null;
  let tensSeen = false;
  for (const t of tokens) {
    if (t in DIGITS) {
      if (digit !== null && !tensSeen) return null; // ສອງສາມ — ບໍ່ຮູ້ເລກ
      digit = DIGITS[t];
    } else if (t === "ສິບ") {
      total += (digit ?? 1) * 10;
      digit = null;
      tensSeen = true;
    } else if (t === "ຊາວ") {
      total += 20;
      digit = null;
      tensSeen = true;
    } else if (t === "ຮ້ອຍ") {
      total += (digit ?? 1) * 100;
      digit = null;
      tensSeen = false;
    } else if (t === "ພັນ") {
      total += (digit ?? 1) * 1000;
      digit = null;
      tensSeen = false;
    }
  }
  if (digit !== null) total += digit;
  return total;
}
