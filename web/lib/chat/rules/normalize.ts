// ປັບຮູບຂໍ້ຄວາມກ່ອນຈັບຄູ່ (ຂັ້ນຕອນ 1 ຂອງ 4.2) — pure function ບໍ່ມີ I/O ໃຊ້ໄດ້ທັງ server ແລະ test
// ໝາຍເຫດ: ໃຊ້ລະຫັດຕົວອັກສອນ (ຕົວເລກ) ແທນ regex \u ເພື່ອໃຫ້ອ່ານງ່າຍ ແລະ ບໍ່ຂຶ້ນກັບການ escape

// ເລກລາວ ໐–໙ (U+0ED0–U+0ED9) → 0–9
const LAO_DIGIT_BASE = 0x0ed0;

// ຕົວອັກສອນລາວທີ່ພິມໄດ້ 2 ແບບ → ຮູບດຽວ (ຜູ້ໃຊ້ມັກພິມ ຫມ/ຫນ/ຫລ ແທນ ໝ/ໜ/ຫຼ)
const LAO_VARIANTS: [string, string][] = [
  [String.fromCharCode(0x0eab, 0x0ea1), String.fromCharCode(0x0edd)], // ຫມ → ໝ
  [String.fromCharCode(0x0eab, 0x0e99), String.fromCharCode(0x0edc)], // ຫນ → ໜ
  [String.fromCharCode(0x0eab, 0x0ea5), String.fromCharCode(0x0eab, 0x0ebc)], // ຫລ → ຫຼ
];

// zero-width + ຕົວຄວບຄຸມທິດທາງ (ລວມ ZWSP ທີ່ຄົນລາວໃຊ້ແຍກຄຳ — ຕ້ອງລຶບເພື່ອໃຫ້ substring ຈັບຄູ່ໄດ້)
function isInvisible(code: number): boolean {
  return (
    (code >= 0x200b && code <= 0x200f) ||
    (code >= 0x202a && code <= 0x202e) ||
    code === 0x2060 ||
    (code >= 0x2066 && code <= 0x2069) ||
    code === 0xfeff
  );
}

// ອັກສອນຄວບຄຸມ (C0/C1 + ຕົວແຍກແຖວ/ວັກ U+2028/2029) — ປ່ຽນເປັນຍະຫວ່າງ
function isControl(code: number): boolean {
  return code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;
}

// ຂີດຕ່າງໆ (U+2010–2015 ລວມ non-breaking hyphen U+2011, minus U+2212, small/fullwidth hyphen) → "-"
function isDash(code: number): boolean {
  return (
    (code >= 0x2010 && code <= 0x2015) || code === 0x2212 || code === 0xfe58 || code === 0xfe63 || code === 0xff0d
  );
}

// ຮູບທີ່ຍັງຮັກສາຕົວພິມໃຫຍ່-ນ້ອຍ (ໃຊ້ສະແດງລະຫັດ)
export function normalizeText(raw: string): string {
  let s = "";
  for (const ch of raw.normalize("NFC")) {
    const code = ch.codePointAt(0) ?? 0;
    if (isInvisible(code)) continue;
    if (isDash(code)) s += "-";
    else if (isControl(code)) s += " ";
    else if (code >= LAO_DIGIT_BASE && code <= LAO_DIGIT_BASE + 9) s += String(code - LAO_DIGIT_BASE);
    else s += ch;
  }
  for (const [from, to] of LAO_VARIANTS) s = s.split(from).join(to);
  s = s.replace(/\s+/g, " ").trim();
  // ຍະຫວ່າງລະຫວ່າງອັກສອນລາວ (ພິມແຍກຄຳ "ກ່ອງ ກະດຸມ ຢູ່ ຊ່ອງ ໃດ") → ລຶບ ເພື່ອໃຫ້ substring ຈັບຄູ່ໄດ້
  return s.replace(/(\p{Script=Lao}) (?=\p{Script=Lao})/gu, "$1");
}

// ຮູບສຳລັບຈັບຄູ່ (ຕົວລາຕິນເປັນຕົວນ້ອຍ)
export function normalizeMatch(raw: string): string {
  return normalizeText(raw).toLowerCase();
}
