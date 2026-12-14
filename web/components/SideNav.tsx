"use client";

import { FlaskConical, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { useAlerts } from "@/components/AlertsFeed";
import { FEATURE_ICONS } from "@/components/featureIcons";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { FEATURES, featureForPath } from "@/lib/features";
import { useTheme } from "@/lib/hooks/useTheme";
import { TEXT } from "@/lib/text";

const R = TEXT.responsive;

// ເມນູຊ້າຍຂອງຄອມ/ແທັບເລັດແນວນອນ (lg ຂຶ້ນໄປ; ມືຖື/ແທັບເລັດແນວຕັ້ງເຊື່ອງ — ໃຊ້ ☰ ຄືເກົ່າ)
//  - lg (1024–1279): rail ຄົງທີ່ 76 px ມີແຕ່ icon (ທຸກ icon ≥ 48 px, aria-label + title)
//  - xl (≥ 1280): sidebar 240 px icon + ຂໍ້ຄວາມ
// ລາຍການມາຈາກ lib/features.ts (ແຫຼ່ງດຽວກັບ FeatureMenuSheet); ວາງກ່ອນເນື້ອໃນໃນ DOM → Tab ໄປ sidebar ກ່ອນ
export function SideNav({ currentPath }: { currentPath: string | null }) {
  const alerts = useAlerts();
  const { theme, setTheme } = useTheme();
  const active = featureForPath(currentPath);
  const count = alerts.data?.count ?? 0;
  const demo = alerts.data?.dataMode === "demo";
  const nextTheme = theme === "dark" ? "light" : "dark";
  const ThemeIcon = nextTheme === "light" ? Sun : Moon;
  const themeLabel = `${TEXT.theme.switchLabel}: ${TEXT.theme[nextTheme]}`;

  return (
    <nav
      aria-label={R.sideNavLabel}
      data-side-nav
      className="sb-bar fixed inset-y-0 left-0 z-30 hidden w-19 flex-col gap-1 overflow-y-auto border-r border-sep px-2 py-3 lg:flex xl:w-60"
    >
      {/* แบรนด์ SCOT: rail = โลโก้เล็ก 56px; sidebar = โลโก้ 150px + ชื่อ Agent ตัวเล็กข้างล่าง */}
      <div className="mb-2 flex flex-col items-center gap-1">
        <BrandLogo width={56} className="xl:hidden" />
        <BrandLogo width={150} className="hidden xl:inline-block" />
        <span className="hidden text-sm leading-[1.4] font-semibold text-muted-fg xl:inline">{TEXT.chat.agentName}</span>
      </div>
      <ul className="flex flex-col gap-1">
        {FEATURES.map((f) => {
          const Icon = FEATURE_ICONS[f.id];
          const current = active === f.id;
          const badge = f.id === "alerts" && count > 0 ? count : 0;
          const label = badge ? `${f.label} (${badge})` : f.label;
          return (
            <li key={f.id}>
              <Link
                href={f.href}
                aria-label={label}
                title={f.label}
                aria-current={current ? "page" : undefined}
                data-side-feature={f.id}
                className={`sb-press relative flex min-h-12 w-full items-center justify-center gap-3 rounded-full px-0 text-base leading-[1.4] font-semibold xl:justify-start xl:px-3 ${
                  current ? "bg-primary text-on-primary" : "text-fg hover:bg-muted"
                }`}
              >
                <Icon aria-hidden="true" className="size-6 shrink-0" />
                <span className="hidden min-w-0 flex-1 wrap-break-word xl:inline">{f.label}</span>
                {badge ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 right-1 grid min-h-5 min-w-5 place-items-center rounded-full border-2 border-card bg-destructive px-1 text-xs leading-none font-bold text-on-destructive xl:static xl:ml-auto xl:border-0"
                  >
                    {badge > 99 ? "99+" : badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto flex flex-col items-center gap-2 pt-3 xl:items-stretch">
        {demo ? (
          <span
            data-demo-chip
            title={R.demoChip}
            className="inline-flex min-h-8 items-center justify-center gap-1 rounded-full bg-lime px-2 text-sm leading-[1.4] font-bold text-on-lime xl:self-start"
          >
            <FlaskConical aria-hidden="true" className="size-4 shrink-0" />
            <span className="sr-only xl:not-sr-only">{R.demoChip}</span>
          </span>
        ) : null}
        {/* rail (lg): ປຸ່ມ icon ດຽວ; sidebar (xl): segmented control ມືດ | ສະຫວ່າງ */}
        <button
          type="button"
          onClick={() => setTheme(nextTheme)}
          aria-label={themeLabel}
          title={themeLabel}
          className="sb-press flex min-h-12 w-full items-center justify-center rounded-full bg-muted text-fg xl:hidden"
        >
          <ThemeIcon aria-hidden="true" className="size-6 shrink-0" />
        </button>
        <ThemeToggle className="hidden w-full xl:flex [&>button]:flex-1" />
      </div>
    </nav>
  );
}
