"use client";

import { Bell, BellRing } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAlerts } from "@/components/AlertsFeed";
import { TEXT } from "@/lib/text";

// ກະດິ່ງແຈ້ງເຕືອນສະຕັອກໃນແຖບເທິງ (ຫົວຂໍ້ 5.6): ລິ້ງໄປ /alerts + ຕົວເລກ — ປຸ່ມກົມ 44 px ແບບ iOS (ບໍ່ມີຂອບ)
// aria-label ເປັນປະໂຫຍກ; ເມື່ອຈຳນວນປ່ຽນ → ປະກາດ 1 ຄັ້ງຜ່ານ role="status" (ຄັ້ງທຳອິດທີ່ໂຫຼດບໍ່ປະກາດ)
export function AlertBell({ current }: { current: boolean }) {
  const { data, error } = useAlerts();
  const count = data?.count ?? 0;
  // ຈື່ຈຳນວນທີ່ເຫັນຄັ້ງຫຼ້າສຸດ — ປ່ຽນໃນຂັ້ນ render (ແບບ derived state ທີ່ React ແນະນຳ) ບໍ່ໃຊ້ effect
  const [seen, setSeen] = useState<number | null>(null);
  const [announce, setAnnounce] = useState("");
  if (data && data.count !== seen) {
    setSeen(data.count);
    if (seen !== null) setAnnounce(TEXT.menu.bellAnnounce(data.count));
  }
  const Icon = count > 0 ? BellRing : Bell;
  const label = data ? TEXT.menu.bellLabel(count) : error ? TEXT.menu.bellLoadError : TEXT.nav.alerts;

  return (
    <>
      <Link
        href="/alerts"
        aria-label={label}
        aria-current={current ? "page" : undefined}
        data-alert-bell
        data-count={count}
        className={`sb-press sb-hdr-btn relative inline-flex size-11 shrink-0 items-center justify-center rounded-full ${
          current ? "bg-muted" : ""
        }`}
      >
        <Icon aria-hidden="true" className="size-6" />
        {count > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 grid min-h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-xs leading-none font-bold text-on-destructive ring-2 ring-bar-solid"
          >
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </Link>
      {/* ບ່ອນປະກາດສຳລັບ screen reader (ຫ້າມ unmount ເພື່ອໃຫ້ປະກາດໄດ້) */}
      <span role="status" aria-live="polite" className="sr-only">
        {announce}
      </span>
    </>
  );
}
