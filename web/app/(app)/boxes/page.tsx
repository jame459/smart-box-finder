import type { Metadata } from "next";
import { TEXT } from "@/lib/text";
import { BoxList } from "@/components/BoxList";

export const metadata: Metadata = { title: TEXT.nav.boxes };

// ໜ້າລາຍການກ່ອງ (/boxes)
export default function BoxesPage() {
  return <BoxList />;
}
