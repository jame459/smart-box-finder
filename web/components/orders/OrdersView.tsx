"use client";

import { Ban, CircleCheck, Truck, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAlerts } from "@/components/AlertsFeed";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { EmptyState } from "@/components/EmptyState";
import { SimulatedChip } from "@/components/SimulatedChip";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCards, TABLE_CLASS, TABLE_WRAP, TD_CLASS, TH_CLASS } from "@/components/ui/StatCards";
import { formatDateTime } from "@/lib/format";
import { useOnline } from "@/lib/hooks/useOnline";
import { GROUP_CLASSES, type StatusGroup } from "@/lib/statusMeta";
import type { Order, OrderStatus, StockDataMode } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

const O = TEXT.orders;

type Load =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; orders: Order[]; dataMode: StockDataMode };

const STATUS_META: Record<OrderStatus, { group: StatusGroup; icon: LucideIcon }> = {
  ordered: { group: "info", icon: Truck },
  received: { group: "ok", icon: CircleCheck },
  cancelled: { group: "neutral", icon: Ban },
};

function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { group, icon: Icon } = STATUS_META[status];
  return (
    <span
      data-order-status={status}
      className={`inline-flex min-h-8 w-fit max-w-full items-center gap-2 rounded-full border-2 px-3 text-sm leading-[1.4] font-semibold ${GROUP_CLASSES[group]}`}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {O.status[status]}
    </span>
  );
}

