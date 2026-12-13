"use client";

import { Boxes, LayoutGrid, ScanLine, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { TEXT } from "@/lib/text";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  // ກົງກັບໜ້ານີ້ບໍ (ໜ້າລູກຂອງ /boxes ນັບດ້ວຍ)
  match: (path: string) => boolean;
  primary?: boolean;
};

const ITEMS: NavItem[] = [
  { href: "/", label: TEXT.nav.shelf, icon: LayoutGrid, match: (p) => p === "/" },
  {
    href: "/scan",
    label: TEXT.nav.scan,
    icon: ScanLine,
    match: (p) => p === "/scan",
    primary: true,
  },
  {
    href: "/boxes",
    label: TEXT.nav.boxes,
    icon: Boxes,
    match: (p) => p === "/boxes" || p.startsWith("/boxes/"),
  },
];

// ເມນູລຸ່ມ 3 ລາຍການ — ປຸ່ມ "ສະແກນ" ຢູ່ກາງ ໃຫຍ່ກວ່າ ກົດດ້ວຍນິ້ວໂປ້ໄດ້
// currentPath: path ປັດຈຸບັນ (ສົ່ງມາຈາກ shell); null = ບໍ່ໝາຍລາຍການໃດ
export function BottomNav({ currentPath }: { currentPath: string | null }) {
  return (
    <nav
      aria-label={TEXT.nav.label}
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-border bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid w-full max-w-120 grid-cols-[repeat(3,minmax(0,1fr))] items-end px-2 pt-2 pb-2">
        {ITEMS.map(({ href, label, icon: Icon, match, primary }) => {
          const active = currentPath !== null && match(currentPath);
          return (
            <li key={href} className="flex min-w-0 justify-center">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`sb-press flex min-h-14 min-w-[min(5rem,100%)] flex-col items-center justify-center gap-0.5 rounded-button px-3 text-sm leading-[1.4] font-semibold ${
                  active ? "text-fg" : "text-muted-fg"
                }`}
              >
                {primary ? (
                  <span
                    className={`-mt-7 grid size-14 place-items-center rounded-card border-4 border-bg bg-primary text-on-primary ${
                      active ? "outline-2 outline-offset-0 outline-fg" : ""
                    }`}
                  >
                    <Icon aria-hidden="true" className="size-7" />
                  </span>
                ) : (
                  <span
                    className={`grid h-8 w-14 place-items-center rounded-full ${
                      active ? "bg-muted" : ""
                    }`}
                  >
                    <Icon aria-hidden="true" className="size-6" />
                  </span>
                )}
                <span className={active ? "underline underline-offset-4" : ""}>
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
