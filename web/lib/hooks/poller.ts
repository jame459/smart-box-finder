// ແກນຂອງການ poll (ບໍ່ຜູກກັບ React ເພື່ອທົດສອບໄດ້): ຈັດຮອບ, backoff, ຢຸດເມື່ອແທັບເຊື່ອງ
// ກົດສຳຄັນ: abort ທີ່ເຮົາຕັ້ງໃຈ (ເຊື່ອງແທັບ / ປິດໜ້າ / ຖືກແທນດ້ວຍ request ໃໝ່) ບໍ່ນັບເປັນຄວາມລົ້ມເຫຼວ
// — ບໍ່ເພີ່ມ backoff ແລະ ບໍ່ໝາຍ "ຂໍ້ມູນເກົ່າ"; ສະເພາະ timeout / ເຄືອຂ່າຍພັງ / HTTP ຜິດ ເທົ່ານັ້ນທີ່ນັບ

// ໄລຍະ poll ປົກກະຕິ 10 ວິ; ຜິດພາດຕິດກັນ → ຫ່າງອອກ 10 → 20 → 40 → 60 ວິ (ຫົວຂໍ້ 2.7 ຂອງແຜນ)
export const POLL_BACKOFF_MS = [10_000, 20_000, 40_000, 60_000] as const;
export const REQUEST_TIMEOUT_MS = 10_000;

export function pollDelay(failures: number): number {
  return POLL_BACKOFF_MS[Math.min(failures, POLL_BACKOFF_MS.length - 1)];
}

// ສ່ວນຂອງ document ທີ່ໃຊ້ (ແທນດ້ວຍຕົວປອມໄດ້ໃນ test)
export type PollerDocument = {
  visibilityState: string;
  addEventListener(type: "visibilitychange", listener: () => void): void;
  removeEventListener(type: "visibilitychange", listener: () => void): void;
};

export type PollerOptions<T> = {
  url: string;
  validate: (json: unknown) => json is T;
  onSuccess: (data: T) => void;
  onFailure: () => void;
  doc?: PollerDocument;
  fetchFn?: typeof fetch;
};

export type Poller = {
  start: () => void;
  stop: () => void;
  refresh: () => void;
};

export function createPoller<T>(opts: PollerOptions<T>): Poller {
  const doc = opts.doc ?? document;
  const fetchFn = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  let stopped = false;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // request ທີ່ກຳລັງບິນ — ຕັ້ງເປັນ undefined ກ່ອນ abort ຕັ້ງໃຈ ເພື່ອໃຫ້ catch ຮູ້ວ່າບໍ່ແມ່ນຄວາມລົ້ມເຫຼວ
  let controller: AbortController | undefined;

  const stopTimer = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };

  // abort ແບບຕັ້ງໃຈ (ບໍ່ນັບເປັນ error)
  const abortInFlight = () => {
    const c = controller;
    controller = undefined;
    c?.abort();
  };

  const schedule = () => {
    stopTimer();
    // ແທັບຖືກເຊື່ອງ → ບໍ່ຕັ້ງຮອບ (visibilitychange ຈະເລີ່ມໃໝ່)
    if (stopped || doc.visibilityState === "hidden") return;
    timer = setTimeout(() => void tick(), pollDelay(failures));
  };

  async function tick() {
    stopTimer();
    abortInFlight();
    const current = new AbortController();
    controller = current;
    const timeout = setTimeout(() => current.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetchFn(opts.url, { cache: "no-store", signal: current.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json: unknown = await response.json();
      if (!opts.validate(json)) throw new Error("bad shape");
      if (stopped || controller !== current) return;
      failures = 0;
      opts.onSuccess(json);
    } catch {
      // ຖືກແທນ/ຢຸດແບບຕັ້ງໃຈ → ບໍ່ແມ່ນຄວາມລົ້ມເຫຼວ
      if (stopped || controller !== current) return;
      failures += 1;
      opts.onFailure();
    } finally {
      clearTimeout(timeout);
    }
    if (!stopped && controller === current) schedule();
  }

  const onVisibility = () => {
    if (doc.visibilityState === "hidden") {
      stopTimer();
      abortInFlight();
    } else {
      void tick();
    }
  };

  return {
    start() {
      doc.addEventListener("visibilitychange", onVisibility);
      void tick();
    },
    stop() {
      stopped = true;
      stopTimer();
      abortInFlight();
      doc.removeEventListener("visibilitychange", onVisibility);
    },
    refresh() {
      void tick();
    },
  };
}
