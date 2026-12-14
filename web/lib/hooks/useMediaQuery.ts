"use client";

import { useCallback, useSyncExternalStore } from "react";

// ກົງກັບ media query ບໍ (ຝັ່ງ server = false) — ໃຊ້ຕັດສິນວ່າຈະ mount ແລະ ດຶງຂໍ້ມູນຂອງສ່ວນທີ່ສະແດງສະເພາະຈໍໃຫຍ່ (panel ຂວາ/ແຖບສະຫຼຸບ)
// ເພື່ອໃຫ້ມືຖືບໍ່ມີ request ເພີ່ມ ແລະ ບໍ່ປ່ຽນຫຍັງ; ຫົວ rem ຂອງ media query ຕາມຟອນຂອງ browser ເຊັ່ນດຽວກັບ breakpoint ຂອງ Tailwind
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

// ຄ່າຄົງທີ່ຂອງ breakpoint (ກົງກັບ md/lg ຂອງ Tailwind: 48rem / 64rem)
export const MQ_TABLET_PORTRAIT = "(min-width: 48rem) and (max-width: 63.999rem)";
export const MQ_LG = "(min-width: 64rem)";
