// ອ່ານ NDJSON ຈາກ POST /api/chat ຝັ່ງ client (pure + fetch) — ແຖວທີ່ parse ບໍ່ໄດ້ຖືກຂ້າມ
import type { ChatErrorCode, ChatEvent } from "@/lib/chat/events";
import { TEXT } from "@/lib/text";

const EVENT_TYPES = new Set(["meta", "text", "tool", "card", "chips", "notice", "done", "error"]);

function parseLine(line: string): ChatEvent | null {
  if (line.trim() === "") return null;
  try {
    const v = JSON.parse(line) as { type?: unknown };
    return v && typeof v.type === "string" && EVENT_TYPES.has(v.type) ? (v as ChatEvent) : null;
  } catch {
    return null;
  }
}

// ແຍກ stream ເປັນແຖວ (chunk ອາດຕັດກາງແຖວ)
export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let i: number;
      while ((i = buffer.indexOf("\n")) >= 0) {
        const ev = parseLine(buffer.slice(0, i));
        buffer = buffer.slice(i + 1);
        if (ev) yield ev;
      }
    }
    buffer += decoder.decode();
    const last = parseLine(buffer);
    if (last) yield last;
  } finally {
    reader.releaseLock();
  }
}

const KNOWN_CODES: ChatErrorCode[] = [
  "ai_off",
  "rate_limited",
  "daily_limit",
  "bad_request",
  "server_error",
];

// ສົ່ງຂໍ້ຄວາມ → ຮັບ event; HTTP ຜິດ → ສົ່ງ event error ລາວ (ບໍ່ throw); ຕໍ່ເຊີບເວີບໍ່ໄດ້ → throw (ຜູ້ເອີ້ນຈັດການ)
export async function* streamChat(
  messages: { role: "user" | "assistant"; content: string }[],
  signal?: AbortSignal,
): AsyncGenerator<ChatEvent> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
    signal,
  });
  if (!res.ok || !res.body) {
    let code: ChatErrorCode = "server_error";
    try {
      const j = (await res.json()) as { code?: string };
      if (KNOWN_CODES.includes(j.code as ChatErrorCode)) code = j.code as ChatErrorCode;
    } catch {
      // ບໍ່ແມ່ນ JSON — ໃຊ້ server_error
    }
    yield { type: "error", code, message: TEXT.chat.errors[code] };
    return;
  }
  yield* readNdjson(res.body);
}
