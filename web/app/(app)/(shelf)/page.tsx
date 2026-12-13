import type { Metadata } from "next";
import { TEXT } from "@/lib/text";
import { RackView } from "@/components/RackView";

export const metadata: Metadata = { title: TEXT.nav.shelf };

// ໜ້າຊັ້ນວາງ (/) — ພາບລວມສົດຂອງ 6 ຊ່ອງ
export default function HomePage() {
  return <RackView />;
}
