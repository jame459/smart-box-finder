"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { BottomNav } from "@/components/BottomNav";
import { TopBar } from "@/components/TopBar";
import { Banner } from "@/components/ui/Banner";
import { useOnline } from "@/lib/hooks/useOnline";
import { TEXT } from "@/lib/text";

// ບ່ອນໃນແຖບເທິງ ທີ່ໜ້າໃດໜ້າໜຶ່ງ "ສົ່ງ" ອົງປະກອບມາວາງ (ເຊັ່ນ ສະຖານະການເຊື່ອມຕໍ່)
const TopBarSlotContext = createContext<HTMLElement | null>(null);

// ວາງເນື້ອໃນລົງໃນແຖບເທິງ (ສະແດງຫຼັງ hydrate ເທົ່ານັ້ນ)
export function TopBarPortal({ children }: { children: ReactNode }) {
  const slot = useContext(TopBarSlotContext);
  return slot ? createPortal(children, slot) : null;
}

// ໜ້າລູກທີ່ຮູ້ຊື່ໜ້າທີ່ແທ້ຈິງດີກວ່າ shell (ເຊັ່ນ 404 ຂອງກ່ອງ) ຂໍປ່ຽນຊື່ໃນແຖບເທິງໄດ້
const TitleOverrideContext = createContext<(title: string | null) => void>(() => {});

// ວາງໃນໜ້າລູກ: ປ່ຽນຫົວຂໍ້ (h1) ຂອງແຖບເທິງຕະຫຼອດເວລາທີ່ໜ້ານີ້ຢູ່ ແລ້ວຄືນຄ່າເດີມເມື່ອອອກ
export function TopBarTitle({ title }: { title: string }) {
  const setOverride = useContext(TitleOverrideContext);
  useEffect(() => {
    setOverride(title);
    return () => setOverride(null);
  }, [title, setOverride]);
  return null;
}

type ShellFrameProps = {
  title: string; // ຊື່ໜ້າ (h1 ດຽວຂອງໜ້າ)
  // path ປັດຈຸບັນ ສຳລັບ aria-current; null = ບໍ່ໝາຍລາຍການໃດ (ໜ້າ 404 ທີ່ບໍ່ຮູ້ path ຝັ່ງ server)
  currentPath: string | null;
  children: ReactNode;
};

// ໂຄງໜ້າ: TopBar + ເນື້ອໃນ + BottomNav
export function ShellFrame({ title, currentPath, children }: ShellFrameProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [override, setOverride] = useState<string | null>(null);
  const online = useOnline();
  // ໜ້າຊັ້ນວາງ ("/") ມີ banner ອອບລາຍຂອງຕົນເອງ (ພ້ອມເວລາຂໍ້ມູນ) ຈຶ່ງບໍ່ສະແດງແຖບນີ້ຊ້ຳ
  const showOfflineStrip = !online && currentPath !== "/";
  return (
    <TitleOverrideContext.Provider value={setOverride}>
      <TopBarSlotContext.Provider value={slot}>
        <TopBar title={override ?? title} slotRef={setSlot} />
        {showOfflineStrip ? (
          <div className="px-4 pt-3">
            <Banner tone="offline">{TEXT.offline.strip}</Banner>
          </div>
        ) : null}
        {/* ເວັ້ນທ້າຍໜ້າໃຫ້ເມນູລຸ່ມ (ສູງ ~88px + ປຸ່ມສະແກນຍົກຂຶ້ນ) ບໍ່ບັງເນື້ອໃນ */}
        <div className="pb-[calc(7rem+env(safe-area-inset-bottom))]">{children}</div>
        <BottomNav currentPath={currentPath} />
      </TopBarSlotContext.Provider>
    </TitleOverrideContext.Provider>
  );
}
