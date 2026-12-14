"use client";

import { ChevronRight, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { SimulatedChip } from "@/components/SimulatedChip";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCards, TABLE_CLASS, TABLE_WRAP, TD_CLASS, TH_CLASS } from "@/components/ui/StatCards";
import { TextField } from "@/components/ui/TextField";
import { formatDateTime } from "@/lib/format";
import { findSlotForBox, type BoxSlotInfo } from "@/lib/slotLookup";
import { GROUP_CLASSES, STATUS_META } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";
import type { Box, SlotView } from "@/lib/types";

type Load =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; boxes: Box[]; query: string };

// ສະຖານະການອ່ານຊັ້ນວາງ — ແຍກ "ກຳລັງໂຫຼດ / ອ່ານບໍ່ໄດ້" ອອກຈາກ "ບໍ່ຢູ່ຊັ້ນ" (ຮອບ 5)
type SlotsLoad =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; slots: SlotView[] };

// ຂໍ້ມູນຊ່ອງຂອງແຖວ: ກຳລັງໂຫຼດ / ອ່ານບໍ່ໄດ້ / ອ່ານໄດ້ (info = null ຄື ບໍ່ຢູ່ຊັ້ນ)
type RowSlot = { kind: "loading" } | { kind: "error" } | { kind: "ready"; info: BoxSlotInfo | null };

const SEARCH_DELAY_MS = 250;

