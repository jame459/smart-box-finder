import "server-only";
import { CircuitBreaker } from "@/lib/chat/fallback";
import { SlidingWindowLimiter } from "@/lib/chat/limits";
import { getChatModel } from "@/lib/chat/model";
import { rulesModel } from "@/lib/chat/rules";
import { createChatService } from "@/lib/chat/service";
import { readChatConfig } from "@/lib/env";
import { chatUsageFile, JsonDailyUsage } from "@/lib/storage/chatUsage";

// ສະຖານະຂອງ server (breaker/ຕົວນັບ) ເກັບເທິງ globalThis ໃຫ້ທຸກ route ໃຊ້ຮ່ວມກັນ
const holder = globalThis as typeof globalThis & {
  __sbfChat?: ReturnType<typeof createChatService>;
};

export function getChatService() {
  if (!holder.__sbfChat) {
    holder.__sbfChat = createChatService({
      resolve: getChatModel,
      config: () => readChatConfig(),
      rules: rulesModel,
      usage: new JsonDailyUsage(chatUsageFile()),
      breaker: new CircuitBreaker(),
      spamLimiter: new SlidingWindowLimiter(60_000),
      aiLimiter: new SlidingWindowLimiter(60_000),
    });
  }
  return holder.__sbfChat;
}

// ໃຊ້ໃນ test ເທົ່ານັ້ນ
export function resetChatRuntime(): void {
  holder.__sbfChat = undefined;
}
