"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { chatHistory } from "@/lib/chat/history";
import { streamChat } from "@/lib/chat/stream";
import {
  applyEvent,
  assistantMessage,
  toRequestMessages,
  userMessage,
  type UiMessage,
} from "@/lib/chat/ui";
import { TEXT } from "@/lib/text";

let seq = 0;
const nextId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;

export type UseChat = {
  messages: UiMessage[];
  busy: boolean; // ກຳລັງຕອບ (ມີຂໍ້ຄວາມ assistant ທີ່ກຳລັງ stream)
  // ຂໍ້ຄວາມທີ່ສົ່ງບໍ່ໄດ້ເພາະຕໍ່ເຊີບເວີບໍ່ໄດ້ (ໃຫ້ກົດ "ລອງໃໝ່") — null = ບໍ່ມີບັນຫາ
  netFail: string | null;
  send: (text: string) => Promise<void>;
  retry: () => void;
  stop: () => void;
  reset: () => void;
};

// ສະຖານະແຊັດ: ປະຫວັດຢູ່ໃນ chatHistory (ໜ່ວຍຄວາມຈຳ + sessionStorage) → ປ່ຽນໜ້າ/reload ແລ້ວຍັງຢູ່
// ອອກຈາກໜ້າລະຫວ່າງຕອບ → ຢຸດການຕອບ (ຂໍ້ຄວາມໃນປະຫວັດຖືກໝາຍ "ຢຸດການຕອບແລ້ວ")
export function useChat(): UseChat {
  const messages = useSyncExternalStore(
    chatHistory.subscribe,
    chatHistory.getSnapshot,
    chatHistory.getServerSnapshot,
  );
  const [netFail, setNetFailState] = useState<string | null>(null);
  const netFailRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const setNetFail = useCallback((text: string | null) => {
    netFailRef.current = text;
    setNetFailState(text);
  }, []);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const send = useCallback(async (text: string) => {
    if (abortRef.current) return;
    setNetFail(null);
    const user = userMessage(nextId(), text, Date.now());
    const asst = assistantMessage(nextId(), Date.now());
    const history = toRequestMessages([...chatHistory.getSnapshot(), user]);
    chatHistory.update((m) => [...m, user, asst], true);
    const ac = new AbortController();
    abortRef.current = ac;
    const patch = (fn: (m: UiMessage) => UiMessage) =>
      chatHistory.update((all) => all.map((m) => (m.id === asst.id ? fn(m) : m)), false);
    try {
      for await (const ev of streamChat(history, ac.signal)) patch((m) => applyEvent(m, ev));
      patch((m) => (m.status === "streaming" ? applyEvent(m, { type: "done" }) : m));
    } catch {
      if (ac.signal.aborted) {
        patch((m) => ({ ...applyEvent(m, { type: "done" }), notice: TEXT.chat.ui.stopped }));
      } else {
        // ຕໍ່ເຊີບເວີບໍ່ໄດ້: ເອົາຄູ່ຂໍ້ຄວາມທີ່ລົ້ມອອກ ແລ້ວໃຫ້ກົດ "ລອງໃໝ່" (ຂໍ້ຄວາມຍັງຢູ່)
        chatHistory.update(
          (all) => all.filter((m) => m.id !== asst.id && m.id !== user.id),
          false,
        );
        setNetFail(text);
      }
    } finally {
      abortRef.current = null;
      chatHistory.persist();
    }
  }, [setNetFail]);

  const retry = useCallback(() => {
    const text = netFailRef.current;
    if (text === null) return;
    setNetFail(null);
    void send(text);
  }, [send, setNetFail]);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    chatHistory.reset();
    setNetFail(null);
  }, [setNetFail]);

  return {
    messages,
    busy: messages.some((m) => m.status === "streaming"),
    netFail,
    send,
    retry,
    stop,
    reset,
  };
}
