import "server-only";
import { readChatConfig, type ChatConfig } from "@/lib/env";
import { FakeChatModel } from "@/lib/chat/fake";
import type { ChatEvent, ChatMessage, ChatMode, ChatProviderName } from "@/lib/chat/events";
import { createGeminiModel, createRealClient, DEFAULT_GEMINI_MODEL, type GeminiClient } from "@/lib/chat/gemini";
import { rulesModel } from "@/lib/chat/rules";
import { TEXT } from "@/lib/text";

// ສັນຍາຂອງ "ສະໝອງ" Chat (ຫົວຂໍ້ 3.2): ທຸກ provider ສົ່ງ event meta ກ່ອນ ແລະ ຈົບດ້ວຍ done
export interface ChatModel {
  readonly mode: ChatMode;
  readonly provider: ChatProviderName;
  run(input: { history: ChatMessage[]; signal?: AbortSignal }): AsyncIterable<ChatEvent>;
}

export type ResolvedChat = {
  // provider ທີ່ຕັ້ງໃນ env (CHAT_PROVIDER)
  configured: ChatConfig["provider"];
  // null = ປິດ (off) → route ຕອບ 503 ai_off
  model: ChatModel | null;
  // ເຫດຜົນທີ່ຕົກໄປໃຊ້ rules (ຖ້າມີ) — ໃຊ້ໃນ /api/chat/status
  reason?: string;
};

// log ເຕືອນພາສາລາວ ຄັ້ງດຽວຕໍ່ຂໍ້ຄວາມ (ບໍ່ spam ທຸກ request)
const logged = new Set<string>();
function logOnce(message: string): void {
  if (logged.has(message)) return;
  logged.add(message);
  console.warn(`[Smart Box] ${message}`);
}

// ໃຊ້ໃນ test ເທົ່ານັ້ນ
export function resetChatLog(): void {
  logged.clear();
}

// ຄົງ instance ຂອງ Gemini ຕໍ່ (key + model) — ບໍ່ສ້າງ client ໃໝ່ທຸກ request
let geminiCache: { sig: string; model: ChatModel } | null = null;

// ໃຊ້ໃນ test ເທົ່ານັ້ນ
export function resetGeminiCache(): void {
  geminiCache = null;
}

export type ResolveDeps = {
  // ໃສ່ client ປອມໃນ test (ບໍ່ອອກເນັດ); ບໍ່ໃສ່ = client ຈິງຈາກ SDK
  geminiClient?: GeminiClient;
};

// ເລືອກ provider ຈາກ config — gemini/anthropic ມີ rules ເປັນ fallback ສະເໝີ
export function resolveChatModel(config: ChatConfig, deps: ResolveDeps = {}): ResolvedChat {
  switch (config.provider) {
    case "off":
      return { configured: "off", model: null };
    case "rules":
      return { configured: "rules", model: rulesModel };
    case "fake":
      return { configured: "fake", model: new FakeChatModel({ fail: config.fakeFail }) };
    case "gemini": {
      // ບໍ່ມີ key → ໃຊ້ rules (ຄຳຕອບເປັນ mode "rules" + ຊິບ TopBar ບອກ AI ບໍ່ພ້ອມ)
      if (!config.geminiApiKey) {
        const reason = TEXT.chat.log.geminiNoKey;
        logOnce(reason);
        return { configured: "gemini", model: rulesModel, reason };
      }
      const modelName = config.geminiModel || DEFAULT_GEMINI_MODEL;
      const sig = `${config.geminiApiKey}|${modelName}|${deps.geminiClient ? "injected" : "real"}`;
      if (geminiCache?.sig !== sig || deps.geminiClient) {
        geminiCache = {
          sig,
          model: createGeminiModel({
            client: deps.geminiClient ?? createRealClient(config.geminiApiKey),
            model: modelName,
          }),
        };
      }
      return { configured: "gemini", model: geminiCache.model };
    }
    case "anthropic": {
      const reason = TEXT.chat.log.anthropicNotReady;
      logOnce(reason);
      return { configured: "anthropic", model: rulesModel, reason };
    }
  }
}

// ຈຸດດຽວທີ່ route ໃຊ້ເອົາ model ປັດຈຸບັນ (ອ່ານ env ທຸກຄັ້ງ — ບໍ່ cache ເພື່ອໃຫ້ test ປ່ຽນ env ໄດ້)
export function getChatModel(): ResolvedChat {
  return resolveChatModel(readChatConfig());
}

// ກວດ env ຕອນເລີ່ມ server (instrumentation-node.ts) — CHAT_PROVIDER ບໍ່ຮູ້ຈັກ → throw
export function assertChatConfig(): ChatConfig {
  return readChatConfig();
}
