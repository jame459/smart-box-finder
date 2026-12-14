// ກວດ body ຂອງ POST /api/chat (ຫົວຂໍ້ 3.2): ຮັບແຕ່ role user|assistant + content string ≤ 1000, ໃຊ້ສູງສຸດ 12 ຂໍ້ຄວາມຫຼ້າສຸດ
import type { ChatMessage } from "@/lib/chat/events";
import { cleanText } from "@/lib/chat/toolkit";
import { TEXT } from "@/lib/text";

export const MAX_HISTORY = 12;
export const MAX_CONTENT_CHARS = 1000;
export const MAX_BODY_CHARS = 60_000;

const T = TEXT.chat.apiError;

export type ParsedChatRequest =
  | { ok: true; history: ChatMessage[] }
  | { ok: false; status: 400 | 413; message: string };

const bad = (message: string, status: 400 | 413 = 400): ParsedChatRequest => ({
  ok: false,
  status,
  message,
});

export function parseChatRequest(bodyText: string): ParsedChatRequest {
  if (bodyText.length > MAX_BODY_CHARS) return bad(T.bodyTooLarge, 413);
  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return bad(T.badBody);
  }
  const messages = (body as { messages?: unknown } | null)?.messages;
  if (typeof body !== "object" || body === null || !Array.isArray(messages)) return bad(T.badBody);
  if (messages.length === 0) return bad(T.empty);

  const out: ChatMessage[] = [];
  for (const m of messages) {
    if (typeof m !== "object" || m === null) return bad(T.badBody);
    const { role, content } = m as { role?: unknown; content?: unknown };
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      return bad(T.badBody);
    }
    if ([...content].length > MAX_CONTENT_CHARS) return bad(T.tooLong);
    const clean = cleanText(content, MAX_CONTENT_CHARS);
    if (clean === "") return bad(T.empty);
    out.push({ role, content: clean });
  }
  if (out[out.length - 1].role !== "user") return bad(T.lastNotUser);
  return { ok: true, history: out.slice(-MAX_HISTORY) };
}
