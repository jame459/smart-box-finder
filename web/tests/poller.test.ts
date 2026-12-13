import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPoller,
  pollDelay,
  POLL_BACKOFF_MS,
  type PollerDocument,
} from "@/lib/hooks/poller";

// document ປອມ: ຄວບຄຸມ visibilityState ແລະ ສົ່ງ event ເອງ
function fakeDoc() {
  const listeners = new Set<() => void>();
  const doc: PollerDocument & { setVisibility(v: "visible" | "hidden"): void } = {
    visibilityState: "visible",
    addEventListener: (_t, l) => void listeners.add(l),
    removeEventListener: (_t, l) => void listeners.delete(l),
    setVisibility(v) {
      doc.visibilityState = v;
      listeners.forEach((l) => l());
    },
  };
  return { doc, listeners };
}

const isObj = (j: unknown): j is { ok: true } => typeof j === "object" && j !== null;

// fetch ປອມ: ຄ້າງຈົນກວ່າຈະ resolve ເອງ ແລະ reject ດ້ວຍ AbortError ເມື່ອຖືກ abort
function pendingFetch() {
  const resolvers: Array<(r: Response) => void> = [];
  const fetchFn = vi.fn((_url: unknown, init?: RequestInit) => {
    return new Promise<Response>((resolve, reject) => {
      resolvers.push(resolve);
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("aborted", "AbortError")),
      );
    });
  });
  return { fetchFn: fetchFn as unknown as typeof fetch, calls: fetchFn, resolvers };
}

const okResponse = () => new Response(JSON.stringify({ ok: true }), { status: 200 });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("pollDelay", () => {
  it("backoff 10 → 20 → 40 → 60 ວິ ແລ້ວຄົງທີ່", () => {
    expect([0, 1, 2, 3, 4, 10].map(pollDelay)).toEqual([10_000, 20_000, 40_000, 60_000, 60_000, 60_000]);
    expect(POLL_BACKOFF_MS[0]).toBe(10_000);
  });
});

describe("createPoller — abort ທີ່ຕັ້ງໃຈບໍ່ແມ່ນຄວາມລົ້ມເຫຼວ", () => {
  it("ເຊື່ອງແທັບຂະນະ request ບິນ → ບໍ່ເອີ້ນ onFailure ແລະ ບໍ່ເພີ່ມ backoff", async () => {
    const { doc } = fakeDoc();
    const { fetchFn, calls } = pendingFetch();
    const onFailure = vi.fn();
    const onSuccess = vi.fn();
    const p = createPoller({ url: "/x", validate: isObj, onSuccess, onFailure, doc, fetchFn });
    p.start();
    expect(calls).toHaveBeenCalledTimes(1);

    doc.setVisibility("hidden"); // abort ຕັ້ງໃຈ
    await vi.advanceTimersByTimeAsync(0);
    expect(onFailure).not.toHaveBeenCalled();

    // ຢຸດ poll ຕະຫຼອດທີ່ເຊື່ອງ (ຜ່ານ 3 ນາທີ ກໍບໍ່ມີ fetch ໃໝ່)
    await vi.advanceTimersByTimeAsync(180_000);
    expect(calls).toHaveBeenCalledTimes(1);

    // ກັບມາ → fetch ທັນທີ
    doc.setVisibility("visible");
    expect(calls).toHaveBeenCalledTimes(2);
    p.stop();
  });

  it("ຫຼັງເຊື່ອງ-ສະແດງ ແລ້ວສຳເລັດ → onSuccess ແລະ ຮອບຖັດໄປ 10 ວິ (ບໍ່ມີ backoff ຄ້າງ)", async () => {
    const { doc } = fakeDoc();
    let n = 0;
    const calls: Array<AbortSignal | null | undefined> = [];
    const fetchFn = vi.fn((_u: unknown, init?: RequestInit) => {
      n += 1;
      calls.push(init?.signal);
      if (n === 1) {
        return new Promise<Response>((_res, rej) =>
          init?.signal?.addEventListener("abort", () => rej(new DOMException("a", "AbortError"))),
        );
      }
      return Promise.resolve(okResponse());
    }) as unknown as typeof fetch;
    const onFailure = vi.fn();
    const onSuccess = vi.fn();
    const p = createPoller({ url: "/x", validate: isObj, onSuccess, onFailure, doc, fetchFn });
    p.start();
    doc.setVisibility("hidden");
    await vi.advanceTimersByTimeAsync(0);
    doc.setVisibility("visible");
    await vi.advanceTimersByTimeAsync(0);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onFailure).not.toHaveBeenCalled();
    const before = n;
    await vi.advanceTimersByTimeAsync(9_999);
    expect(n).toBe(before);
    await vi.advanceTimersByTimeAsync(2);
    expect(n).toBe(before + 1);
    p.stop();
  });

  it("stop (unmount) ຂະນະ request ບິນ → ບໍ່ເອີ້ນ onFailure/onSuccess", async () => {
    const { doc, listeners } = fakeDoc();
    const { fetchFn } = pendingFetch();
    const onFailure = vi.fn();
    const onSuccess = vi.fn();
    const p = createPoller({ url: "/x", validate: isObj, onSuccess, onFailure, doc, fetchFn });
    p.start();
    p.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(onFailure).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(listeners.size).toBe(0);
  });

  it("refresh ຂະນະ request ເກົ່າບິນ → request ເກົ່າຖືກ abort ແບບງຽບ", async () => {
    const { doc } = fakeDoc();
    const { fetchFn, calls } = pendingFetch();
    const onFailure = vi.fn();
    const p = createPoller({ url: "/x", validate: isObj, onSuccess: vi.fn(), onFailure, doc, fetchFn });
    p.start();
    p.refresh();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveBeenCalledTimes(2);
    expect(onFailure).not.toHaveBeenCalled();
    p.stop();
  });
});

describe("createPoller — ຄວາມລົ້ມເຫຼວຈິງຍັງນັບ", () => {
  it("HTTP 500 → onFailure + ຮອບຖັດໄປຫ່າງ 20 ວິ", async () => {
    const { doc } = fakeDoc();
    const fetchFn = vi.fn(() =>
      Promise.resolve(new Response("x", { status: 500 })),
    ) as unknown as typeof fetch;
    const onFailure = vi.fn();
    const p = createPoller({ url: "/x", validate: isObj, onSuccess: vi.fn(), onFailure, doc, fetchFn });
    p.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(onFailure).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    p.stop();
  });

  it("request ຄ້າງເກີນ timeout 10 ວິ → ນັບເປັນ failure", async () => {
    const { doc } = fakeDoc();
    const { fetchFn } = pendingFetch();
    const onFailure = vi.fn();
    const p = createPoller({ url: "/x", validate: isObj, onSuccess: vi.fn(), onFailure, doc, fetchFn });
    p.start();
    await vi.advanceTimersByTimeAsync(10_001);
    expect(onFailure).toHaveBeenCalledTimes(1);
    p.stop();
  });

  it("ຮູບຮ່າງ JSON ຜິດ → failure", async () => {
    const { doc } = fakeDoc();
    const fetchFn = vi.fn(() => Promise.resolve(new Response("null", { status: 200 }))) as unknown as typeof fetch;
    const onFailure = vi.fn();
    const p = createPoller({ url: "/x", validate: isObj, onSuccess: vi.fn(), onFailure, doc, fetchFn });
    p.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(onFailure).toHaveBeenCalledTimes(1);
    p.stop();
  });
});
