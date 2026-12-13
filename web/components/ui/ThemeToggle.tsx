"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/hooks/useTheme";
import { TEXT } from "@/lib/text";

// ປຸ່ມສະຫຼັບທີມ: ສະແດງທີມທີ່ຈະປ່ຽນໄປ (icon + ຂໍ້ຄວາມ)
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const Icon = next === "light" ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`${TEXT.theme.switchLabel}: ${TEXT.theme[next]}`}
      className="sb-press inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-button border-2 border-border bg-card px-3 text-base font-semibold text-fg"
    >
      <Icon aria-hidden="true" className="size-5" />
      <span>{TEXT.theme[next]}</span>
    </button>
  );
}
