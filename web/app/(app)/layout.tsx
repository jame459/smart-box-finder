import { AppShell } from "@/components/AppShell";

// ກຸ່ມໜ້າທີ່ມີ TopBar (ກະດິ່ງ + ເມນູ ☰) — ບໍ່ມີ BottomNav ແລ້ວ (C6): `/` = Chat, ຊັ້ນວາງ /shelf, ສະແກນ, ລົງທະບຽນ, ກ່ອງ, ສະຕັອກ, ແຈ້ງເຕືອນ, ໃບສັ່ງຊື້ — /dev-ui ຢູ່ນອກກຸ່ມນີ້ ຈຶ່ງບໍ່ມີ shell
export default function AppGroupLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
