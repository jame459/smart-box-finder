"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ShellFrame } from "@/components/ShellFrame";
import { TEXT } from "@/lib/text";

// ຊື່ໜ້າຕາມ URL — ໃຊ້ສະເພາະໜ້າທີ່ມີຢູ່ແທ້ (ກຸ່ມ route "(app)"); ໜ້າ 404 ໃຊ້ not-found.tsx ທີ່ບໍ່ຂຶ້ນກັບ path
function titleFor(path: string): string {
  if (path === "/") return TEXT.chat.agentName;
  if (path === "/shelf") return TEXT.nav.shelf;
  if (path === "/scan") return TEXT.nav.scan;
  if (path === "/register") return TEXT.pageTitle.register;
  if (path === "/boxes") return TEXT.nav.boxes;
  if (path.startsWith("/boxes/")) return TEXT.pageTitle.boxDetail;
  if (path === "/stock") return TEXT.pageTitle.stock;
  if (path === "/stock/new") return TEXT.pageTitle.stockNew;
  if (path.startsWith("/stock/")) return TEXT.pageTitle.stockDetail;
  if (path === "/alerts") return TEXT.pageTitle.alerts;
  if (/^\/orders\/[^/]+\/receive$/.test(path)) return TEXT.pageTitle.orderReceive;
  if (path === "/orders") return TEXT.pageTitle.orders;
  return TEXT.appName;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <ShellFrame title={titleFor(pathname)} currentPath={pathname}>
      {children}
    </ShellFrame>
  );
}
