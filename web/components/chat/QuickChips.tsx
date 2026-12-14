"use client";

import Link from "next/link";
import type { ChatChip } from "@/lib/chat/events";
import { TEXT } from "@/lib/text";

// quick-reply ແບບ iOS (R2): pill ມີຂອບສີຟ້າ ຕົວອັກສອນສີຟ້າ; ສູງ ≥ 44px
const CHIP =
  "sb-press inline-flex min-h-11 max-w-full items-center rounded-full border-[1.5px] border-link/60 bg-card/80 px-4 py-1.5 text-left text-base leading-[1.4] font-semibold text-link wrap-break-word disabled:cursor-not-allowed disabled:border-sep disabled:text-muted-fg";

// chips ຕໍ່ເນື່ອງ: <button> (ສົ່ງຂໍ້ຄວາມ) ຫຼື <a> (ໄປໜ້າອື່ນ) ແທ້ — wrap
export function QuickChips({
  chips,
  onSend,
  disabled = false,
}: {
  chips: ChatChip[];
  onSend: (text: string) => void;
  disabled?: boolean;
}) {
  if (chips.length === 0) return null;
  return (
    <ul aria-label={TEXT.chat.ui.chipsLabel} className="flex flex-wrap gap-2">
      {chips.map((chip, i) => (
        <li key={`${chip.label}-${i}`} className="max-w-full">
          {chip.href ? (
            <Link href={chip.href} className={CHIP}>
              {chip.label}
            </Link>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSend(chip.send ?? chip.label)}
              className={CHIP}
            >
              {chip.label}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
