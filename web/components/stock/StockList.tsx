"use client";

import { ChevronRight, ClipboardPen } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { EmptyState } from "@/components/EmptyState";
import { SimulatedChip } from "@/components/SimulatedChip";
import { ConfidenceBadge } from "@/components/stock/ConfidenceBadge";
import { StockStatusBadge } from "@/components/stock/StockStatusBadge";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCards, TABLE_CLASS, TABLE_WRAP, TD_CLASS, TH_CLASS } from "@/components/ui/StatCards";
import { STATUS_ORDER } from "@/lib/forecast";
import { runOutText } from "@/lib/stock/display";
import { useOnline } from "@/lib/hooks/useOnline";
import { TEXT } from "@/lib/text";
import type { ForecastItem, StockDataMode } from "@/lib/stock/types";

type Load =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; items: ForecastItem[]; dataMode: StockDataMode };

const T = TEXT.stock.ui;

// ລຽງ: ໝົດ > ໃກ້ໝົດ > ສັ່ງແລ້ວ > ພໍໃຊ້ (ເຫັນສິ່ງທີ່ຕ້ອງເຮັດກ່ອນ) ແລ້ວຕາມລະຫັດ
function sortItems(items: ForecastItem[]): ForecastItem[] {
  return [...items].sort(
    (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.code.localeCompare(b.code),
  );
}

// ໜ້າລາຍການສະຕັອກ /stock: ຄົງເຫຼືອ + ສະຖານະ + ຄວາມໝັ້ນໃຈ + ປຸ່ມຮັບ/ເບີກຕໍ່ແຖວ
export function StockList() {
  const online = useOnline();
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/stock/forecast", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { items?: ForecastItem[]; dataMode?: StockDataMode };
        if (!Array.isArray(json.items)) throw new Error("bad shape");
        setLoad({
          kind: "ready",
          items: sortItems(json.items),
          dataMode: json.dataMode === "demo" ? "demo" : "real",
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ kind: "error" });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setLoad({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  const demo = load.kind === "ready" && load.dataMode === "demo";

  return (
    <main className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4 p-4">
      {demo ? <DemoModeBanner /> : null}

      {load.kind === "loading" ? (
        <div aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : null}

      {load.kind === "error" ? (
        <EmptyState
          eye="offline"
          title={T.loadError}
          description={online ? TEXT.rack.loadErrorDesc : TEXT.offline.strip}
          action={<Button onClick={retry}>{TEXT.common.retry}</Button>}
        />
      ) : null}

      {load.kind === "ready" && load.items.length === 0 ? (
        <EmptyState
          eye="neutral"
          title={T.emptyTitle}
          description={T.emptyDesc}
          action={<LinkButton href="/register">{T.emptyAction}</LinkButton>}
        />
      ) : null}

      {load.kind === "ready" && load.items.length > 0 ? (
        <>
          <StatCards
            label={T.listLabel}
            stats={[
              { key: "total", label: TEXT.responsive.stat.boxesTotal, value: load.items.length },
              { key: "out", label: TEXT.responsive.stat.out, value: load.items.filter((i) => i.status === "out").length, tone: "danger" },
              { key: "low", label: TEXT.responsive.stat.low, value: load.items.filter((i) => i.status === "low").length, tone: "warn" },
              { key: "ordered", label: TEXT.responsive.stat.ordered, value: load.items.filter((i) => i.status === "ordered").length, tone: "info" },
            ]}
          />
          <ul aria-label={T.listLabel} className="flex flex-col gap-3 md:grid md:grid-cols-2 xl:hidden">
            {load.items.map((item) => (
              <li key={item.code}>
                <StockRow item={item} demo={demo} />
              </li>
            ))}
          </ul>
          <div className={TABLE_WRAP}>
            <table className={TABLE_CLASS}>
              <caption className="sr-only">{T.listLabel}</caption>
              <thead>
                <tr>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.box}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.qty}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.perDay}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.runOut}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.confidence}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.status}</th>
                  <th scope="col" className={TH_CLASS}>{TEXT.responsive.th.action}</th>
                </tr>
              </thead>
              <tbody>
                {load.items.map((item) => (
                  <StockTableRow key={item.code} item={item} />
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <LinkButton href="/stock/new" className="mt-auto min-h-14 w-full md:w-fit md:self-end md:px-8">
        <ClipboardPen aria-hidden="true" className="size-5" />
        {T.record}
      </LinkButton>
    </main>
  );
}

// ແຖວຕາຕະລາງ (ຄອມ): ຕົວເລກມາຈາກ forecast ຂອງ server ຄືກັບບັດມືຖື
function StockTableRow({ item }: { item: ForecastItem }) {
  const code = encodeURIComponent(item.code);
  const out = runOutText(item);
  return (
    <tr data-stock-row={item.code}>
      <td className={TD_CLASS}>
        <Link href={`/stock/${code}`} className="sb-press inline-flex min-h-11 flex-col justify-center font-semibold">
          <span className="underline underline-offset-4">{item.name}</span>
          <span className="sb-code text-sm font-normal text-muted-fg">{item.code}</span>
        </Link>
      </td>
      <td className={`${TD_CLASS} font-bold`}>
        {item.quantity} <span className="font-normal text-muted-fg">{item.unit}</span>
      </td>
      <td className={TD_CLASS}>{item.avgDaily !== null ? Math.round(item.avgDaily * 10) / 10 : "—"}</td>
      <td className={TD_CLASS}>{out ?? "—"}</td>
      <td className={TD_CLASS}>{T.confidenceLevel[item.confidence]}</td>
      <td className={TD_CLASS}>
        <StockStatusBadge status={item.status} confidence={item.confidence} />
      </td>
      <td className={TD_CLASS}>
        <span className="flex gap-2">
          <LinkButton href={`/stock/new?code=${code}&kind=in`} variant="secondary" className="px-3" aria-label={T.rowInLabel(item.name)}>
            {T.rowIn}
          </LinkButton>
          <LinkButton href={`/stock/new?code=${code}&kind=out`} variant="secondary" className="px-3" aria-label={T.rowOutLabel(item.name)}>
            {T.rowOut}
          </LinkButton>
        </span>
      </td>
    </tr>
  );
}

function StockRow({ item, demo }: { item: ForecastItem; demo: boolean }) {
  const code = encodeURIComponent(item.code);
  return (
    <div className="flex flex-col gap-3 rounded-card border-2 border-border bg-card p-4">
      <Link href={`/stock/${code}`} className="sb-press flex items-start gap-3">
        <span className="min-w-0 flex-1 leading-[1.4]">
          <span className="block text-lg font-bold wrap-break-word">{item.name}</span>
          <span className="sb-code block truncate text-sm text-muted-fg">{item.code}</span>
          <span className="mt-1 block text-[28px] leading-[1.2] font-bold">
            {item.quantity}
            <span className="ml-2 text-base font-semibold text-muted-fg">{item.unit}</span>
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="mt-1 size-5 shrink-0 text-muted-fg" />
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <StockStatusBadge status={item.status} confidence={item.confidence} />
        <ConfidenceBadge confidence={item.confidence} historyDays={item.historyDays} />
      </div>
      {runOutText(item) ? (
        <p className="text-sm text-muted-fg">{T.runOutShort(runOutText(item) ?? "")}</p>
      ) : null}
      {demo ? <SimulatedChip className="text-muted-fg" /> : null}
      <div className="flex gap-2">
        <LinkButton
          href={`/stock/new?code=${code}&kind=in`}
          variant="secondary"
          className="flex-1 px-3"
          aria-label={T.rowInLabel(item.name)}
        >
          {T.rowIn}
        </LinkButton>
        <LinkButton
          href={`/stock/new?code=${code}&kind=out`}
          variant="secondary"
          className="flex-1 px-3"
          aria-label={T.rowOutLabel(item.name)}
        >
          {T.rowOut}
        </LinkButton>
      </div>
    </div>
  );
}