function OrderCard({
  order,
  demo,
  onCancel,
  canCancel,
}: {
  order: Order;
  demo: boolean;
  onCancel: (order: Order) => void;
  canCancel: boolean;
}) {
  const when = formatDateTime(order.createdAt);
  return (
    <li
      data-order-id={order.id}
      className="flex flex-col gap-2 rounded-card border-2 border-border bg-card p-4"
    >
      <OrderStatusBadge status={order.status} />
      <p className="text-sm text-muted-fg">
        {O.createdAt} {when}
        {order.recordedBy ? ` · ${O.by} ${order.recordedBy}` : ""}
      </p>
      <ul className="flex flex-col gap-1">
        {order.items.map((i) => (
          <li key={i.code} className="leading-[1.4]">
            <span className="font-bold wrap-break-word">{i.name}</span>{" "}
            <span className="sb-code text-sm text-muted-fg">{i.code}</span>
            {order.status === "received" && i.receivedQty !== undefined ? (
              <span className="block text-base font-semibold">
                {O.receivedOf(i.receivedQty, i.qty, i.unit)}
                {i.receivedQty < i.qty ? (
                  <span className={`ml-2 inline-block rounded-full border-2 px-2 text-sm font-bold ${GROUP_CLASSES.warn}`}>
                    {O.receivedShort}
                  </span>
                ) : i.receivedQty > i.qty ? (
                  <span className={`ml-2 inline-block rounded-full border-2 px-2 text-sm font-bold ${GROUP_CLASSES.info}`}>
                    {O.receivedOver}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="block text-base font-semibold">
                {O.qty} {i.qty} {i.unit}
              </span>
            )}
          </li>
        ))}
      </ul>
      {order.note ? <p className="text-sm wrap-break-word">{order.note}</p> : null}
      {order.status === "received" && order.receivedAt ? (
        <p className="text-sm text-muted-fg">
          {O.receivedAt} {formatDateTime(order.receivedAt)}
        </p>
      ) : null}
      {demo ? <SimulatedChip className="text-muted-fg" /> : null}
      {order.status === "ordered" ? (
        <div className="flex flex-wrap gap-2">
          {!canCancel ? (
            <p id={`cancel-reason-${order.id}`} role="status" className="w-full text-sm font-semibold text-muted-fg">
              {TEXT.orders.cancelOfflineReason}
            </p>
          ) : null}
          <LinkButton
            href={`/orders/${encodeURIComponent(order.id)}/receive`}
            aria-label={O.receiveLabel(when)}
            className="min-w-0 flex-[2_1_10rem]"
          >
            {O.receive}
          </LinkButton>
          <Button
            variant="secondary"
            onClick={() => onCancel(order)}
            disabled={!canCancel}
            aria-label={O.cancelLabel(when)}
            aria-describedby={!canCancel ? `cancel-reason-${order.id}` : undefined}
            className="min-w-0 flex-[1_1_8rem] px-3"
          >
            {O.cancel}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

// ໜ້າໃບສັ່ງຊື້ພາຍໃນ /orders: "ລໍຮັບຂອງ" ກ່ອນ ແລ້ວປະຫວັດ; "ຮັບຂອງແລ້ວ" → ຟອມຮັບເຂົ້າ; ຍົກເລີກມີ confirm
export function OrdersView() {
  const online = useOnline();
  const alerts = useAlerts();
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [cancelling, setCancelling] = useState<Order | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/orders", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { orders?: Order[]; dataMode?: StockDataMode };
        if (!Array.isArray(json.orders)) throw new Error("bad shape");
        setLoad({
          kind: "ready",
          orders: json.orders,
          dataMode: json.dataMode === "demo" ? "demo" : "real",
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ kind: "error" });
      });
    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => {
    setLoad({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  async function confirmCancel() {
    if (!cancelling || cancelBusy) return;
    setCancelBusy(true);
    setCancelError(false);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(cancelling.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      // 409 = ຖືກຮັບ/ຍົກເລີກໄປແລ້ວ → ໂຫຼດໃໝ່ໃຫ້ເຫັນສະຖານະຈິງ
      if (res.ok || res.status === 409 || res.status === 404) {
        setCancelling(null);
        reload();
        alerts.refresh();
      } else {
        setCancelError(true);
      }
    } catch {
      setCancelError(true);
    } finally {
      setCancelBusy(false);
    }
  }

  const demo = load.kind === "ready" && load.dataMode === "demo";
  const open = load.kind === "ready" ? load.orders.filter((o) => o.status === "ordered") : [];
  const history = load.kind === "ready" ? load.orders.filter((o) => o.status !== "ordered") : [];

  return (
    <main className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4 p-4">
      {demo ? <DemoModeBanner /> : null}
      <p
        data-internal-note
        className={`rounded-card border-2 px-3 py-2 text-base font-semibold ${GROUP_CLASSES.info}`}
      >
        {O.internalNote}
      </p>

      {load.kind === "loading" ? (
        <div aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : null}

      {load.kind === "error" ? (
        <EmptyState
          eye="offline"
          title={O.loadError}
          description={online ? TEXT.rack.loadErrorDesc : TEXT.offline.strip}
          action={<Button onClick={reload}>{TEXT.common.retry}</Button>}
        />
      ) : null}

      {load.kind === "ready" && load.orders.length === 0 ? (
        <EmptyState
          eye="neutral"
          title={O.emptyTitle}
          description={O.emptyDesc}
          action={<LinkButton href="/alerts">{O.emptyAction}</LinkButton>}
        />
      ) : null}

      {open.length > 0 ? (
        <section aria-labelledby="orders-open" className="flex flex-col gap-3 xl:hidden">
          <h2 id="orders-open" className="text-[22px] leading-[1.4] font-bold">
            {O.openSection}
          </h2>
          <ul aria-label={O.listLabel} className="flex flex-col gap-3 md:grid md:grid-cols-2">
            {open.map((o) => (
              <OrderCard key={o.id} order={o} demo={demo} onCancel={setCancelling} canCancel={online} />
            ))}
          </ul>
        </section>
      ) : null}

      {history.length > 0 ? (
        <section aria-labelledby="orders-history" className="flex flex-col gap-3 xl:hidden">
          <h2 id="orders-history" className="text-[22px] leading-[1.4] font-bold">
            {O.historySection}
          </h2>
          <ul className="flex flex-col gap-3 md:grid md:grid-cols-2">
            {history.map((o) => (
              <OrderCard key={o.id} order={o} demo={demo} onCancel={setCancelling} canCancel={online} />
            ))}
          </ul>
        </section>
      ) : null}

      {load.kind === "ready" && load.orders.length > 0 ? (
        <>
          <StatCards
            label={O.listLabel}
            stats={[
              { key: "open", label: TEXT.responsive.stat.orderOpen, value: open.length, tone: "info" },
              { key: "received", label: TEXT.responsive.stat.orderReceived, value: load.orders.filter((o) => o.status === "received").length, tone: "ok" },
              { key: "cancelled", label: TEXT.responsive.stat.orderCancelled, value: load.orders.filter((o) => o.status === "cancelled").length },
              { key: "total", label: TEXT.responsive.stat.orderTotal, value: load.orders.length },
            ]}
          />
          <div className={TABLE_WRAP}>
            <table className={TABLE_CLASS}>
              <caption className="sr-only">{O.listLabel}</caption>
              <thead>
                <tr>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.date}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.items}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.status}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.action}</th>
                </tr>
              </thead>
              <tbody>
                {[...open, ...history].map((o) => {
                  const when = formatDateTime(o.createdAt);
                  return (
                    <tr key={o.id} data-order-id={o.id}>
                      <td className={`${TD_CLASS} whitespace-nowrap`}>{when}</td>
                      <td className={TD_CLASS}>
                        <ul className="flex flex-col gap-1">
                          {o.items.map((i) => (
                            <li key={i.code} className="leading-[1.4]">
                              <span className="font-semibold">{i.name}</span>{" "}
                              <span className="sb-code text-sm text-muted-fg">{i.code}</span>{" "}
                              {o.status === "received" && i.receivedQty !== undefined
                                ? O.receivedOf(i.receivedQty, i.qty, i.unit)
                                : `${O.qty} ${i.qty} ${i.unit}`}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className={TD_CLASS}>
                        <OrderStatusBadge status={o.status} />
                      </td>
                      <td className={TD_CLASS}>
                        {o.status === "ordered" ? (
                          <span className="flex flex-wrap gap-2">
                            <LinkButton href={`/orders/${encodeURIComponent(o.id)}/receive`} aria-label={O.receiveLabel(when)} className="px-3">
                              {O.receive}
                            </LinkButton>
                            <Button
                              variant="secondary"
                              onClick={() => setCancelling(o)}
                              disabled={!online}
                              aria-label={O.cancelLabel(when)}
                              className="px-3"
                            >
                              {O.cancel}
                            </Button>
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <Sheet open={cancelling !== null} onClose={() => setCancelling(null)} title={O.cancelTitle}>
        <div className="flex flex-col gap-3">
          <p>{O.cancelDesc}</p>
          {cancelError ? (
            <p role="alert" className={`rounded-button border-2 px-3 py-2 font-semibold ${GROUP_CLASSES.danger}`}>
              {O.cancelFailed}
            </p>
          ) : null}
          <Button variant="destructive" loading={cancelBusy} onClick={confirmCancel} className="w-full">
            {O.cancelConfirm}
          </Button>
          <Button variant="secondary" onClick={() => setCancelling(null)} disabled={cancelBusy} className="w-full">
            {O.cancelKeep}
          </Button>
        </div>
      </Sheet>
    </main>
  );
}
