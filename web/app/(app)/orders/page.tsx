import type { Metadata } from "next";
import { OrdersView } from "@/components/orders/OrdersView";
import { TEXT } from "@/lib/text";

export const metadata: Metadata = { title: TEXT.pageTitle.orders };

// ໜ້າໃບສັ່ງຊື້ພາຍໃນ (/orders) — "ສັ່ງແລ້ວ ລໍຮັບ" → "ຮັບຂອງແລ້ວ" ຫຼື ຍົກເລີກ
export default function OrdersPage() {
  return <OrdersView />;
}
