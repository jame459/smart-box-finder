import {
  Bell,
  Boxes,
  ClipboardPen,
  LayoutGrid,
  MessagesSquare,
  PackagePlus,
  ScanLine,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";
import type { FeatureId } from "@/lib/features";

// icon ຂອງແຕ່ລະຟີເຈີ — ໃຊ້ຮ່ວມ: ກະເບື້ອງໃນເມນູ ☰ ແລະ sidebar/rail ຂອງຄອມ (ລາຍການມາຈາກ lib/features.ts ແຫຼ່ງດຽວ)
export const FEATURE_ICONS: Record<FeatureId, LucideIcon> = {
  chat: MessagesSquare,
  shelf: LayoutGrid,
  scan: ScanLine,
  register: PackagePlus,
  boxes: Boxes,
  stock: ClipboardPen,
  alerts: Bell,
  orders: ShoppingCart,
};
