import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { TopBarTitle } from "@/components/ShellFrame";
import { LinkButton } from "@/components/ui/LinkButton";
import { TEXT } from "@/lib/text";

export const metadata: Metadata = { title: TEXT.pageTitle.notFound };

// ໜ້າ "ບໍ່ພົບກ່ອງ" ຂອງ notFound() ໃນກຸ່ມ (app) — ຢູ່ໃນ shell (TopBar ມີ h1 ແລ້ວ ຈຶ່ງໃຊ້ h2 ຢູ່ EmptyState)
export default function AppNotFound() {
  return (
    <main>
      {/* ແຖບເທິງຕ້ອງຕົງກັບເນື້ອໃນ (ບໍ່ແມ່ນ "ລາຍລະອຽດກ່ອງ") */}
      <TopBarTitle title={TEXT.pageTitle.notFound} />
      <EmptyState
        eye="neutral"
        title={TEXT.boxes.notFoundTitle}
        description={TEXT.boxes.notFoundDesc}
        action={<LinkButton href="/boxes">{TEXT.boxes.back}</LinkButton>}
      />
    </main>
  );
}
