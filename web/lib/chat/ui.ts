// ສະຖານະຂໍ້ຄວາມຝັ່ງ client + reducer ຂອງ event (pure — test ໄດ້ ບໍ່ຂຶ້ນກັບ React)
import type {
  ChatCard,
  ChatChip,
  ChatEvent,
  ChatMode,
  ChatProviderName,
  ToolName,
} from "@/lib/chat/events";

export type UiMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  // ມາຈາກ event meta (ສະເພາະ assistant) — ໃຊ້ສະແດງປ້າຍໂໝດ
  mode?: ChatMode;
  provider?: ChatProviderName;
  cards: ChatCard[];
  chips: ChatChip[];
  // ຂໍ້ຄວາມແຈ້ງ (ເຊັ່ນ AI ບໍ່ພ້ອມ — ຕອບດ້ວຍກົດແທນ)
  notice?: string;
  // tool ທີ່ກຳລັງກວດ (ໂໝດ ai)
  tool: ToolName | null;
  status: "streaming" | "done" | "error";
  error?: string;
  // ເວລາສ້າງຂໍ້ຄວາມ (ms) — ສະແດງເວລາຢ່າງດຽວ; ບໍ່ມີ "ອ່ານແລ້ວ" ເພາະລະບົບບໍ່ມີສະຖານະອ່ານຈິງ
  at?: number;
};

export const MAX_CARDS_PER_MESSAGE = 6;

export function userMessage(id: string, text: string, at?: number): UiMessage {
  return { id, role: "user", text, cards: [], chips: [], tool: null, status: "done", ...(at ? { at } : {}) };
}

export function assistantMessage(id: string, at?: number): UiMessage {
  return {
    id,
    role: "assistant",
    text: "",
    cards: [],
    chips: [],
    tool: null,
    status: "streaming",
    ...(at ? { at } : {}),
  };
}

// ໃຊ້ event 1 ອັນກັບຂໍ້ຄວາມ assistant (ຄືນຄ່າໃໝ່ ບໍ່ແກ້ຕົວເດີມ)
export function applyEvent(msg: UiMessage, ev: ChatEvent): UiMessage {
  switch (ev.type) {
    case "meta":
      return { ...msg, mode: ev.mode, provider: ev.provider };
    case "text":
      return { ...msg, text: msg.text + ev.delta };
    case "tool":
      return { ...msg, tool: ev.status === "start" ? ev.name : null };
    case "card":
      return msg.cards.length >= MAX_CARDS_PER_MESSAGE
        ? msg
        : { ...msg, cards: [...msg.cards, ev.card] };
    case "chips":
      return { ...msg, chips: ev.chips };
    case "notice":
      return { ...msg, notice: ev.message };
    case "done":
      return { ...msg, tool: null, status: "done" };
    case "error":
      return { ...msg, tool: null, status: "error", error: ev.message };
  }
}

// ປະຫວັດທີ່ສົ່ງໃຫ້ server (ຮັບແຕ່ role + content; ຕັດຂໍ້ຄວາມວ່າງ/ທີ່ຜິດພາດ)
export function toRequestMessages(
  messages: UiMessage[],
): { role: "user" | "assistant"; content: string }[] {
  return messages
    .filter((m) => m.status !== "error" && m.text.trim() !== "")
    .map((m) => ({ role: m.role, content: m.text }));
}
