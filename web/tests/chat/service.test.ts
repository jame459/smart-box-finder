import { describe, expect, it, vi } from "vitest";
import { ChatProviderError } from "@/lib/chat/errors";
import type { ChatEvent, ChatMessage } from "@/lib/chat/events";
import { FakeChatModel } from "@/lib/chat/fake";
import {
  BREAKER_PAUSE_MS,
  CircuitBreaker,
  runWithFallback,
} from "@/lib/chat/fallback";
import { SlidingWindowLimiter, type DailyUsage } from "@/lib/chat/limits";
import type { ChatModel, ResolvedChat } from "@/lib/chat/model";
import { createChatService } from "@/lib/chat/service";
import { readChatConfig } from "@/lib/env";

vi.mock("server-only", () => ({}));

const user = (content: string): ChatMessage[] => [{ role: "user", content }];

// rules ປອມ (ບໍ່ອ່ານຂໍ້ມູນ) — ພຽງພໍທົດສອບຊັ້ນ fallback/limit
const rules: ChatModel = {
  mode: "rules",
  provider: "rules",
  async *run() {
    yield { type: "meta", mode: "rules", provider: "rules" };
    yield { type: "text", delta: "ຕອບດ້ວຍກົດ" };
    yield { type: "chips", chips: [] };
    yield { type: "done" };
  },
};

async function collect(it: AsyncIterable<ChatEvent>): Promise<ChatEvent[]> {
  const out: ChatEvent[] = [];
  for await (const e of it) out.push(e);
  return out;
}

class MemUsage implements DailyUsage {
  count = 0;
  async consume(limit: number) {
    if (this.count >= limit) return false;
    this.count += 1;
    return true;
  }
  async used() {
    return this.count;
  }
}

function setup(env: Record<string, string>, clock = { t: 1_000_000 }) {
  const config = readChatConfig(env);
  const now = () => clock.t;
  const fake = new FakeChatModel({ fail: config.fakeFail });
  const resolved: ResolvedChat =
    config.provider === "off"
      ? { configured: "off", model: null }
      : config.provider === "fake"
        ? { configured: "fake", model: fake }
        : { configured: "rules", model: rules };
  const usage = new MemUsage();
  const breaker = new CircuitBreaker(now);
  const svc = createChatService({
    resolve: () => resolved,
    config: () => config,
    rules,
    usage,
    breaker,
    spamLimiter: new SlidingWindowLimiter(60_000, now),
    aiLimiter: new SlidingWindowLimiter(60_000, now),
    now,
    timeoutMs: 200,
  });
  return { svc, usage, breaker, clock };
}

async function ask(s: ReturnType<typeof setup>, text = "hello", ip = "1.1.1.1") {
  const r = await s.svc.handle({ history: user(text), ip });
  if (r.kind !== "stream") throw new Error(`ຄາດ stream ແຕ່ໄດ້ ${r.kind}`);
  return collect(r.events);
}
const notice = (ev: ChatEvent[]) => ev.find((e) => e.type === "notice");
const meta = (ev: ChatEvent[]) => ev.filter((e) => e.type === "meta");

describe("service: fake ປົກກະຕິ", () => {
  it("ໂໝດ ai: meta ai ກ່ອນ ຈົບ done ບໍ່ມີ notice", async () => {
    const ev = await ask(setup({ CHAT_PROVIDER: "fake" }));
    expect(ev[0]).toEqual({ type: "meta", mode: "ai", provider: "fake" });
    expect(ev.at(-1)).toEqual({ type: "done" });
    expect(notice(ev)).toBeUndefined();
  });
});

describe("fallback: FAKE_FAIL=1", () => {
  it("ໄດ້ notice ai_fallback + ຄຳຕອບ rules + meta ເປັນ rules (ບໍ່ແມ່ນ error)", async () => {
    const ev = await ask(setup({ CHAT_PROVIDER: "fake", FAKE_FAIL: "1" }));
    expect(ev[0]).toEqual({ type: "meta", mode: "rules", provider: "rules" });
    expect(notice(ev)).toMatchObject({ type: "notice", code: "ai_fallback" });
    expect(ev.findIndex((e) => e.type === "notice")).toBe(1); // ຫຼັງ meta
    expect(ev.some((e) => e.type === "error")).toBe(false);
    expect(meta(ev)).toHaveLength(1);
    expect(ev.at(-1)).toEqual({ type: "done" });
    // ບໍ່ຮົ່ວຂໍ້ຄວາມ error ພາຍໃນຂອງ provider
    expect(JSON.stringify(notice(ev))).not.toContain("FAKE_FAIL");
  });

  it("ລົ້ມ 3 ຄັ້ງຕິດ → ພັກ AI 5 ນາທີ (ເວລາປອມ) ແລ້ວລອງໃໝ່", async () => {
    const s = setup({ CHAT_PROVIDER: "fake", FAKE_FAIL: "1" });
    for (let i = 0; i < 3; i++) await ask(s, "hello", `9.9.9.${i}`);
    expect(s.breaker.canTry()).toBe(false);
    // ຄັ້ງທີ 4: ບໍ່ລອງ AI (ໃຊ້ວັນຂອງ usage ບໍ່ເພີ່ມ) ແຕ່ຍັງຕອບ rules + notice
    const used = s.usage.count;
    const ev = await ask(s, "hello", "9.9.9.9");
    expect(ev[0]).toMatchObject({ mode: "rules" });
    expect(notice(ev)).toBeDefined();
    expect(s.usage.count).toBe(used);
    s.clock.t += BREAKER_PAUSE_MS - 1;
    expect(s.breaker.canTry()).toBe(false);
    s.clock.t += 1;
    expect(s.breaker.canTry()).toBe(true);
    await ask(s, "hello", "9.9.9.8"); // ລອງ AI ອີກຄັ້ງ (ລົ້ມ → ພັກອີກທັນທີ)
    expect(s.breaker.canTry()).toBe(false);
  });
});

