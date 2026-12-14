import "server-only";
import { ApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ChatProviderError } from "@/lib/chat/errors";
import type { ChatCard, ChatChip, ChatEvent, ChatMessage, ToolName } from "@/lib/chat/events";
import type { ChatModel } from "@/lib/chat/model";
import type { ToolContext } from "@/lib/chat/toolkit";
import { createToolContext, listTools, runTool } from "@/lib/chat/tools";
import { AI_TIMEOUT_MS } from "@/lib/chat/fallback";
import { TEXT } from "@/lib/text";

// ===== provider `gemini` (C14) — ຜ່ານ ChatModel ດຽວກັນ + function calling ດ້ວຍ tool registry ດຽວກັນ =====
// ຂໍ້ມູນທີ່ກວດຈາກເອກະສານທາງການ (ວັນທີ 2026-12-14) ຢູ່ web/README.md ຫົວຂໍ້ "Gemini free tier":
//   - SDK: @google/genai (JavaScript/TypeScript ທາງການຂອງ Google) ໃຊ້ `ai.models.generateContent` (API "legacy" ແຕ່ຍັງຮອງຮັບເຕັມ)
//   - model ເລີ່ມຕົ້ນ `gemini-3.5-flash-lite` (stable, ຮອງຮັບ function calling, free tier ບໍ່ຄິດເງິນ)
// ກົດ: ບໍ່ມີ tool ຂຽນຂໍ້ມູນ; ໂຕເລກ/ບັດມາຈາກ tool result ຂອງ server (ບໍ່ແມ່ນຂໍ້ຄວາມທີ່ AI ພິມ);
//      ຜິດພາດ/429/ໂຄຕ້າ/timeout/ຖືກບລັອກ → throw ChatProviderError ໃຫ້ຊັ້ນ fallback ຕອບດ້ວຍກົດແທນ

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
// ຈຳນວນຮອບ function call ສູງສຸດຕໍ່ 1 ຄຳຖາມ (ຫົວຂໍ້ 3.2) — ເກີນ → ຢຸດເອີ້ນ tool ແລ້ວໃຫ້ຕອບເປັນຂໍ້ຄວາມ
export const MAX_TOOL_ROUNDS = 5;
// ຈຳນວນ tool call ລວມຕໍ່ຄຳຖາມ (ກັນ model ສັ່ງຫຼາຍເກີນໃນ 1 ຮອບ)
const MAX_TOTAL_CALLS = 8;

