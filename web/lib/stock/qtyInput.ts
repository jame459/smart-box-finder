// ອ່ານຈຳນວນທີ່ພິມໃນຟອມ (ໃຊ້ໃນຟອມໃບສັ່ງຊື້/ຮັບຂອງ) — ຟັງຊັນລ້ວນ
import { roundQty } from "@/lib/stock/balance";

// ເລກລາວ ໐–໙ → 0–9, ຊ່ອງວ່າງອອກ, ຈຸນລະພາກ "," → "."
export function normalizeQtyText(raw: string): string {
  return raw
    .replace(/[໐-໙]/g, (d) => String(d.charCodeAt(0) - 0x0ed0))
    .replace(/\s+/g, "")
    .replace(",", ".");
}

export type QtyParse = { value: number } | { error: "empty" | "invalid" };

// ຈຳນວນບວກ (ທົດສະນິຍົມ ≤ 3 ຕຳແໜ່ງ) ຢູ່ໃນ [min, max]; min = 0 ອະນຸຍາດ 0 (ໃບຮັບຂອງ: ຍັງບໍ່ໄດ້ຮັບ)
export function parseQtyInput(raw: string, range: { min: 0 | 1; max: number }): QtyParse {
  const text = normalizeQtyText(raw);
  if (text === "") return { error: "empty" };
  if (!/^\d+(\.\d{1,3})?$/.test(text)) return { error: "invalid" };
  const value = roundQty(Number(text));
  if (value > range.max) return { error: "invalid" };
  // min = 1 → ຕ້ອງ > 0 (ບໍ່ແມ່ນ ≥ 1 — ຮອງຮັບ 0.5 ຫົວໜ່ວຍ)
  if (range.min === 1 && value <= 0) return { error: "invalid" };
  return { value };
}
