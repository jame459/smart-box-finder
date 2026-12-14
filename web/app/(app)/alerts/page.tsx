import type { Metadata } from "next";
import { AlertsView } from "@/components/alerts/AlertsView";
import { TEXT } from "@/lib/text";

export const metadata: Metadata = { title: TEXT.pageTitle.alerts };

// ໜ້າແຈ້ງເຕືອນສະຕັອກ (/alerts) — ຄິດຕອນອ່ານ ບໍ່ມີ push; ສ້າງຮ່າງໃບສັ່ງຊື້ຈາກທີ່ນີ້
export default function AlertsPage() {
  return <AlertsView />;
}
