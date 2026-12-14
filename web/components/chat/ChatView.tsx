"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ChatStatusBanner } from "@/components/chat/ChatStatusBanner";
import { Composer } from "@/components/chat/Composer";
import { GreetingGlance } from "@/components/chat/GreetingGlance";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { QuickChips } from "@/components/chat/QuickChips";
import { SummaryStrip } from "@/components/chat/SummaryStrip";
import { FeatureTiles } from "@/components/FeatureTiles";
import { BrandLogo } from "@/components/BrandLogo";
import { TopBarPortal, useChatShell } from "@/components/ShellFrame";
import { Sheet } from "@/components/ui/Sheet";
import type { ChatChip } from "@/lib/chat/events";
import { formatClock, formatDateTime } from "@/lib/format";
import { useChat } from "@/lib/hooks/useChat";
import { useOnline } from "@/lib/hooks/useOnline";
import { TEXT } from "@/lib/text";

// ກ້ອງສະແກນ: ໂຫຼດຕອນເປີດເທົ່ານັ້ນ (zxing ບໍ່ຢູ່ໃນ bundle ຕົ້ນ)
const Scanner = dynamic(() => import("@/components/Scanner").then((m) => m.Scanner), { ssr: false });

const U = TEXT.chat.ui;

// ເວລາທີ່ໃຫ້ຢູ່ມື້ດຽວກັບມື້ນີ້ບໍ (ໂມງເຄື່ອງນີ້)
function isToday(ms: number): boolean {
  return new Date(ms).toDateString() === new Date().toDateString();
}

type Status = {
  provider: string;
  mode: "rules" | "ai" | null;
  available: boolean;
  aiAvailable: boolean;
};

const STARTER_CHIPS: ChatChip[] = [
  { label: TEXT.chatRules.chipFindCode("BOX-01"), send: TEXT.chatRules.chipFindCode("BOX-01") },
  { label: TEXT.chatRules.chipRack, send: TEXT.chatRules.chipRack },
  { label: TEXT.chatRules.chipAlerts, send: TEXT.chatRules.chipAlerts },
  { label: TEXT.chatRules.chipRecordOut, send: TEXT.chatRules.chipRecordOut },
];

