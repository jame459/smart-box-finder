// ຊັ້ນ fallback (ຫົວຂໍ້ 3.2): AI ລົ້ມ/ໝົດໂຄຕ້າ/timeout → ຕອບຂໍ້ຄວາມນັ້ນດ້ວຍກົດ + notice (ບໍ່ແມ່ນ error)
// ບໍ່ອ່ານໄຟລ໌ ບໍ່ອອກເນັດ — ຮັບ model ເຂົ້າມາ
import { ChatProviderError } from "@/lib/chat/errors";
import type { ChatEvent, ChatMessage } from "@/lib/chat/events";
import type { ChatModel } from "@/lib/chat/model";
import { TEXT } from "@/lib/text";

export const BREAKER_THRESHOLD = 3; // ລົ້ມຕິດກັນ 3 ຄັ້ງ
export const BREAKER_PAUSE_MS = 5 * 60_000; // ພັກ 5 ນາທີ
export const AI_TIMEOUT_MS = 15_000;

export type FallbackReason = keyof typeof TEXT.chat.fallbackReason;

// circuit breaker: ລົ້ມ 3 ຄັ້ງຕິດ → ພັກ AI 5 ນາທີ ແລ້ວລອງໃໝ່ (ລົ້ມອີກ 1 ຄັ້ງ = ພັກອີກ)
export class CircuitBreaker {
  private failures = 0;
  private openUntil = 0;

  constructor(private readonly now: () => number = Date.now) {}

  canTry(): boolean {
    return this.now() >= this.openUntil;
  }

  success(): void {
    this.failures = 0;
    this.openUntil = 0;
  }

  failure(): void {
    this.failures += 1;
    if (this.failures >= BREAKER_THRESHOLD) {
      this.openUntil = this.now() + BREAKER_PAUSE_MS;
      // ຫຼັງພັກ ລອງໄດ້ 1 ຄັ້ງ — ຖ້າລົ້ມອີກຈະພັກອີກທັນທີ
      this.failures = BREAKER_THRESHOLD - 1;
    }
  }
}

// ຕອບດ້ວຍກົດ ພ້ອມ notice ຫຼັງ event meta (meta ຕ້ອງເປັນ event ທຳອິດສະເໝີ)
export async function* rulesWithNotice(
  rules: ChatModel,
  input: { history: ChatMessage[]; signal?: AbortSignal },
  reason: FallbackReason,
): AsyncGenerator<ChatEvent> {
  let noticed = false;
  for await (const e of rules.run(input)) {
    yield e;
    if (!noticed && e.type === "meta") {
      noticed = true;
      yield {
        type: "notice",
        code: "ai_fallback",
        message: TEXT.chat.fallbackNotice(TEXT.chat.fallbackReason[reason]),
      };
    }
  }
}

function reasonOf(e: unknown): FallbackReason {
  return e instanceof ChatProviderError ? e.kind : "failed";
}

async function nextWithTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new ChatProviderError("timeout", "timeout")),
      Math.max(1, ms),
    );
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// ຮັນ AI; ຖ້າລົ້ມກ່ອນມີເນື້ອໃນ (text/card/chips) → ຖິ້ມ event ທີ່ຖືຄ້າງ (meta/tool) ແລ້ວຕອບດ້ວຍກົດ
// ຖ້າລົ້ມຫຼັງເລີ່ມສົ່ງເນື້ອໃນແລ້ວ → ສົ່ງ notice + ຄຳຕອບດ້ວຍກົດຕໍ່ທ້າຍ (meta ໃໝ່ = ໂໝດກົດ)
export async function* runWithFallback(opts: {
  primary: ChatModel;
  rules: ChatModel;
  input: { history: ChatMessage[]; signal?: AbortSignal };
  breaker: CircuitBreaker;
  timeoutMs?: number;
  now?: () => number;
}): AsyncGenerator<ChatEvent> {
  const { primary, rules, input, breaker } = opts;
  const now = opts.now ?? Date.now;
  const deadline = now() + (opts.timeoutMs ?? AI_TIMEOUT_MS);
  const pending: ChatEvent[] = [];
  let committed = false;
  const iterator = primary.run(input)[Symbol.asyncIterator]();
  try {
    for (;;) {
      const r = await nextWithTimeout(iterator.next(), deadline - now());
      if (r.done) break;
      const e = r.value;
      if (e.type === "error" && !committed) throw new ChatProviderError(e.message, "failed");
      if (e.type === "meta" || e.type === "tool") {
        if (committed) yield e;
        else pending.push(e);
        continue;
      }
      if (!committed) {
        committed = true;
        yield* pending;
        pending.length = 0;
      }
      yield e;
    }
    // ຈົບປົກກະຕິ (ອາດບໍ່ມີເນື້ອໃນ ມີແຕ່ meta/done)
    if (!committed) yield* pending;
    breaker.success();
  } catch (e) {
    void iterator.return?.().catch(() => undefined);
    if (input.signal?.aborted) return; // ຜູ້ໃຊ້ປິດ/ຢຸດ — ບໍ່ນັບເປັນຄວາມລົ້ມເຫຼວ
    breaker.failure();
    yield* rulesWithNotice(rules, input, reasonOf(e));
  }
}
