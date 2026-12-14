import type { Metadata } from "next";
import { OrderReceiveForm } from "@/components/orders/OrderReceiveForm";
import { TEXT } from "@/lib/text";

export const metadata: Metadata = { title: TEXT.pageTitle.orderReceive };

// ໜ້າຮັບຂອງຕາມໃບສັ່ງ (/orders/[id]/receive) — ຟອມຮັບເຂົ້າທີ່ກອກຈຳນວນຕາມໃບສັ່ງໃຫ້ແລ້ວ
export default async function OrderReceivePage({ params }: PageProps<"/orders/[id]/receive">) {
  const { id } = await params;
  return <OrderReceiveForm id={id} />;
}
