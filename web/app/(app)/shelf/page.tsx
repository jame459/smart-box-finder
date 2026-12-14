import type { Metadata } from "next";
import { TEXT } from "@/lib/text";
import { RackView } from "@/components/RackView";

export const metadata: Metadata = { title: TEXT.nav.shelf };

// ໜ້າຊັ້ນວາງ (/shelf) — ພາບລວມສົດຂອງ 6 ຊ່ອງ (ຍ້າຍມາຈາກ `/` ເມື່ອ `/` ກາຍເປັນ Chat — C6)
export default function HomePage() {
  return <RackView />;
}
