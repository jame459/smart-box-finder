"use client";

import { ChevronLeft, PanelRightClose, PanelRightOpen } from "lucide-react";
import Link from "next/link";
import { AlertBell } from "@/components/AlertBell";
import { BrandLogo } from "@/components/BrandLogo";
import { MenuButton } from "@/components/MenuButton";
import { TEXT } from "@/lib/text";

type TopBarProps = {
  title: string;
  // ໜ້າຫຼັກ (`/` = Chat): ຫົວແບບ iMessage (ຮູບ Sokhen ກາງ + ສະຖານະ); ໜ້າອື່ນ: "‹ ຖາມ AI" + ຫົວຂໍ້ໃຫຍ່ (large title)
  chat: boolean;
  // AI ບໍ່ພ້ອມ/ອອບລາຍ → ຕາ avatar ເປັນສີຈາງ
  // ຍັງຮັບໄວ້ (ShellFrame ສົ່ງມາ) — ບໍ່ໃຊ້ແລ້ວຫຼັງເອົາຮູບ Agent ອອກ; ສະຖານະອອບລາຍສະແດງເປັນຂໍ້ຄວາມໃນ slot
  agentOffline: boolean;
  // ກະດິ່ງຢູ່ໜ້າ /alerts ແລ້ວ
  onAlertsPage: boolean;
  menuOpen: boolean;
  onOpenMenu: () => void;
  // ບ່ອນວາງອົງປະກອບເພີ່ມ (ສະຖານະການເຊື່ອມຕໍ່ / ປ້າຍໂໝດ chat) — ຮັບ element ຜ່ານ callback ref
  slotRef?: (el: HTMLElement | null) => void;
  // ໜ້າແຊັດ lg+: ປຸ່ມເປີດ/ປິດ panel ສະຫຼຸບຂ້າງ
  panel?: { open: boolean; onToggle: () => void };
};

// ແຖບເທິງແບບ iOS (R2): blur ໂປ່ງ (ທຶບເມື່ອບໍ່ຮອງຮັບ), ເສັ້ນບາງລຸ່ມ.
//  - Chat: ຮູບ + ຊື່ + ສະຖານະ ຢູ່ກາງ, ກະດິ່ງ/☰ ຂວາ (ທີມສະຫວ່າງ = ແຖບຟ້າເຕັມ ຕົວຂາວ)
//  - ໜ້າອື່ນ: ແຖວ 1 = ‹ ກັບ + ກະດິ່ງ/☰; ແຖວ 2 = ຫົວຂໍ້ໃຫຍ່ (+ slot)
// lg+: ກະດິ່ງ/☰/ກັບ ຍ້າຍໄປ rail/sidebar ຊ້າຍ (R1); container query ຂອງ header ຈັດ layout ຕອນຟອນ 200% (ບໍ່ຜູກກັບຄວາມກວ້າງ px)
export function TopBar({
  title,
  chat,
  onAlertsPage,
  menuOpen,
  onOpenMenu,
  slotRef,
  panel,
}: TopBarProps) {
  const actions = (
    <div className="flex shrink-0 items-center lg:hidden">
      <AlertBell current={onAlertsPage} />
      <MenuButton onClick={onOpenMenu} expanded={menuOpen} />
    </div>
  );
  if (chat) {
    return (
      <header className="@container sb-bar sb-hdr sticky top-0 z-20 px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <div className="flex items-center gap-2 @max-[18rem]:flex-wrap">
          <div aria-hidden="true" className="min-w-0 flex-1 basis-0 @max-[18rem]:hidden" />
          <div className="flex min-w-0 flex-col items-center gap-0.5 text-center @max-[18rem]:order-2 @max-[18rem]:basis-full">
            <h1 className="text-[1.0625rem] leading-[1.4] font-semibold wrap-break-word">{title}</h1>
            <div ref={slotRef} className="contents" />
          </div>
          <div className="flex min-w-0 flex-1 basis-0 justify-end @max-[18rem]:order-1 @max-[18rem]:basis-full">
            {actions}
            {panel ? (
              <button
                type="button"
                onClick={panel.onToggle}
                aria-pressed={panel.open}
                aria-controls="context-panel"
                data-panel-toggle
                aria-label={panel.open ? TEXT.responsive.panelHide : TEXT.responsive.panelShow}
                title={panel.open ? TEXT.responsive.panelHide : TEXT.responsive.panelShow}
                className="sb-press sb-hdr-btn hidden size-11 items-center justify-center rounded-full lg:inline-flex"
              >
                {panel.open ? (
                  <PanelRightClose aria-hidden="true" className="size-6" />
                ) : (
                  <PanelRightOpen aria-hidden="true" className="size-6" />
                )}
              </button>
            ) : null}
          </div>
        </div>
      </header>
    );
  }
  return (
    <header className="@container sb-bar sticky top-0 z-20 px-3 pb-2 pt-[calc(0.25rem+env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <Link
          href="/"
          aria-label={TEXT.menu.backToChatLabel}
          data-back-to-chat
          className="sb-press sb-hdr-btn inline-flex min-h-11 min-w-11 items-center gap-0.5 rounded-full pr-2 text-base font-semibold"
        >
          <ChevronLeft aria-hidden="true" className="size-6" />
          <span className="@max-[20rem]:hidden">{TEXT.menu.backToChat}</span>
        </Link>
        {actions}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 pt-0.5 empty:hidden">
        <BrandLogo width={49} className="lg:hidden" />
        <h1 className="min-w-0 flex-auto text-[1.75rem] leading-[1.25] font-bold wrap-break-word">{title}</h1>
        <div ref={slotRef} className="contents" />
      </div>
    </header>
  );
}