// ===== ປະເພດຂັ້ນຕ່ຳທີ່ເຮົາໃຊ້ (ໂຄງຕາມ SDK) — ເພື່ອໃສ່ client ປອມໃນ test ໂດຍບໍ່ແຕະເຄືອຂ່າຍ =====
export type GeminiPart = {
  text?: string;
  thought?: boolean;
  functionCall?: { name?: string; args?: Record<string, unknown>; id?: string };
  functionResponse?: { name: string; id?: string; response: Record<string, unknown> };
  // ຕົວອື່ນ (thoughtSignature ຯລຯ) ຕ້ອງສົ່ງກັບໄປຕາມເດີມ — ບໍ່ແກ້
  [k: string]: unknown;
};
export type GeminiContent = { role?: string; parts?: GeminiPart[] };
export type GeminiResponse = {
  candidates?: { content?: GeminiContent; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
};
export type GeminiRequest = {
  model: string;
  contents: GeminiContent[];
  config?: {
    systemInstruction?: string;
    tools?: { functionDeclarations: GeminiFunctionDeclaration[] }[];
    abortSignal?: AbortSignal;
  };
};
export type GeminiFunctionDeclaration = {
  name: string;
  description: string;
  parametersJsonSchema: Record<string, unknown>;
};
export type GeminiClient = {
  models: { generateContent(req: GeminiRequest): Promise<GeminiResponse> };
};

// zod → JSON schema ຂອງ tool registry ດຽວກັນ (ບໍ່ຂຽນ schema ແຍກ)
export function toolDeclarations(): GeminiFunctionDeclaration[] {
  return listTools().map((t) => {
    const schema = z.toJSONSchema(t.input as unknown as z.ZodType, { io: "input" }) as Record<string, unknown>;
    delete schema.$schema;
    return { name: t.name, description: t.description, parametersJsonSchema: schema };
  });
}

// ===== system instruction (ຫົວຂໍ້ 3.5) — ຄົງທີ່ ບໍ່ໃສ່ເວລາ ເພື່ອໃຫ້ 2 request ຕິດກັນຄືກັນ =====
export function systemInstruction(): string {
  return TEXT.chat.gemini.system(TEXT.chat.agentName);
}

// ປະຫວັດ (≤ 12, user/assistant) → contents ຂອງ Gemini: ຕ້ອງເລີ່ມດ້ວຍ user ແລະ role ສະລັບກັນ
export function toContents(history: ChatMessage[]): GeminiContent[] {
  const out: GeminiContent[] = [];
  for (const m of history) {
    const role = m.role === "user" ? "user" : "model";
    const last = out.at(-1);
    if (last && last.role === role) {
      last.parts = [...(last.parts ?? []), { text: m.content }];
    } else if (out.length > 0 || role === "user") {
      out.push({ role, parts: [{ text: m.content }] });
    }
  }
  return out;
}

// ຜິດພາດຂອງ SDK/ເຄືອຂ່າຍ → ເຫດຜົນ fallback (ບໍ່ສົ່ງຂໍ້ຄວາມ error ຕົ້ນສະບັບ — ອາດມີ key/header)
export function classifyError(e: unknown): ChatProviderError {
  if (e instanceof ChatProviderError) return e;
  if (e instanceof ApiError || (typeof e === "object" && e !== null && typeof (e as { status?: unknown }).status === "number")) {
    const status = (e as { status: number }).status;
    if (status === 429) return new ChatProviderError("rate limited", "quota");
    if (status === 408 || status === 504) return new ChatProviderError("timeout", "timeout");
    if (status >= 500) return new ChatProviderError("unavailable", "unavailable");
    return new ChatProviderError(`http ${status}`, "failed");
  }
  if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) {
    return new ChatProviderError("timeout", "timeout");
  }
  if (e instanceof TypeError) return new ChatProviderError("network", "unavailable"); // fetch ລົ້ມ (ບໍ່ມີເນັດ)
  return new ChatProviderError("failed", "failed");
}

function firstCandidate(res: GeminiResponse): GeminiContent {
  if (res.promptFeedback?.blockReason) throw new ChatProviderError("blocked", "failed");
  const cand = res.candidates?.[0];
  const reason = cand?.finishReason;
  // ຖືກບລັອກ (ຄວາມປອດໄພ/ລິຂະສິດ ຯລຯ) = refusal → fallback rules
  if (reason && reason !== "STOP" && reason !== "MAX_TOKENS" && reason !== "FINISH_REASON_UNSPECIFIED") {
    throw new ChatProviderError(`finish ${reason}`, "failed");
  }
  if (!cand?.content) throw new ChatProviderError("empty", "failed");
  return cand.content;
}

const textOf = (parts: GeminiPart[]): string =>
  parts
    .filter((p) => typeof p.text === "string" && p.thought !== true)
    .map((p) => p.text as string)
    .join("")
    .trim();

// chips ຄົງທີ່ ຫຼັງຄຳຕອບ AI (AI ບໍ່ສ້າງ chips ເອງ — ກັນລິ້ງ/ຄຳສັ່ງແປກ)
function aiChips(): ChatChip[] {
  const R = TEXT.chatRules;
  return [
    { label: R.chipRack, send: R.chipRack },
    { label: R.chipAlerts, send: R.chipAlerts },
    { label: R.chipRegister, send: R.chipRegister },
    { label: R.chipFind, href: "/scan" },
  ];
}

export type GeminiDeps = {
  client: GeminiClient;
  model: string;
  ctx?: () => ToolContext;
  timeoutMs?: number;
};