describe("limit ຂອງໂໝດ AI", () => {
  it("request ທີ 6 ໃນ 1 ນາທີ (CHAT_RATE_PER_MIN=5) → rules + notice ບໍ່ແມ່ນ 429", async () => {
    const s = setup({ CHAT_PROVIDER: "fake" });
    for (let i = 0; i < 5; i++) expect(meta(await ask(s))[0]).toMatchObject({ mode: "ai" });
    const ev = await ask(s);
    expect(ev[0]).toMatchObject({ mode: "rules" });
    expect(notice(ev)).toMatchObject({ code: "ai_fallback" });
    // ຜ່ານ 1 ນາທີ → ກັບມາໃຊ້ AI
    s.clock.t += 60_001;
    expect(meta(await ask(s))[0]).toMatchObject({ mode: "ai" });
  });

  it("CHAT_DAILY_LIMIT=2 → ຄັ້ງທີ 3 ໃຊ້ rules", async () => {
    const s = setup({ CHAT_PROVIDER: "fake", CHAT_DAILY_LIMIT: "2", CHAT_RATE_PER_MIN: "100" });
    expect(meta(await ask(s))[0]).toMatchObject({ mode: "ai" });
    expect(meta(await ask(s))[0]).toMatchObject({ mode: "ai" });
    const ev = await ask(s);
    expect(ev[0]).toMatchObject({ mode: "rules" });
    expect(notice(ev)).toBeDefined();
    const st = await s.svc.status();
    expect(st).toMatchObject({ mode: "ai", aiAvailable: false, reason: "daily_limit" });
  });
});

describe("rules / off", () => {
  it("rules: spam > 60/ນາທີ/IP → rate_limited (429 ໃນ route)", async () => {
    const s = setup({});
    for (let i = 0; i < 60; i++) {
      expect((await s.svc.handle({ history: user("hello"), ip: "2.2.2.2" })).kind).toBe("stream");
    }
    const r = await s.svc.handle({ history: user("hello"), ip: "2.2.2.2" });
    expect(r).toMatchObject({ kind: "rate_limited" });
    // IP ອື່ນບໍ່ຖືກກະທົບ
    expect((await s.svc.handle({ history: user("hello"), ip: "3.3.3.3" })).kind).toBe("stream");
  });

  it("off → kind off + status available:false", async () => {
    const s = setup({ CHAT_PROVIDER: "off" });
    expect((await s.svc.handle({ history: user("hello"), ip: "1.1.1.1" })).kind).toBe("off");
    expect(await s.svc.status()).toMatchObject({
      provider: "off",
      available: false,
      aiAvailable: false,
    });
  });

  it("status: ບໍ່ມີ key/ຄ່າລັບ", async () => {
    const st = await setup({ CHAT_PROVIDER: "fake", GEMINI_API_KEY: "secret-xyz" }).svc.status();
    expect(JSON.stringify(st)).not.toContain("secret-xyz");
    expect(Object.keys(st).sort()).toEqual(["aiAvailable", "available", "mode", "provider", "reason"]);
  });
});

describe("runWithFallback ກໍລະນີພິເສດ", () => {
  const breaker = () => new CircuitBreaker(() => 0);
  const input = { history: user("hi") };

  it("timeout (AI ຄ້າງ) → fallback ເຫດຜົນ timeout", async () => {
    const hang: ChatModel = {
      mode: "ai",
      provider: "fake",
      async *run() {
        await new Promise(() => {});
        yield { type: "done" };
      },
    };
    const ev = await collect(
      runWithFallback({ primary: hang, rules, input, breaker: breaker(), timeoutMs: 30 }),
    );
    expect(notice(ev)).toMatchObject({ message: expect.stringContaining("ຕອບຊ້າເກີນໄປ") });
    expect(ev[0]).toMatchObject({ mode: "rules" });
  });

  it("quota → ເຫດຜົນໂຄຕ້າ; ລົ້ມຫຼັງສົ່ງ text ແລ້ວ → notice + ຄຳຕອບ rules ຕໍ່ທ້າຍ", async () => {
    const mid: ChatModel = {
      mode: "ai",
      provider: "fake",
      async *run() {
        yield { type: "meta", mode: "ai", provider: "fake" };
        yield { type: "text", delta: "ເຄິ່ງ" };
        throw new ChatProviderError("x", "quota");
      },
    };
    const ev = await collect(runWithFallback({ primary: mid, rules, input, breaker: breaker() }));
    expect(ev[0]).toMatchObject({ mode: "ai" });
    expect(ev[1]).toEqual({ type: "text", delta: "ເຄິ່ງ" });
    expect(notice(ev)).toMatchObject({ message: expect.stringContaining("ໂຄຕ້າໝົດ") });
    expect(ev.at(-1)).toEqual({ type: "done" });
  });

  it("ຜູ້ໃຊ້ຢຸດ (abort) → ບໍ່ fallback ບໍ່ນັບເປັນລົ້ມ", async () => {
    const ac = new AbortController();
    const b = breaker();
    const failing: ChatModel = {
      mode: "ai",
      provider: "fake",
      async *run() {
        ac.abort();
        throw new ChatProviderError("x", "failed");
      },
    };
    const ev = await collect(
      runWithFallback({ primary: failing, rules, input: { ...input, signal: ac.signal }, breaker: b }),
    );
    expect(ev).toEqual([]);
    for (let i = 0; i < 5; i++) expect(b.canTry()).toBe(true);
  });
});
