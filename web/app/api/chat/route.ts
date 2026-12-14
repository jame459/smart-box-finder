import { errorResponse, isJsonContentType } from "@/lib/api/boxes";
import type { ChatEvent } from "@/lib/chat/events";
import { getChatService } from "@/lib/chat/runtime";
import { parseChatRequest } from "@/lib/chat/schema";
import { TEXT } from "@/lib/text";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || request.headers.get("x-real-ip")?.trim() || "local";
}

const json = (status: number, code: string, error: string, headers?: HeadersInit) =>
  Response.json({ code, error }, { status, headers: { "Cache-Control": "no-store", ...headers } });

// POST /api/chat — ຕອບເປັນ NDJSON (1 ແຖວ = 1 ChatEvent): meta → ... → done
// 400/413 body ຜິດ · 415 ບໍ່ແມ່ນ JSON · 429 ຖາມຖີ່ເກີນ (spam) · 503 ປິດ (CHAT_PROVIDER=off)
export async function POST(request: Request) {
  if (!isJsonContentType(request.headers.get("content-type"))) {
    return json(415, "bad_request", TEXT.chat.apiError.notJson);
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return json(400, "bad_request", TEXT.chat.apiError.badBody);
  }
  const parsed = parseChatRequest(text);
  if (!parsed.ok) return json(parsed.status, "bad_request", parsed.message);

  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort(), { once: true });

  let result;
  try {
    result = await getChatService().handle({
      history: parsed.history,
      ip: clientIp(request),
      signal: abort.signal,
    });
  } catch (e) {
    console.error("POST /api/chat", e);
    return errorResponse(500, TEXT.api.serverError);
  }
  if (result.kind === "off") return json(503, "ai_off", TEXT.chat.errors.ai_off);
  if (result.kind === "rate_limited") {
    return json(429, "rate_limited", TEXT.chat.errors.rate_limited, {
      "Retry-After": String(result.retryAfterSec),
    });
  }

  const encoder = new TextEncoder();
  const iterator = result.events[Symbol.asyncIterator]();
  const line = (e: ChatEvent) => encoder.encode(`${JSON.stringify(e)}\n`);
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const r = await iterator.next();
        if (r.done) controller.close();
        else controller.enqueue(line(r.value));
      } catch (e) {
        if (abort.signal.aborted) {
          controller.close();
          return;
        }
        console.error("chat stream", e);
        controller.enqueue(
          line({ type: "error", code: "server_error", message: TEXT.chat.errors.server_error }),
        );
        controller.close();
      }
    },
    // ປິດ connection ກາງທາງ → ຢຸດ provider
    cancel() {
      abort.abort();
      void iterator.return?.();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
