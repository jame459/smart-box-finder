"use client";

import { Clock, OctagonAlert, TriangleAlert, type LucideIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useAlerts } from "@/components/AlertsFeed";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { EmptyState } from "@/components/EmptyState";
import { OrderDraftEditor, type DraftLine } from "@/components/orders/OrderDraftEditor";
import { SimulatedChip } from "@/components/SimulatedChip";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { useOnline } from "@/lib/hooks/useOnline";
import { GROUP_CLASSES, type StatusGroup } from "@/lib/statusMeta";
import type { StockAlert } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

const A = TEXT.alerts;
const C = TEXT.chat.ui.card;
const T = TEXT.stock.ui;

// ປະເພດແຈ້ງເຕືອນ → ກຸ່ມສີເດີມ + icon + ຂໍ້ຄວາມ (ບໍ່ແມ່ນສີຢ່າງດຽວ)
const KIND_META: Record<StockAlert["kind"], { group: StatusGroup; icon: LucideIcon }> = {
  out: { group: "danger", icon: OctagonAlert },
  low: { group: "warn", icon: TriangleAlert },
  ordered_overdue: { group: "info", icon: Clock },
};

function AlertCard({ alert, demo }: { alert: StockAlert; demo: boolean }) {
  const { group, icon: Icon } = KIND_META[alert.kind];
  const code = encodeURIComponent(alert.code);
  return (
    <li
      data-alert-kind={alert.kind}
      className="flex flex-col gap-2 rounded-card border-2 border-border bg-card p-4"
    >
      <p className="leading-[1.4]">
        <span className="block text-lg font-bold wrap-break-word">{alert.name}</span>
        <span className="sb-code block truncate text-sm text-muted-fg">{alert.code}</span>
      </p>
      <span
        className={`inline-flex min-h-8 w-fit max-w-full items-center gap-2 rounded-full border-2 px-3 text-sm leading-[1.4] font-semibold ${GROUP_CLASSES[group]}`}
      >
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {C.alertKind[alert.kind]}
      </span>
      <p className="text-[28px] leading-[1.2] font-bold">
        {alert.quantity}
        <span className="ml-2 text-base font-semibold text-muted-fg">{alert.unit}</span>
      </p>
      {alert.kind === "ordered_overdue" ? (
        <p className="text-sm text-muted-fg">{A.overdueHint}</p>
      ) : (
        <>
          {alert.daysLeft !== null ? (
            <p className="text-sm text-muted-fg">{A.daysLeft(Math.max(0, Math.floor(alert.daysLeft)))}</p>
          ) : null}
          <p className="text-sm text-muted-fg">
            {A.confidence(T.confidenceLevel[alert.confidence])}
          </p>
          {alert.suggestQty !== null && alert.suggestQty > 0 ? (
            <p className="text-sm font-semibold">{A.suggest(alert.suggestQty, alert.unit)}</p>
          ) : null}
        </>
      )}
      {alert.kind !== "ordered_overdue" && alert.orderId ? (
        <p className="text-sm text-muted-fg">{A.orderedAlready}</p>
      ) : null}
      {demo ? <SimulatedChip className="text-muted-fg" /> : null}
      <div className="flex flex-wrap gap-2">
        <LinkButton href={`/stock/${code}`} variant="secondary" className="flex-1 px-3">
          {C.openStock}
        </LinkButton>
        {alert.kind === "ordered_overdue" ? (
          <LinkButton href="/orders" variant="secondary" className="flex-1 px-3">
            {A.openOrders}
          </LinkButton>
        ) : null}
      </div>
    </li>
  );
}

// ໜ້າແຈ້ງເຕືອນ /alerts: ລາຍການ ໝົດ > ໃກ້ໝົດ > ສັ່ງແລ້ວເກີນກຳນົດ + "ສ້າງຮ່າງສັ່ງຊື້" → ແກ້ຈຳນວນ → "ຢືນຢັນສັ່ງ"
// ຂໍ້ມູນມາຈາກ /api/alerts (shell poll ໃຫ້) — ຄິດຕອນອ່ານ ບໍ່ມີ push
export function AlertsView() {
  const online = useOnline();
  const { data, error, loaded, refresh } = useAlerts();
  const [draft, setDraft] = useState<DraftLine[] | null>(null);
  const draftRef = useRef<HTMLDivElement>(null);
  const reasonId = useId();

  const demo = data?.dataMode === "demo";
  // ຮ່າງ: ສະເພາະ ໝົດ/ໃກ້ໝົດ (ອັນທີ່ສັ່ງແລ້ວເກີນກຳນົດ ມີໃບສັ່ງຢູ່ແລ້ວ)
  const draftable = (data?.alerts ?? []).filter((a) => a.kind !== "ordered_overdue");

  function startDraft() {
    setDraft(
      draftable.map((a) => ({
        code: a.code,
        name: a.name,
        unit: a.unit,
        suggestQty: a.suggestQty,
      })),
    );
    requestAnimationFrame(() => draftRef.current?.scrollIntoView({ block: "start" }));
  }

  return (
    <main className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4 p-4">
      {demo ? <DemoModeBanner /> : null}
      <p className="text-sm text-muted-fg">{A.intro}</p>

      {!loaded ? (
        <div aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : null}

      {loaded && !data ? (
        <EmptyState
          eye="offline"
          title={A.loadError}
          description={online ? TEXT.rack.loadErrorDesc : TEXT.offline.strip}
          action={<Button onClick={refresh}>{TEXT.common.retry}</Button>}
        />
      ) : null}

      {data && data.alerts.length === 0 ? (
        <EmptyState eye="happy" title={A.emptyTitle} description={A.emptyDesc} />
      ) : null}

      {data && data.alerts.length > 0 ? (
        <ul aria-label={A.listLabel} className="flex flex-col gap-3">
          {data.alerts.map((a) => (
            <AlertCard key={`${a.code}-${a.kind}`} alert={a} demo={demo} />
          ))}
        </ul>
      ) : null}

      {data && error ? (
        <p role="status" className="text-sm font-semibold text-muted-fg">
          {TEXT.rack.staleBanner}
        </p>
      ) : null}

      <div ref={draftRef} className="mt-auto flex scroll-mt-24 flex-col gap-3">
        {draft ? (
          <OrderDraftEditor
            lines={draft}
            dataMode={data?.dataMode ?? "real"}
            onDiscard={() => setDraft(null)}
          />
        ) : data && draftable.length > 0 ? (
          <>
            {!online ? (
              <p id={reasonId} role="status" className="text-sm font-semibold text-muted-fg">
                {A.createOfflineReason}
              </p>
            ) : null}
            <Button
              onClick={startDraft}
              disabled={!online}
              aria-describedby={!online ? reasonId : undefined}
              className="min-h-14 w-full"
            >
              {A.createDraftCount(draftable.length)}
            </Button>
          </>
        ) : data && data.alerts.length > 0 ? (
          <p className="text-center text-sm text-muted-fg">{A.nothingToOrder}</p>
        ) : null}
        <LinkButton href="/orders" variant="secondary" className="w-full">
          {A.openOrders}
        </LinkButton>
      </div>
    </main>
  );
}
