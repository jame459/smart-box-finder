"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/hooks/useTheme";
import { TEXT } from "@/lib/text";

// ສະຫຼັບທີມແບບ segmented control ຂອງ iOS (R2): 2 ປຸ່ມ (ມືດ | ສະຫວ່າງ) — ປຸ່ມທີ່ກຳລັງໃຊ້ aria-pressed=true; ແຕ່ລະປຸ່ມ ≥ 44 px
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  return (
    <div role="group" aria-label={TEXT.theme.switchLabel} data-theme-seg className={`sb-seg ${className}`}>
      {(["dark", "light"] as const).map((t) => {
        const Icon = t === "light" ? Sun : Moon;
        return (
          <button
            key={t}
            type="button"
            aria-pressed={theme === t}
            onClick={() => setTheme(t)}
            className="sb-seg-btn sb-press inline-flex items-center justify-center gap-2 text-base leading-[1.4]"
          >
            <Icon aria-hidden="true" className="size-5" />
            <span>{TEXT.theme[t]}</span>
          </button>
        );
      })}
    </div>
  );
}
