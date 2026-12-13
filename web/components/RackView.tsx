"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ConnectionStatus } from "@/components/ConnectionStatus";
import { EmptyState } from "@/components/EmptyState";
import { Mascot } from "@/components/Mascot";
import { RackGrid } from "@/components/RackGrid";
import { RackSkeleton } from "@/components/RackSkeleton";
import { RackSummary } from "@/components/RackSummary";
import { TopBarPortal } from "@/components/ShellFrame";
import { SlotDetailSheet } from "@/components/SlotDetailSheet";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { formatAge, formatClock } from "@/lib/format";
import { useOnline } from "@/lib/hooks/useOnline";
import { usePolling } from "@/lib/hooks/usePolling";
import { isSlotsResponse } from "@/lib/slotsResponse";
import { countSimulated } from "@/lib/slotSummary";
import { TEXT } from "@/lib/text";
import type { SlotsResponse, SlotView } from "@/lib/types";

// key ຂອງ cache ຊັ້ນວາງໃນ localStorage (v1 = ຮູບແບບ SlotsResponse ປັດຈຸບັນ)
const SLOTS_CACHE_KEY = "sbf-slots-cache-v1";

// ໜ້າຊັ້ນວາງ: poll /api/slots ທຸກ 10 ວິ, ສະແດງສະຫຼຸບ + 6 ບັດ + sheet ລາຍລະອຽດ
// ອອບລາຍ / ເຊີບເວີຕໍ່ບໍ່ໄດ້ → ໃຊ້ຂໍ້ມູນ cache ລ່າສຸດ ພ້ອມເວລາ + ປ້າຍ "ຂໍ້ມູນເກົ່າ" (ຈໍ ⑧ ຂອງ mockup)
export function RackView() {
  const { data, error, loaded, receivedAt, now, refresh } = usePolling<SlotsResponse>(
    "/api/slots",
    isSlotsResponse,
    SLOTS_CACHE_KEY,
  );
  const [selected, setSelected] = useState<number | null>(null);
  const online = useOnline();

  // ເນັດກັບມາ → ໂຫຼດທັນທີ (ບໍ່ລໍຮອບ poll ທີ່ອາດຫ່າງເຖິງ 60 ວິ)
  const wasOnline = useRef(online);
  useEffect(() => {
    if (online && !wasOnline.current) refresh();
    wasOnline.current = online;
  }, [online, refresh]);

  // ເວລາປັດຈຸບັນ ບໍ່ໃຫ້ຕ່ຳກວ່າເວລາທີ່ໄດ້ຮັບຂໍ້ມູນ (ກ່ອນ interval ທຳອິດ now = 0)
  const nowMs = Math.max(now, receivedAt ?? 0);

  // ອາຍຸຂໍ້ມູນຊ່ອງ = (ເວລາ server ຕອນອ່ານ − ເວລາຂອງຂໍ້ມູນ) + ເວລາທີ່ຜ່ານໄປຕັ້ງແຕ່ໄດ້ຮັບ
  // (ຄິດຈາກເວລາ server ທັງຄູ່ ເພື່ອບໍ່ໃຫ້ໂມງມືຖືທີ່ເລື່ອນຜິດມາກະທົບ)
  const ageOf = useCallback(
    (slot: SlotView): number | null => {
      if (!data || !slot.updatedAt) return null;
      const server = Date.parse(data.fetchedAt) - Date.parse(slot.updatedAt);
      if (Number.isNaN(server)) return null;
      return server + (receivedAt !== null ? nowMs - receivedAt : 0);
    },
    [data, receivedAt, nowMs],
  );

  if (!data) {
    // ຍັງບໍ່ໄດ້ຂໍ້ມູນເລີຍ: ກຳລັງໂຫຼດ → skeleton; ຜິດພາດ → ຂໍ້ຄວາມ + ລອງໃໝ່ (ບໍ່ມີຈໍຂາວ)
    return (
      <main className="p-4" aria-busy={!loaded}>
        {loaded && error ? (
          <EmptyState
            eye="offline"
            title={online ? TEXT.rack.loadErrorTitle : TEXT.offline.noCacheTitle}
            description={online ? TEXT.rack.loadErrorDesc : TEXT.offline.noCacheDesc}
            action={<Button onClick={refresh}>{TEXT.common.retry}</Button>}
          />
        ) : (
          <RackSkeleton />
        )}
      </main>
    );
  }

  const simulated = countSimulated(data.slots);
  const reasons = Array.from(
    new Set(
      data.slots
        .filter((s) => s.source === "mock" && s.reason)
        .map((s) => s.reason as string),
    ),
  );
  const selectedSlot = data.slots.find((s) => s.slot === selected) ?? null;
  const offline = !online;
  // ເວລາທີ່ໄດ້ຮັບຂໍ້ມູນທີ່ກຳລັງສະແດງ (ຖ້າມາຈາກ cache = ເວລາຂອງຄັ້ງກ່ອນ)
  const shownAt = receivedAt !== null ? ` — ${TEXT.offline.showingAt} ${formatClock(receivedAt)}` : "";

  return (
    <main className="flex flex-col gap-3 p-4">
      <TopBarPortal>
        <ConnectionStatus
          error={error}
          offline={offline}
          simulated={simulated}
          total={data.slots.length}
        />
      </TopBarPortal>

      {offline ? (
        <Banner tone="offline">
          {TEXT.offline.banner}
          {shownAt}
        </Banner>
      ) : error ? (
        <Banner
          tone="warn"
          action={
            <Button variant="secondary" onClick={refresh}>
              {TEXT.common.retry}
            </Button>
          }
        >
          {TEXT.rack.staleBanner}
          {shownAt}
        </Banner>
      ) : null}

      {offline ? (
        // ອອບລາຍ: ແທນສະຫຼຸບດ້ວຍ mascot ນ້ອຍ + ຂໍ້ຄວາມ (ຕາມ mockup ⑧) — ຕົວເລກສະຫຼຸບຈາກຂໍ້ມູນເກົ່າອາດເຂົ້າໃຈຜິດ
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <Mascot eye="offline" size="md" />
          <p className="text-sm text-muted-fg">{TEXT.offline.waiting}</p>
        </div>
      ) : (
        <RackSummary slots={data.slots} />
      )}
      {/* ບໍ່ໃຊ້ opacity ຈາງບັດ (ເຮັດໃຫ້ contrast ຕົກ) — chip + banner ບອກສະຖານະອອບລາຍແລ້ວ */}
      <RackGrid slots={data.slots} ageOf={ageOf} onSelect={setSelected} />
      {offline ? (
        <Button variant="secondary" onClick={refresh}>
          {TEXT.common.retry}
        </Button>
      ) : null}

      {simulated > 0 ? (
        <Banner tone="info">
          {TEXT.rack.simulatedOf} {simulated}/{data.slots.length} {TEXT.rack.unit}
          {reasons.length > 0 ? ` — ${reasons.join(" · ")}` : ""}
        </Banner>
      ) : null}

      <p data-updated-ago className="text-sm leading-[1.7] text-muted-fg">
        {TEXT.rack.updatedAgo}{" "}
        {formatAge(receivedAt !== null ? nowMs - receivedAt : 0)} {TEXT.rack.ago}
      </p>

      <SlotDetailSheet
        slot={selectedSlot}
        ageMs={selectedSlot ? ageOf(selectedSlot) : null}
        onClose={() => setSelected(null)}
      />
    </main>
  );
}