// ໜ້າຫຼັກ `/`: Chat — ຄຳທັກທາຍ + ສະຫຼຸບຊັ້ນວາງ/ແຈ້ງເຕືອນ + chips; ພິມ/ກົດ chip → ຄຳຕອບ + ບັດ + ປ້າຍໂໝດ
// ປະຫວັດເກັບໃນ sessionStorage (useChat); "ເລີ່ມແຊັດໃໝ່" ຢູ່ໃນເມນູ ☰
// ໂຄງ: ຮາກ `relative` + overflow-hidden — ພື້ນທີ່ຂໍ້ຄວາມເລື່ອນພາຍໃນ ບໍ່ໃຫ້ທັງໜ້າເລື່ອນ (ແຖບເທິງບໍ່ຫຼຸດ)
export function ChatView() {
  const online = useOnline();
  const chat = useChat();
  const { messages, busy, netFail } = chat;
  const [status, setStatus] = useState<Status | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanError, setScanError] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const unsentRef = useRef<HTMLDivElement>(null);

  // ສະຖານະ provider (ປ້າຍໂໝດເທິງ)
  useEffect(() => {
    let alive = true;
    fetch("/api/chat/status", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Status>) : null))
      .then((s) => alive && setStatus(s))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [online]);

  // ເລື່ອນລົງລຸ່ມສຸດເມື່ອມີຂໍ້ຄວາມໃໝ່
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  // ຕໍ່ເຊີບເວີບໍ່ໄດ້: ເລື່ອນໄປເຫັນ banner + ຂໍ້ຄວາມທີ່ສົ່ງບໍ່ໄດ້ (ບໍ່ປ່ອຍໃຫ້ຢູ່ລຸ່ມສຸດຂອງແຊັດ)
  useEffect(() => {
    if (netFail !== null) unsentRef.current?.scrollIntoView({ block: "start" });
  }, [netFail]);

  const last = messages.at(-1);
  const lastDone = last?.role === "assistant" && last.status !== "streaming" ? last : null;
  const off = status !== null && !status.available;
  const blocked = !online ? U.offlineReason : off ? U.offReason : null;
  const aiDown = status?.mode === "rules" && status.provider !== "rules" && status.provider !== "off";
  // ຊິບໂໝດ: ສັ້ນໆ ຕາມສະຖານະ (ປິດ / ຕໍ່ເຊີບເວີບໍ່ໄດ້ / ໂໝດກົດ / AI) — ຂໍ້ຄວາມເຕັມຢູ່ banner
  // "ອອນລາຍ" ສະແດງເມື່ອເຊີບເວີ/ແຊັດພ້ອມແທ້ (ຈາກ /api/chat/status) — ບໍ່ແມ່ນຄຳເວົ້າລອຍໆ
  const modeText = netFail !== null
    ? TEXT.chat.modeChip.serverDown
    : !status
      ? ""
      : off
        ? TEXT.chat.modeChip.off
        : status.mode === "ai"
        ? status.aiAvailable
          ? TEXT.chat.modeChip.gemini.replace(
              "Gemini",
              TEXT.chat.providerName[status.provider as keyof typeof TEXT.chat.providerName] ?? "AI",
            )
          : TEXT.chat.modeChip.dailyLimit
        : aiDown
          ? TEXT.chat.modeChip.unavailable
          : TEXT.chat.modeChip.rules;
  const statusText =
    modeText !== "" && status?.available && online && netFail === null ? `${U.online} · ${modeText}` : modeText;
  const firstAt = messages.find((m) => m.at)?.at;

  // ບອກ shell: ຕາ avatar ເມື່ອ AI/ເຊີບເວີບໍ່ພ້ອມ + ຟັງຊັນ "ເລີ່ມແຊັດໃໝ່" ສຳລັບເມນູ ☰
  useChatShell(off || !online, chat.reset);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      {statusText ? (
        <TopBarPortal>
          <span
            data-mode-chip
            className="inline-flex max-w-full items-center justify-center gap-1.5 text-xs leading-[1.4] font-semibold text-hdr-sub"
          >
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
            <span className="min-w-0 wrap-break-word">{statusText}</span>
          </span>
        </TopBarPortal>
      ) : null}

      <SummaryStrip />

      <div className="relative flex-1 overflow-y-auto overscroll-contain px-4 py-3">
        <div className="flex min-h-full flex-col gap-3 md:mx-auto md:w-full md:max-w-160 xl:max-w-180">
          {off ? <ChatStatusBanner kind="off" /> : null}
          {!online ? <ChatStatusBanner kind="offline" /> : null}
          {netFail !== null ? (
            <div ref={unsentRef} className="flex scroll-mt-2 flex-col gap-3">
              <ChatStatusBanner kind="network" onRetry={chat.retry} />
              {/* C7: ຂໍ້ຄວາມທີ່ສົ່ງບໍ່ໄດ້ບໍ່ຫາຍ (ສະແດງໃຫ້ເຫັນ) + ກະເບື້ອງຟີເຈີທີ່ຍັງໃຊ້ໄດ້ ເມື່ອຕໍ່ເຊີບເວີບໍ່ໄດ້ */}
              <p
                data-unsent
                className="rounded-card border-2 border-border bg-card px-3 py-2 leading-[1.4]"
              >
                <span className="block text-sm font-semibold text-muted-fg">{U.unsentLabel}</span>
                <span className="block wrap-break-word whitespace-pre-wrap">{netFail}</span>
              </p>
              <div className="flex w-full flex-col gap-2">
                <h3 className="text-base leading-[1.4] font-bold">{TEXT.menu.fallbackTitle}</h3>
                <FeatureTiles currentPath="/" hideChat />
              </div>
            </div>
          ) : null}
          {messages.length === 0 ? (
            <section className="flex flex-col items-center gap-3 py-2 text-center">
              <BrandLogo width={160} decorative />
              <h2 className="text-[22px] leading-[1.4] font-bold">{TEXT.chat.greeting}</h2>
              <p className="text-muted-fg">{TEXT.chat.greetingSub}</p>
              <GreetingGlance />
              {off ? (
                <div className="flex w-full flex-col gap-2 text-left">
                  <h3 className="text-base leading-[1.4] font-bold">{TEXT.menu.fallbackTitle}</h3>
                  <FeatureTiles currentPath="/" hideChat />
                </div>
              ) : (
                <QuickChips chips={STARTER_CHIPS} onSend={chat.send} disabled={blocked !== null} />
              )}
            </section>
          ) : (
            <>
              {firstAt ? (
                <p
                  data-date-chip
                  className="mx-auto w-fit rounded-full border border-sep bg-card/70 px-3 text-xs leading-[1.7] text-muted-fg"
                >
                  {isToday(firstAt) ? `${U.today} ${formatClock(firstAt)}` : `${formatDateTime(new Date(firstAt).toISOString())}`}
                </p>
              ) : null}
            <ol role="log" aria-live="off" aria-label={U.logLabel} className="flex flex-col gap-3">
              {messages.map((m) => (
                <MessageBubble key={m.id} message={m} />
              ))}
            </ol>
            </>
          )}
          {lastDone && lastDone.chips.length > 0 ? (
            <QuickChips chips={lastDone.chips} onSend={chat.send} disabled={busy || blocked !== null} />
          ) : null}
          {/* ປະກາດຄຳຕອບຄັ້ງດຽວ ເມື່ອຕອບຈົບ (ບໍ່ອ່ານທຸກຕົວອັກສອນຕອນ stream) — ຢູ່ໃນຮາກ `relative` */}
          <p role="status" aria-live="polite" className="sr-only">
            {lastDone ? `${TEXT.chat.agentName}: ${lastDone.text}` : ""}
          </p>
          <div ref={endRef} />
        </div>
      </div>

      <div className="sb-bar-top px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        <div className="md:mx-auto md:w-full md:max-w-160 xl:max-w-180">
        {scanError ? (
          <p role="status" className="pb-2 text-sm font-semibold text-muted-fg">
            {U.scanFailed}
          </p>
        ) : null}
        <Composer
          onSend={chat.send}
          onStop={chat.stop}
          busy={busy}
          disabledReason={blocked}
          onScan={() => {
            setScanError(false);
            setScanOpen(true);
          }}
        />
        </div>
      </div>

      <Sheet open={scanOpen} onClose={() => setScanOpen(false)} title={U.scanTitle}>
        {scanOpen ? (
          <div className="aspect-square w-full overflow-hidden rounded-card border-2 border-border bg-muted">
            <Scanner
              facing="environment"
              onReady={() => undefined}
              onError={() => {
                setScanOpen(false);
                setScanError(true);
              }}
              onDetect={(code) => {
                setScanOpen(false);
                void chat.send(code);
              }}
            />
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}

