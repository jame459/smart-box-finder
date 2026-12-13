import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { ShellFrame } from "@/components/ShellFrame";
import { LinkButton } from "@/components/ui/LinkButton";
import { TEXT } from "@/lib/text";

// ໜ້າ 404 ຂອງທັງເວັບ (path ທີ່ບໍ່ມີ) — ມີ shell ຄົບ ແຕ່ບໍ່ອ່ານ path ຝັ່ງ client
// ເຫດຜົນ: 404 ຖືກ prerender ທີ່ path "/_not-found" ແຕ່ browser ຢູ່ path ຈິງ (ເຊັ່ນ /scan) → ຖ້າຂໍ້ຄວາມຂຶ້ນກັບ path ຈະ hydration mismatch (React #418)
// ຫົວຂໍ້ໜ້າ (h1) ມີອັນດຽວຢູ່ TopBar; ເນື້ອໃນນີ້ໃຊ້ h2 (ໃນ EmptyState)
// ຊື່ແທັບຂອງ 404 ນອກ shell: "ບໍ່ພົບໜ້ານີ້ · Smart Box Finder" (ໃຊ້ template ຈາກ layout ຫຼັກ)
export const metadata: Metadata = { title: TEXT.notFound.title };

export default function NotFound() {
  return (
    <ShellFrame title={TEXT.appName} currentPath={null}>
      <main>
        <EmptyState
          eye="neutral"
          title={TEXT.notFound.title}
          description={TEXT.notFound.description}
          action={<LinkButton href="/">{TEXT.notFound.home}</LinkButton>}
        />
      </main>
    </ShellFrame>
  );
}
