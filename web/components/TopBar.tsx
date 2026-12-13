"use client";

import { ThemeToggle } from "@/components/ui/ThemeToggle";

type TopBarProps = {
  title: string;
  // ບ່ອນວາງອົງປະກອບເພີ່ມ (ສະຖານະການເຊື່ອມຕໍ່) — ຮັບ element ຜ່ານ callback ref
  slotRef?: (el: HTMLElement | null) => void;
};

// ແຖບເທິງ: ຊື່ໜ້າ (ຂໍ້ຄວາມມາຈາກ prop ບໍ່ອ່ານ path ເອງ ເພື່ອໃຫ້ server/client ກົງກັນສະເໝີ) + ສະຖານະ + ປຸ່ມສະຫຼັບທີມ
export function TopBar({ title, slotRef }: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-2 gap-y-1 border-b-2 border-border bg-bg px-4 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
      <h1 className="min-w-0 flex-auto truncate text-[22px] leading-[1.4] font-bold">
        {title}
      </h1>
      <div ref={slotRef} className="contents" />
      <ThemeToggle />
    </header>
  );
}
