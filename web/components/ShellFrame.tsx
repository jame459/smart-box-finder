"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AlertsProvider } from "@/components/AlertsFeed";
import { ContextPanel } from "@/components/ContextPanel";
import { usePanelPref } from "@/lib/hooks/usePanelPref";
import { FeatureMenuSheet } from "@/components/FeatureMenuSheet";
import { SideNav } from "@/components/SideNav";
import { TopBar } from "@/components/TopBar";
import { Banner } from "@/components/ui/Banner";
import { useOnline } from "@/lib/hooks/useOnline";
import { TEXT } from "@/lib/text";

// ບ່ອນໃນແຖບເທິງ ທີ່ໜ້າໃດໜ້າໜຶ່ງ "ສົ່ງ" ອົງປະກອບມາວາງ (ເຊັ່ນ ສະຖານະການເຊື່ອມຕໍ່, ປ້າຍໂໝດ chat)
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

// ຂົວລະຫວ່າງໜ້າ Chat ກັບແຖບເທິງ/ເມນູ: ບອກວ່າ AI ບໍ່ພ້ອມ (ຕາ avatar) ແລະ ລົງທະບຽນຟັງຊັນ "ເລີ່ມແຊັດໃໝ່"
type ChatShell = {
  setAgentOffline: (offline: boolean) => void;
  registerReset: (fn: (() => void) | null) => void;
};
const ChatShellContext = createContext<ChatShell>({
  setAgentOffline: () => {},
  registerReset: () => {},
});

// ວາງໃນ ChatView: ສະຖານະ avatar + ຟັງຊັນເລີ່ມແຊັດໃໝ່ (ຖອດອອກເມື່ອອອກຈາກໜ້າ)
export function useChatShell(offline: boolean, reset: () => void) {
  const { setAgentOffline, registerReset } = useContext(ChatShellContext);
  useEffect(() => {
    setAgentOffline(offline);
  }, [offline, setAgentOffline]);
  useEffect(() => {
    registerReset(reset);
    return () => registerReset(null);
  }, [reset, registerReset]);
}

// ໜ້າລາຍການ/ຕາຕະລາງ: ກວ້າງກວ່າໜ້າຟອມເທິງແທັບເລັດ/ຄອມ (ມືຖືບໍ່ກະທົບ — md: ຂຶ້ນໄປເທົ່ານັ້ນ)
const WIDE_PAGES = ["/stock", "/orders", "/boxes", "/shelf"];

type ShellFrameProps = {
  title: string; // ຊື່ໜ້າ (h1 ດຽວຂອງໜ້າ)
  // path ປັດຈຸບັນ ສຳລັບ aria-current; null = ບໍ່ໝາຍລາຍການໃດ (ໜ້າ 404 ທີ່ບໍ່ຮູ້ path ຝັ່ງ server)
  currentPath: string | null;
  children: ReactNode;
};

// ໂຄງໜ້າ: TopBar (ກະດິ່ງ + ເມນູ ☰) + ເນື້ອໃນ — ບໍ່ມີ BottomNav (ການນຳທາງຢູ່ໃນ sheet ເມນູ)
// `/` = Chat: ເຕັມຈໍ (h-dvh) ແຖບເທິງຄົງທີ່ + ພື້ນທີ່ຂໍ້ຄວາມເລື່ອນພາຍໃນ + composer ຢູ່ລຸ່ມ
export function ShellFrame({ title, currentPath, children }: ShellFrameProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [override, setOverride] = useState<string | null>(null);
  const [agentOffline, setAgentOffline] = useState(false);
  const [panelOpen, setPanelOpen] = usePanelPref();
  const [resetChat, setResetChat] = useState<(() => void) | null>(null);
  // sheet ເມນູ: ເກັບ path ຕອນເປີດ — ປ່ຽນໜ້າ = ປິດອັດຕະໂນມັດ (ບໍ່ຕ້ອງໃຊ້ effect)
  const [menu, setMenu] = useState<{ path: string | null } | null>(null);
  const online = useOnline();
  const isChat = currentPath === "/";
  const menuOpen = menu !== null && menu.path === currentPath;
  // ໜ້າ chat ແລະ ຊັ້ນວາງ ມີ banner ອອບລາຍຂອງຕົນເອງ ຈຶ່ງບໍ່ສະແດງແຖບນີ້ຊ້ຳ
  const showOfflineStrip = !online && currentPath !== "/" && currentPath !== "/shelf";

  const registerReset = useCallback((fn: (() => void) | null) => {
    setResetChat(() => fn);
  }, []);
  const chatShell = useMemo<ChatShell>(
    () => ({ setAgentOffline, registerReset }),
    [registerReset],
  );

  return (
    <AlertsProvider>
      <TitleOverrideContext.Provider value={setOverride}>
        <TopBarSlotContext.Provider value={slot}>
          <ChatShellContext.Provider value={chatShell}>
            {/* ຄອມ/ແທັບເລັດແນວນອນ (lg+): rail/sidebar ຊ້າຍ — ຢູ່ກ່ອນເນື້ອໃນໃນ DOM ເພື່ອໃຫ້ Tab ໄປ sidebar ກ່ອນ */}
            <SideNav currentPath={currentPath} />
            <div
              className={`${isChat ? `relative flex h-dvh flex-col overflow-hidden ${panelOpen ? "lg:pr-75 xl:pr-90" : ""}` : "relative"} lg:pl-19 xl:pl-60`}
            >
              <TopBar
                title={override ?? title}
                chat={isChat}
                agentOffline={isChat && agentOffline}
                onAlertsPage={currentPath === "/alerts"}
                menuOpen={menuOpen}
                onOpenMenu={() => setMenu({ path: currentPath })}
                slotRef={setSlot}
                panel={isChat ? { open: panelOpen, onToggle: () => setPanelOpen(!panelOpen) } : undefined}
              />
              {showOfflineStrip ? (
                <div className="px-4 pt-3">
                  <Banner tone="offline">{TEXT.offline.strip}</Banner>
                </div>
              ) : null}
              {isChat ? (
                <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
              ) : (
                <div
                  className={`relative pb-[env(safe-area-inset-bottom)] md:mx-auto md:w-full ${
                    WIDE_PAGES.includes(currentPath ?? "")
                      ? "md:max-w-5xl xl:max-w-6xl"
                      : "md:max-w-170"
                  }`}
                >
                  {children}
                </div>
              )}
            </div>
            {isChat ? <ContextPanel
                open={panelOpen}
                onClose={() => {
                  setPanelOpen(false);
                  // ປິດດ້ວຍ X → ຄືນ focus ໃຫ້ປຸ່ມເປີດ/ປິດໃນແຖບເທິງ (ບໍ່ໃຫ້ຕົກໄປ body)
                  requestAnimationFrame(() =>
                    document.querySelector<HTMLButtonElement>("[data-panel-toggle]")?.focus(),
                  );
                }}
              /> : null}
            <FeatureMenuSheet
              open={menuOpen}
              onClose={() => setMenu(null)}
              currentPath={currentPath}
              onNewChat={isChat ? resetChat : null}
            />
          </ChatShellContext.Provider>
        </TopBarSlotContext.Provider>
      </TitleOverrideContext.Provider>
    </AlertsProvider>
  );
}