// ChatModel ຂອງ Gemini: ວົງ function calling ≤ 5 ຮອບ → ຂໍ້ຄວາມ + ບັດ (ບັດມາຈາກ tool result)
export function createGeminiModel(deps: GeminiDeps): ChatModel {
  const makeCtx = deps.ctx ?? (() => createToolContext());
  return {
    mode: "ai",
    provider: "gemini",
    async *run(input: { history: ChatMessage[]; signal?: AbortSignal }): AsyncGenerator<ChatEvent> {
      yield { type: "meta", mode: "ai", provider: "gemini" };
      const contents = toContents(input.history);
      if (contents.length === 0 || contents[0].role !== "user") {
        throw new ChatProviderError("bad history", "failed");
      }
      const ctx = makeCtx();
      const declarations = toolDeclarations();
      const timeout = AbortSignal.timeout(deps.timeoutMs ?? AI_TIMEOUT_MS);
      const abortSignal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;

      const call = async (withTools: boolean): Promise<GeminiContent> => {
        try {
          const res = await deps.client.models.generateContent({
            model: deps.model,
            contents,
            config: {
              systemInstruction: systemInstruction(),
              ...(withTools ? { tools: [{ functionDeclarations: declarations }] } : {}),
              abortSignal,
            },
          });
          return firstCandidate(res);
        } catch (e) {
          throw classifyError(e);
        }
      };

      let totalCalls = 0;
      let answer = "";
      for (let round = 0; ; round++) {
        // ຮອບສຸດທ້າຍ (ເກີນ MAX_TOOL_ROUNDS): ບໍ່ໃຫ້ tool ແລ້ວ — ບັງຄັບໃຫ້ຕອບເປັນຂໍ້ຄວາມ
        const content = await call(round < MAX_TOOL_ROUNDS);
        const parts = content.parts ?? [];
        const calls = parts.filter((p) => p.functionCall?.name);
        if (calls.length === 0 || round >= MAX_TOOL_ROUNDS) {
          answer = textOf(parts);
          break;
        }
        contents.push(content); // ສົ່ງກັບທັງກ້ອນຕາມເດີມ (ລວມ thoughtSignature)
        const responses: GeminiPart[] = [];
        for (const part of calls) {
          const fc = part.functionCall!;
          const name = fc.name as string;
          totalCalls += 1;
          if (totalCalls > MAX_TOTAL_CALLS) {
            responses.push({
              functionResponse: { name, ...(fc.id ? { id: fc.id } : {}), response: { error: TEXT.chatTools.failed } },
            });
            continue;
          }
          const known = listTools().some((t) => t.name === name);
          if (known) yield { type: "tool", name: name as ToolName, status: "start" };
          const r = await runTool(name, fc.args ?? {}, ctx);
          if (known) yield { type: "tool", name: name as ToolName, status: "done" };
          if (r.ok) {
            // ບັດມາຈາກຜົນຂອງ server ເທົ່ານັ້ນ
            for (const card of r.cards as ChatCard[]) yield { type: "card", card };
            responses.push({
              functionResponse: { name, ...(fc.id ? { id: fc.id } : {}), response: { output: r.output as never } },
            });
          } else {
            responses.push({
              functionResponse: { name, ...(fc.id ? { id: fc.id } : {}), response: { error: r.error } },
            });
          }
        }
        contents.push({ role: "user", parts: responses });
      }

      if (answer === "") throw new ChatProviderError("empty answer", "failed");
      yield { type: "text", delta: answer };
      yield { type: "chips", chips: aiChips() };
      yield { type: "done" };
    },
  };
}

// client ຈິງ (ໃຊ້ສະເພາະ server ເມື່ອມີ key) — ຫໍ່ SDK ໃຫ້ກົງກັບ GeminiClient
export function createRealClient(apiKey: string): GeminiClient {
  const ai = new GoogleGenAI({ apiKey });
  return {
    models: {
      generateContent: (req) =>
        ai.models.generateContent(req as never) as unknown as Promise<GeminiResponse>,
    },
  };
}
