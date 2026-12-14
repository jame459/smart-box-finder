"use client";

import { ChevronRight, OctagonAlert, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useAlerts } from "@/components/AlertsFeed";
import { SimulatedChip } from "@/components/SimulatedChip";
import { usePolling } from "@/lib/hooks/usePolling";
import { isSlotsResponse, SLOTS_CACHE_KEY } from "@/lib/slotsResponse";
import { countSimulated, summarizeSlots } from "@/lib/slotSummary";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";
import type { SlotsResponse } from "@/lib/types";

const U = TEXT.chat.ui;

// ສະຫຼຸບສັ້ນໆໃນໜ້າທັກທາຍ `/`: ຊັ້ນວາງ (ມີກ່ອງ/ຫວ່າງ/ບັນຫາ) + ບັດ "ແຈ້ງເຕືອນ N ລາຍການ" ເມື່ອ N > 0
// ໂຕເລກມາຈາກ /api/slots ແລະ /api/alerts (server) ເທົ່ານັ້ນ; ອອບລາຍໃຊ້ cache ຊັ້ນວາງຄືໜ້າ /shelf
export function GreetingGlance() {
  const { data } = usePolling<SlotsResponse>("/api/slots", isSlotsResponse, SLOTS_CACHE_KEY);
  const alerts = useAlerts();
  const count = alerts.data?.count ?? 0;
  const anyOut = alerts.data?.alerts.some((a) => a.kind === "out") ?? false;
  const summary = data ? summarizeSlots(data.slots) : null;
  const simulated = data ? countSimulated(data.slots) : 0;
  const tiles = summary
    ? [
        { key: "hasBox", label: TEXT.rack.hasBox, value: summary.hasBox, bad: false },
        { key: "empty", label: TEXT.rack.empty, value: summary.empty, bad: false },
        { key: "problems", label: TEXT.rack.problems, value: summary.problems, bad: summary.problems > 0 },
      ]
    : null;
  const AlertIcon = anyOut ? OctagonAlert : TriangleAlert;

  return (
    <div className="flex w-full flex-col gap-2 text-left">
      {tiles ? (
        <Link
          href="/shelf"
          data-glance="rack"
          aria-label={`${TEXT.rack.summaryLabel}: ${U.rackGlance}`}
          className="sb-press flex flex-col gap-2 rounded-card border-2 border-border bg-card p-2"
        >
          <span className="flex items-center justify-between gap-2 text-base leading-[1.4] font-bold">
            {TEXT.rack.summaryLabel}
            <span className="flex items-center gap-1 text-sm font-semibold text-muted-fg">
              {U.rackGlance}
              <ChevronRight aria-hidden="true" className="size-4" />
            </span>
          </span>
          <span className="sb-grid3">
            {tiles.map((t) => (
              <span
                key={t.key}
                className={`rounded-card border-2 p-2 text-center ${
                  t.bad ? GROUP_CLASSES.danger : "border-border bg-card"
                }`}
              >
                <b className="block text-[28px] leading-[1.2] font-bold">{t.value}</b>
                <span className={`text-sm leading-[1.4] ${t.bad ? "" : "text-muted-fg"}`}>
                  {t.label}
                </span>
              </span>
            ))}
          </span>
          {simulated > 0 ? (
            <span className="flex flex-wrap items-center gap-2 text-sm text-muted-fg">
              <SimulatedChip />
              <span>{TEXT.chat.ui.card.simulatedCount(simulated)}</span>
            </span>
          ) : null}
        </Link>
      ) : null}
      {count > 0 ? (
        <Link
          href="/alerts"
          data-glance="alerts"
          className={`sb-press flex items-center gap-3 rounded-card border-2 p-3 ${
            anyOut ? GROUP_CLASSES.danger : GROUP_CLASSES.warn
          }`}
        >
          <AlertIcon aria-hidden="true" className="size-6 shrink-0" />
          <span className="min-w-0 flex-1 leading-[1.4]">
            <span className="block text-base font-bold">{U.alertsGlance(count)}</span>
            <span className="block text-sm">{U.alertsGlanceHint}</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
        </Link>
      ) : null}
    </div>
  );
}
