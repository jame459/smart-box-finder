// ຄິດຄົງເຫຼືອຈາກປະຫວັດ (ຟັງຊັນລ້ວນ) — ຄົງເຫຼືອບໍ່ເກັບແຍກ ຄິດຈາກປະຫວັດສະເໝີ (5.2)
import { sameBoxId } from "@/lib/boxId";
import type { StockMovement } from "@/lib/stock/types";

// ປັດ 3 ຕຳແໜ່ງ ກັນເລກທົດສະນິຍົມຄາດເຄື່ອນ (0.1 + 0.2)
export function roundQty(n: number): number {
  return Math.round(n * 1000) / 1000;
}

// ຄົງເຫຼືອ = adjust ລ່າສຸດ + in − out ຫຼັງຈາກນັ້ນ (ໃຊ້ລຳດັບບັນທຶກໃນໄຟລ໌ — append-only)
// movements ຕ້ອງເປັນຂອງລະຫັດດຽວກັນ
export function computeBalance(movements: readonly StockMovement[]): number {
  let balance = 0;
  for (const m of movements) {
    if (m.kind === "adjust") balance = m.qty;
    else if (m.kind === "in") balance = roundQty(balance + m.qty);
    else balance = roundQty(balance - m.qty);
  }
  return balance;
}

// ກັ່ນຕອງເອົາສະເພາະລະຫັດໜຶ່ງ (ບໍ່ສົນຕົວພິມໃຫຍ່-ນ້ອຍ)
export function movementsOf(
  movements: readonly StockMovement[],
  code: string,
): StockMovement[] {
  return movements.filter((m) => sameBoxId(m.code, code));
}
