import type { Metadata } from "next";
import { StockList } from "@/components/stock/StockList";
import { TEXT } from "@/lib/text";

export const metadata: Metadata = { title: TEXT.pageTitle.stock };

// ໜ້າລາຍການສະຕັອກ (/stock) — ຄົງເຫຼືອ + ສະຖານະ + ປຸ່ມຮັບ/ເບີກ
export default function StockPage() {
  return <StockList />;
}
