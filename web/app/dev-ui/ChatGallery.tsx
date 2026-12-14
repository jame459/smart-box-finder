"use client";

import { ChatStatusBanner } from "@/components/chat/ChatStatusBanner";
import { Composer } from "@/components/chat/Composer";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { ModeBadge } from "@/components/chat/ModeBadge";
import { QuickChips } from "@/components/chat/QuickChips";
import { ToolProgress } from "@/components/chat/ToolProgress";
import { ChatCardView } from "@/components/chat/cards/ChatCardView";
import type { ChatCard } from "@/lib/chat/events";
import { assistantMessage, userMessage, type UiMessage } from "@/lib/chat/ui";

// ຂໍ້ມູນຕົວຢ່າງ (ຈຳລອງ) ສຳລັບ /dev-ui ເທົ່ານັ້ນ
const NOW = "2026-12-14T03:00:00.000Z";
const BOX = { code: "BOX-01", name: "ກະດຸມດຳ", createdAt: NOW };
const SLOT_VIEW = {
  slot: 1,
  status: "wrong" as const,
  snapshot: null,
  raw: null,
  box: BOX,
  source: "mock" as const,
  updatedAt: NOW,
};
const CARDS: ChatCard[] = [
  { kind: "box", box: BOX, slot: 1, slotStatus: "wrong", slotSource: "mock", slotReadable: true },
  { kind: "box", box: BOX, slot: null, slotStatus: null, slotSource: null, slotReadable: false },
  { kind: "slot", slot: SLOT_VIEW },
  {
    kind: "rack",
    summary: { hasBox: 3, empty: 1, problems: 2, other: 0, worst: "wrong" },
    simulatedCount: 6,
  },
  { kind: "register_draft", code: "BOX-77", name: "ກະດຸມແດງ", status: "new" },
  { kind: "register_draft", code: "BOX-01", status: "exists" },
  { kind: "register_draft", code: "BOX 99", status: "invalid" },
  {
    kind: "forecast",
    dataMode: "demo",
    items: [
      {
        code: "BOX-11",
        name: "ເທບກາວ",
        unit: "ມ້ວນ",
        quantity: 40,
        avgDaily: null,
        daysLeft: null,
        rop: null,
        runOutDate: null,
        suggestQty: null,
        status: "ok",
        confidence: "none",
        historyDays: 3,
        outDays: 1,
        leadTimeDays: 3,
      },
    ],
  },
];

function done(m: UiMessage, patch: Partial<UiMessage>): UiMessage {
  return { ...m, status: "done", ...patch };
}
const A = (id: string) => assistantMessage(id);

const MESSAGES: { label: string; msg: UiMessage }[] = [
  { label: "user", msg: userMessage("u1", "BOX-01 ຢູ່ໃສ") },
  {
    label: "rules",
    msg: done(A("a1"), {
      mode: "rules",
      provider: "rules",
      text: "ກະດຸມດຳ (BOX-01) ຢູ່ຊ່ອງ 1 — ຕຳແໜ່ງນີ້ເປັນຂໍ້ມູນຈຳລອງ (ບໍ່ແມ່ນບອດແທ້)",
      cards: [CARDS[0]],
    }),
  },
  {
    label: "ai",
    msg: done(A("a2"), {
      mode: "ai",
      provider: "gemini",
      text: "ກ່ອງ BOX-01 ຢູ່ຊ່ອງ 1 (ຕົວຢ່າງ)",
    }),
  },
  {
    label: "fallback",
    msg: done(A("a3"), {
      mode: "rules",
      provider: "rules",
      notice: "AI ບໍ່ພ້ອມ (ໂຄຕ້າໝົດ) — ຕອບດ້ວຍກົດແທນ",
      text: "ຊັ້ນວາງ: ມີກ່ອງ 3 ຊ່ອງ · ຫວ່າງ 1 ຊ່ອງ · ມີບັນຫາ 2 ຊ່ອງ",
    }),
  },
  {
    label: "xss",
    msg: done(A("a4"), {
      mode: "rules",
      provider: "rules",
      text: '<script>alert("x")</script> <img src=x onerror=alert(1)>',
    }),
  },
  { label: "streaming", msg: { ...A("a5"), mode: "ai", provider: "gemini", text: "ກຳລັງຕອບ", tool: "get_rack_overview" } },
  {
    label: "error",
    msg: { ...A("a6"), status: "error", error: "ເຊີບເວີຂັດຂ້ອງຊົ່ວຄາວ ລອງໃໝ່ອີກຄັ້ງ" },
  },
];

function Sub({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-base font-bold text-muted-fg">{title}</h3>
      {children}
    </div>
  );
}

// ຄັງ component ຂອງ Chat (C5): ທຸກ variant ໃນຄັ້ງດຽວ — ສະຫຼັບທີມດ້ວຍປຸ່ມເທິງ
export function ChatGallery() {
  return (
    <div className="flex flex-col gap-6">
      <Sub title="ModeBadge">
        <div className="flex flex-col items-start gap-2">
          <ModeBadge mode="rules" />
          <ModeBadge mode="ai" provider="gemini" />
        </div>
      </Sub>
      <Sub title="ຟອງຂໍ້ຄວາມ (ຜູ້ໃຊ້ / ກົດ / AI / fallback / XSS / ກຳລັງຕອບ / error)">
        <ol className="flex flex-col gap-3">
          {MESSAGES.map((m) => (
            <MessageBubble key={m.msg.id} message={m.msg} />
          ))}
        </ol>
      </Sub>
      <Sub title="ToolProgress">
        <ToolProgress tool="find_box" />
      </Sub>
      <Sub title="ບັດຜົນ (ກ່ອງ ມີຊ່ອງ/ບໍ່ຮູ້ຊ່ອງ, ຊ່ອງ, ຊັ້ນວາງ, ຮ່າງລົງທະບຽນ ×3, ສະຕັອກ)">
        <div className="flex flex-col gap-3">
          {CARDS.map((c, i) => (
            <ChatCardView key={i} card={c} />
          ))}
        </div>
      </Sub>
      <Sub title="Chips">
        <QuickChips
          onSend={() => undefined}
          chips={[
            { label: "ກ່ອງ BOX-01 ຢູ່ໃສ?", send: "x" },
            { label: "ຊັ້ນວາງເປັນແນວໃດ?", send: "x" },
            { label: "ເປີດໜ້າສະຕັອກ", href: "/stock" },
            { label: "ຂໍ້ຄວາມຍາວຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍຫຼາຍ", send: "x" },
          ]}
        />
      </Sub>
      <Sub title="ChatStatusBanner">
        <div className="flex flex-col gap-2">
          <ChatStatusBanner kind="off" />
          <ChatStatusBanner kind="offline" />
          <ChatStatusBanner kind="aiUnavailable" />
          <ChatStatusBanner kind="network" onRetry={() => undefined} />
        </div>
      </Sub>
      <Sub title="Composer (ປົກກະຕິ / ສົ່ງບໍ່ໄດ້)">
        <Composer onSend={() => undefined} onScan={() => undefined} />
        <Composer
          onSend={() => undefined}
          initialValue="ຂໍ້ຄວາມທີ່ພິມຄ້າງ"
          disabledReason="ບໍ່ມີອິນເຕີເນັດ — ສົ່ງບໍ່ໄດ້ (ຂໍ້ຄວາມທີ່ພິມຍັງຢູ່)"
        />
        <Composer onSend={() => undefined} busy />
      </Sub>
    </div>
  );
}
