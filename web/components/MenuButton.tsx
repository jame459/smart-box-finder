"use client";

import { Menu } from "lucide-react";
import { TEXT } from "@/lib/text";

// ປຸ່ມ ☰ ມຸມຂວາເທິງທຸກໜ້າ (R2: ວົງກົມ 44 px ແບບ iOS ບໍ່ມີຂອບ; ຊື່ຢູ່ aria-label) — ເປີດ sheet ກະເບື້ອງຟີເຈີ
export function MenuButton({ onClick, expanded }: { onClick: () => void; expanded: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-expanded={expanded}
      aria-label={TEXT.menu.buttonLabel}
      title={TEXT.menu.button}
      data-menu-button
      className="sb-press sb-hdr-btn inline-flex size-11 shrink-0 items-center justify-center rounded-full"
    >
      <Menu aria-hidden="true" className="size-6" />
    </button>
  );
}