// ລາຍການກ່ອງ: ຄົ້ນຫາ (ລະຫັດ/ຊື່ລາວ) + ຊ່ອງທີ່ຢູ່ (ຖ້າຮູ້ — ອ່ານຈາກ /api/slots ຄັ້ງດຽວ ບໍ່ poll)
export function BoxList() {
  const [q, setQ] = useState("");
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [slots, setSlots] = useState<SlotsLoad>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  // ຊ່ອງ: ອ່ານບໍ່ໄດ້ → ແຖວສະແດງ "ບໍ່ຮູ້ຊ່ອງ" (ບໍ່ແມ່ນ "ບໍ່ຢູ່ຊັ້ນ"); ລາຍການກ່ອງຍັງໃຊ້ໄດ້
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/slots", { cache: "no-store", signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { slots?: SlotView[] } | null) => {
        if (j && Array.isArray(j.slots)) setSlots({ kind: "ready", slots: j.slots });
        else setSlots({ kind: "error" });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSlots({ kind: "error" });
      });
    return () => controller.abort();
  }, [attempt]);

  // ຄົ້ນຫາແບບ debounce; request ເກົ່າຖືກຍົກເລີກ
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const res = await fetch(`/api/boxes?q=${encodeURIComponent(q.trim())}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = (await res.json()) as { boxes?: Box[] };
          if (!Array.isArray(json.boxes)) throw new Error("bad shape");
          setLoad({ kind: "ready", boxes: json.boxes, query: q.trim() });
        } catch {
          if (!controller.signal.aborted) setLoad({ kind: "error" });
        }
      },
      q === "" ? 0 : SEARCH_DELAY_MS,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, attempt]);

  const retry = useCallback(() => {
    setLoad({ kind: "loading" });
    setSlots({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  function rowSlot(code: string): RowSlot {
    if (slots.kind !== "ready") return { kind: slots.kind };
    return { kind: "ready", info: findSlotForBox(slots.slots, code) };
  }

  return (
    <main className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4 p-4">
      <div className="relative">
        <TextField
          label={TEXT.boxes.searchLabel}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoComplete="off"
          className="w-full pl-11"
        />
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3.5 left-3.5 size-5 text-muted-fg"
        />
      </div>

      {load.kind === "loading" ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : null}

      {load.kind === "error" ? (
        <EmptyState
          eye="offline"
          title={TEXT.boxes.loadError}
          description={TEXT.rack.loadErrorDesc}
          action={<Button onClick={retry}>{TEXT.common.retry}</Button>}
        />
      ) : null}

      {load.kind === "ready" && load.boxes.length === 0 ? (
        load.query === "" ? (
          <EmptyState
            eye="neutral"
            title={TEXT.boxes.emptyTitle}
            description={TEXT.boxes.emptyDesc}
          />
        ) : (
          <EmptyState
            eye="neutral"
            title={TEXT.boxes.noResultTitle}
            description={TEXT.boxes.noResultDesc}
          />
        )
      ) : null}

      {load.kind === "ready" && load.boxes.length > 0 ? (
        <ul
          aria-label={TEXT.boxes.listLabel}
          className="flex flex-col rounded-card border-2 border-border bg-card md:grid md:grid-cols-2 md:gap-3 md:rounded-none md:border-0 md:bg-transparent xl:hidden"
        >
          {load.boxes.map((box) => (
            <li
              key={box.code}
              className="border-b-2 border-muted last:border-b-0 md:overflow-hidden md:rounded-card md:border-2 md:border-border md:bg-card md:last:border-b-2"
            >
              <BoxRow box={box} slot={rowSlot(box.code)} />
            </li>
          ))}
        </ul>
      ) : null}

      {load.kind === "ready" && load.boxes.length > 0 ? (
        <>
          <StatCards
            label={TEXT.boxes.listLabel}
            stats={[
              { key: "total", label: TEXT.responsive.stat.boxesTotal, value: load.boxes.length },
              {
                key: "onShelf",
                label: TEXT.responsive.stat.onShelf,
                value: slots.kind === "ready" ? load.boxes.filter((b) => findSlotForBox(slots.slots, b.code)).length : "—",
                tone: "ok",
              },
              {
                key: "notOnShelf",
                label: TEXT.responsive.stat.notOnShelf,
                value: slots.kind === "ready" ? load.boxes.filter((b) => !findSlotForBox(slots.slots, b.code)).length : "—",
              },
            ]}
          />
          <div className={TABLE_WRAP}>
            <table className={TABLE_CLASS}>
              <caption className="sr-only">{TEXT.boxes.listLabel}</caption>
              <thead>
                <tr>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.name}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.code}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.slot}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.created}</th>
                </tr>
              </thead>
              <tbody>
                {load.boxes.map((box) => {
                  const rs = rowSlot(box.code);
                  const info = rs.kind === "ready" ? rs.info : null;
                  return (
                    <tr key={box.code}>
                      <td className={TD_CLASS}>
                        <Link href={`/boxes/${encodeURIComponent(box.code)}`} className="sb-press inline-flex min-h-11 min-w-11 items-center font-semibold underline underline-offset-4">
                          {box.name}
                        </Link>
                      </td>
                      <td className={`${TD_CLASS} sb-code`}>{box.code}</td>
                      <td className={TD_CLASS}>
                        {rs.kind === "loading" ? (
                          <span className="text-muted-fg">{TEXT.boxes.slotChecking}</span>
                        ) : rs.kind === "error" ? (
                          <span className="text-muted-fg">{TEXT.boxes.slotUnreadable}</span>
                        ) : info ? (
                          <span className={`inline-flex min-h-8 items-center rounded-full border-2 px-3 text-sm font-semibold ${GROUP_CLASSES[STATUS_META[info.status].group]}`}>
                            {TEXT.boxes.slotLabel} {info.slot} · {TEXT.status[info.status]}
                          </span>
                        ) : (
                          <span className="inline-flex min-h-8 items-center rounded-full border-2 border-st-empty-border bg-st-empty-bg px-3 text-sm font-semibold text-st-empty-fg">
                            {TEXT.boxes.notOnShelf}
                          </span>
                        )}
                        {info?.source === "mock" ? <SimulatedChip className="ml-2 text-muted-fg" /> : null}
                      </td>
                      <td className={`${TD_CLASS} text-muted-fg`}>{formatDateTime(box.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <LinkButton href="/register" className="mt-auto min-h-14 w-full md:w-fit md:self-end md:px-8">
        <Plus aria-hidden="true" className="size-5" />
        {TEXT.boxes.register}
      </LinkButton>
    </main>
  );
}

function BoxRow({ box, slot }: { box: Box; slot: RowSlot }) {
  const info = slot.kind === "ready" ? slot.info : null;
  return (
    <Link
      href={`/boxes/${encodeURIComponent(box.code)}`}
      className="sb-press flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2"
    >
      {/* ຟອນໃຫຍ່ (200%) → ປ້າຍລົງແຖວໃໝ່ ແທນການບີບຊື່ໃຫ້ຫັກເປັນແນວຕັ້ງ */}
      <span className="min-w-[min(10rem,100%)] flex-1 leading-[1.4]">
        <span className="block wrap-break-word">{box.name}</span>
        <span className="sb-code block truncate text-sm text-muted-fg">{box.code}</span>
      </span>
      <span className="ml-auto flex min-w-0 max-w-full flex-col items-end gap-1">
        {slot.kind === "loading" ? (
          <span
            aria-busy="true"
            className="inline-flex min-h-8 max-w-full items-center rounded-full border-2 py-0.5 text-center border-dashed border-border px-3 text-sm leading-[1.4] text-muted-fg"
          >
            {TEXT.boxes.slotChecking}
          </span>
        ) : slot.kind === "error" ? (
          <span className="inline-flex min-h-8 max-w-full items-center rounded-full border-2 py-0.5 text-center border-dashed border-st-neutral-border bg-st-neutral-bg px-3 text-sm leading-[1.4] font-semibold text-st-neutral-fg">
            {TEXT.boxes.slotUnreadable}
          </span>
        ) : info ? (
          <span
            className={`inline-flex min-h-8 max-w-full items-center rounded-full border-2 py-0.5 text-center px-3 text-sm leading-[1.4] font-semibold ${GROUP_CLASSES[STATUS_META[info.status].group]}`}
          >
            {TEXT.boxes.slotLabel} {info.slot} · {TEXT.status[info.status]}
          </span>
        ) : (
          <span className="inline-flex min-h-8 max-w-full items-center rounded-full border-2 py-0.5 text-center border-st-empty-border bg-st-empty-bg px-3 text-sm leading-[1.4] font-semibold text-st-empty-fg">
            {TEXT.boxes.notOnShelf}
          </span>
        )}
        {info?.source === "mock" ? <SimulatedChip className="text-muted-fg" /> : null}
      </span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-fg" />
    </Link>
  );
}
