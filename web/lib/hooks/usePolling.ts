"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPoller, type Poller } from "@/lib/hooks/poller";
import { loadPollCache, savePollCache } from "@/lib/hooks/pollCache";

export { POLL_BACKOFF_MS, pollDelay } from "@/lib/hooks/poller";

export type PollingState<T> = {
  data: T | null; // ຂໍ້ມູນລ່າສຸດທີ່ໂຫຼດສຳເລັດ (ຜິດພາດບໍ່ລ້າງຂອງເກົ່າ)
  error: boolean; // ການໂຫຼດຄັ້ງຫຼ້າສຸດຜິດພາດ
  loaded: boolean; // ໂຫຼດຄັ້ງທຳອິດສຳເລັດ ຫຼື ຜິດພາດແລ້ວ
  receivedAt: number | null; // ເວລາ (ms, ໂມງເຄື່ອງນີ້) ທີ່ໄດ້ຮັບຂໍ້ມູນລ່າສຸດ
  now: number; // ໂມງທີ່ເດີນທຸກວິ (ໃຊ້ຄຳນວນ "X ວິກ່ອນ") — ກ່ອນໂຫຼດ = 0
  refresh: () => void; // ໂຫຼດທັນທີ (ປຸ່ມ "ລອງໃໝ່")
};

// ດຶງ JSON ຈາກ url ເປັນຮອບ: ຢຸດເມື່ອແທັບຖືກເຊື່ອງ, ໂຫຼດທັນທີເມື່ອກັບມາ, ບໍ່ລ້າງຂໍ້ມູນເກົ່າເມື່ອຜິດພາດ
// (ຕັ້ງຮອບ/backoff ຢູ່ lib/hooks/poller.ts)
//
// cacheKey (ບໍ່ບັງຄັບ): ເກັບຜົນສຳເລັດລ່າສຸດໃນ localStorage; ຖ້າໂຫຼດຄັ້ງທຳອິດລົ້ມ (ອອບລາຍ / ເຊີບເວີຕໍ່ບໍ່ໄດ້)
// ແລະ ມີ cache → ໃຊ້ຂໍ້ມູນ cache ພ້ອມ error = true (ສະແດງ "ຂໍ້ມູນເກົ່າ" + ເວລາທີ່ໄດ້ຂໍ້ມູນນັ້ນ)
export function usePolling<T>(
  url: string,
  validate: (json: unknown) => json is T,
  cacheKey?: string,
): PollingState<T> {
  const [state, setState] = useState<{
    data: T | null;
    error: boolean;
    loaded: boolean;
    receivedAt: number | null;
  }>({ data: null, error: false, loaded: false, receivedAt: null });
  const [now, setNow] = useState(0);
  const pollerRef = useRef<Poller | null>(null);

  useEffect(() => {
    const poller = createPoller<T>({
      url,
      validate,
      onSuccess: (data) => {
        const receivedAt = Date.now();
        if (cacheKey) savePollCache(cacheKey, data, receivedAt);
        setState({ data, error: false, loaded: true, receivedAt });
      },
      // ຄົງ data ເກົ່າໄວ້ ແຕ່ໝາຍວ່າຜິດພາດ; ຍັງບໍ່ເຄີຍໄດ້ຂໍ້ມູນໃນຮອບນີ້ → ລອງໃຊ້ cache
      onFailure: () =>
        setState((s) => {
          if (s.data !== null || !cacheKey) return { ...s, error: true, loaded: true };
          const cached = loadPollCache(cacheKey, validate);
          return cached
            ? { data: cached.data, error: true, loaded: true, receivedAt: cached.receivedAt }
            : { ...s, error: true, loaded: true };
        }),
    });
    pollerRef.current = poller;
    poller.start();
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      poller.stop();
      clearInterval(clock);
    };
    // validate ຄວນເປັນຟັງຊັນຄົງທີ່ (ປະກາດນອກ component)
  }, [url, validate, cacheKey]);

  const refresh = useCallback(() => pollerRef.current?.refresh(), []);
  return { ...state, now, refresh };
}
