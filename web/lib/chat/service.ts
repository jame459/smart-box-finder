// ບໍລິການ Chat (ຫົວຂໍ້ 3.2 + C4): ເລືອກ provider + rate limit + ເພດານລາຍວັນ + fallback
// ແຍກຈາກ route ເພື່ອ test ດ້ວຍເວລາປອມ/ຕົວປອມ ບໍ່ອອກເນັດ
import {
  AI_TIMEOUT_MS,
  type CircuitBreaker,
  rulesWithNotice,
  runWithFallback,
} from "@/lib/chat/fallback";
import type { ChatEvent, ChatMessage } from "@/lib/chat/events";
import { retrySeconds, type DailyUsage, type SlidingWindowLimiter } from "@/lib/chat/limits";
import type { ChatModel, ResolvedChat } from "@/lib/chat/model";
import type { ChatConfig } from "@/lib/env";

// rules ຖືກກັນ spam ເທົ່ານັ້ນ (ບໍ່ເສຍເງິນ)
export const RULES_SPAM_PER_MIN = 60;

export type ChatServiceDeps = {
  resolve: () => ResolvedChat;
  config: () => ChatConfig;
  rules: ChatModel;
  usage: DailyUsage;
  breaker: CircuitBreaker;
  spamLimiter: SlidingWindowLimiter;
  aiLimiter: SlidingWindowLimiter;
  now?: () => number;
  timeoutMs?: number;
};

export type ChatServiceResult =
  | { kind: "off" }
  | { kind: "rate_limited"; retryAfterSec: number }
  | { kind: "stream"; events: AsyncIterable<ChatEvent> };

export type ChatStatus = {
  provider: ChatConfig["provider"];
  mode: "rules" | "ai" | null;
  available: boolean;
  aiAvailable: boolean;
  reason: string | null;
};

export function createChatService(deps: ChatServiceDeps) {
  const now = deps.now ?? Date.now;

  async function handle(input: {
    history: ChatMessage[];
    ip: string;
    signal?: AbortSignal;
  }): Promise<ChatServiceResult> {
    const resolved = deps.resolve();
    const model = resolved.model;
    if (!model) return { kind: "off" };

    const spam = deps.spamLimiter.hit(input.ip, RULES_SPAM_PER_MIN);
    if (!spam.ok) return { kind: "rate_limited", retryAfterSec: retrySeconds(spam.retryAfterMs) };

    const run = { history: input.history, signal: input.signal };
    if (model.mode === "rules") return { kind: "stream", events: model.run(run) };

    // ໂໝດ AI: ກວດຂີດຈຳກັດກ່ອນ — ເກີນ = ຕອບດ້ວຍກົດ + notice (ບໍ່ແມ່ນ 429 ເປົ່າ)
    const cfg = deps.config();
    if (!deps.breaker.canTry()) {
      return { kind: "stream", events: rulesWithNotice(deps.rules, run, "paused") };
    }
    if (!deps.aiLimiter.hit(input.ip, cfg.ratePerMin).ok) {
      return { kind: "stream", events: rulesWithNotice(deps.rules, run, "rate") };
    }
    let allowed = false;
    try {
      allowed = await deps.usage.consume(cfg.dailyLimit);
    } catch (e) {
      console.error("chat usage", e);
      allowed = false; // ນັບບໍ່ໄດ້ → ບໍ່ສ່ຽງໃຊ້ AI
    }
    if (!allowed) return { kind: "stream", events: rulesWithNotice(deps.rules, run, "daily") };

    return {
      kind: "stream",
      events: runWithFallback({
        primary: model,
        rules: deps.rules,
        input: run,
        breaker: deps.breaker,
        timeoutMs: deps.timeoutMs ?? AI_TIMEOUT_MS,
        now,
      }),
    };
  }

  async function status(): Promise<ChatStatus> {
    const resolved = deps.resolve();
    const provider = resolved.configured;
    if (!resolved.model) {
      return { provider, mode: null, available: false, aiAvailable: false, reason: "ai_off" };
    }
    if (resolved.model.mode === "rules") {
      // ຕັ້ງ gemini/anthropic ແຕ່ຍັງໃຊ້ rules → ບອກເຫດຜົນ (ບໍ່ມີ key ໃນຂໍ້ຄວາມ)
      return {
        provider,
        mode: "rules",
        available: true,
        aiAvailable: false,
        reason: resolved.reason ?? null,
      };
    }
    const cfg = deps.config();
    if (!deps.breaker.canTry()) {
      return { provider, mode: "ai", available: true, aiAvailable: false, reason: "paused" };
    }
    let used = 0;
    try {
      used = await deps.usage.used();
    } catch {
      used = cfg.dailyLimit;
    }
    const daily = used >= cfg.dailyLimit;
    return {
      provider,
      mode: "ai",
      available: true,
      aiAvailable: !daily,
      reason: daily ? "daily_limit" : null,
    };
  }

  return { handle, status };
}
