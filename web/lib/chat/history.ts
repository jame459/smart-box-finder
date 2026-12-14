// ປະຫວັດແຊັດຝັ່ງ client (ຫົວຂໍ້ 6.2 / CQ10): ຢູ່ໃນໜ່ວຍຄວາມຈຳ + sessionStorage (ແທັບດຽວ ≤ 50 ຂໍ້ຄວາມ)
// ບໍ່ຜູກກັບ React ເພື່ອທົດສອບໄດ້ — useChat ເຊື່ອມຜ່ານ useSyncExternalStore
import type { ChatCard } from "@/lib/chat/events";
import type { UiMessage } from "@/lib/chat/ui";

export const HISTORY_KEY = "sbf.chat.v1";
export const MAX_STORED_MESSAGES = 50;

const CARD_KINDS: ReadonlySet<string> = new Set([
  "slot",
  "box",
  "rack",
  "register_draft",
  "movement_draft",
  "forecast",
  "order_draft",
  "alerts",
]);

export type HistoryStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// ເກັບສະເພາະຂໍ້ຄວາມທີ່ຈົບແລ້ວ (ບໍ່ເກັບອັນທີ່ກຳລັງ stream) ແລະ ≤ 50 ຂໍ້ຄວາມຫຼ້າສຸດ
export function serializeHistory(messages: readonly UiMessage[]): string {
  const done = messages.filter((m) => m.status !== "streaming");
  return JSON.stringify(done.slice(-MAX_STORED_MESSAGES));
}

function isUiMessage(v: unknown): v is UiMessage {
  if (typeof v !== "object" || v === null) return false;
  const m = v as Record<string, unknown>;
  return (
    typeof m.id === "string" &&
    (m.role === "user" || m.role === "assistant") &&
    typeof m.text === "string" &&
    Array.isArray(m.cards) &&
    Array.isArray(m.chips) &&
    (m.status === "done" || m.status === "error" || m.status === "streaming")
  );
}

// ອ່ານຄືນ: ຂໍ້ມູນເສຍ/ຮູບແບບແປກ → ຂ້າມ (ບໍ່ crash); ບັດທີ່ບໍ່ຮູ້ຈັກ kind ຖືກຕັດ; ອັນທີ່ຄ້າງ "streaming" ຖືວ່າຈົບ
export function parseHistory(raw: string | null | undefined): UiMessage[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: UiMessage[] = [];
  for (const item of data) {
    if (!isUiMessage(item)) continue;
    out.push({
      ...item,
      cards: item.cards.filter(
        (c): c is ChatCard =>
          typeof c === "object" && c !== null && CARD_KINDS.has((c as { kind?: string }).kind ?? ""),
      ),
      tool: null,
      status: item.status === "streaming" ? "done" : item.status,
    });
  }
  return out.slice(-MAX_STORED_MESSAGES);
}

export type HistoryStore = {
  getSnapshot: () => UiMessage[];
  getServerSnapshot: () => UiMessage[];
  subscribe: (listener: () => void) => () => void;
  // ແກ້ປະຫວັດ; persist=false ໃຊ້ຕອນ stream ທີ່ມາທີລະ delta (ບໍ່ຂຽນ storage ທຸກຄັ້ງ)
  update: (fn: (messages: UiMessage[]) => UiMessage[], persist?: boolean) => void;
  persist: () => void;
  reset: () => void;
};

// storage: ຟັງຊັນຄືນ sessionStorage (ຫຼືຕົວປອມໃນ test); ຄືນ null = ໃຊ້ບໍ່ໄດ້ (ໂໝດສ່ວນຕົວ/server) ຍັງເຮັດວຽກໃນໜ່ວຍຄວາມຈຳ
export function createHistoryStore(storage: () => HistoryStorage | null): HistoryStore {
  const EMPTY: UiMessage[] = [];
  let current: UiMessage[] | null = null; // ຍັງບໍ່ໄດ້ອ່ານຈາກ storage
  const listeners = new Set<() => void>();

  const read = (): UiMessage[] => {
    if (current === null) {
      let raw: string | null = null;
      try {
        raw = storage()?.getItem(HISTORY_KEY) ?? null;
      } catch {
        raw = null;
      }
      current = parseHistory(raw);
    }
    return current;
  };

  const write = () => {
    try {
      const s = storage();
      if (!s) return;
      const stored = (current ?? []).filter((m) => m.status !== "streaming");
      if (stored.length === 0) s.removeItem(HISTORY_KEY);
      else s.setItem(HISTORY_KEY, serializeHistory(stored));
    } catch {
      // ເຕັມ/ຖືກບລັອກ — ບໍ່ເປັນຫຍັງ ພຽງບໍ່ມີປະຫວັດຫຼັງ reload
    }
  };

  const notify = () => listeners.forEach((l) => l());

  return {
    getSnapshot: read,
    getServerSnapshot: () => EMPTY,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update(fn, persist = true) {
      current = fn(read()).slice(-MAX_STORED_MESSAGES);
      if (persist) write();
      notify();
    },
    persist: write,
    reset() {
      current = [];
      try {
        storage()?.removeItem(HISTORY_KEY);
      } catch {
        // ບໍ່ເປັນຫຍັງ
      }
      notify();
    },
  };
}

function browserStorage(): HistoryStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

// ຕົວດຽວຂອງແອັບ (ແທັບດຽວ) — ຢູ່ລອດການປ່ຽນໜ້າ ແລະ reload
export const chatHistory = createHistoryStore(browserStorage);
