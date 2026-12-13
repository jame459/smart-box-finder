import type { Box } from "@/lib/types";

export type CreateBoxResult =
  | { ok: true; box: Box }
  | { ok: false; reason: "duplicate"; existing: Box };

// ສັນຍາດຽວທີ່ໜ້າເວັບ/API ຮູ້ຈັກ — adapter ທຸກອັນຕ້ອງເຮັດຕາມ
export interface BoxRepository {
  // ລຽງໃໝ່ສຸດກ່ອນ; query ຄົ້ນຈາກລະຫັດ ຫຼື ຊື່ (ບໍ່ແຍກຕົວພິມໃຫຍ່-ນ້ອຍ)
  list(query?: string): Promise<Box[]>;
  // ຊອກຕາມລະຫັດ ບໍ່ແຍກຕົວພິມໃຫຍ່-ນ້ອຍ (ຕົງຕົວພິມກ່ອນ) — ກ່ອງທີ່ໄດ້ຄືນມີລະຫັດຕາມທີ່ລົງທະບຽນໄວ້
  get(code: string): Promise<Box | null>;
  // ຜູ້ເອີ້ນກວດ code/name ແລ້ວ — adapter ກວດສະເພາະຊ້ຳ (ຊ້ຳແບບບໍ່ສົນຕົວພິມໃຫຍ່-ນ້ອຍ → duplicate)
  create(input: { code: string; name: string }): Promise<CreateBoxResult>;
}
