import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { SimulatedChip } from "@/components/SimulatedChip";
import { ConfidenceBadge } from "@/components/stock/ConfidenceBadge";
import { MovementHistory } from "@/components/stock/MovementHistory";
import { StockStatusBadge } from "@/components/stock/StockStatusBadge";
import { Banner } from "@/components/ui/Banner";
import { LinkButton } from "@/components/ui/LinkButton";
import { isValidBoxId } from "@/lib/boxId";
import { runOutText } from "@/lib/stock/display";
import { getStockDetail } from "@/lib/stock/service";
import { TEXT } from "@/lib/text";
import type { ForecastItem } from "@/lib/stock/types";

// ຂໍ້ມູນສະຕັອກປ່ຽນໄດ້ທຸກເວລາ → ບໍ່ cache
export const dynamic = "force-dynamic";

const D = TEXT.stock.ui.detail;
const T = TEXT.stock.ui;
const HISTORY_LIMIT = 50;

function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const code = safeDecode((await params).code);
  return {
    title: isValidBoxId(code)
      ? `${TEXT.pageTitle.stockDetail} ${code}`
      : TEXT.pageTitle.notFound,
  };
}

// ໜ້າລາຍລະອຽດສະຕັອກ (/stock/[code]) — ຄົງເຫຼືອ + ຜົນທຳນາຍ + ຄວາມໝັ້ນໃຈ + ປະຫວັດ
// ລະຫັດຜິດຮູບແບບ / ບໍ່ມີກ່ອງ → 404 (ບໍ່ແມ່ນ 500)
export default async function StockDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const code = safeDecode((await params).code);
  if (!isValidBoxId(code)) notFound();
  const detail = await getStockDetail(code);
  if (!detail) notFound();
  const { item, forecast: f, movements, dataMode } = detail;
  const demo = dataMode === "demo";
  const enc = encodeURIComponent(item.code);

  return (
    <main className="flex flex-col gap-4 p-4">
      {demo ? <DemoModeBanner /> : null}

      <section className="flex flex-col gap-3 rounded-card border-2 border-border bg-card p-4">
        <div>
          <h2 className="text-[22px] leading-[1.4] font-bold wrap-break-word">{item.name}</h2>
          <p className="sb-code text-muted-fg">{item.code}</p>
        </div>
        <p className="text-muted-fg">
          {D.quantity}
          <span className="mt-1 block text-[28px] leading-[1.2] font-bold text-fg">
            {item.quantity}
            <span className="ml-2 text-base font-semibold text-muted-fg">{item.unit}</span>
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <StockStatusBadge status={f.status} confidence={f.confidence} />
          <ConfidenceBadge confidence={f.confidence} historyDays={f.historyDays} />
        </div>
        {demo ? <SimulatedChip className="text-muted-fg" /> : null}
      </section>

      <div className="grid grid-cols-3 gap-2">
        <LinkButton href={`/stock/new?code=${enc}&kind=in`} variant="secondary" className="px-1 whitespace-nowrap">
          {T.kind.in}
        </LinkButton>
        <LinkButton href={`/stock/new?code=${enc}&kind=out`} variant="secondary" className="px-1 whitespace-nowrap">
          {T.kind.out}
        </LinkButton>
        <LinkButton
          href={`/stock/new?code=${enc}&kind=adjust`}
          variant="secondary"
          className="px-1 whitespace-nowrap"
        >
          {T.kind.adjust}
        </LinkButton>
      </div>

      <section
        aria-label={D.forecastTitle}
        className="flex flex-col gap-3 rounded-card border-2 border-border bg-card p-4"
      >
        <h3 className="text-lg leading-[1.4] font-bold">{D.forecastTitle}</h3>
        <ForecastBody f={f} unit={item.unit} />
        <p className="text-sm text-muted-fg">{D.formula}</p>
      </section>

      <section
        aria-label={D.settingsTitle}
        className="flex flex-col gap-2 rounded-card border-2 border-border bg-card p-4"
      >
        <h3 className="text-lg leading-[1.4] font-bold">{D.settingsTitle}</h3>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
          <dt className="text-muted-fg">{D.unit}</dt>
          <dd className="text-right font-semibold">{item.settings.unit}</dd>
          <dt className="text-muted-fg">{D.lead}</dt>
          <dd className="text-right font-semibold">
            {item.settings.leadTimeDays} {D.days}
          </dd>
          <dt className="text-muted-fg">{D.safety}</dt>
          <dd className="text-right font-semibold">
            {item.settings.safetyDays} {D.days}
          </dd>
          <dt className="text-muted-fg">{D.review}</dt>
          <dd className="text-right font-semibold">
            {item.settings.reviewDays} {D.days}
          </dd>
          <dt className="text-muted-fg">{D.pack}</dt>
          <dd className="text-right font-semibold">
            {item.settings.packSize} {item.settings.unit}
          </dd>
        </dl>
      </section>

      <MovementHistory movements={movements.slice(0, HISTORY_LIMIT)} total={movements.length} />

      <LinkButton href="/stock" variant="secondary" className="w-full">
        {D.back}
      </LinkButton>
    </main>
  );
}

// ຜົນທຳນາຍ: ບໍ່ພໍຂໍ້ມູນ → ບອກຕົງໆ (ບໍ່ສະແດງວັນໝົດ/ROP); ພໍ → ຕົວເລກ + ບອກຄວາມໝັ້ນໃຈ
function ForecastBody({ f, unit }: { f: ForecastItem; unit: string }) {
  if (f.confidence === "none") {
    const reason =
      f.historyDays < 7 ? T.noneByDays(f.historyDays) : T.noneByOuts(f.historyDays, f.outDays);
    return <Banner tone="info">{reason}</Banner>;
  }
  return (
    <>
      {f.confidence === "low" ? <Banner tone="warn">{T.lowHint}</Banner> : null}
      {f.status === "ordered" ? <Banner tone="info">{D.orderedNote}</Banner> : null}
      <ul className="flex flex-col gap-1">
        {f.avgDaily !== null ? <li>{D.avgDaily(f.avgDaily, unit)}</li> : null}
        {f.daysLeft !== null && f.runOutDate !== null && f.status !== "out" ? (
          <>
            {runOutText(f) === T.runOutOverYear ? null : (
              <li>{D.daysLeft(Math.floor(f.daysLeft))}</li>
            )}
            <li className="font-semibold">{D.runOut(runOutText(f) ?? "")}</li>
          </>
        ) : f.avgDaily === 0 ? (
          <li>{D.noOuts}</li>
        ) : null}
        {f.rop !== null ? <li>{D.rop(f.rop, unit)}</li> : null}
        {f.suggestQty !== null ? (
          <li>{f.suggestQty > 0 ? D.suggest(f.suggestQty, unit) : D.suggestNone}</li>
        ) : null}
      </ul>
    </>
  );
}
