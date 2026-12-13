// ກົດລະຫັດກ່ອງ (box_id) ຂອງ firmware 0.7.1: ^[A-Za-z0-9_.:-]{1,64}$
// ໃຊ້ຟັງຊັນດຽວກັນທັງ client (ບອກຜິດທັນທີ) ແລະ server (ຕອບ 400)
export const BOX_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;
export const BOX_ID_MAX_LENGTH = 64;

// ກວດແບບເຄັ່ງ: ບໍ່ trim ໃຫ້ — ຊ່ອງວ່າງໜ້າ/ທ້າຍຖືວ່າຜິດ
export function isValidBoxId(value: unknown): value is string {
  return typeof value === "string" && BOX_ID_PATTERN.test(value);
}

// ກົດຕົວພິມໃຫຍ່-ນ້ອຍ (ຜູ້ໃຊ້ຕົກລົງ 13 ທ.ວ.): ຄົ້ນຫາ / ສະແກນ / ຈັບຄູ່ກັບ box_id ຂອງຊ່ອງ **ບໍ່ສົນຕົວພິມ**
// ແຕ່ເກັບລະຫັດຕາມທີ່ພິມ (ບໍ່ແປງ) ແລະ ຫ້າມລົງທະບຽນລະຫັດທີ່ຕ່າງກັນແຕ່ຕົວພິມ — ລະຫັດເປັນ ASCII ຈຶ່ງໃຊ້ toLowerCase ໄດ້
export function sameBoxId(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

// ຫາລາຍການທີ່ລະຫັດກົງກັນ: ຕົງຕົວພິມກ່ອນ (ກໍລະນີໄຟລ໌ເກົ່າມີທັງສອງແບບ) ບໍ່ດັ່ງນັ້ນບໍ່ສົນຕົວພິມ
export function findByBoxId<T extends { code: string }>(
  items: readonly T[],
  code: string,
): T | undefined {
  return items.find((i) => i.code === code) ?? items.find((i) => sameBoxId(i.code, code));
}

export type NormalizedBoxId =
  | { ok: true; code: string }
  | { ok: false; reason: "empty" | "too_long" | "bad_chars" };

// ສຳລັບຂໍ້ມູນທີ່ຜູ້ໃຊ້ພິມ/ສະແກນ: trim ຊ່ອງວ່າງໜ້າ-ທ້າຍກ່ອນ (ປືນຍິງມັກຕໍ່ \r\n)
// ແລ້ວຈຶ່ງກວດ — ຊ່ອງວ່າງຢູ່ກາງລະຫັດ (ເຊັ່ນ "BOX 01") ຍັງຜິດ
export function normalizeBoxId(raw: unknown): NormalizedBoxId {
  if (typeof raw !== "string") return { ok: false, reason: "bad_chars" };
  const code = raw.trim();
  if (code.length === 0) return { ok: false, reason: "empty" };
  if (code.length > BOX_ID_MAX_LENGTH) return { ok: false, reason: "too_long" };
  if (!BOX_ID_PATTERN.test(code)) return { ok: false, reason: "bad_chars" };
  return { ok: true, code };
}
