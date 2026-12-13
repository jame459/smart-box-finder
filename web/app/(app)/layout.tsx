import { AppShell } from "@/components/AppShell";

// ກຸ່ມໜ້າທີ່ມີ TopBar + BottomNav (ຊັ້ນວາງ, ສະແກນ, ລົງທະບຽນ, ກ່ອງ) — /dev-ui ຢູ່ນອກກຸ່ມນີ້ ຈຶ່ງບໍ່ມີ shell
export default function AppGroupLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
